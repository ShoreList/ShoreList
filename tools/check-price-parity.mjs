// Fail when a ShoreList card or picker price disagrees with live Shopify.
// Originals must list every Shopify variant. Gear and Home may omit sizes the
// review did not offer; the variants it does list must still match price and stock.
// Run: node tools/check-price-parity.mjs
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.join(import.meta.dirname, '..');
const STORE = 'https://shorelist.myshopify.com';

function waitMs(header, attempt) {
  const backoff = Math.min(20000, 1000 * 2 ** attempt);
  const raw = String(header || '').trim();
  if (/^\d+$/.test(raw)) return Math.min(60000, Number(raw) * 1000);
  const when = Date.parse(raw);
  if (raw && !Number.isNaN(when)) return Math.min(60000, Math.max(0, when - Date.now()));
  return backoff;
}

async function fetchCatalogPage(page) {
  const url = `${STORE}/products.json?limit=250&page=${page}`;
  let last = '';
  for (let attempt = 0; attempt < 5; attempt++) {
    const response = await fetch(url, {
      headers: { 'User-Agent': 'ShoreList-handle-check' },
      signal: AbortSignal.timeout(30000),
    });
    if (response.status !== 429) return response;
    const wait = waitMs(response.headers.get('retry-after'), attempt);
    await response.body?.cancel();
    last = '429';
    if (attempt < 4) await new Promise((ok) => setTimeout(ok, wait));
  }
  throw new Error(`products.json page ${page} returned ${last}`);
}

export async function loadProducts() {
  const products = [];
  for (let page = 1; page <= 8; page++) {
    const response = await fetchCatalogPage(page);
    if (!response.ok) throw new Error(`products.json page ${page} returned ${response.status}`);
    const body = await response.json();
    if (!body.products?.length) break;
    products.push(...body.products);
  }
  if (!products.length) throw new Error('products.json returned no products');
  return products;
}

const handleOf = (url) => ((/\/products\/([a-z0-9-]+)/i.exec(url || '') || [])[1] || '').toLowerCase();

export function priceProblems({ products, book, items }) {
  const live = new Map(products.map((p) => [p.handle, p]));
  const problems = [];
  for (const it of items) {
    const h = handleOf(it.url) || String(it.id || '').toLowerCase();
    if (!h) continue;
    const product = live.get(h);
    if (!product) { problems.push(`${h}: not in Shopify products.json`); continue; }
    const entry = book[h];
    if (!entry || !Array.isArray(entry.variants) || !entry.variants.length) {
      problems.push(`${h}: no shop-variants entry`);
      continue;
    }
    const byId = new Map(product.variants.map((v) => [String(v.id), v]));
    const bookIds = new Set(entry.variants.map((v) => String(v.id)));
    for (const v of entry.variants) {
      const merchant = byId.get(String(v.id));
      if (!merchant) { problems.push(`${h} ${v.id}: not on Shopify`); continue; }
      if (Number(v.price) !== Number(merchant.price)) problems.push(`${h} ${v.id}: picker $${v.price}, Shopify $${merchant.price}`);
      if (!!v.available !== !!merchant.available) problems.push(`${h} ${v.id}: picker available=${!!v.available}, Shopify available=${!!merchant.available}`);
    }
    if (!it.house) {
      for (const merchant of product.variants) {
        if (!bookIds.has(String(merchant.id))) problems.push(`${h} ${merchant.id}: Shopify variant missing from the picker (${merchant.title} $${merchant.price})`);
      }
    }
    const prices = entry.variants.filter((v) => v.available).map((v) => Number(v.price));
    if (!prices.length) { problems.push(`${h}: no available variant in the picker`); continue; }
    const low = Math.min(...prices);
    const high = Math.max(...prices);
    if (Math.abs(low - Number(it.price)) > 0.001) problems.push(`${h}: card $${it.price}, lowest available variant $${low}`);
    const from = high - low > 0.001;
    if (!!it.from !== from) problems.push(`${h}: card from=${!!it.from}, available prices ${from ? 'differ' : 'are the same'}`);
  }
  return problems;
}

async function main() {
  const products = await loadProducts();
  const book = JSON.parse(fs.readFileSync(path.join(root, 'shop-variants.json'), 'utf8'));
  const cat = JSON.parse(fs.readFileSync(path.join(root, 'shop-catalog.json'), 'utf8'));
  const house = JSON.parse(fs.readFileSync(path.join(root, 'shop-beach-house.json'), 'utf8'));
  const items = [
    ...(cat.items || []).filter((it) => /myshopify\.com\/products\//.test(it.url || '')),
    ...(house.items || []).filter((it) => /myshopify\.com\/products\//.test(it.url || '')).map((it) => ({ ...it, house: true })),
  ];
  const problems = priceProblems({ products, book, items });
  if (problems.length) {
    for (const line of problems) console.error(line);
    console.error(`${problems.length} price parity problem${problems.length === 1 ? '' : 's'}`);
    process.exit(1);
  }
  console.log(`ok: ${items.length} shop cards match live Shopify prices`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
