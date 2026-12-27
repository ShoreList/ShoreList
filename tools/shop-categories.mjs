// Shop categories: one list read by build-store-pages.mjs (the /shop/<slug> pages) and build-shop-static.mjs (the
// "Shop by category" row on /shop). A category spans both stores: ShoreList Originals (shop-catalog.json items) and
// Gear and Home (shop-beach-house.json items). A piece joins a category by the rule below, by its own ids list, or by
// naming the category in its own `cats` array in the catalog (how a new collection, such as New Year, opts pieces in).
// A category only gets a page and a link once it holds MIN pieces, so a category never shows empty or thin.
import fs from 'node:fs';

export const MIN = 3;
const root = new URL('../', import.meta.url);
const read = (f) => JSON.parse(fs.readFileSync(new URL(f, root), 'utf8'));

// What a piece is, from its name: drives both the rules and the sections on each category page.
export const KINDS = [
  ['ornament', 'Ornaments', /ornament/],
  ['crewneck', 'Crewnecks and hoodies', /crewneck|sweatshirt|hoodie/],
  ['tee', 'Tees', /\btee\b|t-shirt/],
  ['hat', 'Caps, beanies and hats', /beanie|\bcap\b|dad hat|bucket hat/],
  ['throw', 'Throws and pillows', /throw|pillow/],
  ['print', 'Framed prints', /framed|art print/],
  ['water', 'Water gear', /snorkel|dry bag|backpack|poncho|changing robe|cover up|explorer set|adventure set|surfboard|cooler bag/],
  ['towel', 'Beach towels', /towel(?!.*tea)|turkish/],
  ['bag', 'Totes and bags', /tote|pouch|bag/],
  ['drink', 'Mugs, tumblers and coolers', /mug|tumbler|water bottle|can cooler|cooler sleeve|bottle opener/],
  ['kitchen', 'Kitchen', /tea towel|table runner|serving tray/],
  ['light', 'Lighting', /lamp|lantern/],
  ['basket', 'Baskets and storage', /basket/],
  ['sticker', 'Stickers', /sticker/],
  ['seat', 'Porch and patio', /hammock|beach chair|club chair|side table/],
  ['shade', 'Shade', /umbrella/],
  ['candle', 'Candles', /\bcandles?\b/],
  ['accent', 'Décor accents', /\bbookends?\b|\bcoral (?:sculpture|tree)\b/],
  ['other', 'More finds', null],
];
export const kindOf = (name) => {
  const n = String(name || '').toLowerCase();
  if (/tea towel/.test(n)) return 'kitchen';
  if (/basket/.test(n) && /tote/.test(n)) return 'bag';
  for (const [k, , re] of KINDS) if (re?.test(n)) return k;
  return 'other';
};

