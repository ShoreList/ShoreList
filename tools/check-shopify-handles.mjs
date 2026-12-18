// Fail when a shop product page, card, or sitemap URL points at a Shopify product
// whose public product JSON is not HTTP 200. Draft products return 404 from
// https://shorelist.myshopify.com/products/<handle>.js and must not stay on the site.
// Run: node tools/check-shopify-handles.mjs
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const STORE = 'https://shorelist.myshopify.com';
const handles = new Set();

function add(handle) {
  const h = String(handle || '').toLowerCase();
  if (/^[a-z0-9-]{3,}$/.test(h)) handles.add(h);
}

function walk(dir) {
  for (const name of fs.readdirSync(dir)) {
    if (name === 'node_modules' || name === '.git' || name === 'docs' || name === 'tools') continue;
    const full = path.join(dir, name);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) walk(full);
    else if (name.endsWith('.html') && full.includes(`${path.sep}shop${path.sep}`)) {
      if (dir.endsWith(`${path.sep}products`) && name.endsWith('.html')) add(name.slice(0, -5));
      const html = fs.readFileSync(full, 'utf8');
      for (const m of html.matchAll(/\/shop\/products\/([a-z0-9-]+)/g)) add(m[1]);
      for (const m of html.matchAll(/data-qv="([a-z0-9-]+)"/g)) add(m[1]);
      for (const m of html.matchAll(/data-handle="([a-z0-9-]+)"/g)) add(m[1]);
    }
  }
}
walk(root);
for (const file of ['shop.html', 'gift-guide.html']) {
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  for (const m of html.matchAll(/\/shop\/products\/([a-z0-9-]+)/g)) add(m[1]);
  for (const m of html.matchAll(/data-qv="([a-z0-9-]+)"/g)) add(m[1]);
}
const sm = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
for (const m of sm.matchAll(/\/shop\/products\/([a-z0-9-]+)/g)) add(m[1]);
const setsFile = JSON.parse(fs.readFileSync(path.join(root, 'shop-sets.json'), 'utf8'));
for (const set of setsFile.sets || []) for (const handle of set.handles || []) add(handle);

async function statusOf(handle) {
  const url = `${STORE}/products/${handle}.js`;
  let last = 'error:fetch';
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, { redirect: 'follow', headers: { 'User-Agent': 'ShoreList-handle-check' }, signal: AbortSignal.timeout(20000) });
      await response.body?.cancel();
      return response.status;
    } catch (err) {
      // HTTP 404 and 410 are returned above and are not retried. Only a dropped connection is.
      last = 'error:' + (err.name || 'fetch');
      if (attempt < 2) await new Promise((ok) => setTimeout(ok, 500));
    }
  }
  return last;
}

const list = [...handles];
const broken = [];
let next = 0;
async function worker() {
  while (next < list.length) {
    const handle = list[next++];
    const status = await statusOf(handle);
    if (status !== 200) broken.push({ handle, status });
  }
}
await Promise.all(Array.from({ length: Math.min(8, list.length) }, worker));
broken.sort((a, b) => a.handle.localeCompare(b.handle));
if (broken.length) {
  for (const item of broken) console.error(`${item.status}\t${STORE}/products/${item.handle}.js`);
  console.error(`${broken.length} shop handle${broken.length === 1 ? '' : 's'} ${broken.length === 1 ? 'is' : 'are'} not a live Shopify product`);
  process.exit(1);
}
console.log(`ok: ${list.length} shop handles return 200 from Shopify`);
const { loadProducts, priceProblems } = await import('./check-price-parity.mjs');
const products = await loadProducts();
const book = JSON.parse(fs.readFileSync(path.join(root, 'shop-variants.json'), 'utf8'));
const cat = JSON.parse(fs.readFileSync(path.join(root, 'shop-catalog.json'), 'utf8'));
const house = JSON.parse(fs.readFileSync(path.join(root, 'shop-beach-house.json'), 'utf8'));
const priced = [
  ...(cat.items || []).filter((it) => /myshopify\.com\/products\//.test(it.url || '')),
  ...(house.items || []).filter((it) => /myshopify\.com\/products\//.test(it.url || '')).map((it) => ({ ...it, house: true })),
];
const priceFails = priceProblems({ products, book, items: priced });
if (priceFails.length) {
  for (const line of priceFails) console.error(line);
  console.error(`${priceFails.length} price parity problem${priceFails.length === 1 ? '' : 's'}`);
  process.exit(1);
}
console.log(`ok: ${priced.length} shop cards match live Shopify prices`);
