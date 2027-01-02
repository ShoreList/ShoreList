// Builds /size-guide, /shipping-returns, /gift-guide, town shop pages and /shop/harbor-goods.
// Run: node tools/build-store-pages.mjs
// The gift guide is generated from shop-catalog.json (read only) so every link, name and price is the catalog's.
// tools/check-site.mjs fails if a gift-guide link is not a live catalog item, so re-run this after the catalog changes.
import fs from 'node:fs';
import { liveCategories, KINDS } from './shop-categories.mjs';
import { aggregateOffer, loadVariantBook } from './aggregate-offer.mjs';
// Optional: test fixtures copy this builder without the gift card module.
const gc = await import('./gift-card.mjs').catch(() => null);
const giftCardBlock = gc ? gc.giftCardBlock : () => '';
const GIFT_CSS = gc ? gc.GIFT_CSS : '';
const GIFT_CATS = gc ? gc.GIFT_CATS : [];

const SITE = 'https://shorelist.net';
const MAIL = 'rj@shorelist.net';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cat = JSON.parse(fs.readFileSync(new URL('../shop-catalog.json', import.meta.url), 'utf8'));
const houseUrl = new URL('../shop-beach-house.json', import.meta.url);
const houseBook = fs.existsSync(houseUrl) ? JSON.parse(fs.readFileSync(houseUrl, 'utf8')) : { items: [] }; // optional: no file, no Beach House page
const variantBook = loadVariantBook(new URL('../', import.meta.url));
const byId = new Map(cat.items.map((i) => [i.id, i]));
const shopOffer = (i, extra = {}) => (i.from
  ? aggregateOffer(i, { book: variantBook, url: extra.url || i.url, availability: extra.availability, offerCount: extra.offerCount })
  : { '@type': 'Offer', priceCurrency: 'USD', price: i.price, ...(extra.availability ? { availability: extra.availability } : {}), url: extra.url || i.url });

const FOOT = `<footer class="ev-foot"><div>&copy; 2027 ShoreList LLC &middot; Wilmington, NC &amp; the Beaches</div><div><a href="/events">Events Guide</a><a href="/things-to-do">Things to Do</a><a href="/shore-picks">Shore Picks</a><a href="/where-to-stay">Where to Stay</a><a href="/wilmington-weather">Weather</a><a href="/guides">PDF Guides</a><a href="/prints">Art Prints</a><a href="/shipping-returns">Shipping &amp; Returns</a><a href="/size-guide">Size Guide</a><a href="/gift-guide">Gift Guide</a><a href="/how-we-verify">How we verify</a><a href="/legal">Privacy &amp; Terms</a></div></footer>`;
const NAV = `<nav class="ev-nav" aria-label="Primary"><a class="nav-logo" href="/" aria-label="ShoreList home">Shore<span>List</span></a><div class="nav-right"><a href="/shop">Shop</a><a href="/events">Events</a><a href="/things-to-do">Things to Do</a><a class="nav-book" href="/things-to-do">Book Experiences</a></div></nav>`;

// The Gear and Home page is a shop page: it gets the shop header (Shop, Gift finder, Search, and the Bag that shop-cart.js
// adds), with the link back to /shop kept on a phone, where the site header hides its text links.
const SHOP_NAV = `<nav class="ev-nav shop-mini" aria-label="Primary"><a class="nav-logo" href="/" aria-label="ShoreList home">Shore<span>List</span></a><div class="nav-right"><a class="sm-shop" href="/shop">Shop</a><a href="/gift-guide">Gift finder</a><button type="button" class="sl-srch" aria-label="Search ShoreList"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg><span>Search</span></button></div></nav>`;
const SHOP_TAIL = `<script src="/attrib.js" defer></script>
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
`;