// The categories, in the order they show. `rule` sees one piece: { kind, store ('originals' | 'house'), room, name, ... }.
export const CATEGORIES = [
  {
    id: 'apparel', name: 'Apparel', short: 'Apparel',
    title: 'Coastal Apparel from Wilmington NC | ShoreList',
    desc: 'Coastal apparel from ShoreList in Wilmington NC: embroidered crewnecks, garment-dyed tees, caps and a hooded beach cover up for Wrightsville Beach and the beaches.',
    h1: 'Coastal <em>apparel</em>',
    lede: 'Coastal apparel for Wilmington and the beaches: ShoreList crewnecks, tees and caps, plus a hooded beach cover up from Gear and Home.',
    rule: (i) => !/cape fear/i.test(`${i.name} ${i.meta || ''} ${i.id}`) && (['crewneck', 'tee', 'hat'].includes(i.kind) || /poncho|cover up/i.test(i.name)),
    about: 'ShoreList Originals are made to order. The beach cover up comes from Gear and Home and ships from its maker.',
    faq: [],
  },
  {
    id: 'beach-gear', name: 'Beach Gear and Towels', short: 'Towels',
    title: 'Beach Towels and Beach Gear, Wilmington NC | ShoreList',
    desc: 'Beach towels and beach gear for Wilmington and the beaches: Turkish towels, cabana towels, a beach chair and a hammock from the ShoreList shop.',
    h1: 'Beach towels and <em>beach gear</em>',
    lede: 'Beach towels and beach gear for a day on the sand at Wrightsville Beach, Carolina Beach or Kure Beach.',
    rule: (i) => i.kind === 'towel' || i.kind === 'seat' || i.kind === 'shade' || /beach chair|hammock|umbrella/i.test(i.name),
    about: 'These pieces come from Gear and Home. They ship from their makers and check out in the same bag as ShoreList Originals.',
    faq: [],
  },
  {
    id: 'bags', name: 'Bags and Totes', short: 'Bags',
    title: 'Beach Bags and Totes, Wilmington NC | ShoreList',
    desc: 'Beach bags and totes from the ShoreList shop: canvas totes from ShoreList Originals and sisal, straw and dry bags from Gear and Home.',
    h1: 'Bags and <em>totes</em>',
    lede: 'Bags and totes for the walk over the dune, the market and the boat, from ShoreList Originals and Gear and Home.',
    rule: (i) => i.kind === 'bag' || /tote|backpack|dry bag|surfboard|cooler bag/i.test(i.name),
    about: 'Originals totes are made to order. Gear and Home bags ship from their makers.',
    faq: [],
  },
  {
    id: 'gifts', name: 'Gifts', short: 'Gifts',
    title: 'Coastal Gifts from Wilmington NC | ShoreList',
    desc: 'Coastal gifts from ShoreList in Wilmington NC: a travel candle tin, sailboat bookends, throws, towels and smaller pieces for a host or a weekend guest.',
    h1: 'Coastal <em>gifts</em>',
    lede: 'Coastal gifts from the ShoreList shop, from a travel tin and bookends to a throw or a towel for someone who loves the water.',
    rule: (i) => !i.digital && !/cape fear/i.test(`${i.name} ${i.meta || ''} ${i.id}`) && (/tin|bookend|pillow|towel|tote|print|throw/i.test(i.name) || (i.store === 'originals' && i.price <= 50)),
    about: 'Every gift here is in the shop today at its current price. Open a piece for photos, size and the maker.',
    faq: [],
  },
  {
    id: 'christmas', name: 'Christmas', short: 'Christmas',
    title: 'Coastal Christmas Gifts from Wilmington NC | ShoreList',
    desc: 'Coastal Christmas gifts from Wilmington NC and Wrightsville Beach: embroidered crewnecks, a beanie, framed prints and the Airlie Oak throw pillow.',
    h1: 'Coastal Christmas <em>gifts</em>',
    lede: 'Coastal Christmas gifts from Wilmington NC and the beaches: embroidered crewnecks and beanies for winter on the coast, and framed prints for the wall.',
    orderBy: true,
    ids: ['the-sloop-embroidered-crewneck-wrightsville-beach', 'banks-channel-sunset-sail-crewneck', 'the-pelican-embroidered-crewneck-carolina-beach', 'the-pelican-cuffed-beanie-carolina-beach', 'airlie-oak-framed-art-print-wrightsville-beach-and-wilmington', 'wrightsville-beach-sailfish-framed-art-print', 'airlie-oak-wilmington-throw-pillow'],
    about: 'Every piece here is in the shop today at its current price. An embroidered crewneck or a framed print is the place to start.',
    faq: [['What is a good coastal Christmas gift from Wilmington NC?', 'For someone who loves the coast, an embroidered crewneck or a framed print of Wrightsville Beach and Wilmington is the gift. The Airlie Oak throw pillow is the smaller one for the house.']],
  },
  {
    id: 'new-year', name: 'New Year', short: 'New Year',
    title: 'New Year Coastal Apparel, Wilmington NC | ShoreList',
    desc: 'New Year coastal apparel and gifts from ShoreList in Wilmington NC: pieces for a first-of-the-year walk on Wrightsville Beach, Carolina Beach and Kure Beach.',
    h1: 'New Year on the <em>coast</em>',
    lede: 'New Year pieces from ShoreList for Wilmington NC and the beaches, for the first walk of the year on the sand.',
    ids: [],
    about: 'New Year pieces are in the shop today at their current prices.',
    faq: [],
  },
  {
    id: 'azalea-festival', name: 'Azalea Festival', short: 'Azalea Fest',
    title: 'Azalea Festival Apparel and Gifts, Wilmington NC | ShoreList',
    desc: 'Azalea Festival apparel and spring gifts for Wilmington NC: the Azalea and Camellia tees, and Airlie Oak tees, a tote and a framed print from ShoreList.',
    h1: 'Azalea Festival <em>season</em> in Wilmington',
    lede: 'Spring in Wilmington NC means azaleas, and the North Carolina Azalea Festival fills the city every year. These ShoreList pieces carry the city’s flowers and its oldest landmark tree: the Azalea and Camellia tees, and the Airlie Oak on a tee, a tote and a framed print.',
    ids: ['azalea-wilmington-printed-garment-dyed-tee', 'camellia-wilmington-printed-garment-dyed-tee', 'airlie-oak-wilmington-printed-garment-dyed-tee', 'airlie-oak-wilmington-all-over-print-tote-bag', 'airlie-oak-framed-art-print-wrightsville-beach-and-wilmington'],
    about: 'ShoreList is not affiliated with the North Carolina Azalea Festival. These are our own Wilmington designs, made to order, for wearing to the parade, the garden tours or anywhere in the city in spring.',
    faq: [['Is this official Azalea Festival merchandise?', 'No. ShoreList is not affiliated with the North Carolina Azalea Festival. These are ShoreList’s own Wilmington designs with the city’s flowers and the Airlie Oak.']],
  },
  {
    id: 'summer', name: 'Summer', short: 'Summer',
    title: 'Summer Beach Apparel and Gear, Wrightsville Beach | ShoreList',
    desc: 'Summer beach apparel and gear for Wrightsville Beach, Carolina Beach and Kure Beach: garment-dyed tees, caps, totes, can coolers, Turkish towels and tumblers.',
    h1: 'Summer beach <em>apparel and gear</em>',
    lede: 'Summer beach apparel and gear for Wrightsville Beach, Carolina Beach and Kure Beach: garment-dyed tees with the beach marks, caps and bucket hats, totes and can coolers for the sand, and Turkish towels from Gear and Home.',
    rule: (i) => ['tee', 'bag', 'towel', 'sticker'].includes(i.kind) || (i.kind === 'hat' && !/beanie|corduroy/i.test(i.name + ' ' + i.id)) || (i.kind === 'drink' && /cooler|tumbler|water bottle/i.test(i.name)),
    about: 'Everything a beach day needs from the shop, sorted by kind. ShoreList Originals are made to order; Gear and Home pieces ship directly from their makers.',
    faq: [],
  },
  {
    id: 'gear-and-gifts', name: 'Gear and Gifts', short: 'Gear and Gifts',
    title: 'Beach Gear and Coastal Gifts, Wilmington NC | ShoreList',
    desc: 'Beach gear and coastal gifts from Wilmington NC: tumblers, a water bottle and a surf poncho.',
    h1: 'Beach gear and <em>coastal gifts</em>',
    lede: 'Beach gear and coastal gifts from ShoreList in Wilmington NC: a surf poncho for changing on the beach, and tumblers and a water bottle for a long afternoon.',
    rule: (i) => ['water', 'drink', 'sticker'].includes(i.kind) || (i.kind === 'bag' && /pouch/i.test(i.name)),
    about: 'Gear that gets used. The surf poncho comes from Gear and Home. The tumbler and water bottle are ShoreList Originals.',
    faq: [],
  },
  {
    id: 'coastal-home-decor', name: 'Home Decor', nameWithFurniture: 'Home Decor and Furniture', short: 'Home Decor',
    title: 'Coastal Home Decor for the Beach House | ShoreList',
    desc: 'Coastal home decor for a Wilmington or Wrightsville Beach house: handwoven throws, pillows, a rattan lamp, rope baskets, framed prints, mugs and tea towels.',
    h1: 'Coastal home <em>decor</em>',
    lede: 'Coastal home decor for a house near the water in Wilmington or Wrightsville Beach: handwoven throws and pillows, a rattan lamp and rope baskets from Gear and Home, with ShoreList framed prints, printed pillows, mugs and tea towels.',
    rule: (i) => ['throw', 'print', 'light', 'basket', 'kitchen'].includes(i.kind) || (i.kind === 'drink' && /mug|bottle opener/i.test(i.name)) || i.room === 'furniture' || /coral|bookend|runner|club chair/i.test(i.name),
    furniture: (i) => i.room === 'furniture' || /club chair/i.test(i.name),
    about: 'Two stores on one page. Gear and Home pieces come from independent makers and ship directly from them; ShoreList Originals are printed to order.',
    faq: [],
  },
  {
    id: 'winter-gear', name: 'Winter Gear', short: 'Winter Gear',
    title: 'Winter Coastal Apparel, Wilmington NC Crewnecks | ShoreList',
    desc: 'Winter coastal apparel from Wilmington NC: embroidered crewnecks, cuffed beanies and corduroy caps.',
    h1: 'Winter on the coast: <em>crewnecks and beanies</em>',
    lede: 'Winter coastal apparel from ShoreList for Wilmington NC and the beaches: embroidered crewnecks, cuffed beanies and corduroy caps.',
    rule: (i) => i.kind === 'crewneck' || (i.kind === 'hat' && /beanie|corduroy/i.test(i.name + ' ' + i.id)) || (i.kind === 'throw' && !/pillow/i.test(i.name)) || /poncho/i.test(i.name),
    about: 'The crewnecks are heavyweight fleece, and every Originals piece is made to order. Sizes are on the size guide.',
    faq: [],
  },
  {
    id: 'surf', name: 'Surf', short: 'Surf',
    title: 'Surf and Water Gear for Wrightsville Beach | ShoreList',
    desc: 'Surf and water gear for Wrightsville Beach: a changing poncho, a floating dry backpack, snorkel sets and a Turkish towel.',
    h1: 'Surf and <em>water gear</em>',
    lede: 'Surf and water gear for Wrightsville Beach, picked by ShoreList: a changing poncho, a floating dry backpack, snorkel sets and a Turkish towel that dries fast.',
    rule: (i) => i.kind === 'water' || /surfboard|dry bag|cooler bag|poncho|cover up/i.test(i.name) || (i.kind === 'towel' && i.store === 'house'),
    about: 'These pieces come from independent makers and ship directly from them, in the same bag as ShoreList Originals.',
    faq: [],
  },
];

