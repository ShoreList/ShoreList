// Check direct-to-merchant product pages signed out. A 200 alone does not establish a product page.
import fs from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const attr = (tag, name) => tag.match(new RegExp('\\s' + name + '\\s*=\\s*["\']([^"\']+)["\']', 'i'))?.[1];
const productRoute = (url) => url.origin + url.pathname.replace(/\/+$/, '');
const rateLimited = 'Merchant rate-limited verification (429)';
const nightlyShopifyCount = 12;
const fourthwallStore = 'https://shorelist-shop.fourthwall.com';

export function merchantCards(catalog) {
  return [...catalog.items, ...(catalog.harborGoods ?? [])]
    .filter((item) => item.store === 'shopify' || item.store === 'fourthwall');
}

export function nightlyTargets(items, utcDay) {
  const shopify = [...new Set(items.filter((item) => item.store === 'shopify').map((item) => item.url))];
  const start = (utcDay * nightlyShopifyCount) % Math.max(1, shopify.length);
  const selected = new Set(shopify.concat(shopify).slice(start, start + Math.min(shopify.length, nightlyShopifyCount)));
  return items.filter((item) => item.store !== 'shopify' || selected.has(item.url));
}

function retryDelay(header) {
  if (!header) return 2000;
  if (/^\d+$/.test(header)) return Number(header) * 1000;
  const date = Date.parse(header);
  return Number.isNaN(date) ? 2000 : Math.max(0, date - Date.now());
}

async function inspectProductPage(value, allowedHosts, fetchPage, wait) {
  let expected;
  try { expected = new URL(value); }
  catch { return { issue: 'Invalid product URL' }; }
  if (expected.protocol !== 'https:' || !allowedHosts.includes(expected.host) || expected.username || expected.password ||
      !/^\/products\/[^/]+\/?$/.test(expected.pathname)) return { issue: 'Unapproved merchant product URL' };
  try {
    const request = () => fetchPage(expected, {
      redirect: 'follow',
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(15000),
    });
    let response = await request();
    if (response.status === 429) {
      const pause = retryDelay(response.headers.get('retry-after'));
      if (pause <= 20000) {
        await response.body?.cancel();
        await wait(pause);
        response = await request();
      }
      if (response.status === 429) {
        await response.body?.cancel();
        return { issue: rateLimited };
      }
    }
    const resolved = new URL(response.url);
    if (response.status !== 200 || resolved.username || resolved.password || productRoute(resolved) !== productRoute(expected) ||
      !/^text\/html(?:\s*;|$)/i.test(response.headers.get('content-type') || '')) {
      await response.body?.cancel();
      if (response.status !== 200) return { issue: 'Merchant returned ' + response.status };
      return { issue: 'Merchant did not return the requested product page' };
    }

    const html = await response.text();
    const head = html.match(/<head(?:\s[^>]*)?>([\s\S]*?)<\/head>/i)?.[1] ?? '';
    const canonical = (head.match(/<link\b[^>]+>/gi) ?? []).find((tag) => attr(tag, 'rel') === 'canonical');
    const metadata = head.match(/<meta\b[^>]+>/gi) ?? [];
    const product = metadata.find((tag) => attr(tag, 'property') === 'og:type');
    const href = canonical && attr(canonical, 'href');
    const canonicalUrl = href && new URL(href, resolved);
    // Shopify product pages canonicalize to the on-site page https://shorelist.net/shop/products/<handle>.
    const onSite = expected.host === 'shorelist.myshopify.com' ? 'https://shorelist.net/shop' + expected.pathname.replace(/\/+$/, '') : '';
    const sameRoute = canonicalUrl && (productRoute(canonicalUrl) === productRoute(expected) || (onSite && productRoute(canonicalUrl) === onSite));
    if (!canonicalUrl || canonicalUrl.username || canonicalUrl.password ||
        !sameRoute || !product || attr(product, 'content') !== 'product') {
      return { issue: 'Missing or mismatched product metadata' };
    }
    const title = metadata.find((tag) => attr(tag, 'property') === 'og:title');
    return { issue: null, title: title ? attr(title, 'content') : null };
  } catch {
    return { issue: 'Merchant response could not be verified' };
  }
}

export async function checkProductPage(value, allowedHosts, fetchPage = fetch, wait = delay) {
  return (await inspectProductPage(value, allowedHosts, fetchPage, wait)).issue;
}

