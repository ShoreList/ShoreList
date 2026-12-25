// ShoreList Ask: a rules-based guide over ShoreList's own listings.
// It is not a language model. Every answer is built from the published
// listings and the day's feed, and it says so in the app.

const STOP = new Set('a an and any are at be best can do does for from get go good i in is it me my near of on or show some the there this to what whats where which who with you your'.split(' '));

const SYN = {
  eat: ['food', 'restaurant', 'dinner', 'lunch', 'brunch', 'breakfast'],
  drink: ['bar', 'brewery', 'cocktail', 'wine', 'beer'],
  kids: ['family', 'children', 'child', 'all ages'],
  boat: ['cruise', 'sail', 'sailing', 'charter', 'yacht', 'kayak', 'paddle'],
  surf: ['surfing', 'lesson', 'board'],
  ghost: ['haunted', 'spooky'],
  music: ['concert', 'live', 'band', 'show'],
  art: ['arts', 'museum', 'gallery'],
  beach: ['beaches', 'shore', 'ocean'],
  shop: ['gift', 'shirt', 'crewneck', 'merch', 'gear'],
};

export function tokens(q) {
  const words = String(q || '').toLowerCase().replace(/[^a-z0-9\s'-]/g, ' ').split(/\s+/).filter((w) => w && !STOP.has(w));
  const out = new Set(words);
  for (const w of words) {
    for (const [k, list] of Object.entries(SYN)) {
      if (w === k || list.includes(w)) { out.add(k); list.forEach((x) => out.add(x)); }
    }
  }
  return [...out];
}

export function intent(q) {
  const s = String(q || '').toLowerCase();
  if (/\b(sunset|sunrise|sun set|sun rise|golden hour)\b/.test(s)) return 'sun';
  if (/\b(tonight|today|right now|this afternoon|this evening)\b/.test(s)) return 'today';
  if (/\b(this week|weekend|tomorrow|saturday|sunday|friday|coming up|upcoming)\b/.test(s)) return 'week';
  if (/\b(book|reserve|tickets?)\b/.test(s)) return 'book';
  return 'search';
}

function score(item, toks) {
  const hay = `${item.title || ''} ${item.sub || ''} ${item.kw || ''} ${(item.tags || []).join(' ')} ${item.area || ''} ${item.cat || ''}`.toLowerCase();
  let s = 0;
  for (const t of toks) {
    if (!t) continue;
    if ((item.title || '').toLowerCase().includes(t)) s += 3;
    else if (hay.includes(t)) s += 1;
  }
  if (s && item.t === 'tour') s += 1; // bookable first
  return s;
}

function fmtTime(iso, tz) {
  try { return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: tz }); } catch { return ''; }
}

// feed: the app-today JSON. index: search-index.json. Returns {text, items, source}.
export function answer(q, { feed, index, now = new Date() } = {}) {
  const tz = feed?.market?.timeZone || 'America/New_York';
  const kind = intent(q);
  const toks = tokens(q);
  const source = 'From ShoreList listings';

  if (kind === 'sun' && feed?.sun) {
    const town = (feed.towns || []).find((t) => t.id === feed.sun.town)?.name || feed.market?.name || 'the coast';
    return { kind, source, items: [], text: `In ${town} today, sunrise is ${fmtTime(feed.sun.sunrise, tz)} and sunset is ${fmtTime(feed.sun.sunset, tz)}.` };
  }

  if ((kind === 'today' || kind === 'week') && feed) {
    const pool = kind === 'today' ? feed.today?.events || [] : [...(feed.today?.events || []), ...(feed.thisWeek?.events || [])];
    const topic = toks.filter((t) => !['tonight', 'today', 'week', 'weekend', 'tomorrow', 'happening', 'events', 'event', 'things', 'thing'].includes(t));
    const ranked = topic.length ? pool.filter((e) => score({ title: e.title, sub: e.venue, area: e.area, cat: e.category }, topic) > 0) : pool;
    const list = (ranked.length ? ranked : pool).slice(0, 5);
    if (!list.length) return { kind, source, items: [], text: 'Nothing is listed for that window yet. The full calendar has everything we know about.' , link: feed.links?.events };
    const when = kind === 'today' ? 'today' : 'this week';
    const lead = ranked.length || !topic.length ? `Here is what's on ${when}.` : `Nothing matched that exactly ${when}, so here is everything on.`;
    return { kind, source, text: lead, items: list.map((e) => ({ title: e.title, sub: [e.venue, e.schedule].filter(Boolean).join(' · '), url: e.url })) };
  }

  const items = (index?.items || [])
    .map((i) => ({ i, s: score(i, toks) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, 5)
    .map(({ i }) => ({ title: i.title, sub: [i.sub, i.price && (String(i.price).startsWith('$') ? i.price : `$${i.price}`)].filter(Boolean).join(' · '), url: i.url, bookable: i.t === 'tour' }));

  if (!items.length) {
    return { kind, source, items: [], text: "I couldn't find that in ShoreList's listings yet. Try a place, a beach or an activity, like sunset cruise or Carolina Beach.", link: feed?.links?.experiences };
  }
  const lead = kind === 'book' ? 'These can be booked on ShoreList.' : 'Here is what ShoreList lists for that.';
  return { kind, source, text: lead, items };
}

// The concierge endpoint's answer, checked before it replaces the on-device one.
// Returns null for anything malformed, so the caller keeps the local answer.
export function serverAnswer(j, { site = 'https://shorelist.net', known = new Set() } = {}) {
  if (!j || typeof j.text !== 'string' || !j.text.trim() || typeof j.label !== 'string' || !j.label.trim() || !Array.isArray(j.items)) return null;
  const items = j.items.filter((i) => i && typeof i.name === 'string').slice(0, 8).map((i) => {
    const url = typeof i.url === 'string' && i.url.startsWith('/') ? site + i.url
      : typeof i.website === 'string' && /^https:\/\//.test(i.website) ? i.website : site;
    const rated = i.rating && i.rating.count > 0 ? `${Number(i.rating.average).toFixed(1)} stars` : '';
    return { title: i.name, sub: [i.area, rated].filter(Boolean).join(' · '), url, place: known.has(i.id) ? i.id : '' };
  });
  return { mode: j.mode === 'ai' ? 'ai' : 'rules', text: j.text.trim(), label: j.label.trim(), items };
}
