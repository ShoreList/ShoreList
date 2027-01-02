#!/usr/bin/env node
// Writes the crawlable, no-JavaScript parts of shop.html from shop-catalog.json,
// and the beach-guide merch strips (<!--SHOP-STATIC:beach-merch-<shelf>-->):
//   - collection blocks, the four first-screen "Gifts under $35" cards (FIRST_SCREEN below), and the Product/ItemList + FAQPage JSON-LD
//   - the ShoreList Originals collection tiles (store one: branded, made to order, from shop-catalog.json)
//   - the Gear and Home section (store two: unbranded supplier pieces from shop-beach-house.json, linking /shop/home-decor)
// The FAQPage JSON-LD is built from the visible FAQ text in shop.html, so the two cannot disagree.
// Run: node tools/build-shop-static.mjs   (node tools/build-shop-static.mjs --check exits 1 if shop.html is stale)
import { sharpenHtml } from './sharpen-images.mjs';
import fs from 'node:fs';
import { liveCategories } from './shop-categories.mjs';
import { giftCardBlock, GIFT_CSS } from './gift-card.mjs';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cat = JSON.parse(fs.readFileSync('shop-catalog.json', 'utf8'));
const houseBook = JSON.parse(fs.readFileSync('shop-beach-house.json', 'utf8'));
const byId = new Map(cat.items.map((i) => [i.id, i]));
const ri = (cat.retired && cat.retired.items) || {};
const retired = new Set(Array.isArray(ri) ? ri.map((r) => (typeof r === 'string' ? r : r.id)) : Object.keys(ri));
let html = fs.readFileSync('shop.html', 'utf8');