// Read only the public pages linked by the signed-out store. Keep the crawl bounded.
export async function discoverFourthwall(catalog, fetchPage = fetch, wait = delay) {
  const sourceLimit = 6;
  const productLimit = 40;
  const sources = new Set([fourthwallStore + '/', fourthwallStore + '/sitemap.xml']);
  const checkedSources = [];
  const productUrls = new Set();
  const known = new Set(merchantCards(catalog).filter((item) => item.store === 'fourthwall')
    .map((item) => URL.parse(item.url)).filter(Boolean).map(productRoute));
  const read = (url, options = {}) => fetchPage(url, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(15000),
    ...options,
    redirect: 'error',
  });
  for (const source of sources) {
    if (checkedSources.length >= sourceLimit) break;
    let status = null;
    try {
      const response = await read(source);
      status = response.status;
      if (response.ok) {
        const body = await response.text();
        const hrefs = [
          ...[...body.matchAll(/<a\b[^>]*>/gi)].map(([tag]) => attr(tag, 'href')),
          ...[...body.matchAll(/<loc\s*>([^<]+)<\/loc>/gi)].map((match) => match[1]),
        ];
        for (const href of hrefs) {
          if (!href) continue;
          const url = URL.parse(href.trim().replaceAll('&amp;', '&'), source);
          if (url?.origin !== fourthwallStore || url.username || url.password) continue;
          if (/^\/products\/[\w-]+\/?$/.test(url.pathname)) productUrls.add(productRoute(url));
          if (/^\/(?:collections\/[\w-]+\/?|sitemap[\w-]*\.xml)$/.test(url.pathname)) {
            sources.add(url.origin + url.pathname);
          }
        }
      } else {
        await response.body?.cancel();
      }
    } catch {
      status = null;
    }
    checkedSources.push({ url: source, status });
    if (status === 429) break;
    await wait(400);
  }
  const products = [];
  const prioritized = [...productUrls].sort((a, b) => Number(/tumblers?|40-?oz/i.test(b)) - Number(/tumblers?|40-?oz/i.test(a)));
  if (!checkedSources.some((source) => source.status === 429)) {
    for (const url of prioritized.slice(0, productLimit)) {
      const result = await inspectProductPage(url, [new URL(fourthwallStore).host], read, wait);
      products.push({ url, listedOnShoreList: known.has(url), ...result });
      if (result.issue === rateLimited) break;
      await wait(400);
    }
  }
  return { sources: checkedSources, sourceLimitReached: sources.size > checkedSources.length,
    productsFound: productUrls.size, products };
}

async function reportFourthwallDiscovery(catalog) {
  const result = await discoverFourthwall(catalog);
  const verified = result.products.filter((product) => !product.issue);
  const unlisted = verified.filter((product) => !product.listedOnShoreList);
  const tumbler = (product) => /tumblers?|40[ -]?(?:oz|ounce)/i.test((product.title || '') + ' ' + product.url);
  const hits = verified.filter(tumbler);
  const report = ['## Public Fourthwall discovery', '',
    `Found ${result.productsFound} product links, verified ${verified.length}, and found ${unlisted.length} not linked by ShoreList.`,
    `Tumbler or 40 oz matches: ${hits.length}.`,
    result.sourceLimitReached || result.products.length < result.productsFound || result.sources.some((source) => source.status !== 200)
      ? 'Discovery coverage was limited. Review the source statuses and verification counts.'
      : 'All discovered sources and product links were requested.',
    'Discovered products still need merchant and release evidence before listing.',
    '', ...result.sources.map(({ url, status }) => `- Source ${url}: ${status ?? 'unavailable'}`),
    ...verified.map(({ url, listedOnShoreList }) => `- ${listedOnShoreList ? 'Already linked' : 'Unlinked'}: ${url}`),
    ...result.products.filter(({ issue }) => issue).map(({ url, issue }) => `- Unverified: ${url} (${issue})`),
    ...hits.map(({ url }) => `- Tumbler match: ${url}`),
  ].join('\n');
  console.log(report);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '\n' + report + '\n');
  if (!verified.length) process.exitCode = 1;
}

async function main() {
  const catalog = JSON.parse(fs.readFileSync(new URL('../shop-catalog.json', import.meta.url), 'utf8'));
  if (process.argv.includes('--discover-fourthwall')) return reportFourthwallDiscovery(catalog);
  // Report each catalog card even if several cards share one merchant page.
  const allItems = merchantCards(catalog);
  const nightly = process.argv.includes('--nightly');
  const items = nightly ? nightlyTargets(allItems, Math.floor(Date.now() / 86400000)) : allItems;
  const urls = [...new Set(items.map((item) => item.url))];
  const results = new Map();
  const pausedHosts = new Set();
  let skipped = 0;
  // Keep signed-out merchant monitoring below a sustained request burst.
  for (const url of urls) {
    const host = URL.parse(url)?.host;
    if (pausedHosts.has(host)) {
      results.set(url, 'Merchant check paused after rate limiting');
      skipped++;
      continue;
    }
    const issue = await checkProductPage(url, catalog.allowedHosts);
    results.set(url, issue);
    if (issue === rateLimited) pausedHosts.add(host);
    await delay(400);
  }
  const problems = items.flatMap((item) => {
    const issue = results.get(item.url);
    return issue ? ['- ' + item.id + ': ' + issue] : [];
  });
  const report = ['## Merchant product destinations', '',
    nightly ? 'Nightly rotation checks Shopify product pages in batches and every Fourthwall product page.' : 'Full catalog mode.',
    items.length + ' cards, ' + (urls.length - skipped) + ' of ' + urls.length + ' destinations requested. ' +
    problems.length + ' card failures or unavailable checks.', ...problems].join('\n');
  console.log(report);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '\n' + report + '\n');
  if (problems.length) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
