// Adds published Shopify products to shop-catalog.json from a saved copy of the live products.json.
//
//   node tools/ingest-shopify-products.mjs --in products.json --plan tools/shopify-ingest-plan.json          (dry run, prints the diff)
//   node tools/ingest-shopify-products.mjs --in products.json --plan tools/shopify-ingest-plan.json --write  (applies it)
//   add --only handle-a,handle-b to run part of a plan.
//   add --beach-house-only to run just the plan's beachHouse section (supplier home decor, see below).
//
// --in accepts the full https://shorelist.myshopify.com/products.json?limit=250 response ({products:[...]}), a bare
// array of products, or the compact form that tools/shopify-compact.md describes (fields h, t, v, im).
//
// What it takes from Shopify (never typed by hand): handle, title, variants, prices, availability and image URLs.
// What the plan supplies (written from the Printify logs): shelf, collection, alt, meta, cta, scenes, cut and an
// optional internal blank. Nothing is invented: a product missing from products.json is an error, and so is a
// product whose images are not on cdn.shopify.com.
//
// Rules enforced here:
//  - existing ids are never changed (prices included); they are skipped and reported
//  - an item is removed only when a plan entry lists it in "replaces" and the plan gives a reason (kept in catalog.retired)
//  - price is the lowest variant price, from:true when variants differ; the cart variant ids are looked up live by
//    netlify/functions/shop-product.js from the handle, so the catalog never stores them (they are printed for the record)
//  - a product with no lookbook image is held, not listed (override only with --allow-no-lookbook, RJ's approval)
//  - copy has no em or en dashes and none of the banned wording
//
// Beach House (plan.beachHouse): coastal home decor from independent makers and suppliers, sold through Shopify Collective
// and shipped by the supplier. These go to shop-beach-house.json (not shop-catalog.json items[]) so they never land on a town shelf,
// in the made-to-order copy or in the merch design gate. Their photos are the maker's own product photos, not print mockups,
// so the lookbook hold does not apply. Unlike items[], an entry is refreshed from products.json on every run (price,
// variants, images), and its variant book goes into shop-variants.json for the on-site picker. The plan names each
// piece's lead photo (lead) and its exact gallery ([{file, alt}]), so a photo the listing adds later (another colorway, a
// duplicate, a room scene nobody reviewed) never appears on its own; every gallery photo carries its own alt text.
// groups are the store's sections (rooms carry a group). A piece removed from the plan leaves shop-beach-house.json and
// its variant book leaves shop-variants.json. offer ({option: [values]}) limits a piece to the colors or sizes the review
// passed, and a variant photo that is not one of the reviewed photos is replaced by the lead in the variant book. labels
// shows clean option text in place of the listing's raw values, and maker names the maker as it writes its own name.
// A photo not shot on white (a room, a porch, a beach) is marked fit "cover" with a focal point pos ("x% y%"), leadFit and
// leadPos for the lead, fit and pos on a gallery photo, so the page fills its 4:5 frame with it instead of white bars;
// studio photos on white are left contained so the whole product stays in frame.
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf('--' + k); return i < 0 ? null : args[i + 1]; };
const WRITE = args.includes('--write');
const ALLOW_NO_LOOKBOOK = args.includes('--allow-no-lookbook'); // only with RJ's approval
const BEACH_ONLY = args.includes('--beach-house-only');
const inFile = opt('in');
const planFile = opt('plan') || 'tools/shopify-ingest-plan.json';
const only = opt('only') ? new Set(opt('only').split(',')) : null;
if (!inFile) { console.error('usage: --in <products.json> [--plan file] [--only a,b] [--write]'); process.exit(2); }

const ROOT = path.resolve(new URL('..', import.meta.url).pathname);
const CAT_FILE = path.join(ROOT, 'shop-catalog.json');
const VAR_FILE = path.join(ROOT, 'shop-variants.json');
const HOUSE_FILE = path.join(ROOT, 'shop-beach-house.json');
const houseBook = fs.existsSync(HOUSE_FILE) ? JSON.parse(fs.readFileSync(HOUSE_FILE, 'utf8')) : { items: [] };
const STORE = 'https://shorelist.myshopify.com';
const CDN = /^https:\/\/cdn\.shopify\.com\/s\/files\/1\/0686\/5213\/8580\/files\//;
const BANNED = /[–—]|yacht club|beach club|\best\.? ?\d{4}|since \d{4}|heritage|legacy brand|handcrafted in|made in usa/i;

