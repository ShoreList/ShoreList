// Builds data/places/<city>.json for the app API from data the site already publishes and has checked:
//   local-directory.json      78 local operators (name, area, categories, website)
//   tools/local-entities.json named landmarks used on the site's category pages
//   the site's own beach pages (wrightsville-beach, carolina-beach, kure-beach)
// Nothing is invented: restaurants, stores and services start empty until a real source is added.
// Usage: node tools/build-app-places.mjs [--check]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const slug = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

const places = [];
const seen = new Set();
function add(p) {
  let id = slug(p.name);
  if (seen.has(id)) id = slug(p.name + ' ' + (p.area || p.kind));
  if (seen.has(id)) return;
  seen.add(id);
  places.push({ id, ...p });
}

for (const b of [
  { name: 'Wrightsville Beach', area: 'Wrightsville Beach', url: '/wrightsville-beach' },
  { name: 'Carolina Beach', area: 'Carolina Beach', url: '/carolina-beach' },
  { name: 'Kure Beach', area: 'Kure Beach', url: '/kure-beach' },
]) add({ kind: 'beach', name: b.name, area: b.area, categories: ['beaches'], url: b.url, source: 'shorelist' });

for (const name of read('tools/local-entities.json')) add({ kind: 'landmark', name, area: 'Greater Wilmington', categories: ['landmarks'], source: 'shorelist' });

// Bookable on ShoreList: operators with at least one live tour in data/operators.json. The place id is the
// operator id, so a paid booking can be matched to the place for "verified visit" reviews.
const ops = read('data/operators.json');
for (const op of ops.operators) {
  const tours = ops.tours.filter((t) => t.operatorId === op.id && t.live);
  if (!tours.length || !op.name) continue;
  seen.add(slug(op.name));
  seen.add(op.id);
  const area = /carolina beach/i.test(op.name) ? 'Carolina Beach' : 'Greater Wilmington';
  places.push({ id: op.id, kind: 'experience', name: op.name, area, categories: [...new Set(tours.map((t) => t.category))], blurb: tours.map((t) => t.name).join('. '), url: '/things-to-do/' + tours[0].category, bookable: tours.map((t) => ({ id: t.id, name: t.name, price: t.priceLabel || null })), source: 'shorelist' });
}

for (const o of read('local-directory.json')) {
  const web = typeof o.w === 'string' && o.w ? 'https://' + o.w.replace(/^https?:\/\//, '') : null;
  add({ kind: 'experience', name: o.n, area: o.t, categories: o.c, blurb: o.d, website: web, source: 'directory' });
}

const out = { schemaVersion: 1, city: 'wilmington-nc', kinds: ['beach', 'landmark', 'experience', 'restaurant', 'store', 'service'], places };
const file = path.join(root, 'data/places/wilmington-nc.json');
const text = JSON.stringify(out, null, 1) + '\n';
if (process.argv.includes('--check')) {
  if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) { console.error('data/places/wilmington-nc.json is stale: run node tools/build-app-places.mjs'); process.exit(1); }
  console.log('app places up to date:', places.length);
} else {
  fs.writeFileSync(file, text);
  console.log('wrote', places.length, 'places');
}