const BLOCKS = [
  { id: 'local-icons', cover: 'the-pelican-embroidered-crewneck-carolina-beach', line: 'One small mark per beach town, on crewnecks, tees and caps.' },
  { id: 'shore-gear', cover: 'airlie-oak-wilmington-all-over-print-tote-bag', line: 'Totes, mugs, pillows and can coolers for the boat and the beach.' },
  { id: 'coastal-christmas', cover: 'airlie-oak-framed-art-print-wrightsville-beach-and-wilmington', line: 'A framed print and coastal gifts for a Carolina Christmas.' },
  { id: 'landmarks', cover: 'airlie-oak-framed-art-print-wrightsville-beach-and-wilmington', line: 'A framed print of Wrightsville Beach and Wilmington.' },
  { id: 'books', cover: 'pirate-history-wilmington-cape-fear', line: 'Digital books. EPUB and PDF, ready after checkout.' },
];
const money = (i) => (i.from === true ? 'From ' : '') + '$' + (Number.isInteger(i.price) ? i.price : i.price.toFixed(2));
const first = (i) => i.studio || i.img;
const sized = (u, w) => { if (!/^https:\/\/cdn\.shopify\.com\//.test(u)) return u; const m = u.match(/_(\d+)x(\.\w+(\?.*)?)$/); if (m) return +m[1] > w ? u.replace(/_\d+x(\.\w+(\?.*)?)$/, '_' + w + 'x$1') : u; return u.replace(/\.(\w+)(\?.*)?$/, '_' + w + 'x.$1$2'); };
const splitName = (n) => { const k = n.lastIndexOf(', '); return (k > 0 ? n.slice(0, k) : n).replace(/^The /, ''); };

const collections = BLOCKS.filter((b) => cat.collections.some((c) => c.id === b.id) && cat.items.some((i) => i.collection === b.id && !retired.has(i.id)))
  .map((b, k) => {
    const c = cat.collections.find((x) => x.id === b.id), cv = byId.get(b.cover) || cat.items.find((i) => i.collection === b.id);
    const img = cv && (cv.lookbook || cv.img);
    // Books has its own storefront. Leave data-coll off so the shop click handler does not trap the link.
    const booksPage = b.id === 'books';
    const href = booksPage ? '/shop/books' : `/shop?collection=${esc(b.id)}#results`;
    const coll = booksPage ? '' : ` data-coll="${esc(b.id)}"`;
    const go = booksPage ? 'Shop the books' : 'View the collection';
    const COVER_ALT = {
      'local-icons': 'Sage crewneck sweatshirt with a small brown pelican and the letters CB',
      'shore-gear': 'Cream canvas tote with navy handles and a painted live oak with Spanish moss',
      landmarks: 'Framed print of a live oak labeled Wrightsville Beach and Wilmington, North Carolina',
      books: 'Pirate history book cover beside open pages, with a sailing ship on the cover',
    };
    const coverAlt = COVER_ALT[b.id] || String(c.name || 'Shop collection');
    return `<a class="cblock${k === 0 ? ' wide' : ''}" href="${href}"${coll}><div class="cp">${img ? `<img src="${esc(sized(img.replace(/_1920x(\.\w+)$/, k === 0 ? '_1280x$1' : '_960x$1'), k === 0 ? 1280 : 960))}" alt="${esc(coverAlt)}" loading="lazy" decoding="async" width="1200" height="${k === 0 ? 514 : 900}"/>` : ''}</div><h3>${esc(c.name)}</h3><p>${esc(b.line)}</p><span class="go">${go}</span></a>`;
  });
// Gear and Home (store two): unbranded supplier pieces kept out of items[] (see tools/ingest-shopify-products.mjs), picked by
// ShoreList. Shown as its own section on /shop after the Originals, never as an Originals collection tile.
const house = Array.isArray(houseBook.items) ? houseBook.items : [];
const houseById = new Map(house.map((i) => [i.id, i]));
const HOUSE_BAND = ['the-club', 'waterproof-floating-backpack-dry-bag-ocean-blue', 'porto-outdoor-club-chair-and-acacia-side-table-set-teak-and-beige', 'contemporary-rattan-table-lamp-with-linen-shade-natural-matte-black-white'];
const houseHandle = (u) => (String(u || '').match(/\/products\/([a-z0-9-]+)/i) || [])[1] || '';
const houseRooms = (houseBook.rooms || []).filter((r) => house.some((i) => i.room === r.id));
// a group shows only when it has pieces
const houseGroups = (houseBook.groups || []).map((g) => ({ ...g, n: house.filter((i) => houseRooms.some((r) => r.id === i.room && (r.group || 'beach-house') === g.id)).length })).filter((g) => g.n);
// Name only the kinds of piece Gear and Home really carries, so the copy never lists retired items.
const HOUSE_KINDS = [[/turkish(?: beach)? towel|cabana(?: stripe)?(?: beach)? towels?|waffle|the club/i, 'beach towels', 'a beach towel'], [/poncho|cover up/i, 'beach cover ups', 'a beach cover up'], [/throw/i, 'throws', 'a throw'], [/pillow/i, 'pillows', 'a pillow'], [/lantern/i, 'lanterns', 'a lantern'], [/lamp/i, 'lamps', 'a lamp'], [/hammock/i, 'hammocks', 'a hammock'], [/umbrella/i, 'umbrellas', 'an umbrella'], [/beach chair|club chair/i, 'chairs', 'a chair'], [/mirror/i, 'wall mirrors', 'a wall mirror'], [/tray|runner/i, 'table linens and trays', 'a tray or runner'], [/basket/i, 'baskets', 'a basket'], [/tote/i, 'totes', 'a tote'], [/snorkel/i, 'snorkel sets', 'a snorkel set'], [/backpack|dry bag/i, 'dry bags', 'a dry bag'], [/surfboard/i, 'surfboard bags', 'a surfboard bag'], [/cooler bag/i, 'cooler bags', 'a cooler bag'], [/opener/i, 'bottle openers', 'a bottle opener']];
const houseKinds = HOUSE_KINDS.map(([re, many, one]) => { const n = house.filter((i) => re.test(i.name || '')).length; return n ? (n > 1 ? many : one) : ''; }).filter(Boolean);
const andList = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
const houseWhat = houseKinds.length ? `: ${andList(houseKinds)}` : '';
const houseBand = !house.length ? '' : (() => {
  const picks = [...HOUSE_BAND.map((id) => houseById.get(id)).filter(Boolean), ...house.filter((i) => !HOUSE_BAND.includes(i.id))].slice(0, 4);
  const groups = houseGroups.length ? `<p class="bh-groups">${houseGroups.map((g) => `<a href="/shop/home-decor#${esc(g.id)}">${esc(g.name)} <span>${g.n}</span></a>`).join('')}</p>` : '';
  return `<section class="bh-band" id="gear-home" aria-labelledby="bhH"><div class="bh-band-tx"><p class="bh-kick">Picked by ShoreList</p><h2 id="bhH">Gear and Home</h2><p>Unbranded pieces from independent makers and suppliers, picked by ShoreList${houseWhat}. Each ships directly from its maker and checks out in the same bag as your Originals.${picks.length < house.length ? ` Here are ${picks.length} of the ${house.length}.` : ''}</p>${groups}<a class="sbtn" href="/shop/home-decor">Shop Gear and Home</a></div><ul class="bh-band-grid">${picks.map((i) => `<li><a href="/shop/products/${esc(houseHandle(i.url))}"><span class="bh-ph"><img src="${esc(i.img.replace(/_1000x(\.\w+)$/, '_480x$1'))}" alt="${esc(i.alt)}"${i.fit === 'cover' ? ` class="fit-c" style="object-position:${esc(i.pos || '50% 50%')}"` : ''} loading="lazy" decoding="async" width="480" height="600"/></span><b>${esc(i.name)}</b><i>${esc(money(i))}</i><small>${esc(i.maker || i.vendor || '')}</small></a></li>`).join('')}</ul></section>`;
})();
// Originals tiles that are not on-page filters (so no data-coll).
const shopifyCollections = [
  { href: '/prints', name: 'Art & Prints', line: 'Framed prints from Wrightsville Beach, Carolina Beach and Kure Beach.', img: 'https://cdn.shopify.com/s/files/1/0686/5213/8580/files/shorelist-lookbook-wrightsville-beach-sailfish-framed-art-print_960x.jpg', alt: 'Framed Wrightsville Beach sailfish art print in a coastal study, rendered mockup' },
].map((c) => `<a class="cblock" href="${esc(c.href)}" rel="noopener"><div class="cp"><img src="${esc(c.img)}" alt="${esc(c.alt)}" loading="lazy" decoding="async" width="1200" height="900"/></div><h3>${esc(c.name)}</h3><p>${esc(c.line)}</p><span class="go">View the collection</span></a>`);
collections.push(...shopifyCollections);

const WB_FEAT = (cat.startHere || []).filter((id) => byId.get(id) && !retired.has(id));
const FIRST_SCREEN = [];
const start = (cat.startHere || []).map((id) => byId.get(id)).filter((i) => i && !retired.has(i.id)).slice(0, 9);
const firstScreen = FIRST_SCREEN.map((id) => byId.get(id)).filter((i) => i && !retired.has(i.id)).slice(0, 4);
const wbFeat = WB_FEAT.map((id) => byId.get(id)).filter((i) => i && !retired.has(i.id));
const leadOf = (i) => i.lookbook || i.img || i.studio;
const remoteLead = wbFeat[0] ? sized(leadOf(wbFeat[0]), 480) : '';
// A byte-for-byte copy of this exact Shopify image avoids a second origin for the first paint.
const mirroredSource = 'https://cdn.shopify.com/s/files/1/0686/5213/8580/files/180126218099143496_2048_480x.jpg?v=1795318122';
const mirroredLead = '/shop-art/sloop-crewneck-480-1795318122.jpg';
const lcpSrc = remoteLead === mirroredSource && fs.existsSync('.' + mirroredLead) ? mirroredLead : remoteLead;
// A card title is a real link to the product's own page where one exists, so crawlers and visitors without JavaScript reach it.
// With JavaScript, a plain click opens the quick view instead (onGrid), and a modified click opens the page.
const titleLink = (i) => fs.existsSync(`shop/products/${i.id}.html`)
  ? `<a href="/shop/products/${esc(i.id)}" data-qv="${esc(i.id)}" aria-haspopup="dialog">${esc(splitName(i.name))}</a>`
  : `<button type="button" data-qv="${esc(i.id)}" aria-haspopup="dialog">${esc(splitName(i.name))}</button>`;
const wbCards = wbFeat.map((i, k) => {
  const f = k === 0 ? lcpSrc : sized(leadOf(i), 480);
  // The coast photo in the hero is the LCP. These cards sit under it, so none of them compete for the first paint.
  const pri = 'fetchpriority="low" loading="lazy"';
  const decoding = 'async';
  return `<article class="card"><div class="ph" data-qv="${esc(i.id)}"><img class="p1" src="${esc(f)}" alt="${esc(i.alt || i.name)}" ${pri} decoding="${decoding}" width="800" height="1000"/></div><div class="bd"><h3>${titleLink(i)}</h3><div class="row"><span class="price">${esc(money(i))}</span></div><p class="made-note">${esc(i.meta || '')}</p></div></article>`;
});
const cards = firstScreen.map((i) => {
  const f = sized(leadOf(i), 480);
  return `<article class="card"><div class="ph" data-qv="${esc(i.id)}"><img class="p1" src="${esc(f)}" alt="${esc(i.alt || i.name)}" fetchpriority="low" loading="lazy" decoding="async" width="800" height="1000"/></div><div class="bd"><h3>${titleLink(i)}</h3><div class="row"><span class="price">${esc(money(i))}</span></div><p class="made-note">${esc(i.meta || '')}</p></div></article>`;
});
const lcp = `<link rel="preconnect" href="https://cdn.shopify.com" crossorigin>\n<link rel="preload" as="image" href="/img/hero/rj-beach/lifeguard-tall-1170.avif" imagesrcset="/img/hero/rj-beach/lifeguard-tall-780.avif 780w, /img/hero/rj-beach/lifeguard-tall-1170.avif 1170w, /img/hero/rj-beach/lifeguard-tall-1600.avif 1600w, /img/hero/rj-beach/lifeguard-tall-2320.avif 2320w" imagesizes="(min-resolution: 2dppx) 210vw, 100vw" type="image/avif" media="(max-width:899px)" fetchpriority="high">\n<link rel="preload" as="image" href="/img/hero/rj-beach/lifeguard-wide-1600.avif" imagesrcset="/img/hero/rj-beach/lifeguard-wide-1600.avif 1600w, /img/hero/rj-beach/lifeguard-wide-2400.avif 2400w" imagesizes="100vw" type="image/avif" media="(min-width:900px)" fetchpriority="high">`;

const faqBlock = html.match(/<!--SHOP-STATIC:faq-->([\s\S]*?)<!--\/SHOP-STATIC:faq-->/)[1];
const strip = (h) => h.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
const faq = [...faqBlock.matchAll(/<details><summary>([\s\S]*?)<\/summary><p>([\s\S]*?)<\/p><\/details>/g)].map((m) => ({ '@type': 'Question', name: strip(m[1]), acceptedAnswer: { '@type': 'Answer', text: strip(m[2]) } }));

const base = 'https://shorelist.net';
const ld = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'Organization', '@id': base + '/#org', name: 'ShoreList', url: base + '/', logo: base + '/icons/icon-512.png', areaServed: 'Wilmington, North Carolina' },
    { '@type': 'Brand', '@id': base + '/shop#brand', name: 'ShoreList' },
    { '@type': 'CollectionPage', '@id': base + '/shop#page', url: base + '/shop', name: 'The ShoreList Shop', description: 'Wilmington NC souvenirs, embroidered crewnecks, caps, totes and art prints designed for Wrightsville Beach, Carolina Beach and Kure Beach, made to order.', isPartOf: { '@id': base + '/#org' }, mainEntity: { '@id': base + '/shop#start' }, breadcrumb: { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: base + '/' }, { '@type': 'ListItem', position: 2, name: 'Shop', item: base + '/shop' }] } },
    { '@type': 'ItemList', '@id': base + '/shop#start', name: 'Start here', itemListElement: start.map((i, k) => ({ '@type': 'ListItem', position: k + 1, item: { '@type': 'Product', name: i.name, image: first(i), description: i.meta || i.name, url: base + '/shop/products/' + i.id, brand: { '@id': base + '/shop#brand' }, offers: { '@type': 'Offer', price: String(i.price), priceCurrency: 'USD', availability: 'https://schema.org/InStock', url: base + '/shop/products/' + i.id } } })) },
    { '@type': 'FAQPage', mainEntity: faq },
  ],
};
const HOME = ['carolina-beach-lifeguard-stand-embroidered-crewneck-sweatshirt', 'the-pelican-corduroy-cap-carolina-beach', 'airlie-oak-framed-art-print-wrightsville-beach-and-wilmington'].map((id) => byId.get(id)).filter((i) => i && !retired.has(i.id));
const homeBand = `<ul class="hx-shop-grid">${HOME.map((i) => `<li><a href="/shop/${esc(i.town || 'wilmington')}"><span class="hx-shop-ph"><img src="${esc(sized(i.studio || i.img, 800))}" alt="${esc(i.alt || i.name)}" loading="lazy" decoding="async" width="800" height="1000"/></span><span class="hx-shop-n">${esc(splitName(i.name))}</span></a></li>`).join('')}</ul>`;
const put = (name, body) => { html = html.replace(new RegExp(`(<!--SHOP-STATIC:${name}-->)[\\s\\S]*?(<!--/SHOP-STATIC:${name}-->)`), (_, a, z) => `${a}\n${body}\n${z}`); };
// Shop by category: a link per live category page (tools/shop-categories.mjs); empty categories never show.
const SHOP_NAV = ['apparel', 'beach-gear', 'surf', 'bags', 'coastal-home-decor', 'gifts'];
const catLinks = SHOP_NAV.map((id) => liveCategories().find((c) => c.id === id)).filter(Boolean).map((c) => `<a href="/shop/${esc(c.id)}">${esc(c.short)}</a>`).join('');
if (html.includes('<!--SHOP-STATIC:cats-->')) put('cats', catLinks ? `<nav class="shop-cats" aria-label="Shop by category"><span>Shop by</span>${catLinks}</nav>` : '');
put('collections', `<div class="cblocks" id="cblocks">${collections.join('')}</div>`);
put('wbfeat', wbCards.join('\n'));
put('cards', cards.length ? `<div class="hero-start-h"><h2 id="featH">Gifts under $35</h2><a class="tlink" href="#results" id="featAll">Shop everything</a></div>\n<div class="grid hero-start-grid" id="featGrid">\n${cards.join('\n')}\n</div>` : '');
if (html.includes('<!--SHOP-STATIC:beachhouse-->')) put('beachhouse', houseBand);
put('lcp', lcp);
// The ShoreList Gift Card band and its styles (tools/gift-card.mjs, shared with the Christmas and Gear and Gifts pages).
if (html.includes('<!--SHOP-STATIC:giftcard-->')) put('giftcard', giftCardBlock());
html = html.replace(/(\/\*SHOP-STATIC:giftcss\*\/)[\s\S]*?(\/\*\/SHOP-STATIC:giftcss\*\/)/, (_, a, z) => `${a}\n${GIFT_CSS}\n${z}`);
if (fs.existsSync('index.html')) { let ix = fs.readFileSync('index.html', 'utf8'); ix = ix.replace(/(<!--SHOP-STATIC:homeband-->)[\s\S]*?(<!--\/SHOP-STATIC:homeband-->)/, (_, a, z) => `${a}\n    ${homeBand}\n    ${z}`); if (process.argv.includes('--check')) { if (ix !== fs.readFileSync('index.html', 'utf8')) { console.error('index.html shop band is stale: run node tools/build-shop-static.mjs'); process.exit(1); } } else fs.writeFileSync('index.html', ix); }
put('ld', `<script type="application/ld+json">${JSON.stringify(ld)}</script>`);

