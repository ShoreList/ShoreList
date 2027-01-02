// Builds three local gift guides from live Shopify product JSON.
// Run: node tools/build-local-gift-guides.mjs
// Does not read or write shop.html or shop-catalog.json.
// Prices, colors, sizes and images come from https://shorelist.myshopify.com/products/<handle>.json
import fs from 'node:fs';

const SITE = 'https://shorelist.net';
const HOLIDAY = 'Need a gift with no shipping wait? Give the ShoreList Gift Card. It is delivered instantly by email, ready to forward or print.';
const CHECKOUT = 'Shipping cost and the delivery estimate for your address are shown at checkout, before you pay.';

const HANDLES = {
  beanie: 'daymark-cuffed-beanie-wrightsville-beach',
  cap: 'daymark-corduroy-cap-wrightsville-beach',
  pillow: 'airlie-oak-wilmington-throw-pillow',
  airlieTee: 'airlie-oak-wilmington-printed-garment-dyed-tee',
  azaleaTee: 'azalea-wilmington-printed-garment-dyed-tee',
  camelliaTee: 'camellia-wilmington-printed-garment-dyed-tee',
  airlieTote: 'airlie-oak-wilmington-all-over-print-tote-bag',
  scallopTee: 'wrightsville-beach-scallop-shell-printed-garment-dyed-tee',
  sailfishTee: 'wrightsville-beach-sailfish-printed-garment-dyed-tee',
  sailfishTote: 'wrightsville-beach-sailfish-printed-canvas-tote',
  tumbler: 'sea-oats-carolina-coast-insulated-stainless-tumbler-20-oz',
  crew: 'the-sloop-embroidered-crewneck-wrightsville-beach',
};

const BLOCKED = /varsity hoodie|varsity tee|heavyweight hoodie|beach chair|megalodon|umbrella/i;

const FACTS = {};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const strip = (html) => String(html || '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const money = (n) => {
  const x = Math.round(Number(n) * 100) / 100;
  if (!Number.isFinite(x)) throw new Error('bad price ' + n);
  return Number.isInteger(x) ? String(x) : x.toFixed(2);
};
const dash = (s) => String(s).replace(/\u2014/g, ', ').replace(/\u2013/g, '-');

function sized(src) {
  const u = new URL(src);
  if (!/_800x\.(jpe?g|png|webp)$/i.test(u.pathname)) u.pathname = u.pathname.replace(/(\.(jpe?g|png|webp))$/i, '_800x$1');
  return u.toString();
}

async function load(handle) {
  const res = await fetch('https://shorelist.myshopify.com/products/' + handle + '.json');
  if (!res.ok) throw new Error(handle + ' HTTP ' + res.status);
  const body = await res.json();
  if (!body.product) throw new Error(handle + ' had no product');
  return body.product;
}

const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'];
function optionSummary(product, variants) {
  const parts = [];
  for (const opt of product.options || []) {
    const key = 'option' + opt.position;
    const values = [];
    for (const v of variants) {
      const val = v[key];
      if (val && !values.includes(val)) values.push(val);
    }
    if (/size/i.test(opt.name)) {
      values.sort((a, b) => {
        const ia = SIZE_ORDER.indexOf(String(a).toUpperCase());
        const ib = SIZE_ORDER.indexOf(String(b).toUpperCase());
        if (ia === -1 && ib === -1) return 0;
        if (ia === -1) return 1;
        if (ib === -1) return -1;
        return ia - ib;
      });
    }
    if (values.length) parts.push(opt.name + ': ' + values.join(', '));
  }
  return parts.join('. ');
}

function pickImage(product, variants) {
  const ids = new Set(variants.map((v) => v.id));
  const imgs = product.images || [];
  return imgs.find((im) => (im.variant_ids || []).some((id) => ids.has(id))) || imgs[0];
}

