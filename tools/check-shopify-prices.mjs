// Fail when a stored or shown variant price differs from live Shopify.
// Source: https://shorelist.myshopify.com/products.json
// Run: node tools/check-shopify-prices.mjs
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const STORE = 'https://shorelist.myshopify.com';
const fails = [];
const bad = (m) => fails.push(m);
const money = (n) => (Math.round(Number(n) * 100) % 100 === 0 ? Number(n).toFixed(0) : Number(n).toFixed(2));

const response = await fetch(`${STORE}/products.json?limit=250`, {
  headers: { 'User-Agent': 'ShoreList-price-check' },
  signal: AbortSignal.timeout(30000),
});
if (!response.ok) {
  console.error('Shopify products.json returned ' + response.status);
  process.exit(1);
}
const live = await response.json();
const byHandle = new Map((live.products || []).map((p) => [p.handle, p]));
const variants = JSON.parse(fs.readFileSync(path.join(root, 'shop-variants.json'), 'utf8'));

function liveRange(product) {
  const prices = product.variants.filter((v) => v.available).map((v) => Number(v.price));
  const use = prices.length ? prices : product.variants.map((v) => Number(v.price));
  return { min: Math.min(...use), max: Math.max(...use) };
}
function labelOf(range) {
  return (range.max - range.min > 0.001 ? 'From $' : '$') + money(range.min);
}

let compared = 0;
for (const [handle, local] of Object.entries(variants)) {
  const product = byHandle.get(handle);
  if (!product) {
    bad(handle + ': in shop-variants.json but missing from Shopify products.json');
    continue;
  }
  const liveById = new Map(product.variants.map((v) => [String(v.id), v]));
  for (const v of local.variants || []) {
    const row = liveById.get(String(v.id));
    if (!row) continue;
    compared++;
    if (Number(v.price) !== Number(row.price)) {
      bad(handle + ' variant ' + v.id + ': site $' + v.price + ', Shopify $' + row.price);
    }
  }
  const file = path.join(root, 'shop', 'products', handle + '.html');
  if (!fs.existsSync(file)) continue;
  const html = fs.readFileSync(file, 'utf8');
  const shown = html.match(/<p class="pp-price" id="ppPrice">([^<]+)<\/p>/);
  const range = liveRange(product);
  if (shown && shown[1] !== labelOf(range)) {
    bad(handle + ' page price ' + shown[1] + ' does not match Shopify ' + labelOf(range));
  }
}

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    if (name === 'node_modules' || name === '.git' || name === 'tools') continue;
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) walk(full, out);
    else if (name.endsWith('.html')) out.push(full);
  }
  return out;
}
for (const file of walk(root)) {
  const html = fs.readFileSync(file, 'utf8');
  for (const anchor of html.matchAll(/<a\b[^>]*href="[^"]*\/shop\/products\/([a-z0-9-]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
    const product = byHandle.get(anchor[1]);
    const shown = anchor[2].match(/<span class="(?:gg-price|price)">([^<]+)<\/span>/);
    if (!product || !shown) continue;
    const want = labelOf(liveRange(product));
    if (shown[1] !== want) bad(path.relative(root, file) + ' card ' + anchor[1] + ' shows ' + shown[1] + ', Shopify ' + want);
  }
}

const sets = JSON.parse(fs.readFileSync(path.join(root, 'shop-sets.json'), 'utf8'));
const cat = JSON.parse(fs.readFileSync(path.join(root, 'shop-catalog.json'), 'utf8'));
const house = JSON.parse(fs.readFileSync(path.join(root, 'shop-beach-house.json'), 'utf8'));
const byItem = new Map([...(cat.items || []), ...(house.items || [])].map((i) => [i.id, i]));
for (const set of sets.sets || []) {
  const parts = set.handles.map((id) => byHandle.get(id));
  if (parts.some((p) => !p)) {
    bad(set.name + ': a set piece is missing from Shopify');
    continue;
  }
  const sum = parts.reduce((a, p) => a + liveRange(p).min, 0);
  const pct = set.percent != null ? set.percent : (sets.percent || 0);
  const off = sum * (100 - pct) / 100;
  const sentence = `$${money(off)} instead of $${money(sum)}`;
  for (const id of set.handles) {
    const file = path.join(root, 'shop', 'products', id + '.html');
    if (!fs.existsSync(file)) continue;
    const html = fs.readFileSync(file, 'utf8');
    if (html.includes('id="set"') && !html.includes(sentence)) {
      bad(id + ' set block does not show ' + sentence);
    }
  }
}

if (fails.length) {
  console.error(fails.join('\n'));
  console.error(fails.length + ' price mismatch' + (fails.length === 1 ? '' : 'es'));
  process.exit(1);
}
console.log('ok: ' + compared + ' variant prices match live Shopify');