// Guide-page merch strips. Prices and images come only from shop-catalog.json.
const BEACH_MERCH = [
  { file: 'beaches.html', shelf: 'beaches', page: '/beaches', href: '/shop', cta: 'Shop the Beach Collections', ids: ['the-sloop-embroidered-crewneck-wrightsville-beach', 'carolina-beach-lifeguard-stand-embroidered-crewneck-sweatshirt', 'the-blue-crab-embroidered-crewneck-kure-beach'] },
  { file: 'masonboro-island.html', shelf: 'wrightsville-beach', page: '/masonboro-island', href: '/shop/wrightsville-beach', cta: 'Shop the Wrightsville Beach Collection', ids: ['the-sloop-embroidered-crewneck-wrightsville-beach', 'daymark-corduroy-cap-wrightsville-beach', 'wrightsville-beach-scallop-shell-printed-garment-dyed-tee'] },
  { file: 'carolina-beach-boardwalk.html', shelf: 'carolina-beach', page: '/carolina-beach-boardwalk', href: '/shop/carolina-beach', cta: 'Shop the Carolina Beach Collection', ids: ['carolina-beach-lifeguard-stand-embroidered-crewneck-sweatshirt', 'the-pelican-corduroy-cap-carolina-beach', 'carolina-beach-megalodon-tooth-illustration-printed-garment-dyed-tee'] },
  { file: 'things-to-do/sailboat-rides.html', shelf: 'ttd-sailboat', page: '/things-to-do/sailboat-rides', href: '/shop/wrightsville-beach', cta: 'Shop the Wrightsville Beach Collection', ids: ['the-sloop-embroidered-crewneck-wrightsville-beach', 'wrightsville-beach-sailfish-printed-crewneck-sweatshirt', 'daymark-corduroy-cap-wrightsville-beach'] },
  { file: 'things-to-do/paddleboard.html', shelf: 'ttd-paddleboard', page: '/things-to-do/paddleboard', href: '/shop/wrightsville-beach', cta: 'Shop the Wrightsville Beach Collection', ids: ['wrightsville-beach-scallop-shell-printed-garment-dyed-tee', 'wrightsville-beach-oystercatcher-printed-garment-dyed-tee', 'daymark-corduroy-cap-wrightsville-beach'] },
  { file: 'things-to-do/beach-chairs.html', shelf: 'ttd-beach-chairs', page: '/things-to-do/beach-chairs', href: '/shop', cta: 'Shop the Beach Collections', ids: ['the-sloop-embroidered-crewneck-wrightsville-beach', 'carolina-beach-lifeguard-stand-embroidered-crewneck-sweatshirt', 'the-blue-crab-embroidered-crewneck-kure-beach'] },
  { file: 'things-to-do/beach-picnics.html', shelf: 'ttd-beach-picnics', page: '/things-to-do/beach-picnics', href: '/shop', cta: 'Shop the Beach Collections', ids: ['kure-beach-sea-turtle-printed-canvas-tote', 'sea-oats-carolina-coast-insulated-stainless-tumbler-20-oz', 'blue-crab-carolina-coast-insulated-stainless-water-bottle-20-oz'] },
  { file: 'things-to-do/fishing-charters.html', shelf: 'ttd-fishing', page: '/things-to-do/fishing-charters', href: '/shop', cta: 'Shop the Beach Collections', ids: ['wrightsville-beach-sailfish-printed-garment-dyed-tee', 'the-pelican-corduroy-cap-carolina-beach', 'the-pelican-embroidered-crewneck-carolina-beach'] },
  { file: 'things-to-do/surf-lessons.html', shelf: 'ttd-surf', page: '/things-to-do/surf-lessons', href: '/shop/wrightsville-beach', cta: 'Shop the Wrightsville Beach Collection', ids: ['wrightsville-beach-scallop-shell-printed-garment-dyed-tee', 'wrightsville-beach-sailfish-printed-crewneck-sweatshirt', 'daymark-corduroy-cap-wrightsville-beach'] },
  { file: 'things-to-do/kayak-tours.html', shelf: 'ttd-kayak', page: '/things-to-do/kayak-tours', href: '/shop', cta: 'Shop the Beach Collections', ids: ['wrightsville-beach-oystercatcher-printed-garment-dyed-tee', 'sea-oats-carolina-coast-insulated-stainless-tumbler-20-oz', 'blue-crab-carolina-coast-insulated-stainless-water-bottle-20-oz'] },
  { file: 'things-to-do/wildlife-tours.html', shelf: 'ttd-wildlife', page: '/things-to-do/wildlife-tours', href: '/shop', cta: 'Shop the Beach Collections', ids: ['kure-beach-sea-turtle-printed-garment-dyed-tee', 'brown-pelican-carolina-coast-printed-garment-dyed-tee', 'the-blue-crab-embroidered-crewneck-kure-beach'] },
  { file: 'things-to-do/river-cruises.html', shelf: 'ttd-river', page: '/things-to-do/river-cruises', href: '/shop/wilmington', cta: 'Shop the Wilmington Collection', ids: ['airlie-oak-wilmington-printed-garment-dyed-tee', 'daymark-blue-crab-crewneck', 'airlie-oak-framed-art-print-wrightsville-beach-and-wilmington'] },
  { file: 'things-to-do/walking-tours.html', shelf: 'ttd-walking', page: '/things-to-do/walking-tours', href: '/shop/wilmington', cta: 'Shop the Wilmington Collection', ids: ['azalea-wilmington-printed-garment-dyed-tee', 'airlie-oak-wilmington-all-over-print-tote-bag', 'airlie-oak-framed-art-print-wrightsville-beach-and-wilmington'] },
  { file: 'things-to-do/nature-walks.html', shelf: 'ttd-nature', page: '/things-to-do/nature-walks', href: '/shop', cta: 'Shop the Beach Collections', ids: ['wild-venus-flytrap-cape-fear-printed-garment-dyed-tee', 'sea-oats-carolina-coast-printed-garment-dyed-tee', 'kure-beach-sanderling-printed-garment-dyed-tee'] },
  { file: 'things-to-do/beach-photography.html', shelf: 'ttd-photo', page: '/things-to-do/beach-photography', href: '/shop', cta: 'Shop the Beach Collections', ids: ['wrightsville-beach-sea-oats-framed-art-print', 'carolina-beach-brown-pelican-framed-art-print', 'kure-beach-sea-turtle-framed-art-print'] },
  { file: 'tours/holiday-victorians-by-candlelight.html', shelf: 'tour-holiday-victorians-by-candlelight', page: '/tours/holiday-victorians-by-candlelight', href: '/shop/wilmington', cta: 'Shop the Wilmington Collection', ids: ['camellia-wilmington-printed-garment-dyed-tee', 'airlie-oak-wilmington-throw-pillow', 'airlie-oak-framed-art-print-wrightsville-beach-and-wilmington'] },
  { file: 'tours/history-architecture-walking-tour.html', shelf: 'tour-history-architecture-walking-tour', page: '/tours/history-architecture-walking-tour', href: '/shop/wilmington', cta: 'Shop the Wilmington Collection', ids: ['azalea-wilmington-printed-garment-dyed-tee', 'airlie-oak-framed-art-print-wrightsville-beach-and-wilmington', 'airlie-oak-wilmington-all-over-print-tote-bag'] },
  { file: 'tours/historic-happy-hour-tour.html', shelf: 'tour-historic-happy-hour-tour', page: '/tours/historic-happy-hour-tour', href: '/shop/wilmington', cta: 'Shop the Wilmington Collection', ids: ['airlie-oak-wilmington-printed-garment-dyed-tee', 'daymark-blue-crab-crewneck', 'airlie-oak-wilmington-all-over-print-tote-bag'] },
  { file: 'tours/speakeasy-walking-tour.html', shelf: 'tour-speakeasy-walking-tour', page: '/tours/speakeasy-walking-tour', href: '/shop/wilmington', cta: 'Shop the Wilmington Collection', ids: ['airlie-oak-wilmington-printed-garment-dyed-tee', 'daymark-blue-crab-crewneck', 'camellia-wilmington-printed-garment-dyed-tee'] },
  { file: 'tours/carolina-beach-mural-tour.html', shelf: 'tour-carolina-beach-mural-tour', page: '/tours/carolina-beach-mural-tour', href: '/shop/carolina-beach', cta: 'Shop the Carolina Beach Collection', ids: ['carolina-beach-brown-pelican-framed-art-print', 'carolina-beach-lifeguard-stand-embroidered-crewneck-sweatshirt', 'carolina-beach-megalodon-tooth-printed-canvas-tote'] },
  { file: 'tours/carolina-beach-dive-bar-tour.html', shelf: 'tour-carolina-beach-dive-bar-tour', page: '/tours/carolina-beach-dive-bar-tour', href: '/shop/carolina-beach', cta: 'Shop the Carolina Beach Collection', ids: ['carolina-beach-lifeguard-stand-embroidered-crewneck-sweatshirt', 'the-pelican-corduroy-cap-carolina-beach', 'carolina-beach-megalodon-tooth-illustration-printed-garment-dyed-tee'] },
  { file: 'things-to-do/bike-tours.html', shelf: 'ttd-bike', page: '/things-to-do/bike-tours', href: '/shop', cta: 'Shop the Beach Collections', ids: ['sea-oats-carolina-coast-printed-garment-dyed-tee', 'the-pelican-corduroy-cap-carolina-beach', 'blue-crab-carolina-coast-insulated-stainless-water-bottle-20-oz'] },
  { file: 'things-to-do/ebike-rentals.html', shelf: 'ttd-ebike', page: '/things-to-do/ebike-rentals', href: '/shop', cta: 'Shop the Beach Collections', ids: ['wrightsville-beach-oystercatcher-printed-garment-dyed-tee', 'daymark-corduroy-cap-wrightsville-beach', 'sea-oats-carolina-coast-insulated-stainless-tumbler-20-oz'] },
  { file: 'things-to-do/fat-bike-rentals.html', shelf: 'ttd-fatbike', page: '/things-to-do/fat-bike-rentals', href: '/shop/carolina-beach', cta: 'Shop the Carolina Beach Collection', ids: ['carolina-beach-lifeguard-stand-embroidered-crewneck-sweatshirt', 'carolina-beach-megalodon-tooth-printed-canvas-tote', 'the-pelican-corduroy-cap-carolina-beach'] },
  { file: 'things-to-do/film-tours.html', shelf: 'ttd-film', page: '/things-to-do/film-tours', href: '/shop/wilmington', cta: 'Shop the Wilmington Collection', ids: ['airlie-oak-wilmington-printed-garment-dyed-tee', 'daymark-blue-crab-crewneck', 'airlie-oak-framed-art-print-wrightsville-beach-and-wilmington'] },
  { file: 'things-to-do/golf-cart-rentals.html', shelf: 'ttd-golfcart', page: '/things-to-do/golf-cart-rentals', href: '/shop', cta: 'Shop the Beach Collections', ids: ['the-pelican-embroidered-crewneck-carolina-beach', 'kure-beach-sea-turtle-printed-garment-dyed-tee', 'the-pelican-corduroy-cap-carolina-beach'] },
  { file: 'things-to-do/jet-ski-rentals.html', shelf: 'ttd-jetski', page: '/things-to-do/jet-ski-rentals', href: '/shop', cta: 'Shop the Beach Collections', ids: ['wrightsville-beach-sailfish-printed-garment-dyed-tee', 'carolina-beach-megalodon-tooth-illustration-printed-garment-dyed-tee', 'daymark-corduroy-cap-wrightsville-beach'] },
  { file: 'things-to-do/museums.html', shelf: 'ttd-museums', page: '/things-to-do/museums', href: '/shop/wilmington', cta: 'Shop the Wilmington Collection', ids: ['azalea-wilmington-printed-garment-dyed-tee', 'airlie-oak-wilmington-all-over-print-tote-bag', 'airlie-oak-framed-art-print-wrightsville-beach-and-wilmington'] },
  { file: 'things-to-do/scooter-rentals.html', shelf: 'ttd-scooter', page: '/things-to-do/scooter-rentals', href: '/shop', cta: 'Shop the Beach Collections', ids: ['sea-oats-carolina-coast-printed-garment-dyed-tee', 'blue-crab-carolina-coast-insulated-stainless-water-bottle-20-oz', 'the-pelican-corduroy-cap-carolina-beach'] },
  { file: 'things-to-do/wellness.html', shelf: 'ttd-wellness', page: '/things-to-do/wellness', href: '/shop', cta: 'Shop the Beach Collections', ids: ['kure-beach-sanderling-printed-garment-dyed-tee', 'sea-oats-carolina-coast-insulated-stainless-tumbler-20-oz', 'the-blue-crab-canvas-tote-kure-beach'] },
];
const beachCard = (i, page) => `<li><a class="bms-card" href="/shop/products/${esc(i.id)}" data-sl-event="guide_merch_click" data-sl-page="${esc(page)}" data-sl-product="${esc(i.id)}"><span class="bms-ph"><img src="${esc(sized(i.img, 800))}" alt="${esc(i.alt || i.name)}" width="800" height="1000" loading="lazy" decoding="async"></span><span class="bms-meta"><span class="bms-name">${esc(i.name)}</span><span class="bms-price">${esc(money(i))}</span></span></a></li>`;
const beachBlock = (spec) => {
  const items = spec.ids.map((id) => {
    const i = byId.get(id);
    if (!i || retired.has(id)) throw new Error(`beach merch: ${id} is missing or retired in shop-catalog.json`);
    if (!/^https:\/\/cdn\.shopify\.com\//.test(i.img || '')) throw new Error(`beach merch: ${id} has no Shopify CDN image`);
    return i;
  });
  return `<ul class="bms-row">\n${items.map((i) => beachCard(i, spec.page)).join('\n')}\n</ul>\n<p class="bms-act"><a class="bms-cta" href="${esc(spec.href)}" data-sl-event="guide_merch_click" data-sl-page="${esc(spec.page)}">${esc(spec.cta)}</a></p>\n<p class="bms-ship">Free US shipping on orders of $75 or more.</p>`;
};
const checking = process.argv.includes('--check');
for (const spec of BEACH_MERCH) {
  const marker = `beach-merch-${spec.shelf}`;
  const page = fs.readFileSync(spec.file, 'utf8');
  const re = new RegExp(`(<!--SHOP-STATIC:${marker}-->)[\\s\\S]*?(<!--/SHOP-STATIC:${marker}-->)`);
  if (!re.test(page)) { console.error(`${spec.file}: missing <!--SHOP-STATIC:${marker}-->`); process.exit(1); }
  const next = sharpenHtml(page.replace(re, (_, a, z) => `${a}\n${beachBlock(spec)}\n${z}`)).html;
  if (checking) { if (next !== page) { console.error(`${spec.file} beach merch is stale: run node tools/build-shop-static.mjs`); process.exit(1); } }
  else fs.writeFileSync(spec.file, next);
}

if (checking) { if (html !== fs.readFileSync('shop.html', 'utf8')) { console.error('shop.html static blocks are stale: run node tools/build-shop-static.mjs'); process.exit(1); } console.log('shop static blocks current'); }
else { fs.writeFileSync('shop.html', html); console.log(`shop.html: ${collections.length} collection blocks, ${cards.length} cards, ${faq.length} FAQ entries`); }
