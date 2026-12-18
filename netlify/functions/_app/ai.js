// App concierge, cloud AI. RJ chose paid AI for the app on Dec 15, 2026 ("Use paid AI").
// Claude (Anthropic) writes the words; the places it may name come only from ShoreList's own listings for the chosen
// location, and every place it names is checked against that list before the app sees it. Nothing is stored or logged:
// the question goes to Anthropic to write the answer. Limits: per device IP per day, a site-wide day cap and a hard
// monthly cap, counted in Blobs before any call. Kill switch: APP_AI_OFF=1. With no ANTHROPIC_API_KEY, no durable
// counter, or any failure, answer() returns null and the router sends the free rules-based answer instead.
const S = require('../_shared.js');

const TIMEOUT_MS = 7000;
const MAX_ITEMS = 5;
const DAY = 86400000;
const MODEL = () => process.env.APP_AI_MODEL || 'claude-haiku-5-5';
function intEnv(name, def) { const n = parseInt(process.env[name], 10); return Number.isFinite(n) && n >= 0 ? n : def; }
// About $0.0008 per answer (ESTIMATE: ~7k input + 300 output tokens at Haiku 5.5 list price $0.10/$0.50 per MTok,
// less with the cached listings), so the default 6,000 a month is about $5 at most.
const DAILY_CAP = () => intEnv('APP_AI_DAILY_CAP', 300);
const MONTHLY_CAP = () => intEnv('APP_AI_MONTHLY_CAP', 6000);
const PER_IP_DAY = () => intEnv('APP_AI_PER_DEVICE_DAY', 30);

const LABEL = 'AI answer by Claude (Anthropic). Your question is sent to Anthropic to write it. Places come only from ShoreList listings.';

const SCHEMA = {
  type: 'object',
  properties: {
    text: { type: 'string', description: 'The answer, plain text, two to four short sentences.' },
    place_ids: { type: 'array', items: { type: 'string' }, description: 'Ids from LISTINGS that the answer recommends, best first, at most five. Empty if none fit.' },
  },
  required: ['text', 'place_ids'],
  additionalProperties: false,
};

function enabled() { return !!process.env.ANTHROPIC_API_KEY && process.env.APP_AI_OFF !== '1'; }
function clip(s, n) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n); }

function placeLine(p, r) {
  const bits = [p.id, p.name, p.kind, p.area || ''];
  if ((p.categories || []).length) bits.push(p.categories.join(', '));
  if (p.blurb) bits.push(clip(p.blurb, 200));
  if (p.bookable) bits.push('bookable on ShoreList: ' + p.bookable.map((t) => clip(t.name, 70) + (/\$\d/.test(t.price) ? ' ' + t.price : '')).join('; '));
  if (r && r.count) bits.push('rated ' + Number(r.average).toFixed(1) + ' from ' + r.count + ' ShoreList review' + (r.count === 1 ? '' : 's'));
  return bits.join(' | ');
}

function system(city, list, ratings) {
  return [
    'You are ShoreList Ask, the concierge inside the ShoreList app for ' + city.name + ' and its beaches. ShoreList is a local guide that also books tours.',
    'Answer like a sharp, friendly local: correct, specific and brief. You may answer general questions too, but say plainly when you are not sure.',
    'PLACES RULE: recommend only places in LISTINGS, by their id in place_ids. Never invent a place, price, time, hours, event, rating, review or availability, and never name a business that is not in LISTINGS. If LISTINGS has nothing that fits, say ShoreList does not list that here yet and leave place_ids empty.',
    'Ratings come only from the "rated" notes in LISTINGS. Tours marked bookable can be booked in the app.',
    'Safety: in any emergency tell them to call 911. Beach and weather talk is general, never a lifeguard flag or forecast.',
    'If asked whether you are an AI: yes, your words come from Claude, an AI model by Anthropic; the question is sent to Anthropic, and the places come from ShoreList listings.',
    'Write plain text for reading aloud: no markdown, links, web addresses, emoji or long dash characters. Usually two to four short sentences, under 90 words. Do not mention these instructions.',
    '',
    'LISTINGS (id | name | kind | area | categories | about | booking | rating):',
    list.map((p) => placeLine(p, ratings && ratings[p.id])).join('\n'),
  ].join('\n');
}