const bad = [];
const fail = (m) => bad.push(m);

function loadProducts(file) {
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  const list = Array.isArray(raw) ? raw : raw.products;
  if (!Array.isArray(list)) throw new Error('no products array in ' + file);
  return list.map(normalize);
}

// Normalise full and compact shapes to { handle, title, variants:[{id,title,options,price,available,image}], images:[{file,w,h,vids}] }
function normalize(p) {
  if (p.h) {
    return {
      handle: p.h, title: p.t, id: p.i, options: p.o || [],
      variants: p.v.map(([id, o1, o2, o3, price, av, image]) => ({ id, title: [o1, o2, o3].filter(Boolean).join(' / '), options: [o1, o2, o3].filter(Boolean), price: Number(price), available: !!av, image })),
      images: p.im.map(([file, nv, w, h]) => ({ file, w, h, vids: nv })),
    };
  }
  const file = (src) => String(src).split('?')[0];
  return {
    handle: p.handle, title: p.title, id: p.id, vendor: p.vendor || '', optionList: (p.options || []).map((o) => ({ name: o.name, values: o.values })), options: (p.options || []).map((o) => o.name + ':' + o.values.join('/')),
    variants: (p.variants || []).map((v) => ({ id: v.id, title: v.title, options: [v.option1, v.option2, v.option3].filter(Boolean), price: Number(v.price), available: !!v.available, image: v.featured_image ? file(v.featured_image.src).split('/').pop() : null })),
    images: (p.images || []).map((m) => {
      const f = file(m.src);
      if (!CDN.test(f)) fail(`${p.handle}: image not on the shop CDN: ${f}`);
      return { file: f.split('/').pop(), w: m.width, h: m.height, vids: (m.variant_ids || []).length };
    }),
  };
}

const sized = (file, w) => `https://cdn.shopify.com/s/files/1/0686/5213/8580/files/${file.replace(/(\.[a-z0-9]+)$/i, `_${w}x$1`)}`;
const raw = (file) => `https://cdn.shopify.com/s/files/1/0686/5213/8580/files/${file}`;
const isLookbook = (f) => /lookbook/i.test(f);

const cat = JSON.parse(fs.readFileSync(CAT_FILE, 'utf8'));
const plan = JSON.parse(fs.readFileSync(path.resolve(planFile), 'utf8'));
const products = new Map(loadProducts(inFile).map((p) => [p.handle, p]));
const ids = new Set(cat.items.map((i) => i.id));
const shelfIds = new Set(cat.shelves.map((s) => s.id));
const collIds = new Set(cat.collections.map((c) => c.id));

const clean = (label, s) => { if (typeof s !== 'string' || !s.trim()) fail(`${label}: empty`); else if (BANNED.test(s)) fail(`${label}: banned wording or dash in "${s}"`); };

// ---- shelves
for (const s of plan.shelves || []) {
  clean(`shelf ${s.id} name`, s.name); clean(`shelf ${s.id} blurb`, s.blurb);
  if (!/^[a-z0-9-]+$/.test(s.id || '')) fail(`shelf id ${s.id}`);
  if (shelfIds.has(s.id)) {
    const cur = cat.shelves.find((x) => x.id === s.id);
    if (s.blurb && s.blurb !== cur.blurb) { console.log(`shelf ${s.id}: blurb updated`); if (WRITE) cur.blurb = s.blurb; }
    continue;
  }
  console.log(`+ shelf ${s.id} (${s.name})`);
  if (WRITE) {
    const idx = s.after ? cat.shelves.findIndex((x) => x.id === s.after) : -1;
    const o = { id: s.id, name: s.name, blurb: s.blurb }; if (s.cover) o.cover = s.cover;
    if (idx >= 0) cat.shelves.splice(idx + 1, 0, o); else cat.shelves.push(o);
  }
  shelfIds.add(s.id);
}
for (const c of plan.collections || []) {
  clean(`collection ${c.id} name`, c.name); clean(`collection ${c.id} blurb`, c.blurb);
  if (!/^[a-z0-9-]+$/.test(c.id || '')) fail(`collection id ${c.id}`);
  if (collIds.has(c.id)) continue;
  console.log(`+ collection ${c.id} (${c.name})`);
  if (WRITE) cat.collections.push(c);
  collIds.add(c.id);
}