function page({ slug, title, desc, eye, h1, lede, body, ld = [], wide = false, ogImage = `${SITE}/img/hero/wb-banks-1920.webp`, orderBy = false, nav = NAV, tail = '', head = '' }) {
  const crumbs = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'ShoreList', item: SITE + '/' },
    { '@type': 'ListItem', position: 2, name: 'Shop', item: SITE + '/shop' },
    { '@type': 'ListItem', position: 3, name: eye, item: `${SITE}/${slug}` }] };
  const lds = [crumbs, ...ld].map((o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join('\n');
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
<meta property="og:image" content="${ogImage}"/><meta name="twitter:card" content="summary_large_image"/><meta name="twitter:image" content="${ogImage}"/>
<link rel="icon" href="/favicon.ico"/><link rel="apple-touch-icon" href="/icons/apple-touch-icon.png"/>
<script>document.documentElement.className+=' js'</script>${orderBy ? `\n<script>(function(){document.documentElement.setAttribute('data-orderby',Date.now()<Date.UTC(2026,11,9,5,0,0)?'on':'off');})();</script>\n<style>.order-by{display:none}html[data-orderby="on"] .order-by{display:block}</style>` : ''}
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
<link rel="stylesheet" href="/store-pages.css"/>${head}
<script src="/site-header.js" data-sl-src="/site-header.js" defer></script>
<script data-idle="/luxe.js"></script>
<link rel="preload" as="font" type="font/woff2" href="/fonts/dm-sans-400-latin.woff2" crossorigin/><link rel="preload" as="font" type="font/woff2" href="/fonts/libre-caslon-display-400-latin.woff2" crossorigin/><style id="sl-fonts">@font-face{font-family:"DM Sans";font-style:normal;font-weight:400;font-display:swap;src:url("/fonts/dm-sans-400-latin.woff2") format("woff2")}@font-face{font-family:"DM Sans";font-style:normal;font-weight:500;font-display:swap;src:url("/fonts/dm-sans-500-latin.woff2") format("woff2")}@font-face{font-family:"Libre Caslon Display";font-style:normal;font-weight:400;font-display:swap;src:url("/fonts/libre-caslon-display-400-latin.woff2") format("woff2")}@font-face{font-family:"Libre Caslon Text";font-style:normal;font-weight:400;font-display:swap;src:url("/fonts/libre-caslon-text-400-latin.woff2") format("woff2")}@font-face{font-family:"DM Mono";font-style:normal;font-weight:400;font-display:swap;src:url("/fonts/dm-mono-400-latin.woff2") format("woff2")}@font-face{font-family:"DM Mono";font-style:normal;font-weight:500;font-display:swap;src:url("/fonts/dm-mono-500-latin.woff2") format("woff2")}</style>
</head>
<body class="ev-page">
<a class="skip-link" href="#main">Skip to content</a>
${nav}
<main id="main">
<header class="ev-hero ev-hero-sub">
  <div class="ev-wrap">
    <p class="ev-eye"><i></i>${esc(eye)}</p>
    <h1>${h1}</h1>
    <p class="ev-lede">${lede}</p>
  </div>
</header>
<section id="events-feed" aria-label="${esc(eye)}">
<div class="ef-in"><div class="tp-in${wide ? ' gg-wide' : ''}">
${body}
</div></div></section>
</main>
${FOOT}
${tail}<script data-idle="/shore-plus.js"></script>
</body>
</html>
`;
}

// ---------------------------------------------------------------- size guide
// Source for the chart: the garment maker's published spec sheet for the 9.5 oz fleece crewneck (style 1566), read via
// SanMar's spec sheet page on 2026-11-21 and matched by a second spec sheet (style 1567). Chart applies to the embroidered crewnecks only. Brand names stay out of customer copy.
const fleece = [
  ['S', '21', '27&frac12;'], ['M', '23', '28&frac12;'], ['L', '25', '29&frac12;'],
  ['XL', '26&frac12;', '30&frac12;'], ['2XL', '28', '31&frac12;'], ['3XL', '29&frac12;', '32&frac12;'],
];
const around = ['42', '46', '50', '53', '56', '59'];
const sizeTable = `<div class="tp-tbl" role="region" aria-label="Size chart, scrolls sideways on small screens" tabindex="0"><table>
<caption>Embroidered crewnecks, garment measurements in inches</caption>
<thead><tr><th scope="col">Size</th><th scope="col">Chest, flat</th><th scope="col">Chest, around</th><th scope="col">Length</th></tr></thead>
<tbody>
${fleece.map((r, i) => `<tr><th scope="row">${r[0]}</th><td>${r[1]}</td><td>${around[i]}</td><td>${r[2]}</td></tr>`).join('\n')}
</tbody></table></div>`;

const sizeBody = `<h2>How to measure</h2>
<p>The most reliable method is also the least glamorous. Lay a crewneck or sweatshirt you already like flat on a bed, and measure it the way the chart does.</p>
<ul>
<li><strong>Chest, flat.</strong> Straight across the chest, one inch below the underarm seam.</li>
<li><strong>Length.</strong> From the high point of the shoulder, beside the collar, down the back to the hem.</li>
</ul>
<p>Match those numbers to the chart. If you land between two sizes, choose by the garment you love, not by the size on its tag.</p>

<h2>Embroidered crewnecks</h2>
<p>These are garment measurements: the piece laid flat, not your body. Chest, around is simply the flat width doubled, so you can compare it to a tape measure worn around the chest with room to move.</p>
${sizeTable}
<p class="tp-src">Source: the garment maker&rsquo;s published spec sheet, in inches, garment laid flat. The sheet gives no sleeve length, so we do not show one. Checked November 21, 2026.</p>
<p class="tp-note">Allow about an inch either way. The pieces are garment-dyed, which means they are dyed after they are sewn, so color and size both move a little from one piece to the next.</p>
<p class="tp-src">This chart is for the four embroidered crewnecks. If a product page shows its own size information, that page wins.</p>

<h2>Everything else</h2>
<p>Corduroy caps, cuffed beanies, printed tees, totes and beach gear do not have a chart here yet. We would rather leave a gap than print a number we could not source to the maker. Sizing for each piece is shown on its product page.</p>
<p>If it is not there, or you are deciding between two sizes, write to us with the piece and your usual size, and we will answer with what we can confirm.</p>
<p><a class="tp-mail" href="mailto:${MAIL}?subject=Fit%20question">Ask about fit: ${MAIL}</a></p>

<h2>Made to order, so ask first</h2>
<p>Every piece is made after you order. A size swap after the fact is not something we can promise, which is why a fit question beforehand is welcome. The <a href="/shipping-returns">shipping and returns page</a> explains what we can do when something arrives wrong.</p>`;

// ------------------------------------------------------- shipping and returns
const faq = [
  // Free US shipping on $75+ is a Shopify automatic discount created 2026-12-01 (US, $75 subtotal, shipping rates up to $25,
  // no product limit, so Gear and Home pieces count too; read via Admin API 2026-12-02); keep in step with FREE_SHIP in shop-cart.js.
  ['Is shipping free?', 'Free US shipping on orders of $75 or more, Gear and Home pieces included, applied automatically at checkout to any shipping rate up to $25. Below $75, the shipping cost for your address is shown at checkout before you pay. International shipping is charged at checkout.'],
  ['How long does an order take?', 'Every ShoreList Original is made after you order, and production begins after checkout. Our print partner says most orders ship within 2 to 7 business days of being submitted, and the exact time depends on the season, the product and the order size. Transit time applies after that. Gear and Home pieces are not made to order: they ship directly from their makers, on each maker\'s own schedule. The shipping method, cost and estimated delivery for your address are shown at checkout.'],
  ['Can I return something because I changed my mind or ordered the wrong size?', 'Because each ShoreList Original is made to order, we do not accept returns of Originals for a change of mind or a size preference. A size exchange applies only if the wrong size was sent. Gear and Home pieces ship directly from their makers, and a return depends on the maker: contact ShoreList at rj@shorelist.net with your order number before you send anything back, and we will tell you how that piece is handled. Customers in the EU, EEA or UK may have statutory withdrawal rights, which this policy does not limit.'],
  ['What if my order arrives damaged, defective or misprinted?', 'Write to rj@shorelist.net with your order number and photos, and we will arrange a replacement or refund at no cost. Report it within 30 days of delivery. Wrong size or wrong item sent also counts. For a Gear and Home piece, we will take it up with the maker for you.'],
  ['Do digital guides and prints ship?', 'No. PDF guides and art print files are downloads, and 7 percent North Carolina sales tax is added at checkout. If a file is missing or will not open, email rj@shorelist.net.'],
];
const shipBody = `<ul class="tp-short">
<li><strong>Originals are made after you order.</strong>No ShoreList Original is printed or stitched until you buy. That is why we cannot restock a returned Original, and why we say so up front. <a href="#beach-house">Gear and Home pieces</a> are not made to order and ship from their makers.</li>
<li><strong>One shop, one bag.</strong>Everything on the <a href="/shop">shop page</a> goes in one bag and checks out together. The organic cotton market tote is the one exception and checks out on its own page.</li>
<li><strong>The cost, before you pay.</strong>Shipping and tax are calculated at checkout and shown before you confirm.</li>
<li><strong>Problems get fixed.</strong>If a piece arrives damaged, defective or misprinted, write to us with photos and we will replace or refund it.</li>
</ul>

<h2>One shop</h2>
<p>The embroidered and printed apparel, the beach gear, the can coolers, the ornaments and the framed prints are all in the ShoreList shop and check out together in one bag. The organic cotton market tote is the one piece that opens on its own page and checks out there. Order it with other pieces and you get two orders, which may arrive on different days.</p>

<h2 id="beach-house">Gear and Home pieces</h2>
<p>The <a href="/shop/home-decor">Gear and Home</a> pieces come from independent makers and suppliers and ship directly from them, not from our print partners. They go in the same bag and check out together with ShoreList Originals, but they are not made to order, and an order with several pieces can arrive in more than one parcel. The made-to-order notes on this page are about ShoreList Originals. To return a Gear and Home piece, please contact ShoreList at <a href="mailto:${MAIL}">${MAIL}</a> with your order number before you send anything back; returns depend on the maker, and we will tell you how that piece is handled. If a piece arrives damaged, write to the same address with your order number and photos, and we will take it up with the maker for you.</p>

<h2>Shipping cost</h2>
<p>Free US shipping on orders of $75 or more, Gear and Home pieces included, applied automatically at checkout to any shipping rate up to $25. Below $75, the shipping cost for your address is shown at checkout before you pay. International shipping is charged at checkout.</p>
<h2>How long it takes</h2>
<p><strong>Production.</strong> For ShoreList Originals, production begins after checkout. Our print partner states that most orders ship within 2 to 7 business days of being submitted, and the exact time depends on the season, the product and the order size. We do not quote a faster number for any single piece. Gear and Home pieces ship directly from their makers, each on its own schedule, so we do not quote a time for them.</p>
<p><strong>Delivery.</strong> Transit time depends on where you are. The shipping method, cost and estimated delivery for your address are shown at checkout, before you pay.</p>
<p><strong>If it goes quiet.</strong> If your order shows no update after 7 business days, write to us and we will find out why.</p>
<p><strong>Gifts.</strong> The delivery estimate shown at checkout, for your address, is the one to trust.</p>

<h2>Changes, split orders and addresses</h2>
<ul>
<li>The shipping method and timing cannot be changed after the order is placed, and an order with several items may arrive in more than one parcel.</li>
<li>Check your address before you pay. Our print partners do not replace packages lost because of an incorrect address.</li>
</ul>

<h2 id="returns">Returns and replacements</h2>
<h3>Damaged, defective or misprinted</h3>
<p>Write to <a href="mailto:${MAIL}">${MAIL}</a> as soon as you notice, with your order number and photos of the problem. We will arrange a replacement or refund at no cost. Please report it within 30 days of delivery. Wrong size or wrong item sent also counts. Misprints, faded or smeared designs and damage that affected the piece all count.</p>
<p>If your order has not arrived 30 days after it was placed, write to us within one week after that point and we will investigate.</p>
<p>Some things are not defects. Garment-dyed pieces vary slightly in color from one to the next, ink on dark fabric can read softer than it does on a screen, and a measurement within about 1 inch of the size guide is within tolerance.</p>
<h3>Change of mind and size swaps</h3>
<p>Because every ShoreList Original is made after you order, we do not accept returns of Originals for a change of mind or a size preference. Gear and Home pieces are handled as described <a href="#beach-house">above</a>. A size exchange applies only if the wrong size was sent. Customers in the EU, EEA or UK may have statutory withdrawal rights, which this policy does not limit. A question about fit costs nothing, and the <a href="/size-guide">size guide</a> is the better first step.</p>
<h3>Guides and prints</h3>
<p>The PDF guides and art print files are downloads, and nothing ships. Seven percent North Carolina sales tax is added at checkout. If a file is missing or will not open, email <a href="mailto:${MAIL}">${MAIL}</a>.</p>

<h2>Contact</h2>
<p>One inbox, read by the person who runs the store.</p>
<p><a class="tp-mail" href="mailto:${MAIL}?subject=Order%20question">${MAIL}</a></p>

<hr class="tp-rule"/>
<p class="tp-src">Production and shipping notes come from the published help guidance of our print partners, read November 23, 2026.</p>`;

// ----------------------------------------------------------------- gift guide
const holidayDelivery = 'Need a gift with no shipping wait? Give the ShoreList Gift Card. It is delivered instantly by email, ready to forward or print.';
const giftFaq = [
 [
  "What is a good gift from Wilmington NC?",
  "Something that carries the town: an embroidered crewneck or cap with a Wrightsville Beach, Kure Beach or Wilmington mark, or one of the Wrightsville varsity pieces. The gift guide leads with those eight, then beanies and caps. To pair a gift with an outing, Airlie Gardens and the Wilmington Riverwalk are easy local favorites."
 ],
 [
  "Are there Wilmington NC gifts under $25?",
  "The PDF guides are $14 each and the art print files are $12 each, and both download after checkout. Apparel and gear in the shop start above $25."
 ],
 [
  "Is there a gift that arrives by email?",
  `${holidayDelivery} Shipping and the estimated delivery for your address are shown at checkout, before you pay.`
 ],
 [
  "Is there a gift that does not need shipping?",
  "Yes. The PDF guides are $14 each and the art prints are $12 each as print-ready files. Both download after checkout, and 7 percent North Carolina sales tax is added."
 ],
 [
  "Can I return a gift if it does not fit?",
  "Because each ShoreList Original is made after you order, we cannot take returns of Originals for a change of mind or size preference. Gear and Home pieces ship from their makers, and returns depend on the maker, so write to us first. Damaged, defective, misprinted or wrong-size pieces are replaced at no cost when reported within 30 days of delivery. See <a href=\"/shipping-returns\">shipping and returns</a>."
 ]
];
const sections = [
  { id: 'lead', h: 'Start here', p: 'Three pieces from the shop, in the order we are featuring them: the Sloop crewneck, the Blue Crab crewneck, and the Airlie Oak framed print. Sizing help is on the <a href="/size-guide">size guide</a>.',
    ids: ['the-sloop-embroidered-crewneck-wrightsville-beach', 'the-blue-crab-embroidered-crewneck-kure-beach', 'airlie-oak-framed-art-print-wrightsville-beach-and-wilmington'] },
  { id: 'hats', h: 'Beanies and caps', p: 'Smaller than a sweatshirt, and the same stitched icon. Check each product page for sizing.',
    ids: ['the-blue-crab-cuffed-beanie-kure-beach', 'the-blue-crab-corduroy-cap-kure-beach'] },
  // By person: written around who the gift is for, never by gender. Gear and Home picks come from shop-beach-house.json.
  { id: 'beach-day', short: 'Beach day regular', h: 'For the beach day regular', group: 'person', p: 'For the friend who is on the sand by nine and in the water by ten: a tumbler that keeps ice through a long afternoon.',
    ids: ['sea-oats-carolina-coast-insulated-stainless-tumbler-20-oz', 'blue-crab-carolina-coast-insulated-stainless-water-bottle-20-oz'] },
  { id: 'host', short: 'Beach house host', h: 'For the host with the beach house', group: 'person', p: 'For whoever has the porch everyone ends up on: the Airlie Oak throw pillow.',
    ids: ['airlie-oak-wilmington-throw-pillow'] },
  { id: 'missing', short: 'Misses the coast', h: 'For someone who misses the coast', group: 'person', p: 'For the person who moved away, or only gets here once a summer. A framed print for the wall that carries a town they love.',
    ids: ['wrightsville-beach-sea-oats-framed-art-print', 'kure-beach-sea-turtle-framed-art-print'] },
  // By price: bands follow the live price, so a piece that moves price moves band (see PRICE_BANDS below).
  { id: 'under-25', h: 'Under $25', group: 'price', band: [0, 25], p: 'Small add-ons that still feel like the coast. The PDF guides and art print files, farther down, need no shipping.',
    ids: [] },
  { id: 'under-50', h: '$25 to $50', group: 'price', band: [25, 50], p: 'The sweet spot for a coworker, a host or a Secret Santa.',
    ids: ['daymark-cuffed-beanie-wrightsville-beach', 'the-pelican-corduroy-cap-carolina-beach', 'kure-beach-sea-turtle-printed-canvas-tote', 'brown-pelican-carolina-coast-printed-garment-dyed-tee'] },
  { id: 'under-100', h: '$50 to $100', group: 'price', band: [50, 100], p: 'A crewneck they will wear every winter, or a framed print.',
    ids: ['the-pelican-embroidered-crewneck-carolina-beach', 'carolina-beach-brown-pelican-framed-art-print', 'kure-beach-sea-turtle-printed-crewneck-sweatshirt', 'the-sloop-embroidered-crewneck-wrightsville-beach'] },
  { id: 'over-100', h: '$100 and up', group: 'price', band: [100, Infinity], p: 'The bigger gifts still in the shop.',
    ids: [] },
];
// Gear and Home pieces for the guide: catalog card fields, with a short line written for the card (the shop data's meta runs long).
const houseLine = {
  'ciragan-turkish-towel-neutral-cotton-linen': 'A cotton and linen Turkish towel that packs flat and dries fast.',
  'surf-poncho-changing-robe-lightweight-turkish-towel': 'A hooded Turkish towel poncho for changing on the beach.',
  'adventure-set': 'Cressi mask, snorkel and fins in one set, for calm water.',
  'explorer-set': 'Cressi mask, dry snorkel and fins, a step up for longer swims.',
  'waterproof-floating-backpack-dry-bag-desert-sage': 'A roll-top dry backpack that floats if it goes over the side.',
  'handwoven-alpaca-throw-blanket-lustrous-blue-nawi-collection': 'A handwoven alpaca throw in lustrous blue.',
  'handwoven-alpaca-throw-blanket-copper-navy-camilo-kallpa-collection': 'A handwoven alpaca throw in copper and navy.',
  'chios-throw-pillow-cover-16-x-24': 'A 16 by 24 inch lumbar pillow cover in a woven coastal stripe.',
  'navy-blue-gray-seafoam-five-stripe-rope-basket': 'A rope basket in navy, gray and seafoam stripes.',
  'antique-gold-aluminum-fish-bottle-opener': 'A cast aluminum fish with a bottle opener in the tail.',
  'extra-large-canvas-tote': 'An extra large canvas tote for towels, chairs and the cooler.',
  'coastal-blue-silk-velvet-ikat-throw-pillow-cover-16-x-24': 'A silk velvet ikat lumbar pillow cover in coastal blue.',
  'blue-floral-jacquard-woven-throw-blanket-reversible-cotton-throw-made-in-usa-addy-delft': 'A reversible cotton jacquard throw, woven in the USA.',
  'contemporary-rattan-table-lamp-with-linen-shade-natural-matte-black-white': 'A rattan table lamp with a linen shade.',
  'balance-point-handwoven-straw-sisal-basket-tote-bag': 'A handwoven sisal basket tote for the market or the beach.',
  'urchin-sage-tufted-pillow': 'A hand-tufted pillow with a sage sea urchin motif.',
};
const houseById = new Map((Array.isArray(houseBook.items) ? houseBook.items : []).map((i) => [i.id, { ...i, meta: houseLine[i.id] || String(i.meta || '').split(/(?<=\.)\s/)[0] }]));
const giftItem = (id) => byId.get(id) || houseById.get(id);
const money = (n) => (Math.round(n * 100) % 100 === 0 ? n.toFixed(0) : n.toFixed(2));
const price = (i) => `${i.from ? 'From ' : ''}$${money(i.price)}`;
const cardPhoto = (i) => `<img src="${esc(i.img)}" alt="${esc(i.alt)}" width="800" height="1000" loading="lazy" decoding="async"/>` +
  (i.lookbookGenerator === 'Higgsfield' || i.lookbookGenerator === 'ChatGPT' ? '<small class="gg-line">AI-generated lookbook</small>' : '');
const card = (i) => `<li><a href="${esc(i.url)}" data-item-id="${esc(i.id)}">${cardPhoto(i)}<span class="gg-name">${esc(i.name)}</span><span class="gg-price">${price(i)}</span><span class="gg-line">${esc(i.meta)}</span></a></li>`;
const used = [];
const inBand = (s, i) => !s.band || (i.price >= s.band[0] && i.price < s.band[1]); // a piece whose price left its band drops out of that band
const live = sections.map((s) => ({ ...s, items: s.ids.map(giftItem).filter(Boolean).filter((i) => inBand(s, i)) })) // an item that left the catalog drops out of the guide; it returns when it is back
  .filter((s) => s.items.length);
{ const fish = houseById.get('antique-gold-aluminum-fish-bottle-opener'), u25 = live.find((x) => x.id === 'under-25');
  if (fish && u25 && fish.price < 25 && live.some((x) => x.id === 'host' && x.items.includes(fish))) u25.p += ` The gold fish bottle opener, shown above for the beach house host, is ${price(fish)} too.`; }
const secHtml = (s) => {
  s.items.forEach((i) => { if (!used.includes(i)) used.push(i); });
  return `<section class="gg-sec" id="${s.id}" aria-labelledby="${s.id}-h"><h2 id="${s.id}-h">${s.h}</h2><p>${s.p}</p><ul class="gg-grid">${s.items.map(card).join('')}</ul></section>`;
};
const jumpGroup = (g, label) => { const l = live.filter((s) => s.group === g); return l.length ? `<p class="gg-jump-row"><span>${label}</span>${l.map((s) => `<a href="#${s.id}">${s.short || s.h}</a>`).join('')}</p>` : ''; };
const giftJump = live.some((s) => s.group) ? `<nav class="gg-jump" aria-label="Gift guide sections">${jumpGroup('person', 'By person')}${jumpGroup('price', 'By price')}</nav>` : '';
const giftSections = live.filter((s) => !s.group).map(secHtml).join('\n');
const giftPerson = live.filter((s) => s.group === 'person').map(secHtml).join('\n');
const giftPrice = live.filter((s) => s.group === 'price').map(secHtml).join('\n');
const giftFaqHtml = `<section class="tp-faq" id="faq"><h2>Gift questions</h2>${giftFaq.map(([q, a]) => `<h3>${q}</h3><p>${a}</p>`).join('')}</section>`;
const giftBody = `${giftCardBlock()}
<p class="order-by">${holidayDelivery}</p>
<p class="made-note">Free US shipping on orders $75+, applied automatically at checkout.</p>
<p>Prices and links come straight from the shop, so what you see here is what you pay before shipping and tax. ShoreList Originals are made to order, and Gear and Home pieces ship directly from their makers. Shipping and delivery estimates for your address are shown at checkout, and the <a href="/shipping-returns">shipping and returns page</a> covers the rest.</p>
${giftJump}
${giftSections}
${giftPerson ? `<h2 class="gg-band">Gifts by person</h2>\n${giftPerson}` : ''}
${giftPrice ? `<h2 class="gg-band">Gifts by price</h2>\n${giftPrice}` : ''}
<section class="gg-sec" id="no-shipping" aria-labelledby="ns-h"><h2 id="ns-h">Nothing to ship</h2>
<p>For a visitor coming to town, the <a href="/guides">PDF guides</a> are $14 each and download right after checkout, including Wilmington Holidays 2026. The <a href="/prints">art prints</a> are $12 each as print-ready files. Seven percent North Carolina sales tax is added at checkout on both.</p></section>
${giftFaqHtml}
${used.length ? '<p class="tp-src">Everything above is listed in the <a href="/shop">full shop</a>.</p>' : '<p class="tp-src">The shop has no pieces listed right now. The <a href="/shop">shop page</a> shows what is available.</p>'}`;
const giftLd = !used.length ? null : { '@context': 'https://schema.org', '@type': 'ItemList', name: 'ShoreList gift guide', itemListElement: used.map((i, n) => ({ '@type': 'ListItem', position: n + 1, name: i.name, url: i.url })) };

const out = {
  'size-guide.html': page({ slug: 'size-guide', title: 'Size Guide | ShoreList Shop', desc: 'Garment measurements for ShoreList embroidered crewnecks in inches, how to measure a piece you own, and who to ask when a size is not listed.', eye: 'Size guide', h1: 'Fit, <em>measured</em>', lede: 'Every piece is made to order, so the right size matters. Here are the real numbers where we have them, and a straight answer where we do not.', body: sizeBody }),
  'shipping-returns.html': page({ slug: 'shipping-returns', title: 'Shipping and Returns | ShoreList Shop', desc: 'How ShoreList orders are made, how long they take, and what happens if a piece arrives damaged, defective or misprinted. Plain answers, nothing buried.', eye: 'Shipping and returns', h1: 'Shipping &amp; returns, <em>plainly</em>', lede: 'ShoreList Originals are made to order and shipped by our partners, Gear and Home pieces ship from their makers, and anything that arrives wrong gets fixed. Here is exactly how that works.', body: shipBody,
    ld: [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }] }),
  'gift-guide.html': page({ slug: 'gift-guide', title: 'Coastal Carolina Gift Guide | ShoreList Shop', desc: 'Coastal Carolina and Wilmington NC gift guide by person and price: embroidered crewnecks, caps, beach gear and beach house decor, under $25 to $100 and up.', eye: 'Gift guide', h1: 'Gifts for people who <em>love the coast</em>', lede: 'This Wilmington NC gift guide leads with three coastal Carolina pieces: the Sloop crewneck, the Blue Crab crewneck, and the Airlie Oak framed print. After those come gifts by person, for the beach day regular, the beach house host and someone who misses the coast, then gifts by price from under $25 to $100 and up. Every item is in the shop today at its current price.', body: giftBody, orderBy: true, ogImage: `${SITE}/img/hero/wb-banks-1920.webp`, ld: [...(giftLd ? [giftLd] : []), { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: giftFaq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a.replace(/<[^>]+>/g, '') } })) }], wide: true, head: `\n<style>${GIFT_CSS}</style>` }),
};

// ------------------------------------------------------------ town shop pages
// /shop/<town> landing pages for ads and social links. Built from shop-catalog.json: the shelves[] with town:true are the towns,
// an item lands on a town by item.town, then by a town name in its name, then by item.shelf, else on Wilmington and the Coast.
// Nothing here is typed per product, so new catalog items appear after a rebuild. Links carry UTM tags for campaign tracking.
const TOWN_COPY = {
  'wrightsville-beach': {
    title: 'Wrightsville Beach Souvenirs and Apparel | ShoreList',
    desc: 'Wrightsville Beach NC souvenirs from the ShoreList Shop: a printed sloop pattern tote, mug, pillow, pouch and tea towel, plus a can cooler. Made to order.',
    h1: 'Wrightsville Beach souvenirs, <em>made to order</em>',
    lede: 'The ShoreList Shop sells Wrightsville Beach NC souvenirs and gifts, each with one small, understated mark: the sloop, for sailing days and marina evenings. A sloop pattern tote, mug, pillow, pouch, tea towel and pet bandana, embroidered crewnecks and caps, and a can cooler, all made to order.',
    about: 'The sloop is the Wrightsville Beach mark. It is stitched small on the apparel and repeats as a quiet navy pattern on the tote, mug, pillow, pouch and tea towel, never as a big souvenir graphic.',
    q: ['What is the Wrightsville Beach mark?', 'A small sloop under sail. On apparel it is stitched small, and on home and beach goods it repeats as a navy pattern.'] },
  'carolina-beach': {
    visit: 'Planning the trip as well? The <a href="/carolina-beach">Carolina Beach guide</a> covers things to do in town, the <a href="/carolina-beach-boardwalk">Carolina Beach Boardwalk</a> page covers the boardwalk, and <a href="/pleasure-island">Pleasure Island</a> puts Carolina Beach and Kure Beach side by side. For parking near the beaches, see the <a href="/wilmington-nc-parking">parking guide</a>.',
    title: 'Carolina Beach Souvenirs, Apparel and Gifts | ShoreList',
    desc: 'Carolina Beach NC souvenirs and gifts from the ShoreList Shop: an embroidered crewneck, a printed tee, mug, pouch and pillow, and a can cooler. Made to order.',
    h1: 'Carolina Beach souvenirs and <em>beach gifts</em>',
    lede: 'The ShoreList Shop sells Carolina Beach NC souvenirs and gifts with one small mark, the lifeguard stand: an embroidered crewneck, a printed tee, mug, pouch and pillow, and a can cooler. Everything is made to order.',
    about: 'Carolina Beach is on Pleasure Island, and its mark is the lifeguard stand on the sand. New Carolina Beach pieces are added to this page as they join the shop.',
    q: ['What is the Carolina Beach mark?', 'A small lifeguard stand with a red flag and the town name, stitched on the crewneck and printed on the tee, mug, pouch and pillow.'] },
  'kure-beach': {
    visit: 'Planning the trip as well? The <a href="/kure-beach">Kure Beach guide</a> covers things to do in town and Fort Fisher, and <a href="/pleasure-island">Pleasure Island</a> puts Kure Beach and Carolina Beach side by side. For parking near the beaches, see the <a href="/wilmington-nc-parking">parking guide</a>.',
    title: 'Kure Beach Souvenirs, Apparel and Gifts | ShoreList',
    desc: 'Kure Beach NC souvenirs and gifts from the ShoreList Shop: an embroidered crewneck, a printed tee, tote, mug and pillow, and a can cooler.',
    h1: 'Kure Beach souvenirs with the <em>lifeguard stand</em>',
    lede: 'The ShoreList Shop sells Kure Beach NC souvenirs and gifts with one small mark, the lifeguard stand: an embroidered crewneck, a printed tee, tote, mug, pouch and pillow, and a can cooler, all made to order.',
    about: 'The lifeguard stand is the Kure Beach mark, stitched small on the crewneck and kept modest on the printed pieces. New Kure Beach pieces are added to this page as they join the shop.',
    q: ['What is the Kure Beach mark?', 'A small lifeguard stand with a red flag and the town name, stitched on the chest of the white crewneck.'] },
  wilmington: {
    visit: 'Planning the trip as well? The <a href="/downtown">downtown Wilmington guide</a> covers the riverfront and tours, <a href="/things-to-do/walking-tours">walking tours</a> and <a href="/things-to-do/river-cruises">river cruises</a> are bookable on ShoreList, and the <a href="/wilmington-nc-faq">Wilmington visitor FAQ</a> answers the common questions. For more gift ideas, see <a href="/wilmington-nc-gifts">Wilmington NC gifts</a>.',
    title: 'Wilmington NC Souvenirs and Beach Gear | ShoreList',
    desc: 'Wilmington NC souvenirs from the ShoreList Shop: Airlie Oak art print, tote, tee, mug, ornament and pillow, a live oak crewneck and a beach towel.',
    h1: 'Wilmington NC souvenirs and <em>beach gear</em>',
    lede: 'These Wilmington NC souvenirs and gifts belong to the whole coast rather than one beach: the Airlie Oak on a framed art print, tote, tee and throw pillow, plus printed garment-dyed tees. Everything is made to order.',
    about: 'Pieces for the whole coast live here. For a single beach, start with Wrightsville Beach, Carolina Beach or Kure Beach.',
    q: ['Where do the beach towel and tote ship from?', 'Everything is made to order by our print partners. Shipping method, cost and the estimate for your address are shown at checkout.'] },
};
const townCats = liveCategories();
const shopTowns = (cat.shelves || []).filter((s) => s.town);
const townIds = new Set(shopTowns.map((s) => s.id));
const townOfItem = (i) => {
  if (i.town && townIds.has(i.town)) return i.town;
  const n = `${i.name} ${i.id}`.toLowerCase();
  if (/wrightsville/.test(n) && townIds.has('wrightsville-beach')) return 'wrightsville-beach';
  if (/carolina[ -]beach/.test(n) && townIds.has('carolina-beach')) return 'carolina-beach';
  if (/kure/.test(n) && townIds.has('kure-beach')) return 'kure-beach';
  if (i.shelf && townIds.has(i.shelf)) return i.shelf;
  return townIds.has('wilmington') ? 'wilmington' : shopTowns[0]?.id;
};
const townFaqShared = [
  ['Is everything made to order?', 'Yes. Every piece is made after you order, so allow production time before it ships. The <a href="/shipping-returns">shipping and returns page</a> has the details.'],
  ['How does checkout work?', 'Pieces from ShoreList Shop go in your bag and check out together in one bag. One piece, the organic cotton market tote, checks out on its own page. Shipping and tax are shown before you pay.'],
  ['What if something arrives wrong?', 'If a piece arrives damaged, defective, misprinted or in the wrong size, we replace or refund it at no cost when you report it within 30 days of delivery. Made-to-order pieces cannot be returned for a change of mind or size preference.'],
];
fs.mkdirSync(new URL('../shop/', import.meta.url), { recursive: true });
const townOut = [];
for (const t of shopTowns) {
  const c = TOWN_COPY[t.id];
  if (!c) continue; // a new town needs its TOWN_COPY entry before it gets a page
  const items = cat.items.filter((i) => townOfItem(i) === t.id || i.alsoTown === t.id);
  if (!items.length) continue;
  const utm = `utm_source=shorelist.net&utm_medium=landing&utm_campaign=shop-${t.id}`;
  const link = (u) => u + (u.includes('?') ? '&' : '?') + utm;
  const kindOfName = (name) => {
    const n = String(name || '').toLowerCase();
    if (/can cooler|cooler sleeve/.test(n)) return 'cooler';
    if (/sticker/.test(n)) return 'sticker';
    if (/ornament/.test(n)) return 'ornament';
    if (/beanie/.test(n)) return 'beanie';
    if (/\bcap\b|dad hat|bucket hat|rope cap/.test(n)) return 'cap';
    if (/pouch/.test(n)) return 'pouch';
    if (/\bmug\b/.test(n)) return 'mug';
    if (/towel|blanket|beach cloth/.test(n)) return 'towel';
    if (/pillow/.test(n)) return 'pillow';
    if (/print|framed/.test(n)) return 'print';
    if (/tote|duffel/.test(n)) return 'tote';
    if (/\btee\b|t-shirt/.test(n)) return 'tee';
    if (/tumbler|water bottle/.test(n)) return 'tumbler';
    if (/crewneck|sweatshirt|hoodie/.test(n)) return 'crewneck';
    return 'item';
  };
  let pairRules = {};
  try { pairRules = JSON.parse(fs.readFileSync(new URL('../data/market.json', import.meta.url), 'utf8')).pairs || {}; } catch (e) { pairRules = {}; }
  const pairsFor = (i) => {
    const kind = kindOfName(i.name);
    const want = new Set(pairRules[kind] || pairRules.item || []);
    return items.filter((x) => x.id !== i.id && want.has(kindOfName(x.name)))
      .sort((a, b) => Math.abs(a.price - i.price) - Math.abs(b.price - i.price) || a.price - b.price)
      .slice(0, 2);
  };
  const handleOf = (i) => {
    const m = String(i.url || '').match(/\/products\/([^/?#]+)/);
    return m ? m[1] : i.id;
  };
  const tcard = (i) => {
    const mates = t.id === 'wrightsville-beach' ? pairsFor(i) : [];
    const pair = mates.length ? `<p class="gg-pair">Pairs well with ${mates.map((m) => `<a href="/shop/products/${esc(handleOf(m))}">${esc(m.name)}</a>`).join(' and ')}</p>` : '';
    return `<li><a href="/shop/products/${esc(handleOf(i))}" data-item-id="${esc(i.id)}">${cardPhoto(i)}<span class="gg-name">${esc(i.name)}</span><span class="gg-price">${price(i)}</span><span class="gg-line">${esc(i.meta)}</span></a>${pair}</li>`;
  };
  const guide = t.id === 'wrightsville-beach' ? `<section class="gg-sec" id="visit" aria-labelledby="visit-h"><h2 id="visit-h">Before you shop the beach</h2><p>Wrightsville Beach is about 20 minutes east of downtown Wilmington. Beach access has no charge. Parking meters run from March 1 to October 31, 9 a.m. to 7 p.m., and some meters until 8 p.m. Peak surf season on the island is June to September, including the end of Wrightsville Beach fishing pier. The full guide is on the <a href="/wrightsville-beach">Wrightsville Beach page</a>, with the <a href="/wilmington-nc-parking">parking guide</a>, <a href="/wrightsville-beach-pier">Wrightsville Beach fishing pier</a> and <a href="/things-to-do/surf-lessons">surf lessons</a>.</p><p>These notes are the same facts already on that guide, checked against the visitors bureau and the town. Rules and fees change, so confirm before you go.</p></section>` : '';
  const visitSec = !guide && c.visit ? `<section class="gg-sec" id="visit" aria-labelledby="visit-h"><h2 id="visit-h">Visiting ${esc(t.name)}</h2><p>${c.visit}</p></section>` : '';
  const townCatRow = townCats.length ? `<nav class="gg-jump" aria-label="Shop categories"><p class="gg-jump-row"><span>Shop by</span>${townCats.map((x) => `<a href="/shop/${x.id}">${esc(x.short)}</a>`).join('')}</p></nav>` : '';
  const faqs = [[c.q[0], c.q[1]], ...townFaqShared];
  const others = shopTowns.filter((x) => x.id !== t.id && TOWN_COPY[x.id]).map((x) => `<a href="/shop/${x.id}">${esc(x.name)}</a>`).join(', ');
  const crabPrint = t.id === 'kure-beach'
    ? '<li class="gg-print"><a href="/guides/printables/kure-beach-crabbing-rules-card.pdf"><span class="gg-name">Free printable: Kure Beach crabbing rules</span></a><a href="/guides/crabbing-kure-beach-carolina-beach-nc">Read the crabbing guide</a></li>'
    : '';
  const body = `${townCatRow}${guide}<section class="gg-sec" id="pieces" aria-labelledby="pieces-h"><h2 id="pieces-h">${esc(t.name)} pieces</h2><p>${c.about}</p><ul class="gg-grid">${crabPrint}${items.map(tcard).join('')}</ul></section>
${visitSec}<section class="gg-sec" id="more" aria-labelledby="more-h"><h2 id="more-h">More from the shop</h2><p>Browse every town and filter by product type or motif on the <a href="/shop?town=${t.id}">full shop page</a>, shop by recipient in the <a href="/gift-guide">gift guide</a>, or see ${others}. We are adding new pieces for each town, so check back or join the drop list on the shop page. Prices are shown before shipping and tax, and everything is made to order.</p></section>
<section class="tp-faq" id="faq"><h2>Questions</h2>${faqs.map(([q, a]) => `<h3>${q}</h3><p>${a}</p>`).join('')}</section>`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'ItemList', name: `ShoreList ${t.name} shop`, itemListElement: items.map((i, n) => ({ '@type': 'ListItem', position: n + 1, item: { '@type': 'Product', name: i.name, url: i.url, image: i.img, description: i.meta, brand: { '@type': 'Brand', name: 'ShoreList' }, offers: shopOffer(i, { availability: 'https://schema.org/InStock', offerCount: 1 }) } })) },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a.replace(/<[^>]+>/g, '') } })) }];
  out[`shop/${t.id}.html`] = page({ slug: `shop/${t.id}`, title: c.title, desc: c.desc, eye: t.name, h1: c.h1, lede: c.lede, body, ld, wide: true, ogImage: `${SITE}/og-shop-${t.id}.jpg` });
  townOut.push(t.id);
}

// Harbor Goods is a separate Fourthwall section. Cards link straight to the product page.
// They are not catalog items[], so the shop bag and the Shopify cart never see them.
const harbor = Array.isArray(cat.harborGoods) ? cat.harborGoods : [];
if (harbor.length) {
  const fit = (i) => (i.cut === 'unisex' ? '<span class="gg-fit">Unisex fit</span>' : '');
  const hcard = (i, n) => `<li><a href="${esc(i.url)}" data-item-id="${esc(i.id)}"><img src="${esc(i.img)}" alt="${esc(i.alt)}" width="800" height="1066" ${n === 0 ? 'fetchpriority="high" loading="eager"' : 'loading="lazy"'} decoding="async"/>${fit(i)}<span class="gg-name">${esc(i.name)}</span><span class="gg-price">${price(i)}</span><span class="gg-line">${esc(i.meta || '')}</span></a></li>`;
  const harborFaq = [
    ['Where does Harbor Goods check out?', 'Harbor Goods pieces check out on our Fourthwall storefront. Shopify discount codes and the ShoreList Shop bag do not combine with Fourthwall orders.'],
    ['How long does Harbor Goods shipping take?', 'Each Harbor Goods tee, crewneck and tote is printed to order. Shipping cost and delivery dates for your address show at checkout before you pay.'],
    ['How do I check sizing before ordering?', 'Size charts appear on each Fourthwall product page, and our <a href="/size-guide">ShoreList size guide</a> explains how to measure a garment you already own.'],
  ];
  const harborBody = `<p class="tp-note">Harbor Goods checks out on our Fourthwall shop. Shopify sale codes do not apply.</p>
<p>The price on each card is the lowest price on that Fourthwall page. Larger sizes cost more on the tees and the crewneck. Shipping is shown before you pay.</p>
<ul class="gg-grid">${harbor.map(hcard).join('')}</ul>
<p class="tp-src">These pieces are not in the <a href="/shop">ShoreList Shop</a> bag. Open a card to choose a size and pay on Fourthwall.</p>`;
  const harborLd = [{
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'ShoreList Harbor Goods',
    itemListElement: harbor.map((i, n) => ({
      '@type': 'ListItem',
      position: n + 1,
      item: {
        '@type': 'Product',
        name: i.name,
        url: i.url,
        image: `${SITE}${i.img}`,
        description: i.meta,
        brand: { '@type': 'Brand', name: 'ShoreList' },
        offers: shopOffer(i, { availability: 'https://schema.org/InStock', offerCount: 1 }),
      },
    })),
  }];
  harborLd.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: harborFaq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a.replace(/<[^>]+>/g, '') } })) });
  out['shop/harbor-goods.html'] = page({
    slug: 'shop/harbor-goods',
    title: 'ShoreList Harbor Goods | Wilmington NC',
    desc: 'Garment-dyed tees, an organic crewneck and a cotton market tote for Wilmington, NC. Harbor Goods checks out on our Fourthwall shop. Shopify sale codes do not apply.',
    eye: 'Harbor Goods',
    h1: 'ShoreList Harbor Goods',
    lede: 'Coastal staples for Wilmington, Wrightsville Beach and Carolina Beach. Open a card to choose a size and pay on Fourthwall. These pieces are not in the ShoreList Shop bag.',
    body: harborBody,
    ld: harborLd,
    wide: true,
    ogImage: `${SITE}/shop-art/harbor-salt-wash-sloop-garment-dyed-tee.webp`,
  });
}

// Gear and Home is the shop's second store: unbranded pieces from independent makers and suppliers (shop-beach-house.json
// items[], written by tools/ingest-shopify-products.mjs from the live products.json), picked by ShoreList. ShoreList
// Originals (branded, made to order) is the first store, on /shop. Cards open the normal product pages, which use the one
// on-site bag and checkout. Nothing here says the pieces are made by ShoreList, local or made to order. The page is grouped
// (The Beach House, Beach Towels, Beach Day, Beach and Adventure, Coastal Kitchen and Gifts); a group or room
// shows only when it has pieces, and a group with one room is one section under the group's name. With three or more
// pieces under $80 the page offers an Under $80 filter.
const houseItems = Array.isArray(houseBook.items) ? houseBook.items : [];
const houseRooms = (Array.isArray(houseBook.rooms) ? houseBook.rooms : []).filter((r) => houseItems.some((i) => i.room === r.id));
const houseGroups = (Array.isArray(houseBook.groups) && houseBook.groups.length ? houseBook.groups : [{ id: 'beach-house', name: 'The Beach House', blurb: '' }])
  .map((g) => ({ ...g, rooms: houseRooms.filter((r) => (r.group || 'beach-house') === g.id) })).filter((g) => g.rooms.length);
if (houseItems.length && houseRooms.length) {
  const makerOf = (i) => i.maker || i.vendor || '';
  const handleOfUrl = (u) => (String(u || '').match(/\/products\/([a-z0-9-]+)/i) || [])[1] || '';
  const small = (u) => String(u).replace(/_1000x(\.\w+)$/, '_600x$1');
  const houseSrcset = (u) => {
    const s = String(u);
    if (!/_\d+x\.\w+(?:\?.*)?$/.test(s)) return '';
    const at = (w) => s.replace(/_\d+x(\.\w+)(\?.*)?$/, `_${w}x$1$2`);
    return ` srcset="${esc(at(600))} 600w, ${esc(at(900))} 900w, ${esc(at(1200))} 1200w, ${esc(at(1600))} 1600w, ${esc(at(2048))} 2048w" sizes="(max-width:700px) 46vw, 240px"`;
  };
  const under = 80;
  const nUnder = houseItems.filter((i) => Number(i.price) < under).length;
  const showUnder = nUnder >= 3;
  // a group with a single room shows as one section: its anchor is the group id and its label the group name
  const single = (g) => g.rooms.length === 1;
  const roomAnchor = (r) => { const g = houseGroups.find((x) => x.rooms.includes(r)); return g && single(g) ? g.id : r.id; };
  const roomLabel = (r) => { const g = houseGroups.find((x) => x.rooms.includes(r)); return g && single(g) ? g.name : r.name; };
  let first = true;
  const hcard = (i) => {
    const eager = first; first = false;
    // a lifestyle photo (fit cover in the plan) fills the 4:5 frame around its focal point; studio photos stay contained
    const look = i.fit === 'cover' ? ` class="fit-c" style="object-position:${esc(i.pos || '50% 50%')}"` : '';
    return `<li data-price="${esc(i.price)}"><a href="/shop/products/${esc(handleOfUrl(i.url))}" data-item-id="${esc(i.id)}"><img src="${esc(small(i.img))}"${houseSrcset(i.img)} alt="${esc(i.alt)}"${look} width="600" height="750" ${eager ? 'loading="eager"' : 'loading="lazy"'} decoding="async"/><span class="gg-name">${esc(i.name)}</span><span class="gg-price">${price(i)}</span>${makerOf(i) ? `<span class="gg-line">${esc(makerOf(i))}</span>` : ''}</a></li>`;
  };
  const navRooms = houseGroups.flatMap((g) => g.rooms);
  const roomNav = `<nav class="bh-rooms" aria-label="Gear and Home sections">${navRooms.map((r) => `<a href="#${esc(roomAnchor(r))}" data-room="${esc(roomAnchor(r))}">${esc(roomLabel(r))} <span data-all="${houseItems.filter((i) => i.room === r.id).length}">${houseItems.filter((i) => i.room === r.id).length}</span></a>`).join('')}${showUnder ? `<button type="button" class="bh-u80" id="bhUnder" aria-pressed="false" hidden>Under $${under} <span>${nUnder}</span></button>` : ''}</nav>`;
  const roomHtml = houseGroups.map((g) => {
    if (single(g)) {
      const r = g.rooms[0], list = houseItems.filter((i) => i.room === r.id);
      return `<section class="bh-group gg-sec bh-room bh-solo" id="${esc(g.id)}" aria-labelledby="${esc(g.id)}-h"><h2 id="${esc(g.id)}-h">${esc(g.name)}</h2><p>${esc(r.blurb || g.blurb)}</p><ul class="gg-grid">${list.map(hcard).join('')}</ul></section>`;
    }
    return `<section class="bh-group" id="${esc(g.id)}" aria-labelledby="${esc(g.id)}-h"><h2 id="${esc(g.id)}-h">${esc(g.name)}</h2>${g.blurb ? `<p class="bh-group-lede">${esc(g.blurb)}</p>` : ''}
${g.rooms.map((r) => {
    const list = houseItems.filter((i) => i.room === r.id);
    return `<section class="gg-sec bh-room" id="${esc(r.id)}" aria-labelledby="${esc(r.id)}-h"><h3 id="${esc(r.id)}-h">${esc(r.name)}</h3><p>${esc(r.blurb)}</p><ul class="gg-grid">${list.map(hcard).join('')}</ul></section>`;
  }).join('\n')}</section>`;
  }).join('\n');
  // Under $80: hides pieces at $80 or more, then any section and nav link left empty, so a group never shows a bare heading.
  const underScript = !showUnder ? '' : `
<script>
(function(){
  var b=document.getElementById('bhUnder');if(!b)return;b.hidden=false;
  var note=document.getElementById('bhUnderNote');
  b.addEventListener('click',function(){
    var on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',on?'true':'false');
    [].forEach.call(document.querySelectorAll('.bh-room'),function(s){
      var shown=0;[].forEach.call(s.querySelectorAll('li[data-price]'),function(li){var hide=on&&Number(li.getAttribute('data-price'))>=${under};li.hidden=hide;if(!hide)shown++;});
      s.hidden=on&&!shown;
      var a=document.querySelector('.bh-rooms a[data-room="'+s.id+'"]');if(a){a.hidden=on&&!shown;var n=a.querySelector('span[data-all]');if(n)n.textContent=on?shown:n.getAttribute('data-all');}
    });
    [].forEach.call(document.querySelectorAll('.bh-group'),function(g){if(g.classList.contains('bh-room'))return;var any=[].some.call(g.querySelectorAll('.bh-room'),function(s){return !s.hidden;});g.hidden=!any;});
    if(note)note.hidden=!on;
  });
})();
</script>`;
  const houseFaq = [
    ['What is Gear and Home?', 'The second ShoreList store. ShoreList Originals are our own pieces with beach names, landmarks and the ShoreList mark, made to order. Gear and Home is unbranded: pieces from independent makers and suppliers that ShoreList picked for a house near the water and a day at the beach. ShoreList did not make them, and the maker is named on every product page.'],
    ['How does checkout work?', 'Gear and Home pieces go in the same bag as ShoreList Originals and check out together on one secure page. Each piece ships directly from its maker or supplier, so an order with several pieces can arrive in more than one parcel.'],
    ['How much is shipping, and when will it arrive?', 'Free US shipping on orders of $75 or more, applied automatically at checkout to any shipping rate up to $25, and Gear and Home pieces count toward the $75 with your ShoreList Originals. Below $75, shipping, tax and the delivery estimate for your address are shown at checkout, before you pay. We do not quote delivery times for these pieces because each maker ships on its own schedule.'],
    ['Can I return a piece?', 'Gear and Home pieces ship directly from their makers, and a return depends on that maker. Please contact ShoreList at <a href="mailto:' + MAIL + '">' + MAIL + '</a> with your order number before you send anything back, and we will tell you how that piece is handled.'],
    ['What if something arrives damaged?', 'Write to <a href="mailto:' + MAIL + '">' + MAIL + '</a> with your order number and photos, and we will take it up with the maker for you.'],
  ];
  const houseBody = `${roomNav}
<p class="tp-note">Picked by ShoreList. Every piece here comes from an independent maker or supplier and ships directly from them. Open a piece to see its maker, photos and options, then add it to the same bag as your ShoreList Originals. Prices are before shipping and tax. Free US shipping on orders of $75 or more, on any shipping rate up to $25.</p>
${showUnder ? `<p class="bh-none" id="bhUnderNote" role="status" hidden>Showing the ${nUnder} pieces under $${under}. Press Under $${under} again to see everything.</p>` : ''}
${roomHtml}
<section class="gg-sec" id="more" aria-labelledby="bh-more-h"><h2 id="bh-more-h">From ShoreList Originals</h2><p>Our own crewnecks, tees, totes and the Airlie Oak throw pillow are made to order in the <a href="/shop">ShoreList shop</a>. Framed coastal prints are on the <a href="/prints">art prints page</a>, and gifts by budget are in the <a href="/gift-guide">gift guide</a>.</p></section>
<section class="tp-faq" id="faq"><h2>Gear and Home questions</h2>${houseFaq.map(([q, a]) => `<h3>${q}</h3><p>${a}</p>`).join('')}</section>${underScript}`;
  // No availability in the structured data: stock is the maker's and is not verified here. offerCount is the real number
  // of variants on the listing.
  const houseLd = [
    { '@context': 'https://schema.org', '@type': 'ItemList', name: 'ShoreList Gear and Home', itemListElement: houseItems.map((i, n) => {
      const url = `${SITE}/shop/products/${handleOfUrl(i.url)}`;
      return { '@type': 'ListItem', position: n + 1, item: { '@type': 'Product', name: i.name, url, image: i.img, description: i.meta, ...(makerOf(i) ? { brand: { '@type': 'Brand', name: makerOf(i) } } : {}), offers: shopOffer(i, { url, offerCount: i.variantCount || 1 }) } };
    }) },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: houseFaq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a.replace(/<[^>]+>/g, '') } })) },
  ];
  const cover = houseItems.find((i) => i.id === 'handwoven-alpaca-throw-blanket-copper-navy-camilo-kallpa-collection') || houseItems[0];
  const groupWords = houseGroups.map((g) => g.name);
  const groupList = groupWords.length > 2 ? `${groupWords.slice(0, -1).join(', ')} and ${groupWords[groupWords.length - 1]}` : groupWords.join(' and ');
  out['shop/home-decor.html'] = page({
    slug: 'shop/home-decor',
    title: 'Beach House Decor and Coastal Home Decor | ShoreList',
    desc: 'Gear and Home from ShoreList: a Turkish towel, baskets, trays, mirrors, a lantern, a hammock and a beach chair for Wilmington and the beaches.',
    eye: 'Gear and Home',
    h1: 'Beach house decor, <em>picked by ShoreList</em>',
    lede: `Gear and Home is the second ShoreList store: unbranded coastal home decor and beach gear from independent makers and suppliers, picked by ShoreList for a house near the water and the days on the sand, in Wilmington, Wrightsville Beach or farther up the coast. ${houseItems.length} pieces in ${groupList}.`,
    body: houseBody,
    ld: houseLd,
    wide: true,
    ogImage: String(cover.img).replace(/_1000x(\.\w+)$/, '_1200x$1'),
    nav: SHOP_NAV,
    tail: SHOP_TAIL,
  });
}

// ---------------------------------------------------------------- shop categories (/shop/<slug>)
// One page per live category from tools/shop-categories.mjs. A category spans both stores; it gets a page only once it
// holds enough reviewed pieces, and an empty one is never written (an old file for it is removed so it cannot go stale).
const cats = liveCategories();
const kindName = new Map([...KINDS.map(([k, n]) => [k, n]), ['other', 'More pieces']]);
const catNav = (cur) => `<p class="gg-jump-row"><span>Categories</span>${cats.map((c) => c.id === cur ? `<a href="/shop/${c.id}" aria-current="page">${esc(c.short)}</a>` : `<a href="/shop/${c.id}">${esc(c.short)}</a>`).join('')}</p>`;
const catCard = (i) => {
  const line = i.store === 'house' ? (houseById.get(i.id) || i).meta : i.meta;
  const img = i.store === 'house' ? String(i.img).replace(/_1000x(\.\w+)$/, '_600x$1') : i.img;
  const srcset = i.store === 'house' && /_\d+x\.\w+(?:\?.*)?$/.test(String(i.img))
    ? ` srcset="${[600, 900, 1200, 1600, 2048].map((w) => `${esc(String(i.img).replace(/_\d+x(\.\w+)(\?.*)?$/, `_${w}x$1$2`))} ${w}w`).join(', ')}" sizes="(max-width:700px) 46vw, 240px"`
    : '';
  const fit = i.store === 'house' && i.fit === 'cover' ? ` class="fit-c" style="object-position:${esc(i.pos || '50% 50%')}"` : '';
  const ai = i.lookbookGenerator === 'Higgsfield' || i.lookbookGenerator === 'ChatGPT' ? '<small class="gg-line">AI-generated lookbook</small>' : '';
  return `<li><a href="${esc(i.href)}" data-item-id="${esc(i.id)}"><img src="${esc(img)}"${srcset} alt="${esc(i.alt || i.name)}"${fit} width="800" height="1000" loading="lazy" decoding="async"/>${ai}<span class="gg-name">${esc(i.name)}</span><span class="gg-price">${price(i)}</span><span class="gg-line">${i.store === 'house' ? `Gear and Home${i.maker ? ' &middot; ' + esc(i.maker) : ''}` : 'ShoreList Originals'}</span><span class="gg-line">${esc(line || '')}</span></a></li>`;
};
// /shop/surf and /shop/gear-and-gifts stay in the keyword map. When Gear and Home
// stock falls under the category minimum, keep the hand-written pages instead of deleting the URLs.
const keptWhenQuiet = new Set(['surf', 'gear-and-gifts']);
for (const f of fs.existsSync(new URL('../shop/', import.meta.url)) ? fs.readdirSync(new URL('../shop/', import.meta.url)) : []) {
  const id = f.replace(/\.html$/, '');
  if (f.endsWith('.html') && fs.readFileSync(new URL('../shop/' + f, import.meta.url), 'utf8').includes('data-shop-category=') && !cats.some((c) => c.id === id) && !keptWhenQuiet.has(id)) fs.unlinkSync(new URL('../shop/' + f, import.meta.url));
}
for (const c of cats) {
  // a hand-picked category (ids) keeps its own order as one list; a rule category is grouped into sections by kind
  const picked = (c.ids || []).length > 0;
  const knownKinds = new Set(KINDS.map(([k]) => k));
  const groups = picked ? [{ k: 'all', items: c.items }] : [...KINDS.map(([k]) => ({ k, items: c.items.filter((i) => i.kind === k) })), { k: 'other', items: c.items.filter((i) => !knownKinds.has(i.kind)) }].filter((g) => g.items.length);
  const kindJump = groups.length > 1 ? `<p class="gg-jump-row"><span>In ${esc(c.name)}</span>${groups.map((g) => `<a href="#${c.id}-${g.k}">${esc(kindName.get(g.k))}</a>`).join('')}</p>` : '';
  const nStore = (s) => c.items.filter((i) => i.store === s).length;
  const nO = nStore('originals'), nH = nStore('house');
  const stores = nO && nH ? `${nO} from ShoreList Originals and ${nH} from Gear and Home` : `all from ${nO ? 'ShoreList Originals' : 'Gear and Home'}`;
  const secs = groups.map((g) => g.k === 'all'
    ? `<section class="gg-sec" id="${c.id}-all" aria-labelledby="${c.id}-all-h"><h2 id="${c.id}-all-h">${esc(c.name)} picks</h2><p>${esc(c.about)}</p><ul class="gg-grid">${g.items.map(catCard).join('')}</ul></section>`
    : `<section class="gg-sec" id="${c.id}-${g.k}" aria-labelledby="${c.id}-${g.k}-h"><h2 id="${c.id}-${g.k}-h">${esc(kindName.get(g.k))}</h2><ul class="gg-grid">${g.items.map(catCard).join('')}</ul></section>`).join('\n');
  // The ShoreList Gift Card band (tools/gift-card.mjs) on the categories where a gift is the point.
  const gift = GIFT_CATS.includes(c.id);
  const faqs = [...(c.faq || []),
    ['How does shipping work?', 'Free US shipping on orders of $75 or more, applied at checkout. ShoreList Originals are made to order and most ship within 2 to 7 business days; Gear and Home pieces ship directly from their makers. Pieces from both stores check out in one bag. <a href="/shipping-returns">Shipping and returns</a>.'],
  ];
  const body = `<nav class="gg-jump" aria-label="Shop categories">${catNav(c.id)}${kindJump}</nav>
${c.orderBy ? `<p class="order-by">${holidayDelivery}</p>\n` : ''}<p class="tp-note">${c.items.length} pieces, ${stores}. Prices are before shipping and tax.${picked ? '' : ' ' + esc(c.about)}</p>
${gift ? giftCardBlock() + '\n' : ''}${secs}
<section class="gg-sec" id="more" aria-labelledby="${c.id}-more-h"><h2 id="${c.id}-more-h">More from the shop</h2><p>See every piece on the <a href="/shop">ShoreList shop</a>, shop by beach town on the <a href="/shop/wrightsville-beach">Wrightsville Beach</a>, <a href="/shop/carolina-beach">Carolina Beach</a>, <a href="/shop/kure-beach">Kure Beach</a> and <a href="/shop/wilmington">Wilmington</a> pages, or by person and price in the <a href="/gift-guide">gift guide</a>.</p></section>
<section class="tp-faq" id="faq"><h2>Questions</h2>${faqs.map(([q, a]) => `<h3>${q}</h3><p>${a}</p>`).join('')}</section>`;
  const url = (i) => (i.href.startsWith('/') ? SITE + i.href : i.href);
  const ld = [
    { '@context': 'https://schema.org', '@type': 'CollectionPage', name: `ShoreList ${c.name}`, url: `${SITE}/shop/${c.id}`, description: c.desc, mainEntity: { '@type': 'ItemList', numberOfItems: c.items.length, itemListElement: c.items.map((i, n) => ({ '@type': 'ListItem', position: n + 1, url: url(i), name: i.name })) } },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a.replace(/<[^>]+>/g, '') } })) },
  ];
  const cover = c.items.find((i) => i.store === 'originals' && (i.lookbook || i.img)) || c.items[0];
  const html = page({ slug: `shop/${c.id}`, title: c.title, desc: c.desc, eye: c.name, h1: c.h1, lede: c.lede, body, ld, wide: true, orderBy: !!c.orderBy, ogImage: String(cover.lookbook || cover.img).replace(/_1000x(\.\w+)$/, '_1200x$1'), nav: SHOP_NAV, tail: SHOP_TAIL, head: gift ? `\n<style>${GIFT_CSS}</style>` : '' });
  out[`shop/${c.id}.html`] = html.replace('<body class="ev-page">', `<body class="ev-page" data-shop-category="${c.id}">`);
}

// The sitemap lists exactly the live category pages, between its shop-categories markers.
{
  const smUrl = new URL('../sitemap.xml', import.meta.url);
  const sm = fs.existsSync(smUrl) ? fs.readFileSync(smUrl, 'utf8') : '';
  const a = sm.indexOf('<!-- shop-categories:start'), b = sm.indexOf('  <!-- shop-categories:end');
  if (a >= 0 && b > a) {
    const head = sm.slice(0, sm.indexOf('\n', a) + 1);
    const prev = sm.slice(head.length, b);
    const lastmod = (id) => (prev.match(new RegExp(`/shop/${id}</loc><lastmod>([^<]+)<`)) || [])[1] || new Date().toISOString().slice(0, 10);
    const rows = cats.map((c) => `  <url><loc>${SITE}/shop/${c.id}</loc><lastmod>${lastmod(c.id)}</lastmod><changefreq>weekly</changefreq><priority>0.6</priority></url>\n`).join('');
    fs.writeFileSync(smUrl, head + rows + sm.slice(b));
  }
}
for (const [f, h] of Object.entries(out)) fs.writeFileSync(new URL('../' + f, import.meta.url), h);
console.log('wrote', Object.keys(out).join(', '), `(${used.length} gift items)`);
