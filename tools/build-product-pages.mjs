// Writes one ShoreList page per Shopify catalog product at /shop/products/<handle>.
// Also writes the Gear and Home pieces (shop-beach-house.json): unbranded supplier pieces, picked by ShoreList, that check
// out in the same bag, with the maker named as the brand and no made-to-order or town copy. Their structured data has no
// availability from shop-variants.json (Shopify available flags) and offerCount is the listing's real variant count.
// Canonical is this site, not the Shopify product URL. Run: node tools/build-product-pages.mjs
import { sharpenHtml } from './sharpen-images.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { designEssay, designWordCount } from './product-design-copy.mjs';
import { tidySizes } from './tidy-sizes.mjs';
import { aggregateOffer } from './aggregate-offer.mjs';

const SITE = 'https://shorelist.net';
const todayNY = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
function addDays(iso, n) {
  const x = new Date(iso + 'T00:00:00Z');
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
}
const root = path.join(import.meta.dirname, '..');
const designGuides = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'design-guides.json'), 'utf8'));
const printGifts = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'print-gift-guides.json'), 'utf8'));
const printGift = new Map(printGifts.map((g) => [g.handle, g]));
const cat = JSON.parse(fs.readFileSync(path.join(root, 'shop-catalog.json'), 'utf8'));
const houseBook = JSON.parse(fs.readFileSync(path.join(root, 'shop-beach-house.json'), 'utf8'));
const variantPath = path.join(root, 'shop-variants.json');
const variants = fs.existsSync(variantPath) ? JSON.parse(fs.readFileSync(variantPath, 'utf8')) : {};
const setsPath = path.join(root, 'shop-sets.json');
const setsFile = fs.existsSync(setsPath) ? JSON.parse(fs.readFileSync(setsPath, 'utf8')) : { sets: [] };
const sets = setsFile.sets || [];
const setPct = setsFile.percent || 10;
{
  const cart = fs.readFileSync(path.join(root, 'shop-cart.js'), 'utf8');
  const want = 'var SETS = ' + JSON.stringify(sets.map((x) => [x.name, x.handles, Number(x.percent || setPct)])) + ';';
  if (!cart.includes(want)) throw new Error('shop-cart.js SETS is out of step with shop-sets.json. Expected: ' + want);
}
// Print sizes arrive from Shopify with mixed inch marks (11" x 14", 12″ x 16″, 16'' x 16''). Show them one way, as the facts list does: 11 x 14 in.
const inchSize = (v) => {
  const m = String(v ?? '').trim().match(/^(\d+(?:\.\d+)?)\s*(?:''|"|″|”|in\.?)?\s*[x×]\s*(\d+(?:\.\d+)?)\s*(?:''|"|″|”|in\.?)?$/i);
  return m ? `${m[1]} x ${m[2]} in` : v;
};
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const plain = (s) => String(s ?? '').replace(/[\u2013\u2014]/g, ',');
const seoPath = path.join(root, 'tools', 'shop-seo.json');
const seoProducts = fs.existsSync(seoPath) ? (JSON.parse(fs.readFileSync(seoPath, 'utf8')).products || {}) : {};
// A price written into a sentence goes stale. The price element is the only place a number belongs.
const stripPrice = (s) => String(s || '').replace(/,?\s*(?:from\s+)?\$\d+(?:\.\d{2})?(?=\s*[.,)]|$)/gi, '').replace(/\s{2,}/g, ' ').replace(/\s+([.,])/g, '$1').replace(/\.{2,}/g, '.').trim();
const handleOf = (url) => {
  const m = /\/products\/([a-z0-9-]+)/i.exec(String(url || ''));
  return m ? m[1].toLowerCase() : '';
};
// Files the Shopify CDN refuses to resize go here by file id, so they are used at full size.
const noResize = [];
// Variant photos that no longer exist on the Shopify CDN go here by file id, and are left out of the gallery.
const deadImages = [];
const sized = (u, w) => {
  const src = String(u || '');
  if (!/^https:\/\/cdn\.shopify\.com\//.test(src) || noResize.some((id) => src.includes('/files/' + id))) return src;
  if (/_\d+x\.\w+(\?|$)/.test(src)) return src.replace(/_\d+x(\.\w+)(\?|$)/, `_${w}x$1$2`);
  return src.replace(/\.(\w+)(\?|$)/, (m, ext, q) => `_${w}x.${ext}${q}`);
};
// Gear and Home photos marked fit cover (lifestyle shots, not on white) fill their 4:5 frame around a focal point.
const lookAttr = (x) => (x && x.fit === 'cover' ? ` class="fit-c" style="object-position:${esc(x.pos || '50% 50%')}"` : '');
const money = (n) => (Math.round(Number(n) * 100) % 100 === 0 ? Number(n).toFixed(0) : Number(n).toFixed(2));

const items = (cat.items || []).filter((i) => i && (i.store === 'shopify' || /myshopify\.com\/products\//.test(i.url || '')) && handleOf(i.url));
const house = (houseBook.items || []).filter((i) => i && /myshopify\.com\/products\//.test(i.url || '') && handleOf(i.url)).map((i) => ({ ...i, house: true }));
const rooms = new Map((houseBook.rooms || []).map((r) => [r.id, r]));
// Shown as the maker's name; the vendor field on Shopify is kept as is everywhere else.
// A plan entry's maker (written by the ingest) wins: it is the maker's name as the maker writes it.
const MAKER = { 'www.goldie-home.com': 'Goldie Home' };
const makerOf = (i) => i.maker || MAKER[i.vendor] || i.vendor || '';
const HOUSE_URL = '/shop/home-decor';
const dir = path.join(root, 'shop', 'products');
fs.mkdirSync(dir, { recursive: true });
const keep = new Set();

function page(i) {
  const handle = handleOf(i.url);
  const seo = seoProducts[handle] || {};
  const SHORT_TITLE = {
    'wrightsville-beach-blue-crab-embroidered-crewneck': 'Blue Crab Crewneck, Wrightsville Beach NC | ShoreList',
    'blue-crab-carolina-coast-insulated-stainless-water-bottle-20-oz': 'Blue Crab Bottle, Carolina Coast NC | ShoreList',
    'sea-oats-carolina-coast-insulated-stainless-tumbler-20-oz': 'Sea Oats Tumbler, Carolina Coast NC | ShoreList',
    'coastal-blue-silk-velvet-ikat-throw-pillow-cover-16-x-24': 'Ikat Pillow Cover, Wilmington NC | ShoreList',
    'ahlat-cotton-linen-towel': 'Ahlat Cotton Linen Towel, Wilmington NC | ShoreList',
  };
  const docTitle = SHORT_TITLE[handle] || plain(seo.seoTitle || `${i.name} | ShoreList Shop`);
  if (SHORT_TITLE[handle] && docTitle.length > 60) throw new Error(handle + ' title ' + docTitle.length);
  const metaText = plain(tidySizes(seo.keepPrice && seo.seoDescription ? seo.seoDescription : stripPrice(seo.seoDescription || i.meta || i.name)));
  const canon = `${SITE}/shop/products/${handle}`;
  const price = Number(i.price);
  const from = !!i.from;
  const houseRows = i.house && Array.isArray(variants[handle]?.variants) ? variants[handle].variants : [];
  const houseAvail = houseRows.length ? (houseRows.some((v) => v && v.available) ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock') : '';
  const offer = i.house
    ? (from
      ? aggregateOffer(i, { book: variants, url: canon, offerCount: i.variantCount || 1, availability: houseAvail || undefined })
      : Object.assign({ '@type': 'Offer', priceCurrency: 'USD', price, url: canon }, houseAvail ? { availability: houseAvail } : {}))
    : from
      ? aggregateOffer(i, { book: variants, url: canon, offerCount: 1, availability: 'https://schema.org/InStock' })
      : { '@type': 'Offer', priceCurrency: 'USD', price, availability: 'https://schema.org/InStock', url: canon };
  const rowsForSku = Array.isArray(variants[handle]?.variants) ? variants[handle].variants : [];
  const skuRow = rowsForSku.find((v) => v && v.available && v.id) || rowsForSku.find((v) => v && v.id);
  const shipPolicy = {
    '@type': 'OfferShippingDetails',
    shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'US' },
    shippingSettingsLink: `${SITE}/shipping-returns`,
    shippingRate: { '@type': 'MonetaryAmount', currency: 'USD', value: '0', description: 'Free US shipping on orders of $75 or more, Gear and Home included, applied to any shipping rate up to $25. Below $75 the cost for the address is shown at checkout.' },
    freeShippingThreshold: { '@type': 'MonetaryAmount', currency: 'USD', value: '75' },
  };
  const returnPolicy = {
    '@type': 'MerchantReturnPolicy',
    applicableCountry: 'US',
    returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
    merchantReturnDays: 30,
    returnMethod: 'https://schema.org/ReturnByMail',
    returnFees: 'https://schema.org/FreeReturn',
    merchantReturnLink: `${SITE}/shipping-returns${i.house ? '#beach-house' : '#returns'}`,
  };
  offer.priceValidUntil = addDays(todayNY, 30);
  if (i.digital) {
    offer.hasMerchantReturnPolicy = {
      '@type': 'MerchantReturnPolicy',
      applicableCountry: 'US',
      returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
      merchantReturnDays: 14,
      returnFees: 'https://schema.org/FreeReturn',
      merchantReturnLink: `${SITE}/shipping-returns#returns`,
    };
  } else {
    // A $0 shipping rate is only true when the piece alone reaches the $75 free shipping line. Below that the cost
    // depends on the address, so no rate is claimed and search results do not show free delivery on a $48 tee.
    if (price >= 75) offer.shippingDetails = shipPolicy;
    offer.hasMerchantReturnPolicy = returnPolicy;
  }
  if (skuRow) offer.sku = String(skuRow.id);
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: plain(i.name),
    image: i.img,
    description: metaText,
    brand: { '@type': 'Brand', name: i.house && makerOf(i) ? makerOf(i) : 'ShoreList' },
    url: canon,
    ...(skuRow ? { sku: String(skuRow.id) } : {}),
    offers: offer,
  };
  const facts = (i.house && makerOf(i) ? [['Maker', makerOf(i)]] : []).concat(Array.isArray(i.facts) ? i.facts.filter((f) => Array.isArray(f) && f[0] && f[1]) : []);
  const factHtml = facts.length
    ? `<dl class="tp-facts">${facts.map(([k, v]) => `<div><dt>${esc(plain(k))}</dt><dd>${esc(plain(v))}</dd></div>`).join('')}</dl>`
    : '';
  const town = i.house ? 'beach-house' : /wrightsville/i.test(i.name + i.shelf) ? 'wrightsville-beach'
    : /carolina beach/i.test(i.name) ? 'carolina-beach'
    : /kure/i.test(i.name) ? 'kure-beach'
    : 'wilmington';
  const townName = { 'beach-house': 'Gear and Home', 'wrightsville-beach': 'Wrightsville Beach', 'carolina-beach': 'Carolina Beach', 'kure-beach': 'Kure Beach', wilmington: 'Wilmington' }[town];
  const townHref = i.house ? HOUSE_URL : `/shop/${town}`;
  // Local context per town (HN11 scene, AR9 sense of place). Facts match the town guide pages.
  const TOWN = {
    'wrightsville-beach': ['Wrightsville Beach is the closest beach to downtown Wilmington, about 20 minutes east. Locals know it for Wrightsville Beach fishing pier, the Loop and calm paddling on Banks Channel.', '/wrightsville-beach', 'Wrightsville Beach guide'],
    'carolina-beach': ['Carolina Beach sits about 30 minutes south of downtown Wilmington, with its classic boardwalk, a fishing pier and Carolina Beach State Park, where Venus flytraps grow wild.', '/carolina-beach', 'Carolina Beach guide'],
    'kure-beach': ['Kure Beach is the quiet town just south of Carolina Beach on Pleasure Island, home to Kure Beach Pier, the NC Aquarium at Fort Fisher and Fort Fisher State Historic Site.', '/kure-beach', 'Kure Beach guide'],
    wilmington: ['Wilmington is the river city at the center of it all: the Riverwalk on the river, one of the largest historic districts in North Carolina, and three ocean beaches within a half hour.', '/things-to-do', 'Things to do in Wilmington'],
    'beach-house': ['Gear and Home is the second ShoreList store, beside ShoreList Originals: unbranded pieces for a house near the water and a day at the beach, from throws, pillows and baskets to Turkish towels and beach totes, picked by ShoreList. Each piece comes from an independent maker or supplier, ships directly from them and checks out in the same bag as your ShoreList Originals.', HOUSE_URL, 'Shop Gear and Home'],
  }[town];
  const townOf = (x) => /wrightsville/i.test(x.name + x.shelf) ? 'wrightsville-beach' : /carolina beach/i.test(x.name) ? 'carolina-beach' : /kure/i.test(x.name) ? 'kure-beach' : 'wilmington';
  // ST8 / MN4: 4 same-town or same-category pairings, different product types first.
  const pool = i.house ? house.filter((x) => x.id !== i.id) : items.filter((x) => x !== i && handleOf(x.url) && townOf(x) === town);
  const fallbackPool = i.house ? [] : items.filter((x) => x !== i && handleOf(x.url) && townOf(x) !== town);
  const related = i.house
    ? [...pool.filter((x) => x.room === i.room), ...pool.filter((x) => x.room !== i.room)].slice(0, 4)
    : [...pool.filter((x) => x.type !== i.type), ...pool.filter((x) => x.type === i.type), ...fallbackPool].slice(0, 4);
  const relatedHtml = related.length >= 2
    ? `<h2 class="pp-h">Pairs well with</h2><ul class="pp-rel">${related.map((x) => `<li><a href="/shop/products/${handleOf(x.url)}"><img src="${esc(sized(x.img, 320))}" alt="${esc(plain(x.alt || x.name))}"${i.house ? lookAttr(x) : ''} width="160" height="200" loading="lazy" decoding="async"/><span>${esc(plain(x.name))}</span><b>${x.from ? 'From $' : '$'}${money(Number(x.price))}</b></a></li>`).join('')}</ul>`
    : '';
  // MN4: gift sets at a set discount (Shopify automatic discounts, see shop-sets.json).
  // Pair rows (pair: true) are the 2-item 10% discounts. They stay off the primary set so a 15% or 12% set is not replaced.
  const set = sets.find((x) => !x.pair && x.handles.includes(handle));
  const setItems = set ? set.handles.filter((h) => h !== handle).map((h) => items.find((x) => handleOf(x.url) === h)).filter(Boolean) : [];
  const setFull = set ? set.handles.map((h) => items.find((x) => handleOf(x.url) === h)).filter(Boolean) : [];
  const pct = set ? Number(set.percent || setPct) : setPct;
  const setCents = setFull.reduce((a, x) => a + Math.round(Number(x.price) * 100), 0);
  const setSale = Math.round(setCents * (100 - pct) / 100) / 100;
  // One tap adds the whole set: shop-cart.js opens a picker for every piece (sizes are never chosen for the shopper).
  // Only when every piece has colors and sizes in shop-variants.json. Hidden until shop-cart.js is running.
  const setButton = set && setFull.length === set.handles.length && set.handles.every((h) => variants[h]?.variants?.length)
    ? `<button type="button" class="slbag-go ghost pp-setbtn" data-slbag-set="${esc(JSON.stringify({ name: set.name, pct, items: setFull.map((x) => ({ h: handleOf(x.url), n: plain(x.name), i: x.img })) }))}" hidden>Add the set to bag</button>`
    : '';
  const setHtml = set && setItems.length === set.handles.length - 1
    ? `<h2 class="pp-h" id="set">Complete the ${esc(set.name)}, ${pct}% off</h2><p class="pp-set">Buy ${setFull.length === 2 ? 'both pieces' : `all ${setFull.length} pieces`} together and ${pct}% comes off them automatically at checkout: $${money(setSale)} instead of $${money(setCents / 100)} before shipping and tax.</p><ul class="pp-rel">${setItems.map((x) => `<li><a href="/shop/products/${handleOf(x.url)}"><img src="${esc(sized(x.img, 320))}" alt="${esc(plain(x.alt || x.name))}" width="160" height="200" loading="lazy" decoding="async"/><span>${esc(plain(x.name))}</span><b>${x.from ? 'From $' : '$'}${money(Number(x.price))}</b></a></li>`).join('')}</ul>${setButton}`
    : '';
  const pairCards = sets.filter((x) => x.pair && x.handles.includes(handle)).map((pair) => {
    const otherId = pair.handles.find((h) => h !== handle);
    const other = items.find((x) => handleOf(x.url) === otherId);
    const full = pair.handles.map((h) => items.find((x) => handleOf(x.url) === h));
    if (!other || full.some((x) => !x)) return '';
    const cents = full.reduce((a, x) => a + Math.round(Number(x.price) * 100), 0);
    const sale = Math.round(cents * (100 - Number(pair.percent || setPct)) / 100) / 100;
    return `<li><a href="/shop/products/${otherId}"><img src="${esc(sized(other.img, 320))}" alt="${esc(plain(other.alt || other.name))}" width="160" height="200" loading="lazy" decoding="async"/><span>${esc(plain(other.name))}</span><b>$${money(sale)} instead of $${money(cents / 100)}</b></a></li>`;
  }).filter(Boolean);
  const pairHtml = pairCards.length
    ? `<h2 class="pp-h"${setHtml ? '' : ' id="set"'}>10% off with one other piece</h2><p class="pp-set">Add one of these and 10% comes off both pieces automatically at checkout.</p><ul class="pp-rel">${pairCards.join('')}</ul>`
    : '';
  // Hats with a live 10% pair show that same block above the buy button. Hats with no pair, and every other product, stay as they are.
  const pairAboveButton = pairHtml && /beanie|dad-hat|rope-cap|corduroy-cap/.test(handle);
  // One line per design, from tools/design-guides.json. First match wins. Skip if that guide link is already on the page.
  const designBlob = handle + ' ' + (i.name || '');
  const designHit = designGuides.find((g) => new RegExp(g.match, 'i').test(designBlob));
  const guideHtml = designHit && !String(setHtml + pairHtml).includes(designHit.href)
    ? `<p class="pp-guide">${esc(designHit.before)}<a href="${esc(designHit.href)}">${esc(designHit.link)}</a></p>`
    : '';
  const gift = printGift.get(handle);
  const giftHtml = gift
    ? `<p class="pp-gift">Giving this as a gift? Add <a href="${esc(gift.href)}">${esc(gift.title)}</a>, a $14 printable trip guide that downloads instantly.</p>`
    : '';
  const book = variants[handle];
  const rows = Array.isArray(book?.variants) ? book.variants : [];
  const onlyVariant = rows.length === 1 ? rows[0] : null;
  const direct = onlyVariant?.available === true && /^\d+$/.test(String(onlyVariant.id));
  const tag = () => new URLSearchParams({ utm_source: 'shorelist.net', utm_medium: 'product', utm_campaign: 'shop-product', utm_content: handle });
  const cartLink = (v) => { const u = new URL('/cart/' + v.id + ':1', 'https://shorelist.myshopify.com'); u.search = tag(); return u; };
  // Gear and Home pieces can offer fewer colors or sizes than the Shopify listing (plan offer), so their fallback never
  // links to the Shopify product page: each offered variant gets its own cart link (the static picker below) and the
  // button adds the first offered one. With JavaScript the on-site picker replaces all of it.
  const houseOffered = i.house && !direct ? rows.filter((v) => v && v.available === true && /^\d+$/.test(String(v.id))) : [];
  const houseFirst = houseOffered[0] || null;
  const buy = direct ? cartLink(onlyVariant) : houseFirst ? cartLink(houseFirst) : new URL('/products/' + handle, 'https://shorelist.myshopify.com');
  if (!direct && !houseFirst) buy.search = tag();
  const buyLabel = direct ? 'Add to cart' : houseFirst ? 'Add to cart: ' + plain(houseFirst.title) : i.house ? 'Choose options' : 'Choose color and size';
  const shown = (from ? 'From $' : '$') + money(price);
  const optionRows = book && Array.isArray(book.options)
    ? book.options.filter((o) => o && o.name && Array.isArray(o.values) && o.values.length && !(o.values.length === 1 && (/^title$/i.test(o.name) || /^default title$/i.test(o.values[0]))))
    : [];
  // Gear and Home with several offered variants: each variant (one option, or a color and size pair) links to its own
  // cart line, so every choice works without JS.
  const linkPicker = houseOffered.length > 1 && optionRows.length >= 1;
  const optionHtml = linkPicker
    ? `<div class="tp-opts"><p id="optL-${esc(handle)}"><b>${esc(plain(optionRows.map((o) => o.name).join(' and ')))}</b></p><ul class="tp-optlist" aria-labelledby="optL-${esc(handle)}">${houseOffered.map((v) => `<li><a href="${esc(cartLink(v))}" rel="noopener">${esc(plain(v.title))}</a></li>`).join('')}</ul></div>`
    : optionRows.length
      ? `<div class="tp-opts">${optionRows.map((o) => `<p><b>${esc(plain(o.name))}</b> ${esc(plain(o.values.map(inchSize).join(', ')))}</p>`).join('')}</div>`
      : '';
  const wear = /\b(crewneck|tee|t-shirt|hoodie|sweatshirt|cap|hat|beanie)\b/i.test(i.name || '');
  // Delivery panel under the button: what it costs to ship, when it leaves, the gift card, and returns, before checkout.
  // Sources: free US shipping on $75+ is the Shopify automatic discount (shipping-returns.html, FREE_SHIP in shop-cart.js);
  // 2 to 7 business days is the print partner's stated production window (shipping-returns.html).
  // Gift card row stays visible year-round. The card is delivered by email, with no shipping wait.
  const FREE_SHIP = 75;
  const maker = makerOf(i);
  const digitalFormat = Array.isArray(i.facts) && i.facts.find((f) => Array.isArray(f) && f[0] === 'Format' && f[1]);
  const shipRows = i.digital
    ? [
      ['Format', digitalFormat ? String(digitalFormat[1]) : 'EPUB ebook for phones, tablets and e-readers, plus a print-ready 6x9 PDF (102 pages).'],
      ['Delivery', 'Digital download after checkout. Nothing ships.'],
      ['Returns', 'If a file is broken or not as described, email <a href="mailto:rj@shorelist.net">rj@shorelist.net</a> within 14 days and we will fix it or refund it.'],
    ]
    : [
    ['Shipping', price >= FREE_SHIP ? 'Ships free in the US: at $75 or more, this piece covers the free shipping minimum on its own.' : `Free US shipping on orders of $75 or more, applied at checkout. Below that, the cost for your address shows at checkout.`],
    i.house
      ? ['Ships', `Directly from ${maker ? esc(maker) : 'its maker'}, on the maker's own schedule. Checks out in the same bag as ShoreList Originals.`]
      : ['Production', 'Made to order, just for you. Most orders ship within 2 to 7 business days, then transit. The delivery estimate for your address shows at checkout.'],
    ...(i.house ? [] : [['Gift card', 'Need a gift with no shipping wait? Give the <a href="https://shorelist.myshopify.com/products/shorelist-gift-card">ShoreList Gift Card</a>. It is delivered instantly by email, ready to forward or print. Free US shipping on orders of $75 or more.', 'pp-xmas']]),
    ...(wear ? [['Fit', '<a href="/size-guide">Size guide</a>. Between sizes? Email <a href="mailto:rj@shorelist.net">rj@shorelist.net</a> with your usual size.']] : []),
    i.house
      ? ['Returns', 'Email ShoreList with your order number before you send a Gear and Home piece back. How that return is handled depends on the maker. <a href="/shipping-returns#beach-house">See the returns policy</a>']
      : ['Returns', 'Damaged, misprinted or the wrong size sent? Free replacement or refund if you tell us within 30 days of delivery. <a href="/shipping-returns#returns">Details</a>'],
  ];
  const shipHtml = `<dl class="pp-ship" aria-label="Shipping, delivery and returns">${shipRows.map(([k, v, c]) => `<div${c ? ` class="${c}"` : ''}><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
  const same = (a, b) => String(a || '').split('?')[0].replace(/_\d+x(\.\w+)$/, '$1') === String(b || '').split('?')[0].replace(/_\d+x(\.\w+)$/, '$1');
  const pics = [];
  const addPic = (src, alt, styled, look) => { if (src && /^https:\/\//.test(src) && !deadImages.some((id) => src.includes('/files/' + id)) && !pics.some((x) => same(x.src, src))) pics.push({ src, alt, styled, ...(look && look.fit === 'cover' ? { fit: 'cover', pos: look.pos || '50% 50%' } : {}) }); };
  const galleryAlt = (src) => { const g = (Array.isArray(i.gallery) ? i.gallery : []).find((x) => x && x.src && same(x.src, src)); return g && g.alt; };
  // Lookbook first (PH1), matching the shop card rule: a distinct img wins, otherwise the lookbook leads.
  const imgIsStudio = !i.img || same(i.img, i.studio || i.img);
  if (i.lookbook && imgIsStudio) addPic(i.lookbook, 'Lookbook image of the ' + plain(i.name), true);
  addPic(i.img, galleryAlt(i.img) || i.alt || i.name, !!(i.house && i.styledLead), i.house ? i : null);
  addPic(i.lookbook, 'Lookbook image of the ' + plain(i.name), true);
  addPic(i.studio, galleryAlt(i.studio) || i.alt || i.name, false);
  (Array.isArray(i.gallery) ? i.gallery : []).forEach((g) => g && addPic(g.src, g.alt || i.name, g.styled !== false, i.house ? g : null));
  const colorOpt = book && Array.isArray(book.options) ? book.options.findIndex((o) => /colou?r/i.test(o.name || '')) : -1;
  if (!i.house) rows.forEach((v) => addPic(v.image, plain(i.name) + (colorOpt >= 0 && v.options ? ', ' + v.options[colorOpt] : ''), false));
  if (!pics.length) pics.push({ src: i.img, alt: i.alt || i.name, styled: false });
  const thumbHtml = pics.length > 1
    ? `<div class="pp-th" role="group" aria-label="Photos">${pics.map((p, k) => `<button type="button" aria-pressed="${k === 0}" data-src="${esc(sized(p.src, 1200))}" data-alt="${esc(plain(p.alt))}"${i.house ? ` data-fit="${p.fit === 'cover' ? 'cover' : 'contain'}" data-pos="${esc(p.pos || '50% 50%')}"` : ''} aria-label="Photo ${k + 1} of ${pics.length}"><img src="${esc(sized(p.src, 160))}" alt="" role="presentation"${i.house ? lookAttr(p) : ''} width="64" height="80" loading="lazy" decoding="async"/></button>`).join('')}</div>`
    : '';
  const aiNote = pics.some((p) => p.styled)
    ? '<p class="pp-ai">Styled photo. The other photos show the actual product.</p>'
    : (i.digital ? '<p class="pp-ai">The cover is an illustration. The text was researched, written, and checked against the cited sources.</p>' : '');
  const designText = designEssay({ name: i.name, townName, townBlurb: TOWN[0], facts, house: !!i.house, maker: makerOf(i), about: i.about, digital: !!i.digital });
  const designWords = designWordCount(designText);
  // Every piece is held to 90 words of specific text, never padded with specs or shipping terms the page already shows.
  const designMin = 90;
  if (designWords < designMin || designWords > 250) throw new Error(handle + ' design words ' + designWords);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="google-site-verification" content="3JjpZAoyT4PeULTXMoVbipWnRfQvZCUpEgURuR2lMWg" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover"/>
<meta name="theme-color" content="#0E1F33"/>
<meta name="robots" content="index,follow"/>
<link rel="canonical" href="${canon}"/>
<title>${esc(docTitle)}</title>
<meta name="description" content="${esc(metaText)}"/>
<meta property="og:title" content="${esc(docTitle)}"/><meta property="og:description" content="${esc(metaText)}"/><meta property="og:type" content="product"/><meta property="og:url" content="${canon}"/>
<meta property="og:image" content="${esc(i.img)}"/><meta name="twitter:card" content="summary_large_image"/><meta name="twitter:image" content="${esc(i.img)}"/>
<link rel="icon" href="/favicon.ico"/><link rel="apple-touch-icon" href="/icons/apple-touch-icon.png"/>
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

<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'ShoreList', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: 'Shop', item: SITE + '/shop' }, { '@type': 'ListItem', position: 3, name: plain(i.name), item: canon }] })}</script>
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<link rel="stylesheet" href="/events.css"/>
<link rel="stylesheet" href="/luxe.css"/>
<link rel="stylesheet" href="/tokens.css"/>
<link rel="stylesheet" href="/store-pages.css"/>
<link rel="stylesheet" href="/shop-product.css"/>
<link rel="stylesheet" href="/shop-gallery.css"/>
<script data-idle="/luxe.js"></script>
<link rel="preload" as="font" type="font/woff2" href="/fonts/dm-sans-400-latin.woff2" crossorigin/><link rel="preload" as="font" type="font/woff2" href="/fonts/libre-caslon-display-400-latin.woff2" crossorigin/><style id="sl-fonts">@font-face{font-family:"DM Sans";font-style:normal;font-weight:400;font-display:swap;src:url("/fonts/dm-sans-400-latin.woff2") format("woff2")}@font-face{font-family:"DM Sans";font-style:normal;font-weight:500;font-display:swap;src:url("/fonts/dm-sans-500-latin.woff2") format("woff2")}@font-face{font-family:"Libre Caslon Display";font-style:normal;font-weight:400;font-display:swap;src:url("/fonts/libre-caslon-display-400-latin.woff2") format("woff2")}@font-face{font-family:"Libre Caslon Text";font-style:normal;font-weight:400;font-display:swap;src:url("/fonts/libre-caslon-text-400-latin.woff2") format("woff2")}@font-face{font-family:"DM Mono";font-style:normal;font-weight:400;font-display:swap;src:url("/fonts/dm-mono-400-latin.woff2") format("woff2")}@font-face{font-family:"DM Mono";font-style:normal;font-weight:500;font-display:swap;src:url("/fonts/dm-mono-500-latin.woff2") format("woff2")}</style>
</head>
<body class="ev-page">
<a class="skip-link" href="#main">Skip to content</a>
<nav class="ev-nav shop-mini" aria-label="Primary"><a class="nav-logo" href="/" aria-label="ShoreList home">Shore<span>List</span></a><div class="nav-right"><a class="sm-shop" href="/shop">Shop</a><a href="${townHref}">${esc(townName)}</a><a href="/gift-guide">Gift finder</a><button type="button" class="sl-srch" aria-label="Search ShoreList"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg><span>Search</span></button></div></nav>
<main id="main" class="pp${i.house ? ' pp-house' : ''}">
<p class="pp-crumb"><a href="/shop">Shop</a> <span aria-hidden="true">/</span> <a href="${townHref}">${esc(townName)}</a></p>
<div class="pp-grid">
<div class="pp-gal">
<div class="pp-main"><img id="ppImg" src="${esc(sized(pics[0].src, 1200))}" alt="${esc(plain(pics[0].alt || i.alt || i.name))}"${i.house ? lookAttr(pics[0]) : ''} width="800" height="1000" fetchpriority="high" decoding="async"/></div>
${thumbHtml}
${aiNote}
</div>
<div class="pp-buy">
<p class="pp-town">${esc(i.house && rooms.get(i.room) ? 'Gear and Home: ' + rooms.get(i.room).name : townName)}</p>
<h1>${esc(plain(i.name))}</h1>
<p class="pp-price" id="ppPrice">${shown}</p>
${price >= FREE_SHIP && !i.digital ? '<p class="pp-free">Free US shipping</p>\n' : ''}${i.meta ? `<p class="pp-lede">${esc(plain(i.meta))}</p>` : ''}
${/\b(crewneck|tee|t-shirt|hoodie|sweatshirt|quarter-zip|poncho|cover-up)\b/i.test(i.name || '') ? '<p class="pp-sizeguide"><a href="/size-guide">View size guide and measurements</a></p>\n' : ''}<div class="pp-pick" data-slbag-pick data-handle="${esc(handle)}" data-name="${esc(plain(i.name))}" data-img="${esc(i.img)}">
${optionHtml}
${pairAboveButton ? `<div class="pp-pair">${pairHtml}</div>\n` : ''}<p><a class="nav-book buy" href="${esc(buy)}" data-handle="${esc(handle)}" rel="noopener">${esc(buyLabel)}</a></p>
</div>
<ul class="pp-trust" aria-label="Checkout, shipping and returns"><li>Secure Shopify checkout</li><li>${i.digital ? 'Instant download' : (price >= FREE_SHIP ? 'Free US shipping included' : 'Free US shipping $75+')}</li><li><a href="/shipping-returns${i.house ? '#beach-house' : ''}">${i.digital ? '14-day file fix or refund' : i.house ? 'Email before a return' : '30-day damage or misprint help'}</a></li></ul>
${shipHtml}
${factHtml}
<p class="pp-help">Questions? Email <a href="mailto:rj@shorelist.net">rj@shorelist.net</a>. See <a href="/shipping-returns">delivery and returns</a>.</p>
</div>
</div>
<section class="pp-more">
<h2 class="pp-h">${i.house ? 'About this piece' : i.digital ? 'About this book' : 'About the design'}</h2>
<p>${esc(designText)}</p>
<h2 class="pp-h">About ${i.house ? 'Gear and Home' : esc(townName)}</h2>
<p>${esc(TOWN[0])} <a href="${TOWN[1]}">${esc(TOWN[2])}</a>.</p>
${setHtml ? setHtml + '\n' : ''}${pairAboveButton ? '' : (pairHtml ? pairHtml + '\n' : '')}${giftHtml ? giftHtml + '\n' : ''}${guideHtml ? guideHtml + '\n' : ''}${relatedHtml}
</section>
</main>
<footer class="ev-foot"><div>&copy; 2027 ShoreList LLC &middot; Wilmington, NC &amp; the Beaches</div><div><a href="/shop">Shop</a><a href="/gift-guide">Gift guide</a><a href="/shipping-returns">Shipping &amp; Returns</a><a href="/legal">Privacy &amp; Terms</a></div></footer>
<script src="/attrib.js" defer></script>
<script src="/shop-cart.js" defer></script>
<script src="/shop-promo.js" defer></script>
<script src="/shop-gallery.js" defer></script>
<script>
/* Header Search. shore-plus.js is loaded on the first tap. If the shopper moves on while it loads
   (opens the bag or a picker, focuses or taps something else, or presses Escape), the pending Search
   is dropped, so it never opens over them or sends them away. A script that failed is fetched fresh
   on the next tap. Same rules as the shop page header in shop-cart.js. */
(function(){
  var b=document.querySelector('.shop-mini .sl-srch');if(!b)return;
  var w=0,t=0,MV=['focusin','keydown','click'];
  var live=document.createElement('span');live.setAttribute('role','status');live.setAttribute('aria-live','polite');
  live.style.cssText='position:absolute;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap';
  b.parentNode.insertBefore(live,b.nextSibling);
  function ready(){return !!(window.ShorePlus&&window.ShorePlus.open);}
  function onBtn(x){return x===b||!!(x&&b.contains&&b.contains(x));}
  function moved(e){if(e.type==='keydown'?e.key==='Escape':!onBtn(e.target))idle();}
  function idle(){if(w||t)MV.forEach(function(n){document.removeEventListener(n,moved,true);});clearInterval(w);clearTimeout(t);w=t=0;b.removeAttribute('aria-busy');live.textContent='';}
  function wanted(){if(document.querySelector('dialog[open]'))return false;var a=document.activeElement;return !a||a===document.body||a===document.documentElement||a===b;}
  function watch(s){if(s.getAttribute('data-sl-watch')==='1')return;s.setAttribute('data-sl-watch','1');s.addEventListener('error',function(){s.setAttribute('data-sl-failed','1');});}
  function add(src){var s=document.querySelector('script[data-sl-src="'+src+'"],script[src="'+src+'"]');if(s&&s.getAttribute('data-sl-failed')!=='1'){watch(s);return s;}if(s){s.removeEventListener('error',fail);if(s.parentNode)s.parentNode.removeChild(s);}s=document.createElement('script');s.src=src;s.async=false;s.setAttribute('data-sl-src',src);watch(s);document.body.appendChild(s);return s;}
  function fail(){if(!w&&!t)return;var go=wanted();idle();if(!ready()){var s=document.querySelector('script[data-sl-src="/shore-plus.js"],script[src="/shore-plus.js"]');if(s)s.setAttribute('data-sl-failed','1');}if(go)location.href='/shop';}
  window.addEventListener('pageshow',function(e){if(e.persisted)idle();});
  b.addEventListener('click',function(){
    if(ready()){idle();window.ShorePlus.open('shop');return;}
    if(w)return;
    b.setAttribute('aria-busy','true');live.textContent='Loading search';
    if(!window.ShoreFront)add('/front-door.js');
    add('/shore-plus.js').addEventListener('error',fail);
    w=setInterval(function(){if(!ready())return;var go=wanted();idle();if(go)window.ShorePlus.open('shop');},100);
    t=setTimeout(fail,10000);
    MV.forEach(function(n){document.addEventListener(n,moved,true);});
  });
})();
</script>
<script>
(function(){
  var main=document.getElementById('ppImg'),price=document.getElementById('ppPrice');
  var th=document.querySelector('.pp-th');
  function show(src,alt${i.house ? ',b' : ''}){if(!src||!main)return;var w=/_1200x\\./.test(src)?[800,1200,1600,2048]:null;if(w)main.srcset=w.map(function(n){return src.replace('_1200x.','_'+n+'x.')+' '+n+'w';}).join(', ');else main.removeAttribute('srcset');main.src=src;if(alt!=null)main.alt=alt;${i.house ? `if(b){var c=b.getAttribute('data-fit')==='cover';main.classList.toggle('fit-c',c);main.style.objectPosition=c?b.getAttribute('data-pos'):'';}` : ''}}
  if(th)th.addEventListener('click',function(e){var b=e.target.closest('button[data-src]');if(!b)return;[].forEach.call(th.querySelectorAll('button'),function(x){x.setAttribute('aria-pressed',x===b?'true':'false');});show(b.getAttribute('data-src'),b.getAttribute('data-alt')${i.house ? ',b' : ''});});
  function fmt(n){return '$'+(Math.round(n*100)%100===0?n.toFixed(0):n.toFixed(2));}
  document.addEventListener('slbagvariant',function(e){var x=e.detail||{};if(x.image){var f=x.image.split('?')[0].split('/').pop(),stem=f.slice(0,f.lastIndexOf('.')),hit=null;if(th)[].forEach.call(th.querySelectorAll('button[data-src]'),function(b){if(!hit&&b.getAttribute('data-src').indexOf(stem)>-1)hit=b;});if(hit){[].forEach.call(th.querySelectorAll('button'),function(y){y.setAttribute('aria-pressed',y===hit?'true':'false');});show(hit.getAttribute('data-src'),hit.getAttribute('data-alt')${i.house ? ',hit' : ''});}}if(price&&typeof x.price==='number')price.textContent=(x.from?'From ':'')+fmt(x.price);});
  var a=document.querySelector('a.nav-book');if(!a)return;a.addEventListener('click',function(){try{var attrib=window.ShoreAttrib&&window.ShoreAttrib.get();if(!attrib)return;var u=new URL(a.href,location.origin);if(u.hostname!=='shorelist.myshopify.com')return;var map={utm_source:'source',utm_medium:'medium',utm_campaign:'campaign'};Object.keys(map).forEach(function(k){if(typeof attrib[k]==='string'&&attrib[k]){if(!u.searchParams.get(k))u.searchParams.set(k,attrib[k]);u.searchParams.set('attributes[shorelist_'+map[k]+']',attrib[k]);}});a.href=u.toString();}catch(e){}});
})();
</script>
</body>
</html>
`;
}

const only = process.argv[2];
let wrote = 0;
for (const i of [...items, ...house]) {
  const handle = handleOf(i.url);
  if (only && handle !== only) continue;
  const file = path.join(dir, handle + '.html');
  fs.writeFileSync(file, sharpenHtml(page(i)).html);
  keep.add(handle + '.html');
  wrote += 1;
}
if (only && !wrote) throw new Error('no product page for ' + only);
if (!only) for (const name of fs.readdirSync(dir)) {
  if (name.endsWith('.html') && !keep.has(name)) fs.unlinkSync(path.join(dir, name));
}

if (only) {
  const onePath = path.join(root, 'sitemap.xml');
  let oneSm = fs.readFileSync(onePath, 'utf8');
  const loc = `${SITE}/shop/products/${only}`;
  const line = `  <url><loc>${loc}</loc><lastmod>${todayNY}</lastmod><changefreq>weekly</changefreq><priority>0.5</priority></url>\n`;
  if (!oneSm.includes(`<loc>${loc}</loc>`)) {
    if (!oneSm.includes('  <!-- product-pages:end -->')) throw new Error('sitemap is missing the product-pages block');
    oneSm = oneSm.replace('  <!-- product-pages:end -->', line + '  <!-- product-pages:end -->');
    fs.writeFileSync(onePath, oneSm);
  }
  console.log('product page', only);
  process.exit(0);
}
const smPath = path.join(root, 'sitemap.xml');
let sm = fs.readFileSync(smPath, 'utf8');
const block = [...items, ...house].map((i) => {
  const handle = handleOf(i.url);
  return `  <url><loc>${SITE}/shop/products/${handle}</loc><lastmod>${todayNY}</lastmod><changefreq>weekly</changefreq><priority>0.5</priority></url>`;
}).join('\n');
const wrapped = `  <!-- product-pages:start -->\n${block}\n  <!-- product-pages:end -->`;
if (sm.includes('<!-- product-pages:start -->')) {
  sm = sm.replace(/  <!-- product-pages:start -->[\s\S]*?  <!-- product-pages:end -->/, wrapped);
} else {
  sm = sm.replace('</urlset>', wrapped + '\n</urlset>');
}
fs.writeFileSync(smPath, sm);
console.log('product pages', items.length, '+ beach house', house.length);