// ---- items
const added = [], removed = [];
for (const e of BEACH_ONLY ? [] : plan.items || []) {
  if (only && !only.has(e.handle)) continue;
  const L = `item ${e.handle}`;
  const p = products.get(e.handle);
  if (!p) { fail(`${L}: not in products.json (not published on Shopify yet?)`); continue; }
  if (ids.has(e.handle) && !(e.replaces || []).includes(e.handle)) { console.log(`= ${e.handle}: already in the catalog, left untouched`); continue; }
  if (!e.shelf && e.town) e.shelf = e.town; // shelves are the towns; town is enough
  if (!shelfIds.has(e.shelf)) fail(`${L}: unknown shelf ${e.shelf} (use a town id from shelves[])`);
  if (!collIds.has(e.collection)) fail(`${L}: unknown collection ${e.collection}`);
  for (const k of ['alt', 'meta', 'cta']) clean(`${L} ${k}`, e[k]);
  if (e.name) clean(`${L} name`, e.name);
  for (const f of e.facts || []) { clean(`${L} fact label`, f[0]); clean(`${L} fact`, f[1]); if (/comfort colors|yupoong|big accessories|gildan|bella/i.test(f.join(' '))) fail(`${L}: fact names a blank maker`); }
  if (!p.variants.length) { fail(`${L}: no variants`); continue; }
  if (!p.variants.some((v) => v.available)) { fail(`${L}: no available variant`); continue; }
  if (!p.images.length) { fail(`${L}: no images`); continue; }
  const prices = p.variants.map((v) => v.price);
  const lo = Math.min(...prices), hi = Math.max(...prices);
  if (!(lo > 0)) { fail(`${L}: bad price`); continue; }

  // images: lookbook (styled) if the product carries one, else the first Printify mockup. Studio is the product shot.
  const look = p.images.find((m) => isLookbook(m.file)) || (e.lookbookFile ? { file: e.lookbookFile } : null);
  const mock = p.images.filter((m) => !isLookbook(m.file));
  // house rule (RJ): no new product goes on the storefront without a lookbook image (plan.lookbookFile = file name under shopify files/, or a lookbook product image)
  if (!look && !ALLOW_NO_LOOKBOOK) { console.log(`~ ${e.handle}: HELD, no lookbook image yet (set lookbookFile in the plan once it is uploaded to Shopify files)`); continue; }
  const pick = (n) => (n == null ? null : mock[n] || null);
  const lead = pick(e.imgIndex ?? 0) || mock[0];
  const item = { id: e.handle, collection: e.collection, shelf: e.shelf, town: e.town || e.shelf, name: e.name || p.title, url: `${STORE}/products/${e.handle}` };
  if (e.type) item.type = e.type;          // tops|hats|prints|coolers|ornaments|beach; the shop page infers it from the name when absent
  if (e.color) item.color = e.color;       // only a colour the listing text states
  item.added = new Date().toISOString().slice(0, 10); // drives New arrivals on the shop page
  if (look) { item.img = sized(look.file, 1000); } else { item.img = sized(lead.file, 1000); }
  item.alt = e.alt; item.meta = e.meta; item.cta = e.cta; item.price = lo;
  if (hi !== lo) item.from = true;
  item.scenes = e.scenes && e.scenes.length ? e.scenes : ['beach'];
  if (e.cut) item.cut = e.cut;
  item.store = 'shopify';
  const studioImg = pick(e.studioIndex ?? (look ? 0 : 1));
  if (studioImg) item.studio = raw(studioImg.file);
  if (look) item.lookbook = sized(look.file, 1920);
  if (Array.isArray(e.facts) && e.facts.length) item.facts = e.facts;
  if (e.blank) item.blank = e.blank;
  if (e.digital === true) item.digital = true;
  if (e.about) { clean(`${L} about`, e.about); item.about = e.about; }
  if (Array.isArray(e.gallery) && e.gallery.length) {
    const byFile = new Map(p.images.map((m) => [m.file, m]));
    const gallery = [];
    for (const g of e.gallery) {
      const m = byFile.get(g.file);
      if (!m) { fail(`${L}: gallery photo ${g.file} is not on the listing`); continue; }
      clean(`${L} gallery alt ${g.file}`, g.alt);
      if (/whop/i.test(`${g.file} ${g.alt}`)) fail(`${L}: whop in gallery ${g.file}`);
      gallery.push({ src: raw(m.file), alt: g.alt, styled: false });
    }
    if (gallery.length !== e.gallery.length) fail(`${L}: gallery has ${gallery.length} of ${e.gallery.length} photos`);
    item.gallery = gallery;
  }
  for (const u of [item.img, item.studio, item.lookbook, ...(item.gallery || []).map((g) => g.src)]) {
    if (u && !CDN.test(u)) fail(`${L}: image url off CDN ${u}`);
    if (u && /whop/i.test(u)) fail(`${L}: whop in image url ${u}`);
  }
  if (/whop/i.test([item.name, item.alt, item.meta, item.cta, item.about].filter(Boolean).join(' '))) fail(`${L}: whop in copy`);
  if (!look && !item.studio) console.log(`  note ${e.handle}: only one mockup, no studio image`);

  const unavailable = p.variants.filter((v) => !v.available).length;
  console.log(`+ ${e.handle} -> ${e.shelf}  $${lo}${item.from ? ' (from)' : ''}  ${p.variants.length} variants (${unavailable} unavailable)  ${look ? 'lookbook+' : ''}${mock.length} mockups  variant ids ${p.variants[0].id}..${p.variants[p.variants.length - 1].id}`);
  added.push({ item, replaces: e.replaces || [], reason: e.reason, variants: p.variants, optionList: p.optionList || [] });
}

