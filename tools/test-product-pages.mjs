// Product pages must exist on shorelist.net, canonicalize here, and match the catalog price.
import fs from 'node:fs';
import vm from 'node:vm';
import { tidySizes } from './tidy-sizes.mjs';
import { fitLine } from './fit-line.mjs';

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
  // Search results show this line: sizes read like the picker (S to 3XL), never lowercase codes or a repeated capacity.
  // og:description and the Product JSON-LD description carry the same line.
  const desc = (h.match(/<meta name="description" content="([^"]*)"/) || [])[1] ?? '';
  const descText = desc.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  if (tidySizes(descText) !== descText) bad(`${handle}: page description has sizes in lowercase or repeats the capacity as a size`);
  if (!h.includes(`<meta property="og:description" content="${desc}"/>`)) bad(`${handle}: og:description differs from the page description`);
  const pld = [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => { try { return JSON.parse(m[1]); } catch { return null; } }).find((x) => x && x['@type'] === 'Product');
  if (!pld) bad(`${handle}: no Product JSON-LD`);
  else if (pld.description !== descText) bad(`${handle}: Product JSON-LD description differs from the page description`);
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
  // "Free US shipping" sits right under the price only when every available option is $75 or more, the free shipping minimum.
  const floor = prices.length ? lowest : Number(i.price);
  const freeLine = /<p class="pp-price" id="ppPrice">[^<]*<\/p>\n<p class="pp-free">Free US shipping<\/p>\n/.test(h);
  // Digital items ship nothing, so they never carry the line.
  if (floor >= 75 && !i.digital && !freeLine) bad(`${handle}: every option is $75 or more but "Free US shipping" is not under the price`);
  if ((floor < 75 || i.digital) && h.includes('class="pp-free"')) bad(`${handle}: says "Free US shipping" under the price but ${i.digital ? 'it is a digital item' : 'an option costs under $75'}`);
  for (const m of h.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
    try { new vm.Script(m[1]); } catch (e) { bad(`${handle}: inline script does not parse: ${e.message}`); }
  }
  const ld = [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const product = ld.find((j) => j['@type'] === 'Product');
  if (!product) bad(`${handle}: no Product JSON-LD`);
  else {
    const got = product.offers && (product.offers.price ?? product.offers.lowPrice);
    if (String(got) !== String(i.price)) bad(`${handle}: JSON-LD price ${got} != catalog ${i.price}`);
    if (product.offers && product.offers['@type'] === 'AggregateOffer') {
      if (product.offers.highPrice == null || !Number.isFinite(Number(product.offers.highPrice))) bad(`${handle}: AggregateOffer missing highPrice`);
      else if (Number(product.offers.highPrice) < Number(product.offers.lowPrice)) bad(`${handle}: AggregateOffer highPrice is below lowPrice`);
    }
    if (product.url !== canon) bad(`${handle}: JSON-LD url is not the ShoreList page`);
  }
}
if (/<loc>https:\/\/shorelist\.myshopify\.com/.test(sm)) bad('sitemap lists a Shopify product URL');
// Sizes listed without JavaScript use one inch mark, as the facts list does (11 x 14 in), never Shopify's mix of " and ″.
for (const f of fs.readdirSync('shop/products').filter((n) => n.endsWith('.html'))) {
  const opts = fs.readFileSync(`shop/products/${f}`, 'utf8').match(/<div class="tp-opts">[\s\S]*?<\/div>/);
  if (opts && /\d\s*(?:&quot;|"|″|”|''|’)/.test(opts[0])) bad(`${f}: option sizes use inch mark characters instead of "in"`);
  if (opts && /\d\s*(?:&quot;|"|″|”|''|’)?\s*×/.test(opts[0])) bad(`${f}: option sizes use × instead of x`);
}
// The size label helper itself, on the shapes Shopify sends.
{
  const src = fs.readFileSync('tools/build-product-pages.mjs', 'utf8');
  const m = src.match(/const inchSize = (\(v\) => \{[\s\S]*?\n\});/);
  if (!m) bad('build-product-pages.mjs: inchSize helper not found');
  else {
    const inchSize = vm.runInNewContext(m[1]);
    const cases = [['11" x 14"', '11 x 14 in'], ['12″ x 16″', '12 x 16 in'], ['16" × 16"', '16 x 16 in'], ['8.5 x 11 in', '8.5 x 11 in'], ['24x36', '24 x 36 in'], ['15” x 16”', '15 x 16 in'], ["16\" × 16''", '16 x 16 in'], ['M', 'M'], ['20oz', '20oz'], ['Black', 'Black'], ['11" x 14" Black', '11" x 14" Black']];
    for (const [input, want] of cases) if (inchSize(input) !== want) bad(`inchSize(${JSON.stringify(input)}) gave ${JSON.stringify(inchSize(input))}, want ${JSON.stringify(want)}`);
  }
}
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
// Mobile buy bar, run for real on a stub page: it must never leave ShoreList while the on-page picker exists or loads.
{
  const js = fs.readFileSync('shop-cart.js', 'utf8');
  const at = js.indexOf('/* Mobile product pages: a fixed buy bar');
  if (at < 0) bad('shop-cart.js: mobile buy bar block is missing');
  else {
    const src = js.slice(at);
    const css = fs.readFileSync('shop-product.css', 'utf8');
    if (!/\.pp-buybar:focus-visible\{[^}]*!important/.test(css)) bad('buy bar focus ring can be overridden by tokens.css');
    if (!/html\.pp-barup\{scroll-padding-bottom:/.test(css)) bad('focused content can hide under the buy bar (no scroll padding)');
    if (!/\.pp-nudge \.slbag-opt[^{]*\{[^}]*box-shadow/.test(css)) bad('buy bar option highlight style is missing');
    if (!/\.pp-buybar:not\(\[hidden\]\)\{[^}]*view-transition-name:pp-buybar/.test(css)) bad('buy bar is captured in the page transition (no view-transition-name of its own)');
    if (!/data-soldout/.test(js.slice(0, at))) bad('the picker does not mark a sold out button for the buy bar');
    const run = (opt = {}) => {
      const log = [];
      const listen = {};
      const on = (who) => (t, f, o) => { const k = who + ':' + t + (o === true || (o && o.capture) ? ':capture' : ''); (listen[k] = listen[k] || []).push(f); };
      const fire = (k, e = {}) => (listen[k] || []).forEach((f) => f(e));
      const timers = [];
      const el = (name, o = {}) => Object.assign({ name, isConnected: true, disabled: false, textContent: '', attrs: {}, bottom: 500,
        parentNode: null, nextSibling: null, kids: {}, groups: [], up: {},
        getBoundingClientRect() { return { bottom: this.bottom }; },
        click() { log.push('click:' + name); }, focus() { log.push('focus:' + name); doc.activeElement = this; },
        scrollIntoView(o) { log.push('scroll:' + name); log.push('motion:' + (o && o.behavior)); },
        setAttribute(k, v) { this.attrs[k] = v; }, hasAttribute(k) { return k in this.attrs; }, removeAttribute(k) { delete this.attrs[k]; },
        addEventListener: on(name), removeEventListener() {},
        closest(sel) { return this.up[sel] || null; },
        querySelector(sel) { return this.kids[sel] || null; }, querySelectorAll(sel) { return sel === '[role="group"]' ? this.groups : []; },
        classList: { add(c) { log.push('class+' + c + ':' + name); }, remove() {}, toggle(c, v) { log.push(`toggle:${c}:${v}`); } } }, o);
      const buy = el('buy'), after = el('after');
      buy.nextSibling = after;
      buy.parentNode = el('grid', { insertBefore(n, ref) { log.push('insert:' + n.className + (ref === after ? ':after-buy' : ':elsewhere')); } });
      const cta = el('cta', { textContent: 'Add to cart', bottom: opt.ctaBottom ?? -100,
        up: { '.pp-buy': buy } });
      const grp = el('group'), optS = el('opt-S', { up: { '[role="group"]': grp } });
      grp.kids = { '.slbag-opt:not([disabled])': optS };
      // preset: a second option group (like a towel size) that starts on a pre-chosen value.
      const pre = el('preset'), optA = el('opt-Bath', { up: { '[role="group"]': pre } }), optB = el('opt-Hand', { up: { '[role="group"]': pre } });
      pre.kids = { '.slbag-opt[aria-pressed="true"]': optA, '.slbag-opt:not([disabled])': optB }; // the pressed one must win
      pre.querySelectorAll = (sel) => sel === '.slbag-opt:not([disabled])' ? (opt.presetOneLeft ? [optA] : [optA, optB]) : [];
      const go = el('go', { disabled: opt.go === 'disabled' || opt.go === 'soldout', textContent: opt.go === 'soldout' ? 'Sold out' : (opt.go === 'disabled' ? 'Choose a size' : 'Add to bag · $48'), bottom: opt.goBottom ?? -100 });
      if (opt.go === 'soldout') go.attrs['data-soldout'] = '1';
      const pkEl = el('picker', { kids: { '.slbag-go[data-add]': go, '.slbag-opt:not([disabled])': optS }, groups: opt.preset ? [pre] : [grp] });
      let pk = opt.go ? pkEl : null;
      let bar = null;
      const doc = { activeElement: null,
        querySelector(sel) { return { '.pp-buy a.nav-book.buy': cta, '.ev-nav': el('nav', { bottom: 64 }), '.pp-buy .slbag-inl': pk }[sel] || null; },
        getElementById(id) { return id === 'ppPrice' ? { textContent: '$48' } : null; },
        createElement() { bar = el('bar', { hidden: false }); return bar; },
        addEventListener: on('doc'), body: { appendChild(n) { log.push('append:' + n.className); } },
        documentElement: { classList: { toggle(c, v) { log.push(`toggle:${c}:${v}`); } } } };
      const win = { matchMedia: (q) => ({ matches: /max-width/.test(q) ? !opt.desktop : /reduced-motion/.test(q) ? !!opt.still : false, addEventListener: on('mq') }), addEventListener: on('win'),
        location: { assign() { log.push('LEFT SITE'); }, set href(v) { log.push('LEFT SITE'); } }, open() { log.push('LEFT SITE'); } };
      vm.runInNewContext(src, { document: doc, window: win, location: win.location, requestAnimationFrame: (f) => f(),
        setTimeout: (f) => { timers.push(f); log.push('timer:' + timers.length); return timers.length; }, clearTimeout: (n) => log.push('cleared:' + n) });
      return { log, bar, go, cta, doc, fire, timers, optB, mount() { pk = pkEl; }, tap() { fire('bar:click'); } };
    };
    const off = (r) => r.log.includes('LEFT SITE') || r.log.includes('click:cta');
    // Picker still loading (or never loads): the buy area's own links are the way in, so the bar waits.
    let r = run();
    if (!r.bar.hidden) bad('buy bar shows before the picker has loaded');
    if (!r.log.includes('insert:pp-buybar:after-buy')) bad('buy bar is not placed right after the buy area');
    r.tap();
    if (off(r)) bad('buy bar leaves ShoreList while the picker loads');
    // The picker mounts: the bar follows it without a scroll.
    r.mount(); r.fire('doc:slbagvariant');
    if (r.bar.hidden || r.bar.textContent !== 'Add to bag · $48') bad(`buy bar does not show when the picker mounts ("${r.bar.textContent}")`);
    if (!r.log.includes('toggle:pp-barup:true')) bad('buy bar does not reserve scroll padding while shown');
    // Ready to add.
    r = run({ go: 'ready' }); r.tap();
    if (off(r) || !r.log.includes('click:go')) bad('buy bar does not add the chosen size to the bag');
    // A size still to choose.
    r = run({ go: 'disabled' });
    if (r.bar.textContent !== 'Choose a size · $48') bad(`buy bar choose label is "${r.bar.textContent}"`);
    r.tap();
    if (off(r) || !r.log.includes('scroll:group') || !r.log.includes('focus:opt-S') || !r.log.includes('class+pp-nudge:group')) bad('buy bar does not lead to the size to choose');
    if (!r.log.includes('motion:smooth')) bad('buy bar does not glide to the picker');
    // A second tap restarts the cue instead of leaving an old timer to cut it short.
    r.tap();
    if (!r.log.includes('cleared:1')) bad('buy bar leaves an old cue timer running');
    r.timers[r.timers.length - 1]();
    // Reduced motion: jump, do not glide.
    r = run({ go: 'disabled', still: true }); r.tap();
    if (!r.log.includes('motion:auto') || r.log.includes('motion:smooth')) bad('buy bar glides with reduced motion on');
    // A pre-chosen option the shopper has not seen: the bar shows the choice instead of adding it.
    r = run({ go: 'ready', preset: true });
    if (r.bar.textContent !== 'View options · $48') bad(`buy bar label with an unseen pre-chosen option is "${r.bar.textContent}"`);
    r.tap();
    if (r.log.includes('click:go') || !r.log.includes('scroll:preset') || !r.log.includes('focus:opt-Bath') || !r.log.includes('class+pp-nudge-seen:preset')) bad('buy bar adds a pre-chosen option the shopper never saw');
    // A choice with only one open option is no choice: add straight away.
    r = run({ go: 'ready', preset: true, presetOneLeft: true });
    if (r.bar.textContent !== 'Add to bag · $48') bad(`buy bar counts a sold out option as a choice ("${r.bar.textContent}")`);
    r = run({ go: 'ready', preset: true });
    // Once the shopper has touched the picker, the bar adds what they chose.
    // The picker re-renders on a choice, so the tap must be seen in the capture phase.
    r.fire('doc:click:capture', { target: { closest: (sel) => (sel === '.pp-buy .slbag-inl .slbag-opt' ? r.optB : null) } }); r.fire('doc:click');
    if (r.bar.textContent !== 'Add to bag · $48') bad(`buy bar label after a choice is "${r.bar.textContent}"`);
    r.tap();
    if (!r.log.includes('click:go')) bad('buy bar does not add after the shopper chose an option');
    // A quick second tap, before the choice has scrolled into view, still does not add it.
    r = run({ go: 'ready', preset: true }); r.tap(); r.tap();
    if (r.log.includes('click:go')) bad('a quick double tap adds a pre-chosen option before it is on screen');
    // Once the choice and buy button were on screen, the bar adds it instead of looping back.
    r.go.bottom = 300; r.fire('win:scroll'); r.go.bottom = -100; r.fire('win:scroll');
    if (r.bar.hidden || r.bar.textContent !== 'Add to bag · $48') bad(`buy bar keeps saying "${r.bar.textContent}" after showing the choice`);
    if (r.bar.attrs['aria-label'] !== 'Add to bag, $48') bad(`buy bar spoken name is "${r.bar.attrs['aria-label']}"`);
    r.tap();
    if (!r.log.includes('click:go')) bad('buy bar loops back to the picker after showing the pre-chosen option');
    // Hiding while focused on an unseen choice hands focus to that choice, not another option.
    r = run({ go: 'ready', preset: true }); r.doc.activeElement = r.bar; r.go.bottom = 300; r.fire('win:scroll');
    if (!r.log.includes('focus:opt-Bath') || r.log.includes('focus:go')) bad('buy bar hands focus to the wrong option when it hides');
    // Visibility rules.
    r = run({ go: 'soldout' });
    if (!r.bar.hidden) bad('buy bar shows on a sold out product');
    if (r.bar.textContent !== 'Sold out') bad(`sold out label is "${r.bar.textContent}"`);
    if (!run({ go: 'ready', goBottom: 300 }).bar.hidden) bad('buy bar shows while the Add to bag button is on screen');
    if (run({ go: 'ready', goBottom: 40 }).bar.hidden) bad('buy bar hides while the Add to bag button is under the header');
    if (!run({ go: 'ready', desktop: true }).bar.hidden) bad('buy bar shows on desktop widths');
    // Scrolling back up hides the bar; keyboard focus moves to the real button instead of the page.
    r = run({ go: 'ready' }); r.doc.activeElement = r.bar; r.go.bottom = 300; r.fire('win:scroll');
    if (!r.bar.hidden) bad('buy bar does not hide when scrolled back to the buy button');
    if (!r.log.includes('focus:go')) bad('buy bar drops keyboard focus when it hides');
    if (!r.log.includes('toggle:pp-barup:false')) bad('buy bar keeps its scroll padding after hiding');
    // A page whose picker never mounts (no picker, or a failed lookup) keeps the bar hidden; covered by the loading run above.
  }
  // Every product page keeps its buy link inside the on-page picker, so the bar never needs to leave the site.
  for (const f of fs.readdirSync('shop/products').filter((x) => x.endsWith('.html'))) {
    const h = f.replace(/\.html$/, '');
    const page = fs.readFileSync(`shop/products/${f}`, 'utf8');
    const at2 = page.indexOf('class="nav-book buy"');
    if (at2 < 0) continue;
    const pick = page.lastIndexOf('data-slbag-pick', at2);
    // Inside means the picker's div is still open at the link: count div opens and closes between them.
    let depth = pick < 0 ? 0 : 1;
    if (pick >= 0) for (const t of page.slice(pick, at2).match(/<\/?div\b/g) || []) { depth += t === '<div' ? 1 : -1; if (depth < 1) break; }
    if (depth < 1) bad(`${h}: buy link sits outside the on-page picker`);
  }
}
// The size tidy itself, on the forms Shopify SEO text has used and the ones it must leave alone.
for (const [from, to] of [
  ['In blue spruce, true navy, sizes s, m, l, xl, 2xl, 3xl.', 'In blue spruce, true navy, sizes S to 3XL.'],
  ['sizes s, m, l, xl and 2xl.', 'sizes S to 2XL.'],
  ['sizes s and m.', 'sizes S and M.'],
  ['sizes s, m, l, 2xl.', 'sizes S, M, L, 2XL.'],
  ['A 20 oz bottle, made for days. Sizes 20oz.', 'A 20 oz bottle, made for days.'],
  ['A 20 oz tumbler. In white, sizes 20oz.', 'A 20 oz tumbler. In white.'],
  ['A 20 oz tumbler. Sizes 20oz', 'A 20 oz tumbler.'],
  ['A 20-oz tumbler, sizes 20oz.', 'A 20-oz tumbler.'],
  ['A 20 oz tumbler in sizes 20oz.', 'A 20 oz tumbler in sizes 20oz.'],
  ['A tumbler, sizes 12 oz.', 'A tumbler, sizes 12 oz.'],
  ['Tumbler in sizes 20oz, 30oz.', 'Tumbler in sizes 20oz, 30oz.'],
  ['A 20 oz tumbler. Sizes 20oz and 30oz.', 'A 20 oz tumbler. Sizes 20oz and 30oz.'],
  ['Sizes: s, m, l.', 'Sizes: S to L.'],
  ['size m/l', 'size m/l'],
  ['A small shell, sizes S to 3XL, made to order.', 'A small shell, sizes S to 3XL, made to order.'],
  ['Three sizes or a set of all three.', 'Three sizes or a set of all three.'],
]) if (tidySizes(from) !== to) bad(`tidySizes(${JSON.stringify(from)}) gave ${JSON.stringify(tidySizes(from))}, expected ${JSON.stringify(to)}`);
// The Gifts Under $50 cards carry the same Shopify lines, tidied by apply-shopify-seo.mjs.
for (const m of fs.readFileSync('shop/collections/gifts-under-50.html', 'utf8').matchAll(/<span class="gg-line">([^<]*)<\/span>/g)) {
  const line = m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  if (tidySizes(line) !== line) bad(`gifts-under-50: card line has sizes in lowercase or repeats the capacity: ${line}`);
  if (line.length > 180 || !/(?:[.!?]["')\]\u201d\u2019]?|\u2026)$/.test(line)) bad(`gifts-under-50: card line is over 180 characters or stops partway through a sentence: ${line}`);
}
// Long gift lines end on the last whole sentence that fits, never partway through one.
for (const [from, to] of [
  ['Short line.', 'Short line.'],
  ['A '.repeat(40) + 'one. Then a second sentence that runs on past the limit and keeps going for quite a while longer than that.', 'A '.repeat(40) + 'one.'],
  ['A woven cotton towel for the beach house, light enough for a tote bag. It hangs by the door on St. James Place and dries in an hour in the sun, then folds small enough for the walk down to the water.', 'A woven cotton towel for the beach house, light enough for a tote bag.'],
  ['Made by hand. The roughly 500 year old Airlie Oak at Airlie Gardens in Wilmington NC, with Spanish moss in its branches, painted in soft greens and warm ivory on a heavyweight garment-dyed tee.', 'Made by hand. The roughly 500 year old Airlie Oak at Airlie Gardens in Wilmington NC, with Spanish moss in its branches.'],
  ['Tour the old fort at the south end of the island with a local guide. Then walk to Ft. Fisher and on along the beach ' + 'and on '.repeat(12), 'Tour the old fort at the south end of the island with a local guide.'],
  ['A garment-dyed tee in soft ivory cotton that fades gently over the years and keeps its shape on long beach days and evenings by the water if you wash it cold with care but do not bleach it or tumble dry it hot.', 'A garment-dyed tee in soft ivory cotton that fades gently over the years and keeps its shape on long beach days and evenings by the water if you wash it cold with care.'],
  ['A garment-dyed tee with a painted pelican for Carolina Beach evenings. 3XL runs roomy, and every shirt is made to order by ShoreList in a small batch for the coast and the people who love it', 'A garment-dyed tee with a painted pelican for Carolina Beach evenings.'],
  ['A garment-dyed tee with a painted pelican for Carolina Beach evenings. "Made slowly" is how we print it, one shirt at a time, for people who love the quiet south end of the whole island', 'A garment-dyed tee with a painted pelican for Carolina Beach evenings.'],
  ['A hardcover printing of the essay about the lighthouse and its keepers, the quiet nights and the storms, with a foreword quoted from J. R. R. Tolkien on the sea and the long road home.', 'A hardcover printing of the essay about the lighthouse and its keepers, the quiet nights and the storms.'],
  ['A heavyweight garment-dyed tee with a small painted crab on the chest, made to order in Wilmington, in ivory (sizes S, M, L, XL and 2XL in ivory and white, more coming soon for the spring season)', 'A heavyweight garment-dyed tee with a small painted crab on the chest, made to order in Wilmington.'],
  ['   A woven cotton towel for the beach house, light enough for a tote bag. It hangs by the door and dries in an hour in the sun, then folds small enough for the walk down to the water.', 'A woven cotton towel for the beach house, light enough for a tote bag. It hangs by the door and dries in an hour in the sun, then folds small enough for the walk down to the water.'],
  ['A woven cotton towel for the beach house, light enough for a tote bag. Dries fast in the sun and packs small, e.g. into a tote, for the walk down to the water at the end of a long day by the sea.', 'A woven cotton towel for the beach house, light enough for a tote bag.'],
  ['A '.repeat(40) + 'sign that says "Closed." Then a long run of words that goes on past the limit for a good long while, as it does here and there.', 'A '.repeat(40) + 'sign that says "Closed."'],
  ['A '.repeat(70) + 'cup that holds 2.5 liters of tea for the whole beach day.', 'A '.repeat(70) + 'cup that holds 2.5 liters of tea.'],
  ['In navy blue', 'In navy blue.'],
  ['A blue crab, machine embroidered on a washed cotton twill dad hat for Kure Beach. In khaki, stone', 'A blue crab, machine embroidered on a washed cotton twill dad hat for Kure Beach. In khaki, stone.'],
  ['A '.repeat(40) + 'mug for the porch. \u201cGood morning\u201d is what it says, in a long run of words that goes on past the limit for a good long while', 'A '.repeat(40) + 'mug for the porch.'],
  ['A '.repeat(40) + 'print titled \u201cLow Tide.\u201d Then a long run of words that goes on past the limit for a good long while, as it does here and there.', 'A '.repeat(40) + 'print titled \u201cLow Tide.\u201d'],
  ['x'.repeat(150) + ' words to fill up here: ' + 'y'.repeat(40), 'x'.repeat(150) + ' words to fill up here.'],
  ['A '.repeat(60) + 'blanket of cotton and wool and ' + 'z'.repeat(60), 'A '.repeat(60) + 'blanket of cotton and wool.'],
  ['A '.repeat(50) + 'mug, glazed by hand, that reads \u201cSalt, sand, sun and the long slow tide, all summer long\u201d and holds a good long morning of coffee', 'A '.repeat(50) + 'mug, glazed by hand.'],
  ['A '.repeat(50) + 'mug, glazed by hand, that reads "Salt, sand, sun and the long slow tide, all summer long" and holds a good long morning of coffee', 'A '.repeat(50) + 'mug, glazed by hand.'],
  ['A '.repeat(60) + 'blanket of ' + 'z'.repeat(60), 'A '.repeat(60) + 'blanket.'],
  ['x'.repeat(170) + ' abcdefgh more words past the limit', 'x'.repeat(170) + ' abcdefgh.'],
  ['A woven cotton towel for the beach house, light enough for a tote bag and quick to dry. Pick a bath size or a hand size, woven by a family workshop in Antioch, in cotton and linens', 'A woven cotton towel for the beach house, light enough for a tote bag and quick to dry. Pick a bath size or a hand size, woven by a family workshop in Antioch, in cotton.'],
  ['Made to order,', 'Made to order.'],
  ['x'.repeat(100) + ' ' + 'y'.repeat(78) + ',', 'x'.repeat(100) + ' ' + 'y'.repeat(78) + '.'],
  ['A print titled \u2018Low Tide.\u2019', 'A print titled \u2018Low Tide.\u2019'],
  ['A flat woven peshtemal in off-white cotton and linen with a hand-knotted fringe on each end, a full 6 ft. Turkish towel for the beach and the bath, woven by hand on old looms in Antioch, Turkey, and folded small for the tote.', 'A flat woven peshtemal in off-white cotton and linen with a hand-knotted fringe on each end, a full 6 ft. Turkish towel for the beach and the bath.'],
  ['A '.repeat(35) + 'tee in navy, white and', 'A '.repeat(35) + 'tee in navy, white.'],
  ['A '.repeat(60) + 'mug that is safe in the dishwasher but never ' + 'z'.repeat(60), 'A '.repeat(60) + 'mug that is safe in the dishwasher.'],
  ['A navy cap embroidered for Wrightsville Beach. Printed for the crew of the U.S. Coast Guard Station Wrightsville Beach and everyone who watches the inlet at dawn, made to order by ShoreList in small batches.', 'A navy cap embroidered for Wrightsville Beach. Printed for the crew of the U.S. Coast Guard Station Wrightsville Beach and everyone who watches the inlet at dawn.'],
  ['A soft cotton tee printed with the brown pelican that patrols the pier, a gift for anyone who loves the N.C. Aquarium at Fort Fisher and the quiet south end of Pleasure Island, made to order by ShoreList.', 'A soft cotton tee printed with the brown pelican that patrols the pier, a gift for anyone who loves the N.C. Aquarium at Fort Fisher and the quiet south end of Pleasure Island.'],
  ['A '.repeat(60) + 'walk near Ft. ' + 'z'.repeat(60), 'A '.repeat(60) + 'walk.'],
  ['A waxed canvas belt for the dock, made to order by ShoreList. Order by Dec. 15 for Christmas delivery, one size, with a solid brass buckle closure and a leather keeper stitched by hand.', 'A waxed canvas belt for the dock, made to order by ShoreList.'],
  ['A sunset sail on the Cape Fear River with drinks aboard. Boarding at 6 p.m. Thursdays and Saturdays from the dock at the foot of Market Street, rain or shine, all through the season.', 'A sunset sail on the Cape Fear River with drinks aboard. Boarding at 6 p.m. Thursdays and Saturdays from the dock at the foot of Market Street, rain or shine.'],
  ['A half-day fishing trip for the whole family. Out on the Cape Fear River aboard the Reel Fun with Capt. Mike Taylor and crew, bait and tackle included, for a long morning out on the water.', 'A half-day fishing trip for the whole family. Out on the Cape Fear River aboard the Reel Fun with Capt. Mike Taylor and crew, bait and tackle included.'],
  ['A framed print of the hand-lettered sign that says \u201cNo shoes. No shirt. No problem.\u201d over the bar at the old Kure Beach pier, printed on cotton rag paper and framed in natural oak for the beach house.', 'A framed print of the hand-lettered sign that says \u201cNo shoes. No shirt. No problem.\u201d over the bar at the old Kure Beach pier.'],
  ['A '.repeat(35) + 'tee for anyone who loves the island as much as we do', 'A '.repeat(35) + 'tee for anyone who loves the island as much as we do.'],
  ['Salt air and slow mornings\u2026', 'Salt air and slow mornings\u2026'],
  ['A printed throw pillow with the Airlie Oak, 18" square, on warm ivory. Spot clean only, with a hidden zipper and a soft down-alternative insert for the porch swing or the window seat on cool nights.', 'A printed throw pillow with the Airlie Oak, 18" square, on warm ivory.'],
  ['A flat woven Turkish peshtemal in off-white cotton and linen with a fine charcoal pinstripe and hand-knotted fringe, woven in Antioch, Turkey.', 'A flat woven Turkish peshtemal in off-white cotton and linen with a fine charcoal pinstripe and hand-knotted fringe, woven in Antioch, Turkey.'],
]) if (fitLine(from) !== to) bad(`fitLine(${JSON.stringify(from)}) gave ${JSON.stringify(fitLine(from))}, expected ${JSON.stringify(to)}`);
// Never over 180 characters, whatever the input, with a space or a period at each spot near the limit.
const longs = ['Short one. ' + 'word '.repeat(50), 'x'.repeat(300)];
for (let len = 180; len <= 200; len++) for (let at = 170; at < len; at++) for (const mark of [' ', '. ', '. W']) longs.push(('W' + 'w'.repeat(at - 1) + mark + 'w'.repeat(len)).slice(0, len));
for (const s of longs.filter((t) => t.trim().length >= 180)) {
  const out = fitLine(s);
  if (out.length > 180 || !/(?:[.!?]["')\]\u201d\u2019]?|\u2026)$/.test(out)) bad(`fitLine left a line over 180 characters or without an end: ${out.length} ${out.slice(-40)}`);
}
for (const f of fs.readdirSync('shop/products').filter((x) => x.endsWith('.html'))) {
  const page = fs.readFileSync(`shop/products/${f}`, 'utf8');
  if (/Lookbook image created with AI|Returns depend on the maker|\bAI\b/.test(page)) bad(`${f}: customer copy still says AI or the old returns line`);
  if (!page.includes('href="/shop-gallery.css"') || !page.includes('src="/shop-gallery.js"')) bad(`${f}: gallery stylesheet or script missing`);
}
if (fails.length) {
  console.error(fails.join('\n'));
  process.exit(1);
}
console.log(`ok: ${items.length} product pages on shorelist.net (${house.length} Beach House), ${setButtons} set buttons`);