function buildItem(product) {
  if (BLOCKED.test(product.title)) throw new Error('blocked product: ' + product.title);
  const variants = (product.variants || []).filter((v) => v.available !== false);
  if (!variants.length) throw new Error(product.handle + ' has no available variants');
  const prices = variants.map((v) => Number(v.price));
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const image = pickImage(product, variants);
  if (!image || !image.src) throw new Error(product.handle + ' has no image');
  const body = strip(product.body_html).toLowerCase();
  const facts = (FACTS[product.handle] || []).filter(([phrase]) => body.includes(phrase)).map(([, sentence]) => sentence);
  const options = optionSummary(product, variants);
  const line = dash([options, ...facts].filter(Boolean).join('. ').replace(/\.\.+/g, '.'));
  if (/souvenir/i.test(line) || /souvenir/i.test(product.title)) throw new Error('souvenir in product copy: ' + product.handle);
  const alt = dash(image.alt && !/^(image|photo|picture|img|logo|banner|untitled)\b\.?$/i.test(image.alt.trim()) ? image.alt : product.title);
  return {
    handle: product.handle,
    title: dash(product.title),
    desc: dash(product.title),
    url: 'https://shorelist.myshopify.com/products/' + product.handle,
    min, max,
    priceText: min === max ? '$' + money(min) : '$' + money(min) + ' to $' + money(max),
    image: sized(image.src),
    alt,
    width: image.width || 800,
    height: image.height || 800,
    lookbook: /lookbook/i.test(image.src),
    line,
    variants: variants.length,
  };
}

function card(item) {
  const disclosure = item.lookbook ? '<small class="gg-line">AI-generated lookbook</small>' : '';
  return `<li><a href="${esc(item.url)}" data-item-id="${esc(item.handle)}"><img src="${esc(item.image)}" alt="${esc(item.alt)}" width="${item.width}" height="${item.height}" loading="lazy" decoding="async"/>${disclosure}<span class="gg-name">${esc(item.title)}</span><span class="gg-price">${esc(item.priceText)}</span><span class="gg-line">${esc(item.line)}</span></a></li>`;
}

function section(id, heading, intro, items) {
  if (!items.length) return '';
  return `<section class="gg-sec" id="${id}" aria-labelledby="${id}-h"><h2 id="${id}-h">${heading}</h2><p>${intro}</p><ul class="gg-grid">${items.map(card).join('')}</ul></section>`;
}

