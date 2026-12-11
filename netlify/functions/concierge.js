// The hosted concierge is rules-based: it picks among published results by matching
// words in the question, with no AI model and no paid API. Only the site writes the
// answer and destination links. Beach reports use the existing data template.
const { items } = require('../../search-index.json');
const { corsHeaders, originAllowed, clientIp, rateLimitDurable } = require('./_shared.js');

const MAX_BODY = 8000;
const RATE = { max: 20, windowMs: 60000 };
const GUIDE_OPTIONS = [
  { title: 'ShoreList Shop', sub: 'Coastal apparel and beach gear' },
  { title: 'Shop', sub: 'Coastal apparel and beach gear' },
  { title: 'Events Guide', sub: 'Browse local events' },
  { title: 'AI Trip Planner', sub: 'Build a coastal itinerary' },
  { title: 'Browse experiences', sub: 'Browse ShoreList experiences' },
];
const OPTIONS = new Map([...items, ...GUIDE_OPTIONS].map(({ title, sub }) => [title, sub]));
const NO_MATCH = 'I could not verify that from these results. Try the links below for current details.';
const STOP = new Set(['a', 'an', 'and', 'the', 'to', 'for', 'of', 'in', 'on', 'at', 'is', 'are', 'what', 'where', 'how', 'i', 'we', 'me', 'my', 'our', 'can', 'do', 'any', 'with', 'near', 'best', 'good', 'some', 'there', 'it']);
const words = (text) => String(text || '').toLowerCase().match(/[a-z0-9]+/g) || [];

// Highest word overlap wins; ties keep the published search order. No overlap means no pick.
function pick(question, options) {
  const asked = new Set(words(question).filter((w) => w.length > 1 && !STOP.has(w)));
  const stem = (w) => w.replace(/s$/, '');
  const askedStems = new Set([...asked].map(stem));
  let best = null, top = 0;
  for (const option of options) {
    const score = new Set(words(option.title + ' ' + option.description).filter((w) => askedStems.has(stem(w)))).size;
    if (score > top) { best = option; top = score; }
  }
  return best;
}

function publishedOptions(candidates) {
  const titles = new Set(candidates.slice(0, 6).map((item) => item?.title));
  return [...titles].filter((title) => OPTIONS.has(title))
    .map((title, index) => ({ id: index + 1, title, description: OPTIONS.get(title) }));
}

exports.handler = async (event) => {
  const headers = corsHeaders(event, { 'Cache-Control': 'no-store' });
  const respond = (statusCode, body = {}) => ({ statusCode, headers, body: JSON.stringify(body) });
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers, body: '' };
  if (event.httpMethod !== 'POST') return respond(405);
  if (!originAllowed(event)) return respond(403);
  const size = Buffer.byteLength(event.body || '', event.isBase64Encoded ? 'base64' : 'utf8');
  if (size > MAX_BODY) return respond(413);

  let input;
  try {
    input = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || '', 'base64').toString('utf8') : event.body);
  } catch {
    return respond(400);
  }
  // The beach client falls back to its deterministic report using weather and tide data.
  if (input?.mode === 'report') return respond(422);
  const question = typeof input?.q === 'string' ? input.q.replace(/\s+/g, ' ').trim().slice(0, 300) : '';
  if (question.length < 2) return respond(400);
  const options = publishedOptions(Array.isArray(input.candidates) ? input.candidates : []);
  if (!options.length) return respond(200, { text: NO_MATCH });

  const rl = await rateLimitDurable(event, 'concierge:' + clientIp(event), RATE.max, RATE.windowMs);
  if (!rl.ok) return { statusCode: 429, headers: { ...headers, 'Retry-After': String(rl.retryAfter) }, body: JSON.stringify({ error: 'Too many requests' }) };
  const best = pick(question, options);
  return respond(200, { text: best ? 'Start with ' + best.title + ' for current details.' : NO_MATCH });
};