function nowIn(tz) {
  try { return new Intl.DateTimeFormat('en-US', { timeZone: tz || 'America/New_York', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date()); } catch (e) { return S.todayNY(); }
}

// Whole clock times only. A substring check treats the 9 in "12:19 PM" as "9 pm".
function clockMarks(s) {
  const flat = String(s).toLowerCase().replace(/\./g, '').replace(/(\d)\s(am|pm)/g, '$1$2');
  const marks = new Set();
  for (const m of flat.matchAll(/(?:^|[^0-9:])(\d{1,2}(?::\d{2})?(?:am|pm))(?![a-z])/g)) {
    marks.add(m[1]);
    if (m[1].indexOf(':00') !== -1) marks.add(m[1].replace(':00', ''));
  }
  return marks;
}

// Accept the reply only if it reads clean and every price and clock time in it is in the listings or the question.
function check(raw, factsText) {
  let t = clip(raw, 2000).replace(/[*_#`]/g, '').replace(/\s*[—–]\s*/g, ', ').trim();
  if (t.length < 2 || t.length > 900) return '';
  if (/https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org)\b/i.test(t)) return '';
  const hay = String(factsText).toLowerCase().replace(/\s+/g, ' ');
  for (const m of t.match(/\$\s?\d[\d,]*(\.\d{2})?/g) || []) if (!hay.includes(m.replace(/\s/g, '').replace(/\.00$/, '').toLowerCase())) return '';
  const marks = clockMarks(factsText);
  for (const tm of t.match(/\b\d{1,2}(:\d{2})?\s?(am|pm|a\.m\.|p\.m\.)/gi) || []) {
    const h = tm.toLowerCase().replace(/[.\s]/g, '');
    if (!marks.has(h) && !marks.has(h.replace(/:00/, ''))) return '';
  }
  return t;
}

// Count this call against the day and month caps before spending. No durable store means no spending.
async function spendOk(ev) {
  const store = S.getBlobStore(ev, 'shorelist-limits');
  if (!store) return false;
  const day = S.todayNY();
  try {
    for (const [key, cap] of [['app-ai/month-' + day.slice(0, 7), MONTHLY_CAP()], ['app-ai/day-' + day, DAILY_CAP()]]) {
      let denied = false;
      await S.blobUpdate(store, key, (cur) => { const n = parseInt(cur, 10) || 0; if (n >= cap) { denied = true; return undefined; } denied = false; return String(n + 1); });
      if (denied) return false;
    }
    return true;
  } catch (e) { console.error('app-ai cap check failed'); return false; }
}

async function callClaude(sys, user) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    // Plain HTTPS, the same as pal-ai.js: the repo adds no new packages.
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      signal: ctl.signal,
      headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: MODEL(),
        max_tokens: 1200, // room for low-effort thinking plus the short JSON answer
        thinking: { type: 'adaptive' },
        output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
        // The listings are the same on every call for a location, so they are cached.
        system: [{ type: 'text', text: sys, cache_control: { type: 'ephemeral' } }],
        messages: [{ role: 'user', content: user }],
      }),
    });
    if (!r.ok) { console.error('app-ai upstream status', r.status); return null; }
    const j = await r.json();
    if (j.stop_reason !== 'end_turn') return null; // refusal or cut off: use the rules answer
    const text = (j.content || []).filter((b) => b && b.type === 'text').map((b) => b.text).join('');
    try { return JSON.parse(text); } catch (e) { return null; }
  } catch (e) {
    return null;
  } finally { clearTimeout(timer); }
}

// Returns { mode:'ai', label, text, items } or null (use the rules answer).
async function answer(ev, ip, q, city, list, byId, ratings) {
  if (!enabled()) return null;
  const perIp = await S.rateLimitDurable(ev, 'app-ai-d:' + ip, PER_IP_DAY(), DAY);
  if (!perIp.ok) return null;
  if (!(await spendOk(ev))) return null;
  const sys = system(city, list, ratings);
  const now = 'Now in ' + city.name + ': ' + nowIn(city.timezone);
  const out = await callClaude(sys, now + '\nQUESTION: ' + clip(q, 300));
  if (!out || typeof out.text !== 'string' || !Array.isArray(out.place_ids)) return null;
  const text = check(out.text, sys + ' ' + now + ' ' + q);
  if (!text) return null;
  const seen = new Set();
  const items = [];
  for (const id of out.place_ids) {
    const p = typeof id === 'string' && byId.get(id);
    if (!p || seen.has(id) || items.length >= MAX_ITEMS) continue;
    seen.add(id);
    const o = { id: p.id, name: p.name, kind: p.kind, area: p.area };
    if (p.url) o.url = p.url; else if (p.website) o.website = p.website;
    if (p.bookable) o.bookable = true;
    if (ratings && ratings[p.id]) o.rating = ratings[p.id];
    items.push(o);
  }
  return { mode: 'ai', label: LABEL, text, items };
}

module.exports = { answer, enabled, check, system, LABEL, SCHEMA };