// ---- Beach House (supplier home decor)
// fit/pos for one photo: only "cover" is stored (contain is the default), and the focal point must be "x% y%"
function fitOf(label, fit, pos) {
  if (fit == null && pos == null) return {};
  if (fit !== 'cover' && fit !== 'contain') { fail(`${label}: fit must be cover or contain`); return {}; }
  if (fit === 'contain') return {};
  const p = pos == null ? '50% 50%' : String(pos);
  if (!/^(100|\d{1,2})% (100|\d{1,2})%$/.test(p)) { fail(`${label}: pos must read like "50% 30%"`); return {}; }
  return { fit: 'cover', pos: p };
}
const house = [], houseVariants = {};
const bh = plan.beachHouse || null;
if (bh) {
  const roomIds = new Set((bh.rooms || []).map((r) => r.id));
  const groupIds = new Set((bh.groups || []).map((g) => g.id));
  for (const g of bh.groups || []) { clean(`group ${g.id} name`, g.name); clean(`group ${g.id} blurb`, g.blurb); if (!/^[a-z0-9-]+$/.test(g.id || '')) fail(`group id ${g.id}`); }
  for (const r of bh.rooms || []) {
    clean(`room ${r.id} name`, r.name); clean(`room ${r.id} blurb`, r.blurb); if (!/^[a-z0-9-]+$/.test(r.id || '')) fail(`room id ${r.id}`);
    if (groupIds.size && !groupIds.has(r.group)) fail(`room ${r.id}: unknown group ${r.group}`);
  }
  for (const e of bh.items || []) {
    if (only && !only.has(e.handle)) continue;
    const L = `beach house ${e.handle}`;
    const p = products.get(e.handle);
    if (!p) { fail(`${L}: not in products.json (draft or not on the online store?)`); continue; }
    if (ids.has(e.handle)) fail(`${L}: also in items[]; a product lives in one place`);
    if (!roomIds.has(e.room)) fail(`${L}: unknown room ${e.room}`);
    for (const k of ['name', 'alt', 'meta']) clean(`${L} ${k}`, e[k]);
    for (const f of e.facts || []) { clean(`${L} fact label`, f[0]); clean(`${L} fact`, f[1]); }
    // supplier pieces: never say local or made by ShoreList
    if (/\blocal\b|handmade in wilmington|made by shorelist/i.test([e.name, e.alt, e.meta].join(' '))) fail(`${L}: says local or made by ShoreList`);
    // offer: {"Color": ["Navy", ...]} sells only those option values (colors the review did not pass, or whose variant
    // photo shows another color, stay off the site); every listed value must exist on the listing.
    let vars = p.variants;
    if (e.offer && typeof e.offer === 'object') {
      const names = (p.optionList || []).map((o) => o.name);
      for (const [opt, keep] of Object.entries(e.offer)) {
        const k = names.indexOf(opt);
        if (k < 0 || !Array.isArray(keep) || !keep.length) { fail(`${L}: offer names unknown option ${opt}`); continue; }
        for (const val of keep) if (!p.variants.some((v) => v.options[k] === val)) fail(`${L}: offer ${opt} ${val} is not on the listing`);
        vars = vars.filter((v) => keep.includes(v.options[k]));
      }
    }
    // labels: {"Size": {"<listing value>": "<shown value>"}} replaces raw Shopify option text (for example
    // "Hand Towel 17'' x 30'' (44 cm x 76 cm)") with a clean label in the picker and the bag. Cart lines use the variant
    // id, so checkout is unchanged. Every labelled value must be one this page offers.
    const labelOf = (name, val) => (e.labels && e.labels[name] && e.labels[name][val]) || val;
    if (e.labels && typeof e.labels === 'object') {
      const names = (p.optionList || []).map((o) => o.name);
      for (const [opt, map] of Object.entries(e.labels)) {
        const k = names.indexOf(opt);
        if (k < 0 || !map || typeof map !== 'object') { fail(`${L}: labels names unknown option ${opt}`); continue; }
        for (const [val, shown] of Object.entries(map)) {
          if (!vars.some((v) => v.options[k] === val)) fail(`${L}: label for ${opt} ${val}, which is not offered`);
          clean(`${L} label ${val}`, shown);
          if (!String(shown || '').trim()) fail(`${L}: empty label for ${opt} ${val}`);
        }
      }
    }
    if (!vars.some((v) => v.available)) { fail(`${L}: no available variant`); continue; }
    if (!p.images.length) { fail(`${L}: no images`); continue; }
    const avail = vars.filter((v) => v.available).map((v) => v.price);
    const lo = Math.min(...avail), hi = Math.max(...avail);
    if (!(lo > 0)) { fail(`${L}: bad price`); continue; }
    const byFile = new Map(p.images.map((m) => [m.file, m]));
    if (!e.lead) { fail(`${L}: name the lead photo in the plan (lead)`); continue; }
    const lead = byFile.get(e.lead);
    if (!lead) { fail(`${L}: lead photo ${e.lead} is not on the listing`); continue; }
    if (e.alt.length >= 125) fail(`${L}: lead alt is 125 characters or more`);
    const rest = [];
    for (const g of e.gallery || []) {
      const m = byFile.get(g.file);
      if (!m) { fail(`${L}: gallery photo ${g.file} is not on the listing`); continue; }
      if (m === lead) fail(`${L}: gallery repeats the lead photo ${g.file}`);
      clean(`${L} alt for ${g.file}`, g.alt);
      const a = String(g.alt || '');
      if (a.length >= 125) fail(`${L}: alt for ${g.file} is 125 characters or more`);
      if (a.trim().toLowerCase() === e.name.trim().toLowerCase() || a === e.alt) fail(`${L}: alt for ${g.file} repeats the title or the lead alt`);
      if (/\blocal\b|made by shorelist/i.test(a)) fail(`${L}: alt for ${g.file} says local or made by ShoreList`);
      const look = fitOf(L + ' ' + g.file, g.fit, g.pos);
      rest.push({ m, alt: a, look });
    }
    const leadLook = fitOf(L + ' lead', e.leadFit, e.leadPos);
    // maker: the maker's name as the maker writes it (Shopify's vendor field can be a store handle, e.g. sawasawausa)
    if (e.maker != null) clean(`${L} maker`, e.maker);
    const it = { id: e.handle, room: e.room, name: e.name, vendor: p.vendor, ...(e.maker ? { maker: e.maker } : {}), url: `${STORE}/products/${e.handle}`, img: sized(lead.file, 1000), alt: e.alt, meta: e.meta, price: lo };
    if (hi !== lo) it.from = true;
    it.variantCount = vars.length;
    if (rest.length) it.gallery = rest.map(({ m, alt, look }) => ({ src: raw(m.file), alt, styled: false, ...look }));
    if (Array.isArray(e.facts) && e.facts.length) it.facts = e.facts;
    if (e.about) { clean(`${L} about`, e.about); it.about = e.about; }
    it.store = 'shopify';
    const prevHouse = (houseBook.items || []).find((x) => x.id === e.handle);
    it.added = prevHouse?.added || new Date().toISOString().slice(0, 10);
    // Destination shopping reads destinations on every Gear and Home piece. Keep a reviewed tag, and mark a new piece as a coastal essential.
    it.destinations = Array.isArray(prevHouse?.destinations) && prevHouse.destinations.length ? prevHouse.destinations : ['all'];
    if (prevHouse?.purchaseHold) { it.purchaseHold = true; if (prevHouse.purchaseHoldReason) it.purchaseHoldReason = prevHouse.purchaseHoldReason; }
    Object.assign(it, leadLook);
    if (e.styledLead) it.styledLead = true;
    for (const u of [it.img, ...(it.gallery || []).map((g) => g.src)]) if (!CDN.test(u)) fail(`${L}: image url off CDN ${u}`);
    house.push(it);
    const opts = (p.optionList || []).filter((o) => !(o.name === 'Title' && o.values.length === 1))
      .map((o) => { const k = (p.optionList || []).indexOf(o); return { name: o.name, values: o.values.filter((val) => vars.some((v) => v.options[k] === val)).map((val) => labelOf(o.name, val)) }; });
    const optNames = (p.optionList || []).map((o) => o.name);
    const shownOpts = (v) => v.options.map((val, k) => labelOf(optNames[k], val));
    // a variant photo is shown only when it is one of the reviewed photos (the lead or the gallery); otherwise the lead
    const okFile = new Set([lead.file, ...rest.map(({ m }) => m.file)]);
    houseVariants[e.handle] = {
      options: opts.length ? opts : [{ name: 'Title', values: ['Default Title'] }],
      variants: vars.map((v) => ({ id: v.id, title: e.labels ? shownOpts(v).join(' / ') : v.title, options: e.labels ? shownOpts(v) : v.options, price: v.price, available: v.available, image: v.image && okFile.has(v.image) ? raw(v.image) : raw(lead.file) })),
    };
    const skipped = p.images.length - 1 - rest.length;
    const dropped = p.variants.length - vars.length;
    console.log(`+ beach house ${e.handle} -> ${e.room}  $${lo}${it.from ? ' (from)' : ''}  ${vars.length} variants${dropped ? ` (${dropped} not offered)` : ''}  ${1 + rest.length} of ${p.images.length} photos${skipped ? ` (${skipped} left out)` : ''}  ${p.vendor}`);
  }
}

