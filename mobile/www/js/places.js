// Places for Explore, The List and search. Pure functions, so they run in tests.
// Data comes from GET /api/app/v1/places (with ratings) or the copy bundled in
// the app for first launch offline (same shape, no ratings yet).

const LABELS = {
  'ebike-rentals': 'E-bike rentals', 'fat-bike-rentals': 'Fat-bike rentals', 'jet-ski-rentals': 'Jet ski rentals',
  'golf-cart-rentals': 'Golf cart rentals', 'surf-lessons': 'Surf lessons', 'beach-chairs': 'Beach chairs',
};
export function categoryLabel(slug) {
  if (!slug) return '';
  if (LABELS[slug]) return LABELS[slug];
  const s = slug.replace(/-/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// The List: only categories with real places. Beaches, Tours, Things to do.
export const LIST_SEGMENTS = [
  { id: 'beaches', label: 'Beaches', test: (p) => p.kind === 'beach' },
  { id: 'tours', label: 'Tours', test: (p) => p.kind === 'experience' },
  { id: 'todo', label: 'Things to do', test: (p) => p.kind === 'landmark' },
];

// Explore is category browse: what there is to do, grouped, never ranked.
export const EXPLORE_SEGMENTS = [
  { id: 'do', label: 'Do' },
  { id: 'beaches', label: 'Beaches' },
  { id: 'events', label: 'Events' },
  { id: 'shop', label: 'Shop' },
];

export function count(p) { return p?.rating?.count || 0; }

export function ratingText(p) {
  const n = count(p);
  if (!n) return 'No reviews yet';
  const avg = Number(p.rating.average || 0).toFixed(1);
  return `★ ${avg} · ${n} ${n === 1 ? 'review' : 'reviews'}`;
}

// Ranked by the service's score once a category has reviews; before that every
// row reads "No reviews yet" in plain name order and carries no rank number.
export function ranked(places, segId) {
  const seg = LIST_SEGMENTS.find((s) => s.id === segId) || LIST_SEGMENTS[0];
  const rows = (places || []).filter(seg.test);
  const anyReviews = rows.some((p) => count(p) > 0);
  if (!anyReviews) return { reviewed: false, rows: [...rows].sort(byName) };
  const sorted = [...rows].sort((a, b) => (b.rating?.score || 0) - (a.rating?.score || 0) || byName(a, b));
  return { reviewed: true, rows: sorted };
}

// Explore "Do": experiences and landmarks grouped by their first category.
export function groupedForDo(places) {
  const groups = new Map();
  for (const p of places || []) {
    if (p.kind !== 'experience' && p.kind !== 'landmark') continue;
    const c = p.kind === 'landmark' ? 'landmarks' : (p.categories?.[0] || 'experiences');
    if (!groups.has(c)) groups.set(c, []);
    groups.get(c).push(p);
  }
  return [...groups.entries()]
    .map(([c, list]) => ({ id: c, label: categoryLabel(c), places: list.sort(byName) }))
    .sort((a, b) => b.places.length - a.places.length || a.label.localeCompare(b.label));
}

export function bookable(places, n = 3) {
  return (places || []).filter((p) => p.bookable?.length).sort(byName).slice(0, n);
}

// A name typed into "Search or ask" returns places first.
export function matchPlaces(places, q, n = 3) {
  const s = String(q || '').toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').trim();
  if (s.length < 3) return [];
  const words = s.split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w));
  if (!words.length) return [];
  const scored = [];
  for (const p of places || []) {
    const name = p.name.toLowerCase();
    if (name.includes(s)) { scored.push([3, p]); continue; }
    const hits = words.filter((w) => name.includes(w)).length;
    if (hits && hits === words.length) scored.push([2, p]);
  }
  return scored.sort((a, b) => b[0] - a[0] || byName(a[1], b[1])).slice(0, n).map((x) => x[1]);
}
const STOP = new Set(['the', 'and', 'what', 'when', 'where', 'tonight', 'today', 'best', 'near', 'for', 'with', 'tour', 'tours', 'beach', 'beaches']);

export function byName(a, b) { return a.name.localeCompare(b.name); }
