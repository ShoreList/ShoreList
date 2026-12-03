// App API: the city registry (data/cities.json; ids match data/market.json and the app-today feed) and each city's places (data/places/<id>.json).
// One registry entry per ShoreList front; Wilmington is the only live one. Adding a city = a registry
// entry + a places file (+ an operators file once it takes bookings). Nothing here is hard-coded per city.
const fs = require('fs');
const path = require('path');

function readData(rel) {
  const dirs = [path.join(__dirname, '..', '..', '..', 'data'), path.join(__dirname, '..', '..', 'data'), path.join(process.env.LAMBDA_TASK_ROOT || '/var/task', 'data'), path.join(process.cwd(), 'data')];
  for (const d of dirs) { try { return JSON.parse(fs.readFileSync(path.join(d, rel), 'utf8')); } catch (e) { /* next layout */ } }
  throw new Error('data/' + rel + ' not found (check included_files in netlify.toml)');
}

const ID_RE = /^[a-z0-9-]{2,40}$/;
let registry = null;
const placeCache = new Map();

function load() {
  if (registry) return registry;
  const r = readData('cities.json');
  if (!r || r.schemaVersion !== 1 || !Array.isArray(r.cities)) throw new Error('cities.json: bad shape');
  const byId = new Map();
  for (const c of r.cities) {
    if (!c || !ID_RE.test(c.id) || byId.has(c.id)) throw new Error('cities.json: bad city ' + (c && c.id));
    byId.set(c.id, c);
  }
  if (!byId.has(r.default)) throw new Error('cities.json: default city missing');
  return (registry = { def: r.default, byId });
}

// Public list: only what the app's location switcher needs.
function listCities() {
  return [...load().byId.values()].map((c) => ({ id: c.id, name: c.name, region: c.region, timezone: c.timezone, center: c.center, live: !!c.live, booking: !!c.booking, areas: c.areas || [] }));
}

// Unknown or missing id falls back to the default only when no id was given; a wrong id is an error.
function getCity(id) {
  const reg = load();
  if (id == null || id === '') return reg.byId.get(reg.def);
  return typeof id === 'string' && reg.byId.has(id) ? reg.byId.get(id) : null;
}

function getPlaces(cityId) {
  if (placeCache.has(cityId)) return placeCache.get(cityId);
  let list = [];
  try {
    const d = readData('places/' + cityId + '.json');
    if (d && d.schemaVersion === 1 && d.city === cityId && Array.isArray(d.places)) list = d.places;
  } catch (e) { list = []; }
  const byId = new Map(list.map((p) => [p.id, p]));
  const out = { list, byId };
  placeCache.set(cityId, out);
  return out;
}

function resetForTests() { registry = null; placeCache.clear(); }

module.exports = { listCities, getCity, getPlaces, resetForTests, ID_RE };