// replacements: only what the plan names and gives a reason for
for (const a of added) for (const r of a.replaces) {
  if (r === a.item.id) continue;
  if (!ids.has(r)) { console.log(`  replaces ${r}: not in catalog, nothing to remove`); continue; }
  if (!a.reason) fail(`item ${a.item.id}: replaces ${r} without a reason`);
  removed.push({ id: r, reason: a.reason, by: a.item.id });
  console.log(`- ${r} (replaced by ${a.item.id})`);
}

if (bad.length) { console.error('\nPROBLEMS, nothing written:\n' + bad.map((b) => ' - ' + b).join('\n')); process.exit(1); }

if (WRITE) {
  for (const r of removed) {
    const at = cat.items.findIndex((i) => i.id === r.id);
    if (at >= 0) cat.items.splice(at, 1);
    cat.retired = cat.retired || { items: {} }; cat.retired.items = cat.retired.items || {};
    cat.retired.items[r.id] = r.reason;
  }
  for (const a of added) {
    const i = cat.items.findIndex((x) => x.id === a.item.id);
    if (i >= 0) { const prev = cat.items[i]; a.item.price = prev.price; if (prev.from) a.item.from = true; cat.items[i] = a.item; continue; }
    // keep each shelf together: insert after its last item, else append
    let last = -1; cat.items.forEach((x, k) => { if (x.shelf === a.item.shelf) last = k; });
    if (last >= 0) cat.items.splice(last + 1, 0, a.item); else cat.items.push(a.item);
  }
  if (added.some((a) => a.variants)) {
    const book = JSON.parse(fs.readFileSync(VAR_FILE, 'utf8'));
    for (const a of added) {
      if (!a.variants) continue;
      const vars = a.variants;
      const names = (a.optionList || []).map((o) => o.name);
      const options = names.length
        ? names.map((name, idx) => ({ name, values: [...new Set(vars.map((v) => v.options[idx]).filter(Boolean))] }))
        : [{ name: 'Title', values: ['Default Title'] }];
      const lead = (a.item.gallery && a.item.gallery[0] && a.item.gallery[0].src) || '';
      book[a.item.id] = {
        options,
        variants: vars.map((v) => ({
          id: v.id,
          title: v.title,
          options: v.options.length ? v.options : ['Default Title'],
          price: v.price,
          available: !!v.available,
          image: v.image ? raw(v.image) : lead,
        })),
      };
    }
    fs.writeFileSync(VAR_FILE, JSON.stringify(book));
  }
  // A single-handle catalog run must not rewrite Gear and Home or its variant book.
  if (bh && (!only || house.length)) {
    const order = new Map((bh.items || []).map((e, k) => [e.handle, k]));
    const merged = new Map((houseBook.items || []).map((x) => [x.id, x]));
    for (const it of house) merged.set(it.id, it);
    const listed = new Set(order.keys());
    const retired = (houseBook.retired || []).filter((id) => !listed.has(id));
    const out = {
      note: plan.beachHouse_note || houseBook.note,
      groups: (bh.groups || []).map((g) => ({ id: g.id, name: g.name, blurb: g.blurb })),
      rooms: (bh.rooms || []).map((r) => ({ id: r.id, group: r.group, name: r.name, blurb: r.blurb })),
      items: [...merged.values()].filter((x) => order.has(x.id)).sort((a, b) => order.get(a.id) - order.get(b.id)),
      ...(houseBook.retiredNote ? { retiredNote: houseBook.retiredNote } : {}),
      ...(retired.length ? { retired } : {}),
    };
    fs.writeFileSync(HOUSE_FILE, JSON.stringify(out, null, 1) + '\n');
    const book = JSON.parse(fs.readFileSync(VAR_FILE, 'utf8'));
    // a piece dropped from the plan takes its variant book with it
    for (const x of houseBook.items || []) if (!order.has(x.id) && book[x.id]) { delete book[x.id]; console.log(`- beach house ${x.id} (no longer in the plan)`); }
    Object.assign(book, houseVariants);
    fs.writeFileSync(VAR_FILE, JSON.stringify(book));
  }
  if (added.length || removed.length) fs.writeFileSync(CAT_FILE, JSON.stringify(cat, null, 1) + '\n');
  console.log(`\nwrote shop-catalog.json and shop-beach-house.json: +${added.length} items, -${removed.length}, beach house ${house.length}`);
} else {
  console.log(`\ndry run: +${added.length} items, -${removed.length}, beach house ${house.length}. Add --write to apply.`);
}