// Every piece from both stores, normalized for the rules and the cards.
export function allPieces() {
  const cat = read('shop-catalog.json');
  const house = fs.existsSync(new URL('shop-beach-house.json', root)) ? read('shop-beach-house.json') : { items: [] };
  const ri = (cat.retired && cat.retired.items) || {};
  const retired = new Set(Array.isArray(ri) ? ri.map((r) => (typeof r === 'string' ? r : r.id)) : Object.keys(ri));
  const handle = (u) => (String(u || '').match(/\/products\/([a-z0-9-]+)/i) || [])[1] || '';
  const page = (id) => (fs.existsSync(new URL(`shop/products/${id}.html`, root)) ? `/shop/products/${id}` : '');
  const o = cat.items.filter((i) => !retired.has(i.id)).map((i) => ({ ...i, store: 'originals', kind: kindOf(i.name), href: page(i.id) || i.url }));
  const h = (house.items || []).map((i) => ({ ...i, store: 'house', kind: kindOf(i.name), href: page(handle(i.url)) || i.url, maker: i.maker || i.vendor || '' }));
  return [...o, ...h];
}

// The live categories with their pieces, ids first in the order given, then rule matches by kind and price.
export function liveCategories(pieces = allPieces()) {
  const byId = new Map(pieces.map((p) => [p.id, p]));
  const order = KINDS.map(([k]) => k);
  return CATEGORIES.map((c) => {
    const picked = (c.ids || []).map((id) => byId.get(id)).filter(Boolean);
    const seen = new Set(picked.map((p) => p.id));
    const more = pieces.filter((p) => !seen.has(p.id) && ((c.rule && c.rule(p)) || (Array.isArray(p.cats) && p.cats.includes(c.id))))
      .sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || a.price - b.price || a.name.localeCompare(b.name));
    const items = [...picked, ...more];
    const name = c.furniture && items.some(c.furniture) ? c.nameWithFurniture : c.name;
    return { ...c, name, items };
  }).filter((c) => c.items.length >= MIN);
}