function page({ slug, title, desc, eye, h1, lede, body, products }) {
  const crumbs = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'ShoreList', item: SITE + '/' },
    { '@type': 'ListItem', position: 2, name: 'Shop', item: SITE + '/shop' },
    { '@type': 'ListItem', position: 3, name: eye, item: SITE + '/' + slug },
  ] };
  const list = { '@context': 'https://schema.org', '@type': 'ItemList', name: title, itemListElement: products.map((item, n) => ({
    '@type': 'ListItem', position: n + 1, item: {
      '@type': 'Product', name: item.title, url: item.url, image: item.image,
      description: item.desc || item.title,
      brand: { '@type': 'Brand', name: 'ShoreList' },
      offers: item.min === item.max
        ? { '@type': 'Offer', priceCurrency: 'USD', price: item.min, url: item.url }
        : { '@type': 'AggregateOffer', priceCurrency: 'USD', lowPrice: item.min, highPrice: item.max, offerCount: item.variants, url: item.url },
    },
  })) };
  const faqs = body.faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } }));
  const faqLd = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs };
  const lds = [crumbs, list, faqLd].map((o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join('\n');
  const faqHtml = `<section class="tp-faq" id="faq"><h2>Questions</h2>${body.faqs.map(([q, a]) => `<h3>${esc(q)}</h3><p>${a}</p>`).join('')}</section>`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="google-site-verification" content="3JjpZAoyT4PeULTXMoVbipWnRfQvZCUpEgURuR2lMWg" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover"/>
<meta name="theme-color" content="#0E1F33"/>
<meta name="robots" content="index,follow"/>
<link rel="canonical" href="${SITE}/${slug}"/>
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}"/>
<meta property="og:title" content="${esc(title)}"/><meta property="og:description" content="${esc(desc)}"/><meta property="og:type" content="website"/><meta property="og:url" content="${SITE}/${slug}"/>
<meta property="og:image" content="${SITE}/og-home.jpg"/><meta name="twitter:card" content="summary_large_image"/><meta name="twitter:image" content="${SITE}/og-home.jpg"/>
<link rel="icon" href="/favicon.ico"/><link rel="apple-touch-icon" href="/icons/apple-touch-icon.png"/>
<script>document.documentElement.className+=' js'</script>
<script>
window.addEventListener('load',function(){
  function load(){
    if(document.querySelector('script[data-sl-ga]'))return;
    var tag=document.createElement('script');
    tag.async=true;
    tag.setAttribute('data-sl-ga','1');
    tag.src='https://www.googletagmanager.com/gtag/js?id=G-EN91RH3PZV';
    document.head.appendChild(tag);
  }
  document.addEventListener('pointerdown',load,{once:true,passive:true});
  setTimeout(function(){if(window.requestIdleCallback)requestIdleCallback(load);else load();},5000);
});
</script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-EN91RH3PZV');</script>
<link rel="manifest" href="/manifest.webmanifest"/>

${lds}
<link rel="stylesheet" href="/events.css"/>
<link rel="stylesheet" href="/luxe.css"/>
<link rel="stylesheet" href="/tokens.css"/>
<link rel="stylesheet" href="/store-pages.css"/>
<script data-idle="/luxe.js"></script>
<link rel="preload" as="font" type="font/woff2" href="/fonts/dm-sans-400-latin.woff2" crossorigin/><link rel="preload" as="font" type="font/woff2" href="/fonts/libre-caslon-display-400-latin.woff2" crossorigin/><style id="sl-fonts">@font-face{font-family:"DM Sans";font-style:normal;font-weight:400;font-display:swap;src:url("/fonts/dm-sans-400-latin.woff2") format("woff2")}@font-face{font-family:"DM Sans";font-style:normal;font-weight:500;font-display:swap;src:url("/fonts/dm-sans-500-latin.woff2") format("woff2")}@font-face{font-family:"Libre Caslon Display";font-style:normal;font-weight:400;font-display:swap;src:url("/fonts/libre-caslon-display-400-latin.woff2") format("woff2")}@font-face{font-family:"Libre Caslon Text";font-style:normal;font-weight:400;font-display:swap;src:url("/fonts/libre-caslon-text-400-latin.woff2") format("woff2")}@font-face{font-family:"DM Mono";font-style:normal;font-weight:400;font-display:swap;src:url("/fonts/dm-mono-400-latin.woff2") format("woff2")}@font-face{font-family:"DM Mono";font-style:normal;font-weight:500;font-display:swap;src:url("/fonts/dm-mono-500-latin.woff2") format("woff2")}</style>
</head>
<body class="ev-page">
<a class="skip-link" href="#main">Skip to content</a>
<nav class="ev-nav" aria-label="Primary"><a class="nav-logo" href="/" aria-label="ShoreList home">Shore<span>List</span></a><div class="nav-right"><a href="/shop">Shop</a><a href="/events">Events</a><a href="/things-to-do">Things to Do</a><a class="nav-book" href="/things-to-do">Book Experiences</a></div></nav>
<main id="main">
<header class="ev-hero ev-hero-sub">
  <div class="ev-wrap">
    <p class="ev-eye"><i></i>${esc(eye)}</p>
    <h1>${esc(h1)}</h1>
    <p class="ev-lede">${lede}</p>
  </div>
</header>
<section id="events-feed" aria-label="${esc(eye)}">
<div class="ef-in"><div class="tp-in gg-wide">
${body.html}
${faqHtml}
</div></div></section>
</main>
<footer class="ev-foot"><div>&copy; 2027 ShoreList LLC &middot; Wilmington, NC &amp; the Beaches</div><div><a href="/events">Events Guide</a><a href="/things-to-do">Things to Do</a><a href="/shore-picks">Shore Picks</a><a href="/where-to-stay">Where to Stay</a><a href="/wilmington-weather">Weather</a><a href="/guides">PDF Guides</a><a href="/prints">Art Prints</a><a href="/shipping-returns">Shipping &amp; Returns</a><a href="/size-guide">Size Guide</a><a href="/gift-guide">Gift Guide</a><a href="/wilmington-nc-gifts">Wilmington NC gifts</a><a href="/shop/wrightsville-beach">Wrightsville Beach souvenirs</a><a href="/wrightsville-beach-christmas-ornament">Wrightsville Beach Christmas ornament</a><a href="/how-we-verify">How we verify</a><a href="/legal">Privacy &amp; Terms</a></div></footer>
<script data-idle="/shore-plus.js"></script>
</body>
</html>
`;
}

function guides(current) {
  const all = [
    ['/wilmington-nc-gifts', 'Wilmington NC gifts'],
    ['/shop/wrightsville-beach', 'Wrightsville Beach souvenirs'],
    ['/wrightsville-beach-christmas-ornament', 'Wrightsville Beach Christmas ornament'],
  ];
  const links = all.filter(([href]) => href !== '/' + current).map(([href, name]) => `<a href="${href}">${name}</a>`).join(' and ');
  return `<p>See ${links}, or browse the whole <a href="/shop">shop</a>. Prices below are the item prices before shipping and tax. ${HOLIDAY} ${CHECKOUT} Made to order pieces cannot be returned for a change of mind. Damaged, defective or misprinted pieces are covered on the <a href="/shipping-returns">shipping and returns</a> page.</p>`;
}

function assertCopy(html, slug) {
  if (/\u2014|\u2013|&mdash;|&ndash;/.test(html)) throw new Error(slug + ' has an em or en dash');
  if (/battleship|beach club|yacht/i.test(html)) throw new Error(slug + ' has banned wording');
  if (BLOCKED.test(html)) throw new Error(slug + ' names a dropped product');
  const headings = html.match(/<h[1-3]\b[^>]*>[\s\S]*?<\/h[1-3]>/gi) || [];
  for (const h of headings) if (/johnnie|mercer/i.test(h)) throw new Error(slug + ' uses the pier name in a heading');
  const cards = html.match(/class="gg-(?:name|line)">[^<]*/g) || [];
  for (const c of cards) if (/souvenir/i.test(c)) throw new Error(slug + ' uses souvenir in a product name or card line');
}

const by = new Map();
for (const handle of Object.values(HANDLES)) by.set(handle, buildItem(await load(handle)));
const get = (key) => {
  const item = by.get(HANDLES[key]);
  if (!item) throw new Error('missing ' + key);
  return item;
};

for (const item of by.values()) {
  if (!(item.min > 0)) throw new Error(item.handle + ' has no live price');
}

for (const item of by.values()) {
  const head = await fetch(item.image, { method: 'HEAD' });
  if (!head.ok) throw new Error(item.handle + ' image HTTP ' + head.status + ' ' + item.image);
}

const note = `${HOLIDAY} ${CHECKOUT}`;
const under50 = (list) => list.filter((i) => i.max < 50);
const over50 = (list) => list.filter((i) => i.max >= 50);

const wilmingtonProducts = ['beanie', 'pillow', 'airlieTee', 'azaleaTee', 'camelliaTee', 'airlieTote', 'crew'].map(get);
const beachProducts = ['beanie', 'scallopTee', 'sailfishTee', 'cap', 'tumbler', 'sailfishTote', 'crew'].map(get);

const pages = [
  {
    slug: 'wilmington-nc-gifts',
    title: 'Wilmington NC Gifts | ShoreList Shop',
    desc: 'Wilmington NC gifts from ShoreList at the current shop price. A beanie, the Airlie Oak pillow, printed tees and a tote, then an embroidered crewneck.',
    eye: 'Wilmington NC gifts',
    h1: 'Wilmington NC gifts from ShoreList',
    lede: 'A Wilmington NC gift that names a real place is easier to give than a generic shell. This page lists pieces that are on the public shop today. Every price is the current item price from the shop.',
    products: wilmingtonProducts,
    html: `<p>People usually want a Wilmington NC gift for a host on Front Street, a neighbor, or a visitor who walked the Wilmington Riverwalk and still has room in a suitcase. The useful ones name the city or the beach a short drive east. Airlie Gardens is a public garden at 300 Airlie Road in Wilmington, a few minutes northeast of downtown and close to Wrightsville Beach. The Airlie Oak on the tee, pillow and tote is an illustration of that tree. ShoreList is an independent company and is not affiliated with, sponsored by or endorsed by Airlie Gardens. Visit details are on <a href="https://www.airliegardens.org/plan-your-visit">the garden's own site</a>.</p>
<p>Wrightsville Beach is the strand the beanie and the crewneck point to. Banks Channel is the sheltered water on the sound side. Wrightsville Beach fishing pier is the fishing pier on the ocean side. The pier's own site describes it as the first concrete fishing pier in North Carolina, in the heart of Wrightsville Beach, extending more than 1,200 feet into the Atlantic. ShoreList is not affiliated with the pier and does not use its logo. Hours and rules are on <a href="https://johnniemercersfishingpier.com/">the pier's own site</a>. South of the strand, Masonboro Inlet lies between Wrightsville Beach and Masonboro Island. Masonboro Island is undeveloped and reached by boat, not by a road from the beach.</p>
${guides('wilmington-nc-gifts')}
${section('under-50', 'Under $50', 'Colors and sizes are the ones currently on each product page.', under50(wilmingtonProducts))}
${section('larger', 'A larger gift', 'The colors listed on the card are the colors in the live product data.', over50(wilmingtonProducts))}`,
    faqs: [
      ['What Wilmington NC gifts are on this page?', 'A beanie, the Airlie Oak pillow, printed tees, a tote and one embroidered crewneck. The price on the card is the current item price, before shipping and tax.'],
      ['When should a gift be ordered?', HOLIDAY + ' ' + CHECKOUT],
      ['Is ShoreList part of Airlie Gardens or the fishing pier?', 'No. ShoreList is an independent Wilmington company. Naming Airlie Gardens or the pier describes the place. ShoreList is not affiliated with, sponsored by or endorsed by either of them.'],
    ],
  },
  {
    slug: 'wrightsville-beach-souvenirs',
    title: 'Wrightsville Beach Souvenirs | ShoreList Shop',
    desc: 'Wrightsville Beach pieces from ShoreList: a beanie, printed tees, a cap, a tumbler, a tote and an embroidered crewneck, at the current shop price.',
    eye: 'Wrightsville Beach',
    h1: 'Wrightsville Beach pieces to take home',
    lede: 'These Wrightsville Beach pieces name the beach in a small way: a sloop, the letters WB, or a printed shorebird. The price on each card is the current shop price.',
    products: beachProducts,
    html: `<p>A Wrightsville Beach piece works when the person who gets it can tell where it is from without a long explanation. The beanie, the printed tees, the cap and the tumbler are the smaller gifts. The sailfish tote and the sloop crewneck are the larger ones. None of these is a town seal or a photo of a landmark.</p>
<p>On the ocean side, Wrightsville Beach fishing pier is the fishing pier in the heart of Wrightsville Beach. Its own site says it was the first concrete fishing pier in North Carolina and that it extends more than 1,200 feet into the Atlantic. That is a landmark, not a partnership. ShoreList does not use the pier's logo. Check hours on <a href="https://johnniemercersfishingpier.com/">the pier's own site</a>. Banks Channel is the calmer water on the sound side. Lees Cut Bridge on the Loop at Wrightsville Beach is closed for construction, so that route is not a walk right now. Wrightsville Beach Park is still on the sound side of Banks Channel. Masonboro Inlet is the inlet south of the strand, between Wrightsville Beach and Masonboro Island. The island is undeveloped and reached by boat.</p>
${guides('wrightsville-beach-souvenirs')}
${section('under-50', 'Under $50', 'Each card lists the colors and sizes available right now.', under50(beachProducts))}
${section('larger', 'A larger gift', 'Card colors come from the live product, not from a fixed list.', over50(beachProducts))}`,
    faqs: [
      ['What should I look for in a Wrightsville Beach gift?', 'A piece that names Wrightsville Beach, uses the letters WB, or carries the sloop used on these goods. This page lists a beanie, printed tees, a cap, a tumbler, a tote and one crewneck.'],
      ['Will a gift arrive by a set date?', HOLIDAY + ' ' + CHECKOUT],
    ],
  },
  {
    slug: 'wrightsville-beach-christmas-ornament',
    title: 'Wrightsville Beach Christmas Ornament | ShoreList',
    desc: 'The Wrightsville Beach Christmas ornament is not on the public shop right now. These Wrightsville Beach pieces are, at the current shop price.',
    eye: 'Christmas ornament',
    h1: 'Wrightsville Beach Christmas ornament',
    lede: 'The Wrightsville Beach Christmas ornament is not on the public shop right now. The cards below are Wrightsville Beach pieces that are, at today\'s shop price.',
    products: beachProducts,
    html: `<p>The 2026 ceramic ornament is not on the public shop, so this page does not link to it and does not quote a price for it. The cards below are Wrightsville Beach pieces that are for sale. Open a product page before you pay. The delivery estimate there is for your address, and this page does not add one.</p>
<p>Wrightsville Beach in December is quieter than July. Banks Channel is still the sheltered water on the sound side of the island. Wrightsville Beach fishing pier is still the fishing pier on the strand. The pier's own site is the place to see whether it is open. ShoreList is not affiliated with the pier. Airlie Gardens, at 300 Airlie Road in Wilmington, is a separate stop a few minutes northeast of downtown and close to the beach. The garden publishes its own visit details. ShoreList is not affiliated with Airlie Gardens. Lees Cut Bridge on the Loop is closed for construction, so that route is not a walk right now. Masonboro Inlet and Masonboro Island are south of the strand. The island is undeveloped and reached by boat.</p>
${guides('wrightsville-beach-christmas-ornament')}
${section('pair', 'Wrightsville Beach pieces', 'Each card uses the live product title, price, photo and the options currently for sale.', under50(beachProducts))}
${section('larger', 'If you want something larger', 'The larger pieces on this page, at the current shop price.', over50(beachProducts))}`,
    faqs: [
      ['Is the Wrightsville Beach Christmas ornament for sale here?', 'Not on the public shop right now. This page does not link to it. The cards are other Wrightsville Beach pieces that are for sale, at the prices shown.'],
      ['What is on this page instead?', 'A beanie, two printed tees, a cap, a tumbler, a tote and one crewneck, at the prices shown.'],
      ['Can you promise a delivery date?', HOLIDAY + ' ' + CHECKOUT],
    ],
  },
];

for (const spec of pages) {
  if (spec.title.length < 25 || spec.title.length > 62) throw new Error(spec.slug + ' title length ' + spec.title.length);
  if (spec.desc.length < 70 || spec.desc.length > 165) throw new Error(spec.slug + ' description length ' + spec.desc.length + ': ' + spec.desc);
  const html = page({ ...spec, body: { html: spec.html, faqs: spec.faqs } });
  assertCopy(html, spec.slug);
  const visiblePrices = [...html.matchAll(/class="gg-price">([^<]+)</g)].map((m) => m[1]);
  const expected = spec.products.map((i) => i.priceText);
  if (visiblePrices.join('|') !== expected.join('|')) throw new Error(spec.slug + ' prices drifted: ' + visiblePrices.join(', '));
  fs.writeFileSync(new URL('../' + spec.slug + '.html', import.meta.url), html);
  console.log(spec.slug, 'title', spec.title.length, 'desc', spec.desc.length, 'products', spec.products.map((i) => i.title + ' ' + i.priceText).join('; '));
}

console.log('holiday:', HOLIDAY);
