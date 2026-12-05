// Puts Shopify SEO titles and descriptions on product and collection pages.
// Source: tools/shop-seo.json (Admin product.seo / collection title and description,
// the same fields the Storefront API exposes). A price in a sentence is removed.
// The price on the page stays the live variant price. Run: node tools/apply-shopify-seo.mjs
import fs from 'node:fs';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..');
const seo = JSON.parse(fs.readFileSync(path.join(root, 'tools', 'shop-seo.json'), 'utf8'));
const variants = JSON.parse(fs.readFileSync(path.join(root, 'shop-variants.json'), 'utf8'));
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'shop-catalog.json'), 'utf8'));
const cfg = JSON.parse(fs.readFileSync(path.join(root, 'tools', 'keyword-config.json'), 'utf8'));
const pagesByUrl = new Map(cfg.pages.map((p) => [p.url, p]));

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const plain = (s) => String(s ?? '').replace(/[\u2013\u2014]/g, ',').replace(/\s+/g, ' ').trim();
const stripPrice = (s) => plain(s).replace(/,?\s*(?:from\s+)?\$\d+(?:\.\d{2})?(?=\s*[.,)]|$)/gi, '').replace(/\s{2,}/g, ' ').replace(/\s+([.,])/g, '$1').replace(/\.{2,}/g, '.').trim();
const norm = (s) => String(s).toLowerCase().replace(/&amp;|&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
const textOf = (h) => String(h).replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const money = (n) => (Math.round(Number(n) * 100) % 100 === 0 ? Number(n).toFixed(0) : Number(n).toFixed(2));

function livePrice(handle) {
  const rows = variants[handle]?.variants || [];
  const prices = rows.filter((v) => v && v.available && Number(v.price) > 0).map((v) => Number(v.price));
  if (!prices.length) return null;
  return { min: Math.min(...prices), max: Math.max(...prices) };
}
function priceLabel(handle) {
  const p = livePrice(handle);
  if (!p) return '';
  return (p.max - p.min > 0.001 ? 'From $' : '$') + money(p.min);
}

let productCount = 0;
for (const [handle, row] of Object.entries(seo.products || {})) {
  const file = path.join(root, 'shop', 'products', handle + '.html');
  if (!fs.existsSync(file)) continue;
  const docTitle = plain(row.seoTitle || row.title || '');
  const meta = stripPrice(row.seoDescription || '');
  if (!docTitle || !meta) continue;
  let h = fs.readFileSync(file, 'utf8');
  h = h.replace(/<title>[^<]*<\/title>/, `<title>${esc(docTitle)}</title>`);
  h = h.replace(/(<meta name="description" content=")[^"]*(")/, `$1${esc(meta)}$2`);
  h = h.replace(/(property="og:title" content=")[^"]*(")/, `$1${esc(docTitle)}$2`);
  h = h.replace(/(property="og:description" content=")[^"]*(")/, `$1${esc(meta)}$2`);
  h = h.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g, (m, json) => {
    let o;
    try { o = JSON.parse(json); } catch (e) { return m; }
    if (o['@type'] !== 'Product') return m;
    o.description = meta;
    return `<script type="application/ld+json">${JSON.stringify(o)}</script>`;
  });
  fs.writeFileSync(file, h);
  productCount++;
}

const collectionFiles = {
  'shop/wrightsville-beach.html': 'wrightsville-beach-apparel-gifts',
  'shop/carolina-beach.html': 'carolina-beach-apparel-gifts',
  'shop/kure-beach.html': 'kure-beach-apparel-gifts',
  'shop/wilmington.html': 'wilmington-nc-ilm-apparel-gifts',
  'shop/christmas.html': 'wilmington-nc-christmas-gifts-2026',
  'shop/azalea-festival.html': 'azalea-festival',
  'shop/gear-and-gifts.html': 'gear-and-gifts',
  'shop/summer.html': 'summer',
  'shop/winter-gear.html': 'winter-gear',
  'shop/surf.html': 'surf-and-water-gear',
  'shop/coastal-home-decor.html': 'coastal-home',
};

function fitDesc(s) {
  s = stripPrice(String(s || '').replace(/Cape Fear coast/gi, 'Carolina coast'));
  if (s.length <= 165) return s;
  const cut = s.slice(0, 162);
  const sp = cut.lastIndexOf(' ');
  return ((sp > 80 ? cut.slice(0, sp) : cut).replace(/[,:;]$/, '')) + (cut.endsWith('.') ? '' : '.');
}
function passes(url, title, desc, h1) {
  const pg = pagesByUrl.get(url);
  if (/[–—]/.test(title + desc)) return false;
  if (!pg) return title.length >= 25 && title.length <= 70 && desc.length >= 70 && desc.length <= 165;
  const R = cfg.rules;
  if (title.length > R.titleMax || title.length < R.titleMin) return false;
  if (desc.length > R.descMax || desc.length < R.descMin) return false;
  if (!norm(title + ' ' + h1).includes(norm(pg.primary))) return false;
  const blob = norm(title + ' ' + h1 + ' ' + desc);
  const geos = (pg.geo || []).map(norm);
  if (geos.length && !geos.some((g) => blob.includes(g))) return false;
  for (const a of pg.also || []) if (!blob.includes(norm(a))) return false;
  return true;
}

let collectionCount = 0;
for (const [rel, handle] of Object.entries(collectionFiles)) {
  const row = seo.collections[handle];
  if (!row) continue;
  const file = path.join(root, rel);
  const url = '/' + rel.replace(/\.html$/, '');
  let h = fs.readFileSync(file, 'utf8');
  const h1 = textOf((h.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || '');
  const curTitle = textOf((h.match(/<title>([^<]*)<\/title>/) || [])[1] || '');
  const curDesc = textOf(((h.match(/<meta name="description" content="([^"]*)"/) || [])[1] || ''));
  let title = plain(row.seoTitle || `${row.title} | ShoreList`);
  let desc = fitDesc(row.seoDescription || row.description || '');
  if (!passes(url, title, desc, h1)) {
    if (passes(url, curTitle, desc, h1)) title = curTitle;
    else if (passes(url, title, curDesc, h1)) desc = curDesc;
    else continue;
  }
  if (title === curTitle && desc === curDesc) continue;
  h = h.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`);
  h = h.replace(/(<meta name="description" content=")[^"]*(")/, `$1${esc(desc)}$2`);
  h = h.replace(/(property="og:title" content=")[^"]*(")/, `$1${esc(title)}$2`);
  h = h.replace(/(property="og:description" content=")[^"]*(")/, `$1${esc(desc)}$2`);
  h = h.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g, (m, json) => {
    let o;
    try { o = JSON.parse(json); } catch (e) { return m; }
    if (o['@type'] !== 'CollectionPage') return m;
    o.name = title;
    o.description = desc;
    return `<script type="application/ld+json">${JSON.stringify(o)}</script>`;
  });
  fs.writeFileSync(file, h);
  collectionCount++;
  console.log('collection', url, title.length, desc.length);
}

const GIFTS = [
  'kure-beach-lifeguard-stand-printed-canvas-tote-bag',
  'kure-beach-scallop-shell-printed-canvas-tote-bag',
  'wrightsville-beach-can-cooler',
  'wrightsville-beach-sloop-can-cooler-sleeve',
  'carolina-beach-can-cooler',
  'kure-beach-can-cooler',
  'wrightsville-beach-sloop-printed-mug',
  'wrightsville-beach-scallop-shell-printed-mug',
  'airlie-oak-wilmington-printed-mug',
  'carolina-beach-lifeguard-stand-printed-mug',
  'kure-beach-lifeguard-stand-printed-mug',
  'airlie-oak-wilmington-all-over-print-zip-pouch',
  'carolina-beach-lifeguard-stand-printed-zip-pouch',
  'kure-beach-lifeguard-stand-printed-zip-pouch',
  'wrightsville-beach-sloop-printed-tea-towel',
  'airlie-oak-wilmington-tea-towel',
  'wrightsville-beach-christmas-ornament-2026',
  'sea-oats-carolina-coast-kiss-cut-vinyl-sticker-3-inch',
  'blue-crab-carolina-coast-kiss-cut-vinyl-sticker-3-inch',
  'camellia-carolina-coast-kiss-cut-vinyl-sticker-3-inch',
];
const byHandle = new Map();
for (const i of catalog.items || []) {
  const m = /\/products\/([a-z0-9-]+)/i.exec(i.url || '');
  if (m) byHandle.set(m[1].toLowerCase(), i);
  if (i.id) byHandle.set(String(i.id).toLowerCase(), i);
}
const giftMeta = seo.collections['gifts-under-40'];
const giftTitle = giftMeta.seoTitle;
const giftDesc = giftMeta.seoDescription;
const cards = GIFTS.map((handle, i) => {
  const item = byHandle.get(handle);
  const row = seo.products[handle] || {};
  const name = plain(item?.name || row.title || handle);
  const alt = plain(item?.alt || name);
  const src = item?.img || '';
  if (!src) throw new Error('no image for ' + handle);
  const line = stripPrice(row.seoDescription || item?.meta || '').slice(0, 180);
  const label = priceLabel(handle);
  if (!label) throw new Error('no live price for ' + handle);
  const eager = i === 0;
  return `<li><a href="/shop/products/${esc(handle)}"><img src="${esc(src)}" alt="${esc(alt)}" width="800" height="1000" ${eager ? 'fetchpriority="high" loading="eager"' : 'loading="lazy" decoding="async"'}/><span class="gg-name">${esc(name)}</span><span class="gg-price">${esc(label)}</span><span class="gg-line">${esc(line)}</span></a></li>`;
});
const itemList = GIFTS.map((handle, i) => {
  const item = byHandle.get(handle);
  const row = seo.products[handle] || {};
  return { '@type': 'ListItem', position: i + 1, url: `https://shorelist.net/shop/products/${handle}`, name: plain(item?.name || row.title || handle) };
});
const giftLd = {
  '@context': 'https://schema.org',
  '@type': 'CollectionPage',
  name: giftTitle,
  url: 'https://shorelist.net/shop/collections/gifts-under-40',
  description: giftDesc,
  mainEntity: { '@type': 'ItemList', numberOfItems: GIFTS.length, itemListElement: itemList },
};
const giftHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover"/>
<meta name="theme-color" content="#0E1F33"/>
<meta name="robots" content="index,follow"/>
<link rel="canonical" href="https://shorelist.net/shop/collections/gifts-under-40"/>
<title>${esc(giftTitle)}</title>
<meta name="description" content="${esc(giftDesc)}"/>
<meta property="og:title" content="${esc(giftTitle)}"/><meta property="og:description" content="${esc(giftDesc)}"/><meta property="og:type" content="website"/><meta property="og:url" content="https://shorelist.net/shop/collections/gifts-under-40"/>
<meta property="og:image" content="${esc(byHandle.get(GIFTS[0]).img)}"/><meta name="twitter:card" content="summary_large_image"/><meta name="twitter:image" content="${esc(byHandle.get(GIFTS[0]).img)}"/>
<link rel="icon" href="/favicon.ico"/><link rel="apple-touch-icon" href="/icons/apple-touch-icon.png"/>
<script>document.documentElement.className+=' js'</script>
<script>
window.addEventListener('load',function(){
  function load(){
    if(document.querySelector('script[data-sl-ga]'))return;
    var tag=document.createElement('script');
    tag.async=true;tag.setAttribute('data-sl-ga','1');
    tag.src='https://www.googletagmanager.com/gtag/js?id=G-EN91RH3PZV';
    document.head.appendChild(tag);
  }
  document.addEventListener('pointerdown',load,{once:true,passive:true});
  setTimeout(function(){if(window.requestIdleCallback)requestIdleCallback(load);else load();},5000);
});
</script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-EN91RH3PZV');</script>
<link rel="manifest" href="/manifest.webmanifest"/>
<link rel="preconnect" href="https://fonts.googleapis.com"/><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin/>
<link rel="preload" as="style" href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=DM+Sans:wght@400;500&family=Libre+Caslon+Display&family=Libre+Caslon+Text:wght@400&display=swap" onload="this.onload=null;this.rel='stylesheet'"/><noscript><link href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=DM+Sans:wght@400;500&family=Libre+Caslon+Display&family=Libre+Caslon+Text:wght@400&display=swap" rel="stylesheet"/></noscript>
<script type="application/ld+json">{"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"ShoreList","item":"https://shorelist.net/"},{"@type":"ListItem","position":2,"name":"Shop","item":"https://shorelist.net/shop"},{"@type":"ListItem","position":3,"name":"Gifts under $40","item":"https://shorelist.net/shop/collections/gifts-under-40"}]}</script>
<script type="application/ld+json">${JSON.stringify(giftLd)}</script>
<link rel="stylesheet" href="/events.css"/>
<link rel="stylesheet" href="/luxe.css"/>
<link rel="stylesheet" href="/tokens.css"/>
<link rel="stylesheet" href="/store-pages.css"/>
<script data-idle="/luxe.js"></script>
</head>
<body class="ev-page">
<a class="skip-link" href="#main">Skip to content</a>
<nav class="ev-nav shop-mini" aria-label="Primary"><a class="nav-logo" href="/" aria-label="ShoreList home">Shore<span>List</span></a><div class="nav-right"><a class="sm-shop" href="/shop">Shop</a><a href="/gift-finder">Gift finder</a><button type="button" class="sl-srch" aria-label="Search ShoreList"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg><span>Search</span></button></div></nav>
<main id="main">
<header class="ev-hero ev-hero-sub">
  <div class="ev-wrap">
    <p class="ev-eye"><i></i>From the shop</p>
    <h1>Gifts under $40</h1>
    <p class="ev-lede">Totes, drinkware, pouches, tea towels, a Christmas ornament and stickers from Wilmington, Wrightsville Beach, Carolina Beach and Kure Beach. Every piece is made after you order.</p>
  </div>
</header>
<section id="events-feed" aria-label="Gifts under $40">
<div class="ef-in"><div class="tp-in gg-wide">
<nav class="gg-jump" aria-label="Shop categories"><p class="gg-jump-row"><span>Categories</span><a href="/shop/christmas">Christmas</a><a href="/shop/collections/gifts-under-40" aria-current="page">Under $40</a><a href="/shop/gear-and-gifts">Gear and Gifts</a><a href="/shop/wrightsville-beach">Wrightsville Beach</a><a href="/shop/carolina-beach">Carolina Beach</a><a href="/shop/kure-beach">Kure Beach</a><a href="/shop/wilmington">Wilmington</a></p></nav>
<p class="tp-note">${GIFTS.length} pieces from ShoreList Originals. Prices are before shipping and tax.</p>
<section class="gg-sec" id="gifts" aria-labelledby="gifts-h"><h2 id="gifts-h">The collection</h2><ul class="gg-grid">${cards.join('')}</ul></section>
<section class="gg-sec" id="more" aria-labelledby="gifts-more-h"><h2 id="gifts-more-h">More from the shop</h2><p>See every piece on the <a href="/shop">ShoreList shop</a>, or the <a href="/shop/christmas">Christmas</a> page for the rest of the holiday list.</p></section>
</div></div></section>
</main>
<footer class="ev-foot"><div>&copy; 2026 ShoreList LLC &middot; Wilmington, NC &amp; the Beaches</div><div><a href="/shop">Shop</a><a href="/gift-guide">Gift guide</a><a href="/shipping-returns">Shipping &amp; Returns</a><a href="/legal">Privacy &amp; Terms</a></div></footer>
<script src="/attrib.js" defer></script>
<script src="/shop-cart.js" defer></script>
<script>
(function(){
  var b=document.querySelector('.shop-mini .sl-srch');if(!b)return;
  b.addEventListener('click',function(){
    function go(){if(window.ShorePlus&&window.ShorePlus.open)window.ShorePlus.open('shop');}
    if(window.ShorePlus){go();return;}
    var s=document.querySelector('script[data-sl-src="/shore-plus.js"]');
    if(!s){s=document.createElement('script');s.src='/shore-plus.js';s.setAttribute('data-sl-src','/shore-plus.js');document.body.appendChild(s);}
    s.addEventListener('load',go,{once:true});
  });
})();
</script>
<script data-idle="/shore-plus.js"></script>
</body>
</html>
`;
fs.mkdirSync(path.join(root, 'shop', 'collections'), { recursive: true });
fs.writeFileSync(path.join(root, 'shop', 'collections', 'gifts-under-40.html'), giftHtml);

const smPath = path.join(root, 'sitemap.xml');
let sm = fs.readFileSync(smPath, 'utf8');
const loc = 'https://shorelist.net/shop/collections/gifts-under-40';
if (!sm.includes(`<loc>${loc}</loc>`)) {
  const row = `  <url><loc>${loc}</loc><lastmod>2026-12-05</lastmod><changefreq>weekly</changefreq><priority>0.6</priority></url>\n`;
  sm = sm.replace('  <!-- shop-categories:end -->', row + '  <!-- shop-categories:end -->');
  fs.writeFileSync(smPath, sm);
}

console.log('products', productCount, 'collections', collectionCount, 'gifts', GIFTS.length);
