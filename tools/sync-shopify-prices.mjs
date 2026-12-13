// Refresh shop-variants.json prices and availability from the public Shopify catalog,
// then set each ShoreList card price to the lowest available variant.
// Originals gain variants Shopify added (for example tee sizes S and M) and drop
// variants Shopify removed. Gear and Home keeps the reviewed offer list: prices and
// availability update, and an unreviewed size is not added.
//
//   node tools/sync-shopify-prices.mjs
import fs from 'node:fs';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..');
const STORE = 'https://shorelist.myshopify.com';
const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL', 'One size', 'Adjustable'];
const SIZE = new Set(SIZE_ORDER);

async function loadProducts() {
  const products = [];
  for (let page = 1; page <= 8; page++) {
    const response = await fetch(`${STORE}/products.json?limit=250&page=${page}`, { signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error(`products.json page ${page} returned ${response.status}`);
    const body = await response.json();
    if (!body.products?.length) break;
    products.push(...body.products);
  }
  if (!products.length) throw new Error('products.json returned no products');
  return products;
}

const handleOf = (url) => ((/\/products\/([a-z0-9-]+)/i.exec(url || '') || [])[1] || '').toLowerCase();
const optsOf = (v) => [v.option1, v.option2, v.option3].filter((x) => x != null && x !== '');

function sortValues(name, values, previous) {
  if (/size/i.test(name)) {
    return [...values].sort((a, b) => {
      const ia = SIZE_ORDER.indexOf(a);
      const ib = SIZE_ORDER.indexOf(b);
      if (ia < 0 && ib < 0) return String(a).localeCompare(String(b));
      if (ia < 0) return 1;
      if (ib < 0) return -1;
      return ia - ib;
    });
  }
  const out = (previous || []).filter((v) => values.includes(v));
  for (const v of values) if (!out.includes(v)) out.push(v);
  return out;
}

function imageFor(v, oldVars) {
  const src = v.featured_image && v.featured_image.src;
  if (src) return src;
  const opts = optsOf(v);
  const hit = oldVars.find((b) => b.image && opts.some((o, i) => !SIZE.has(o) && b.options && b.options[i] === o));
  if (hit) return hit.image;
  return (oldVars.find((b) => b.image) || {}).image || '';
}

function rebuildOptions(variants, liveProduct, previous) {
  const names = (liveProduct.options || []).map((o) => o.name);
  const options = names.map((name, idx) => {
    const values = [];
    for (const v of variants) {
      const val = v.options[idx];
      if (val && !values.includes(val)) values.push(val);
    }
    const prev = (previous || []).find((o) => o.name === name);
    return { name, values: sortValues(name, values, prev ? prev.values : []) };
  }).filter((o) => o.values.length);
  return options.length ? options : [{ name: 'Title', values: ['Default Title'] }];
}

function syncEntry(entry, product, house) {
  const old = entry.variants || [];
  const byId = new Map(product.variants.map((v) => [String(v.id), v]));
  const notes = [];
  if (house) {
    const next = [];
    for (const v of old) {
      const live = byId.get(String(v.id));
      if (!live) { notes.push(`removed ${v.id}`); continue; }
      const price = Number(live.price);
      const available = !!live.available;
      if (v.price !== price || v.available !== available) notes.push(`${v.id} $${v.price}->$${price} av ${v.available}->${available}`);
      next.push({ ...v, price, available });
    }
    entry.variants = next;
    if (entry.options) {
      const options = entry.options.map((o, idx) => ({
        name: o.name,
        values: o.values.filter((val) => entry.variants.some((v) => v.options[idx] === val)),
      })).filter((o) => o.values.length);
      if (JSON.stringify(options) !== JSON.stringify(entry.options)) notes.push('options');
      entry.options = options.length ? options : entry.options;
    }
    return notes;
  }
  const oldById = new Map(old.map((v) => [String(v.id), v]));
  const next = product.variants.map((v) => {
    const prev = oldById.get(String(v.id));
    const price = Number(v.price);
    const available = !!v.available;
    const options = optsOf(v);
    if (!prev) notes.push(`added ${v.id} $${price} ${v.title}`);
    else if (prev.price !== price || prev.available !== available) notes.push(`${v.id} $${prev.price}->$${price}`);
    return {
      id: v.id,
      title: v.title,
      options: options.length ? options : ['Default Title'],
      price,
      available,
      image: imageFor(v, old),
    };
  });
  for (const v of old) if (!byId.has(String(v.id))) notes.push(`removed ${v.id} ${v.title}`);
  entry.variants = next;
  const options = rebuildOptions(entry.variants, product, entry.options);
  if (JSON.stringify(options) !== JSON.stringify(entry.options)) notes.push('options');
  entry.options = options;
  return notes;
}

function cardPrice(entry) {
  const prices = (entry.variants || []).filter((v) => v.available).map((v) => Number(v.price));
  if (!prices.length) return null;
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  return { low, from: high - low > 0.001 };
}

function fixFacts(it) {
  if (!Array.isArray(it.facts)) return;
  for (const fact of it.facts) {
    if (!Array.isArray(fact) || typeof fact[1] !== 'string') continue;
    fact[1] = fact[1]
      .replace('S to XL are $68, 2XL is $75 and 3XL is $83.', 'S to XL are $72, 2XL is $79 and 3XL is $86.')
      .replace('3XL is $83.', '3XL is $86.');
  }
}

const products = await loadProducts();
const live = new Map(products.map((p) => [p.handle, p]));
const book = JSON.parse(fs.readFileSync(path.join(root, 'shop-variants.json'), 'utf8'));
const cat = JSON.parse(fs.readFileSync(path.join(root, 'shop-catalog.json'), 'utf8'));
const house = JSON.parse(fs.readFileSync(path.join(root, 'shop-beach-house.json'), 'utf8'));

const rows = [
  ...(cat.items || []).map((it) => ({ it, house: false })),
  ...(house.items || []).map((it) => ({ it, house: true })),
];
const changed = [];
for (const row of rows) {
  const h = handleOf(row.it.url) || String(row.it.id || '').toLowerCase();
  const product = live.get(h);
  if (!product || !book[h]) continue;
  const notes = syncEntry(book[h], product, row.house);
  const card = cardPrice(book[h]);
  if (!card) { console.error(h + ': no available variant after sync'); process.exit(1); }
  const priceNotes = [];
  if (Number(row.it.price) !== card.low) {
    priceNotes.push(`card $${row.it.price}->$${card.low}`);
    row.it.price = card.low;
  }
  if (card.from) row.it.from = true;
  else if (row.it.from) { delete row.it.from; priceNotes.push('from cleared'); }
  if (row.it.variantCount != null && row.it.variantCount !== book[h].variants.length) {
    row.it.variantCount = book[h].variants.length;
    priceNotes.push('variantCount');
  }
  if (!row.house) fixFacts(row.it);
  if (notes.length || priceNotes.length) changed.push(`${h}: ${[...priceNotes, ...notes].join('; ')}`);
}

fs.writeFileSync(path.join(root, 'shop-variants.json'), JSON.stringify(book) + '\n');
fs.writeFileSync(path.join(root, 'shop-catalog.json'), JSON.stringify(cat, null, 1) + '\n');
fs.writeFileSync(path.join(root, 'shop-beach-house.json'), JSON.stringify(house, null, 1) + '\n');
console.log(`synced ${changed.length} products from ${products.length} live Shopify products`);
for (const line of changed) console.log(line);
