// Product pages must exist on shorelist.net, canonicalize here, and match the catalog price.
import fs from 'node:fs';
import vm from 'node:vm';

const cat = JSON.parse(fs.readFileSync('shop-catalog.json', 'utf8'));
const houseBook = JSON.parse(fs.readFileSync('shop-beach-house.json', 'utf8'));
const variantBook = JSON.parse(fs.readFileSync('shop-variants.json', 'utf8'));
const handleOf = (url) => {
  const m = /\/products\/([a-z0-9-]+)/i.exec(String(url || ''));
  return m ? m[1].toLowerCase() : '';
};
const items = (cat.items || []).filter((i) => i && (i.store === 'shopify' || /myshopify\.com\/products\//.test(i.url || '')) && handleOf(i.url));
// Beach House supplier decor gets the same product pages, bag picker and checkout link.
const house = (houseBook.items || []).filter((i) => i && handleOf(i.url)).map((i) => ({ ...i, house: true }));
items.push(...house);
const sm = fs.readFileSync('sitemap.xml', 'utf8');
const fails = [];
const bad = (m) => fails.push(m);
if (!items.length) bad('no shopify products in catalog');
for (const i of items) {
  const handle = handleOf(i.url);
  const rows = variantBook[handle]?.variants ?? [];
  const prices = rows
    .filter((variant) => variant.available)
    .map((variant) => variant.price);
  const lowest = Math.min(...prices);
  if (prices.length && lowest !== Number(i.price)) {
    bad(`${handle}: lowest available picker price ${lowest} != catalog ${i.price}`);
  }
  const file = `shop/products/${handle}.html`;
  if (!fs.existsSync(file)) { bad(`missing ${file}`); continue; }
  const h = fs.readFileSync(file, 'utf8');
  const canon = `https://shorelist.net/shop/products/${handle}`;
  if (!h.includes(`<link rel="canonical" href="${canon}"/>`)) bad(`${handle}: canonical is not ${canon}`);
  if (/rel="canonical" href="https:\/\/shorelist\.myshopify\.com/.test(h)) bad(`${handle}: canonical points at Shopify`);
  if (!sm.includes(`<loc>${canon}</loc>`)) bad(`${handle}: missing from sitemap`);
  const cta = h.match(/<a class="nav-book[^"]*" href="([^"]+)"[^>]*>([^<]+)<\/a>/);
  if (!h.includes(`data-slbag-pick data-handle="${handle}"`)) bad(`${handle}: no on-site color and size picker`);
  if (!h.includes('<script src="/shop-cart.js" defer></script>')) bad(`${handle}: the bag script is not loaded`);
  const destination = cta && URL.parse(cta[1].replaceAll('&amp;', '&'));
  const one = rows.length === 1 ? rows[0] : null;
  if (destination?.origin !== 'https://shorelist.myshopify.com' ||
      destination.searchParams.get('utm_content') !== handle) {
    bad(`${handle}: purchase link does not reach the ShoreList Shop with this product's campaign tag`);
  } else if (one?.available === true && /^\d+$/.test(String(one.id))) {
    if (destination.pathname !== `/cart/${one.id}:1` || cta[2] !== 'Add to cart') {
      bad(`${handle}: single available variant does not have its exact cart link`);
    }
  } else if (i.house) {
    // Gear and Home may offer fewer variants than the Shopify listing, so no link may reach the Shopify product page:
    // the button adds the first offered variant and every other link is one offered variant's cart line.
    const offered = rows.filter((variant) => variant.available === true && /^\d+$/.test(String(variant.id)));
    if (!offered.length) bad(`${handle}: no offered variant to link`);
    else if (destination.pathname !== `/cart/${offered[0].id}:1` || cta[2].replaceAll('&quot;', '"').replaceAll('&amp;', '&') !== `Add to cart: ${offered[0].title}`) {
      bad(`${handle}: button does not add the first offered variant`);
    }
    const ids = new Set(offered.map((variant) => String(variant.id)));
    for (const m of h.matchAll(/href="https:\/\/shorelist\.myshopify\.com(\/[^"?]*)/g)) {
      const c = /^\/cart\/(\d+):1$/.exec(m[1]);
      if (!c || !ids.has(c[1])) bad(`${handle}: links to ${m[1]} on Shopify, which is not an offered variant's cart line`);
    }
    if (offered.length > 1 && !offered.every((variant) => h.includes(`/cart/${variant.id}:1?`))) bad(`${handle}: an offered variant has no cart link without JavaScript`);
  } else if (destination.pathname !== `/products/${handle}` || cta[2] !== 'Choose color and size') {
    bad(`${handle}: shoppers must choose their variant before checkout`);
  }
  // A single option with one value of "Default Title" (or an option named Title) is Shopify's placeholder, never shown.
  if (/<b>Title<\/b>|Default Title/.test(h)) bad(`${handle}: shows Shopify's Default Title placeholder`);
  for (const m of h.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
    try { new vm.Script(m[1]); } catch (e) { bad(`${handle}: inline script does not parse: ${e.message}`); }
  }
  const ld = [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const product = ld.find((j) => j['@type'] === 'Product');
  if (!product) bad(`${handle}: no Product JSON-LD`);
  else {
    const got = product.offers && (product.offers.price ?? product.offers.lowPrice);
    if (String(got) !== String(i.price)) bad(`${handle}: JSON-LD price ${got} != catalog ${i.price}`);
    if (product.url !== canon) bad(`${handle}: JSON-LD url is not the ShoreList page`);
  }
}
if (/<loc>https:\/\/shorelist\.myshopify\.com/.test(sm)) bad('sitemap lists a Shopify product URL');
// A size range or list anywhere we describe a product (catalog facts, ingest plan, SEO text, its own page, and every
// product card on any page) must match the sizes Shopify lists for it in shop-variants.json ("listed", not "in stock":
// a size that is briefly sold out is still offered), and no copy may call a listed size unavailable.
const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'];
const SIZE = '(?:XS|S|M|L|XL|[2-5]XL|small|medium|large)';
const WORD = { SMALL: 'S', MEDIUM: 'M', LARGE: 'L' };
const norm = (z) => WORD[z.toUpperCase()] ?? z.toUpperCase();
const LEAD = '(?:sizing:?|sizes?(?:\\s+(?:run|range))?:?|offered in|available in|comes? in)';
// A range or list followed by a price or fit note ("Sizes 2XL and 3XL cost more", "Sizes S and M run small") is a subset, not the full claim.
const END = '(?!\\s+(?:are|is|costs?|adds?|runs?|carr(?:y|ies)|ha(?:s|ve)|fits?|ships?)\\b(?!:))';
const rangeRe = new RegExp(`\\b${LEAD}\\s+(${SIZE})\\s*(?:to|through|–|-)\\s*(${SIZE})\\b${END}`, 'gi');
const listRe = new RegExp(`\\b${LEAD}\\s+(${SIZE}(?:(?:,\\s*|,?\\s+(?:and|or)\\s+)${SIZE})+)\\b${END}`, 'gi');
const notOfferedRe = /\b(?:not (?:yet )?(?:offered|available)|unavailable|aren['’]t (?:offered|available)|sold out|coming soon)\b/i;
const codeRe = /(?<![\w'’&#])(?:XS|S|M|L|XL|[2-5]XL)(?![\w'’])/g; // capital codes only (our copy writes sizes in capitals), never the s in "Mercer's"
const wordRe = /\b(?:small|medium|large)\b/gi;
// Meta, og and alt values are read before tags are stripped, so the page head is checked too.
const plain = (html) => String(html).replace(/<(?:meta|img)\b[^>]*?\s(?:content|alt)="([^"]*)"[^>]*>/gi, '. $1. ').replace(/<[^>]+>/g, '. ')
  .replace(/&ndash;|&#8211;|&mdash;|&#8212;/g, '–').replace(/&nbsp;|&#160;/g, ' ')
  .replace(/&#39;|&rsquo;|&#8217;/g, "'").replace(/&amp;/g, '&');
const sizesFor = (handle) => SIZE_ORDER.filter((z) => (variantBook[handle]?.variants ?? []).some((v) => (v.options ?? []).includes(z)));
const checkSizes = (handle, where, raw, sizes) => {
  if (!sizes.length) return;
  const s = plain(raw);
  const span = `${sizes[0]} to ${sizes[sizes.length - 1]}`;
  for (const m of s.matchAll(rangeRe)) {
    const [lo, hi] = [norm(m[1]), norm(m[2])];
    if (lo !== sizes[0] || hi !== sizes[sizes.length - 1]) bad(`${handle}: ${where} says sizes ${lo} to ${hi}, Shopify lists ${span}`);
  }
  for (const m of s.matchAll(listRe)) {
    const listed = m[1].split(/,\s*|,?\s+(?:and|or)\s+/).map(norm);
    if (listed.join() !== sizes.join()) bad(`${handle}: ${where} lists sizes ${listed.join(', ')}, Shopify lists ${sizes.join(', ')}`);
  }
  for (const sentence of s.split(/(?<=[.!?;)])\s+/)) {
    if (!notOfferedRe.test(sentence)) continue;
    // Ranges and lists were checked above; only sizes named outside them can be the ones called unavailable.
    const rest = sentence.replace(rangeRe, ' ').replace(listRe, ' ');
    const codes = rest.match(codeRe) ?? [];
    const words = rest.match(wordRe) ?? [];
    // Plain words (small, medium, large) count as sizes only beside another size, so "a small shell" is not one.
    const named = codes.concat(codes.length + words.length > 1 ? words : []).map(norm);
    if (named.some((z) => sizes.includes(z))) bad(`${handle}: ${where} calls a size unavailable that Shopify lists`);
  }
};
// Any link to a product, ours or Shopify's; a card is the link's whole list item when it sits in one, since some
// cards put the size text after the link ("...T-Shirt</a>, $42. Size: S, M ...").
const PRODUCT_LINK = /<a\b[^>]*\shref=["'](?:https:\/\/(?:www\.)?shorelist\.net\/shop|https:\/\/shorelist\.myshopify\.com)?\/(?:shop\/)?products\/([a-z0-9-]+)(?:[?#][^"']*)?["'][\s\S]*?<\/a>/g;
const seoBook = JSON.parse(fs.readFileSync('tools/shop-seo.json', 'utf8')).products ?? {};
const ingestPlan = JSON.parse(fs.readFileSync('tools/shopify-ingest-plan.json', 'utf8'));
const planRows = [];
const walkPlan = (v) => {
  if (Array.isArray(v)) v.forEach(walkPlan);
  else if (v && typeof v === 'object') { if (v.handle && (v.facts || v.meta)) planRows.push(v); Object.values(v).forEach(walkPlan); }
};
walkPlan(ingestPlan);
for (const i of items) {
  const handle = handleOf(i.url);
  const sizes = sizesFor(handle);
  for (const [, text] of i.facts ?? []) checkSizes(handle, 'catalog facts', text, sizes);
  checkSizes(handle, 'catalog meta', i.meta ?? '', sizes);
  if (seoBook[handle]) checkSizes(handle, 'shop-seo.json', `${seoBook[handle].seoTitle ?? ''}. ${seoBook[handle].seoDescription ?? ''}`, sizes);
  const page = `shop/products/${handle}.html`;
  // Other products' cards (Pairs with, Complete the set) are checked below against their own sizes.
  if (fs.existsSync(page)) checkSizes(handle, 'product page', fs.readFileSync(page, 'utf8').replace(/<ul class="pp-rel">[\s\S]*?<\/ul>/g, '').replace(PRODUCT_LINK, ''), sizes);
}
for (const row of planRows) {
  const sizes = sizesFor(row.handle);
  checkSizes(row.handle, 'shopify-ingest-plan.json', row.meta ?? '', sizes);
  for (const f of row.facts ?? []) checkSizes(row.handle, 'shopify-ingest-plan.json', Array.isArray(f) ? f[1] : f, sizes);
}
const htmlFiles = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
  if (d.name.startsWith('.') || d.name === 'node_modules') return [];
  const p = dir === '.' ? d.name : `${dir}/${d.name}`;
  return d.isDirectory() ? htmlFiles(p) : p.endsWith('.html') ? [p] : [];
});
for (const f of htmlFiles('.')) {
  const html = fs.readFileSync(f, 'utf8');
  for (const m of html.matchAll(PRODUCT_LINK)) {
    const li = Math.max(html.lastIndexOf('<li>', m.index), html.lastIndexOf('<li ', m.index)); // not <link>
    const liEnd = html.indexOf('</li>', m.index);
    const inLi = li >= 0 && liEnd >= 0 && html.lastIndexOf('</li>', m.index) < li;
    checkSizes(m[1], `card on ${f}`, inLi ? html.slice(li, liEnd) : m[0], sizesFor(m[1]));
  }
}
// One-tap gift set: every piece of a full set with colors and sizes gets the button, and its data matches shop-sets.json.
const setsFile = JSON.parse(fs.readFileSync('shop-sets.json', 'utf8'));
const unesc = (t) => t.replaceAll('&quot;', '"').replaceAll('&#39;', "'").replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
let setButtons = 0;
for (const set of setsFile.sets.filter((x) => !x.pair)) {
  const inCat = set.handles.every((h) => items.some((x) => handleOf(x.url) === h));
  const ready = inCat && set.handles.every((h) => variantBook[h]?.variants?.length);
  for (const h of set.handles) {
    const file = `shop/products/${h}.html`;
    if (!fs.existsSync(file)) continue;
    const page = fs.readFileSync(file, 'utf8');
    if (sets_primary(h) !== set) continue;
    const m = page.match(/data-slbag-set="([^"]+)"/);
    if (!ready) { if (m) bad(`${h}: set button shown for ${set.name}, which is not complete`); continue; }
    if (!m) { bad(`${h}: no Add the set to bag button for ${set.name}`); continue; }
    if (!new RegExp('data-slbag-set="[^"]+" hidden>').test(page)) bad(`${h}: set button is not hidden until the bag script runs`);
    let d; try { d = JSON.parse(unesc(m[1])); } catch { bad(`${h}: set button data is not valid JSON`); continue; }
    if (d.name !== set.name) bad(`${h}: set button names ${d.name}, expected ${set.name}`);
    if (Number(d.pct) !== Number(set.percent || setsFile.percent || 10)) bad(`${h}: set button percent ${d.pct} != ${set.percent || setsFile.percent}`);
    if (!Array.isArray(d.items) || d.items.length !== set.handles.length) bad(`${h}: set button has ${d.items?.length} pieces, set has ${set.handles.length}`);
    else if (d.items.some((x, k) => x.h !== set.handles[k] || !x.n)) bad(`${h}: set button pieces do not match ${set.name}`);
    setButtons++;
  }
}
function sets_primary(h) { return setsFile.sets.find((x) => !x.pair && x.handles.includes(h)); }
if (!setButtons) bad('no product page has an Add the set to bag button');
for (const f of fs.readdirSync('shop/products').filter((x) => x.endsWith('.html'))) {
  const h = f.replace(/\.html$/, '');
  if (!sets_primary(h) && fs.readFileSync(`shop/products/${f}`, 'utf8').includes('data-slbag-set=')) bad(`${h}: set button on a page outside any set`);
}
// Mobile buy bar: a real button that keeps shoppers on ShoreList (no off-site jump while the picker exists or loads).
{
  const js = fs.readFileSync('shop-cart.js', 'utf8');
  const at = js.indexOf('/* Mobile product pages: a fixed buy bar');
  const blk = at < 0 ? '' : js.slice(at);
  if (!blk) bad('shop-cart.js: mobile buy bar block is missing');
  else {
    if (!/createElement\('button'\)/.test(blk) || !/\.type = 'button'/.test(blk)) bad('buy bar is not a type=button element');
    if (/location\.(assign|href\s*=|replace)/.test(blk)) bad('buy bar navigates away from ShoreList');
    if (!/\[data-slbag-pick\]/.test(blk)) bad('buy bar does not wait for the on-page picker');
  }
  const css = fs.readFileSync('shop-product.css', 'utf8');
  if (!/\.pp-buybar:focus-visible\{[^}]*!important/.test(css)) bad('buy bar focus ring can be overridden by tokens.css');
  for (const h of items.map((x) => handleOf(x.url))) {
    const f = `shop/products/${h}.html`;
    if (!fs.existsSync(f)) continue;
    const page = fs.readFileSync(f, 'utf8');
    const at2 = page.indexOf('class="nav-book buy"');
    if (at2 < 0) continue;
    const pick = page.lastIndexOf('data-slbag-pick', at2);
    // Inside means the picker's div is still open at the link: count div opens and closes between them.
    let depth = pick < 0 ? 0 : 1;
    if (pick >= 0) for (const t of page.slice(pick, at2).match(/<\/?div\b/g) || []) { depth += t === '<div' ? 1 : -1; if (depth < 1) break; }
    if (depth < 1) bad(`${h}: buy link sits outside the on-page picker`);
  }
}
if (fails.length) {
  console.error(fails.join('\n'));
  process.exit(1);
}
console.log(`ok: ${items.length} product pages on shorelist.net (${house.length} Beach House), ${setButtons} set buttons`);
