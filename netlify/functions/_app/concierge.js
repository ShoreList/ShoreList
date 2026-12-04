// App API: the talk-or-type concierge. Voice is turned into text on the phone, so this only sees text.
// Today it is rules-based: it matches the question against this city's ShoreList places and says so
// (CLAUDE.md: "rules-based ... must say so; never present them as AI"). A model provider can be added
// behind the same answer shape once the owner chooses one (see shorelist-app/systems/AI-OPTIONS.md);
// any model must answer only from the matched places it is given.

const STOP = new Set('a an and any are at be best can do does find for from get give good have how i in is it me most my near nearby of on or our place places recommend should some spot spots that the there this to top us want we what whats where which who with would you your'.split(' '));
// Plain words people say -> the site's own category ids and place kinds.
const SYN = {
  kayak: ['kayak-tours'], kayaking: ['kayak-tours'], paddle: ['paddleboard', 'kayak-tours'], paddleboard: ['paddleboard'], sup: ['paddleboard'],
  surf: ['surf-lessons'], surfing: ['surf-lessons'], fish: ['fishing-charters'], fishing: ['fishing-charters'], charter: ['fishing-charters'],
  ghost: ['ghost-tours'], haunted: ['ghost-tours'], spooky: ['ghost-tours'], history: ['walking-tours', 'museums'], museum: ['museums'], museums: ['museums'],
  boat: ['river-cruises', 'sailboat-rides'], cruise: ['river-cruises'], sail: ['sailboat-rides'], sailing: ['sailboat-rides'], sunset: ['sailboat-rides', 'river-cruises'],
  dolphin: ['wildlife-tours'], dolphins: ['wildlife-tours'], wildlife: ['wildlife-tours'], birds: ['wildlife-tours', 'nature-walks'], nature: ['nature-walks'], hike: ['nature-walks'], walk: ['walking-tours', 'nature-walks'],
  bike: ['bike-tours', 'ebike-rentals'], ebike: ['ebike-rentals'], scooter: ['scooter-rentals'], golf: ['golf-cart-rentals'], jetski: ['jet-ski-rentals'], jet: ['jet-ski-rentals'],
  chairs: ['beach-chairs'], umbrella: ['beach-chairs'], spa: ['wellness'], yoga: ['wellness'], massage: ['wellness'], film: ['film-tours'], movie: ['film-tours'],
  beach: ['@beach'], beaches: ['@beach'], swim: ['@beach'], eat: ['@restaurant'], food: ['@restaurant'], restaurant: ['@restaurant'], restaurants: ['@restaurant'], dinner: ['@restaurant'], lunch: ['@restaurant'], breakfast: ['@restaurant'], brunch: ['@restaurant'], seafood: ['@restaurant'],
  shop: ['@store'], shopping: ['@store'], store: ['@store'], stores: ['@store'], gifts: ['@store'], service: ['@service'], services: ['@service'],
};
const AREAS = { downtown: 'Downtown Wilmington', riverwalk: 'Downtown Wilmington', wrightsville: 'Wrightsville Beach', wb: 'Wrightsville Beach', carolina: 'Carolina Beach', cb: 'Carolina Beach', kure: 'Kure Beach', 'fort fisher': 'Kure Beach' };

function tokens(q) { return String(q).toLowerCase().replace(/[^a-z0-9' -]+/g, ' ').replace(/'/g, '').split(/\s+/).filter((w) => w && !STOP.has(w)); }

// Returns { mode, label, text, items:[{id,name,kind,area,url|website,rating}] }.
function answer(q, places, ratings) {
  const words = tokens(q);
  const lower = String(q).toLowerCase();
  const area = Object.keys(AREAS).find((k) => new RegExp('\\b' + k + '\\b').test(lower));
  const wantCats = new Set(), wantKinds = new Set();
  for (const w of words) for (const s of SYN[w] || []) (s[0] === '@' ? wantKinds : wantCats).add(s.slice(s[0] === '@' ? 1 : 0));
  const scored = [];
  for (const p of places) {
    let s = 0;
    const hay = (p.name + ' ' + (p.blurb || '') + ' ' + (p.categories || []).join(' ')).toLowerCase();
    for (const c of p.categories || []) if (wantCats.has(c)) s += 6;
    if (wantKinds.has(p.kind)) s += 6;
    for (const w of words) if (w.length > 2 && hay.includes(w)) s += p.name.toLowerCase().includes(w) ? 3 : 1;
    if (area && p.area === AREAS[area]) s += s > 0 ? 3 : 0;
    if (area && p.area && p.area !== AREAS[area] && p.area !== 'Greater Wilmington' && s > 0) s -= 2;
    const r = ratings && ratings[p.id];
    if (s > 0 && r && r.score) s += r.score / 5; // reviews break ties, never create a match
    if (s > 0) scored.push({ p, s });
  }
  scored.sort((a, b) => b.s - a.s || a.p.name.localeCompare(b.p.name));
  const top = scored.slice(0, 5).map(({ p }) => {
    const o = { id: p.id, name: p.name, kind: p.kind, area: p.area };
    if (p.url) o.url = p.url; else if (p.website) o.website = p.website;
    if (p.bookable) o.bookable = true;
    if (ratings && ratings[p.id]) o.rating = ratings[p.id];
    return o;
  });
  const label = 'Matched from ShoreList listings. Not AI.';
  const missingKind = [...wantKinds].find((k) => !places.some((p) => p.kind === k));
  // Asked only for a kind we do not list yet (say, restaurants): say so plainly instead of offering tours.
  if (missingKind && wantKinds.size === 1 && !wantCats.size) top.length = 0;
  let text;
  if (!top.length) text = missingKind ? 'ShoreList does not list ' + plural(missingKind) + ' here yet. Try beaches, tours or things to do.' : 'I could not match that to a ShoreList listing. Try a beach, an activity or a town name.';
  else text = (top.length === 1 ? 'Here is the best match' : 'Here are ' + top.length + ' matches') + (area ? ' in ' + AREAS[area] : '') + ' from ShoreList listings.' + (missingKind ? ' ShoreList does not list ' + plural(missingKind) + ' here yet.' : '');
  return { mode: 'rules', label, text, items: top };
}
function plural(k) { return { restaurant: 'restaurants', store: 'stores', service: 'services', beach: 'beaches' }[k] || k + 's'; }

module.exports = { answer, tokens };
