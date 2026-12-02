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
  ['water', 'Water gear', /snorkel|dry bag|backpack|poncho|changing robe|explorer set|adventure set/],
  ['towel', 'Beach towels', /towel(?!.*tea)|turkish/],
  ['bag', 'Totes and bags', /tote|pouch|bag/],
  ['drink', 'Mugs, tumblers and coolers', /mug|tumbler|water bottle|can cooler|cooler sleeve|bottle opener/],
  ['kitchen', 'Kitchen', /tea towel/],
  ['light', 'Lighting', /lamp/],
  ['basket', 'Baskets and storage', /basket/],
  ['sticker', 'Stickers', /sticker/],
];
export const kindOf = (name) => {
  const n = String(name || '').toLowerCase();
  if (/tea towel/.test(n)) return 'kitchen';
  for (const [k, , re] of KINDS) if (re.test(n)) return k;
  return 'other';
};

// The categories, in the order they show. `rule` sees one piece: { kind, store ('originals' | 'house'), room, name, ... }.
export const CATEGORIES = [
  {
    id: 'christmas', name: 'Christmas', short: 'Christmas',
    title: 'Coastal Christmas Gifts from Wilmington NC | ShoreList',
    desc: 'Coastal Christmas gifts from Wilmington NC and Wrightsville Beach: ornaments, embroidered crewnecks, beanies, framed prints and beach house throws.',
    h1: 'Coastal Christmas <em>gifts</em>',
    lede: 'Coastal Christmas gifts from Wilmington NC and the beaches: ShoreList ornaments for the tree, embroidered crewnecks and beanies for winter on the coast, framed prints, mugs, and throws for the beach house.',
    orderBy: true,
    ids: ['wrightsville-ornament-2026', 'airlie-oak-wilmington-ceramic-ornament', 'the-sloop-embroidered-crewneck-wrightsville-beach', 'wrightsville-beach-signature-crewneck', 'banks-channel-sunset-sail-crewneck', 'the-pelican-embroidered-crewneck-carolina-beach', 'the-sloop-cuffed-beanie-wrightsville-beach', 'the-pelican-cuffed-beanie-carolina-beach', 'airlie-oak-framed-art-print-wrightsville-beach-and-wilmington', 'wrightsville-beach-sailfish-framed-art-print', 'wrightsville-beach-sloop-printed-mug', 'airlie-oak-wilmington-throw-pillow', 'handwoven-alpaca-throw-blanket-copper-navy-camilo-kallpa-collection', 'neutral-herringbone-jacquard-woven-throw-blanket-reversible-cotton-throw-made-in-usa-henry-stone', 'antique-gold-aluminum-fish-bottle-opener'],
    about: 'Every piece here is in the shop today at its current price. The ornaments are the place to start: the Wrightsville Beach 2026 ornament and the Airlie Oak ornament are made for the tree and make an easy gift to mail.',
    faq: [['What is a good coastal Christmas gift from Wilmington NC?', 'For someone who loves the coast, a ShoreList ornament is the easy start, and an embroidered crewneck or a framed print of Wrightsville Beach and Wilmington is the bigger gift. For the beach house, a handwoven throw from Gear and Home.']],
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
    desc: 'Azalea Festival apparel and spring gifts for Wilmington NC: the Azalea and Camellia tees, and Airlie Oak tees, totes, mugs and prints from ShoreList.',
    h1: 'Azalea Festival <em>season</em> in Wilmington',
    lede: 'Spring in Wilmington NC means azaleas, and the North Carolina Azalea Festival fills the city every year. These ShoreList pieces carry the city’s flowers and its oldest landmark tree: the Azalea and Camellia tees, and the Airlie Oak on tees, totes, mugs and a framed print.',
    ids: ['azalea-wilmington-printed-garment-dyed-tee', 'camellia-wilmington-printed-garment-dyed-tee', 'camellia-carolina-coast-kiss-cut-vinyl-sticker-3-inch', 'airlie-oak-wilmington-printed-garment-dyed-tee', 'airlie-oak-wilmington-all-over-print-tote-bag', 'airlie-oak-wilmington-printed-mug', 'airlie-oak-wilmington-all-over-print-zip-pouch', 'airlie-oak-wilmington-tea-towel', 'airlie-oak-framed-art-print-wrightsville-beach-and-wilmington'],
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
    desc: 'Beach gear and coastal gifts from Wilmington NC: snorkel sets, a floating dry backpack, can coolers, tumblers, mugs, zip pouches, stickers and a fish bottle opener.',
    h1: 'Beach gear and <em>coastal gifts</em>',
    lede: 'Beach gear and coastal gifts from ShoreList in Wilmington NC: snorkel sets, a floating dry backpack and a surf poncho for the water, and small gifts for the boat and the bar cart, from can coolers and tumblers to mugs, zip pouches and stickers.',
    rule: (i) => ['water', 'drink', 'sticker'].includes(i.kind) || (i.kind === 'bag' && /pouch/i.test(i.name)),
    about: 'Gear that gets used, and gifts that travel well. The water gear and the bottle opener come from Gear and Home; the coolers, mugs, pouches and stickers are ShoreList Originals.',
    faq: [],
  },
  {
    id: 'coastal-home-decor', name: 'Home Decor', nameWithFurniture: 'Home Decor and Furniture', short: 'Home Decor',
    title: 'Coastal Home Decor for the Beach House | ShoreList',
    desc: 'Coastal home decor for a Wilmington or Wrightsville Beach house: handwoven throws, pillows, a rattan lamp, rope baskets, framed prints, mugs and tea towels.',
    h1: 'Coastal home <em>decor</em>',
    lede: 'Coastal home decor for a house near the water in Wilmington or Wrightsville Beach: handwoven throws and pillows, a rattan lamp and rope baskets from Gear and Home, with ShoreList framed prints, printed pillows, mugs and tea towels.',
    rule: (i) => ['throw', 'print', 'light', 'basket', 'kitchen'].includes(i.kind) || (i.kind === 'drink' && /mug|bottle opener/i.test(i.name)) || i.room === 'furniture',
    furniture: (i) => i.room === 'furniture',
    about: 'Two stores on one page. Gear and Home pieces come from independent makers and ship directly from them; ShoreList Originals are printed to order.',
    faq: [],
  },
  {
    id: 'winter-gear', name: 'Winter Gear', short: 'Winter Gear',
    title: 'Winter Coastal Apparel, Wilmington NC Crewnecks | ShoreList',
    desc: 'Winter coastal apparel from Wilmington NC: embroidered crewnecks, varsity hoodies, cuffed beanies, corduroy caps, alpaca throws and a surf poncho for cold water.',
    h1: 'Winter on the coast: <em>crewnecks, beanies and throws</em>',
    lede: 'Winter coastal apparel and gear from ShoreList for Wilmington NC and the beaches: embroidered and varsity crewnecks, a varsity hoodie, cuffed beanies and corduroy caps, handwoven alpaca and cotton throws, and a surf poncho for cold-water mornings.',
    rule: (i) => i.kind === 'crewneck' || (i.kind === 'hat' && /beanie|corduroy/i.test(i.name + ' ' + i.id)) || (i.kind === 'throw' && !/pillow/i.test(i.name)) || /poncho/i.test(i.name),
    about: 'The crewnecks are heavyweight fleece, and every Originals piece is made to order. Sizes are on the size guide.',
    faq: [],
  },
  {
    id: 'surf', name: 'Surf', short: 'Surf',
    title: 'Surf and Water Gear for Wrightsville Beach | ShoreList',
    desc: 'Surf and water gear for Wrightsville Beach and the Cape Fear coast: a surf poncho changing robe, a floating dry backpack, Cressi snorkel sets and a Turkish towel.',
    h1: 'Surf and <em>water gear</em>',
    lede: 'Surf and water gear for Wrightsville Beach and the Cape Fear coast, picked by ShoreList for Gear and Home: a surf poncho changing robe, a floating dry backpack, Cressi snorkel sets and a Turkish towel that dries fast.',
    rule: (i) => i.kind === 'water' || (i.kind === 'towel' && i.store === 'house'),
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
