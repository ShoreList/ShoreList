const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const knowledge = require('../coastal-knowledge.js');
const pal = require('../netlify/functions/coastal-pal.js');
const catalog = JSON.parse(fs.readFileSync('shop-catalog.json', 'utf8'));

test('shop snapshots match shop-catalog.json', () => {
  for (const snap of Object.values(knowledge.PRODUCTS)) {
    const item = catalog.items.find((it) => it.id === snap.id);
    assert.ok(item, snap.id);
    assert.equal(item.price, snap.price);
    assert.equal(!!item.from, !!snap.from);
    assert.equal(item.name, snap.name);
  }
});

test('voice answers stay two sentences, with a real shop card', () => {
  const a = knowledge.answer('best beach right now', {
    voiceMode: true,
    catalog: catalog,
    telemetry: { air: '70°', surf: '1.2 ft' }
  });
  const sentences = a.speak.match(/[^.!?]+[.!?]+/g) || [];
  assert.ok(sentences.length >= 1 && sentences.length <= 2);
  assert.equal(a.cards.length, 3);
  assert.equal(a.cards[2].kind, 'shop');
  assert.match(a.cards[2].img, /180126218099143496_2048_1200x\.jpg/);
  assert.doesNotMatch(a.cards[2].img, /_640x\.webp/);
  assert.match(a.cards[2].price, /\$92/);
  assert.equal(a.cards[2].url, '/shop/products/the-sloop-embroidered-crewneck-wrightsville-beach');
  assert.doesNotMatch(JSON.stringify(a), /Cape Fear coast/i);
  assert.doesNotMatch(JSON.stringify(a), /\u2013|\u2014/);
  assert.doesNotMatch(a.speak, /https?:\/\//);
});

test('build my wilmington day uses the day plan', () => {
  const day = knowledge.answer('Build my Wilmington day', { catalog });
  assert.deepEqual(day.cards.map((c) => c.title).slice(0, 3), ['Morning', 'Afternoon', 'Evening']);
  assert.equal(day.intent, 'day');
});

test('history and build my day stay sourced and honest', () => {
  const fisher = knowledge.answer('tell me about Fort Fisher', { catalog });
  assert.match(fisher.reply, /January 15, 1865/);
  assert.match(fisher.reply, /May 26, 2026/);
  assert.ok(fisher.cards.some((c) => c.url === '/kure-beach' || c.url === '/pleasure-island'));
  const ship = knowledge.answer('USS North Carolina', { catalog });
  assert.match(ship.reply, /15 battle stars/);
  assert.ok(ship.cards.some((c) => c.url === '/things-to-do/museums'));
  const wb = knowledge.answer('history of Wrightsville Beach', { catalog });
  assert.match(wb.reply, /Lumina/);
  assert.ok(wb.cards.some((c) => c.url === '/wrightsville-beach'));
  const coup = knowledge.answer('Wilmington History 1898', { catalog });
  assert.match(coup.reply, /November 10, 1898/);
  assert.match(coup.reply, /will not invent/);
  assert.doesNotMatch(coup.reply, /\b\d{2,}\s+people\b/);
  const day = knowledge.answer('Build My Day', { catalog });
  assert.deepEqual(day.cards.map((c) => c.title).slice(0, 3), ['Morning', 'Afternoon', 'Evening']);
  assert.equal(day.cards.length, 4);
  assert.equal(day.cards[3].kind, 'shop');
  assert.doesNotMatch(JSON.stringify([fisher, ship, wb, coup, day]), /Cape Fear coast/i);
  assert.doesNotMatch(JSON.stringify([fisher, ship, wb, coup, day]), /\u2013|\u2014/);
});

test('tide and surf questions use the live reading', () => {
  const live = { air: '52°', water: '59°', surf: '1.2 ft', tide: 'Low 3:15 AM', summary: 'Fair afternoon.' };
  const a = knowledge.answer('what is the tide right now', { catalog, live: live });
  assert.equal(a.intent, 'conditions');
  assert.match(a.reply, /Right now at Wrightsville Beach: air 52°F, water 59°F, surf 1.2 ft, next tide Low 3:15 AM/);
  assert.match(a.reply, /not a lifeguard flag/);
  assert.doesNotMatch(a.reply, /closest ocean beach/);
  assert.doesNotMatch(a.reply, /The Wrightsville reading on this page/);
  const empty = knowledge.answer('what is the surf', { catalog, live: {} });
  assert.match(empty.reply, /will not invent/);
});

test('kids, date, rain and crab prompts keep real paths', () => {
  for (const q of ['kids today', 'date night', 'rainy day', 'crabbing near kure']) {
    const a = knowledge.answer(q, { catalog: catalog });
    assert.equal(a.cards.length, 3);
    for (const c of a.cards) assert.match(c.url, /^\//);
    assert.equal(a.source, 'listings');
  }
});

let ipN = 0;
function call(body, headers) {
  ipN += 1;
  return pal.handler({
    httpMethod: 'POST',
    headers: Object.assign({ origin: 'https://shorelist.net', 'x-forwarded-for': '203.0.113.' + ipN }, headers || {}),
    body: typeof body === 'string' ? body : JSON.stringify(body),
    isBase64Encoded: false
  });
}

async function withFetch(impl, fn) {
  const prev = global.fetch;
  global.fetch = impl;
  try { return await fn(); }
  finally { global.fetch = prev; }
}

function noNetwork() {
  return withFetch.bind(null, async (url) => { throw new Error('Coastal pal must not call out: ' + url); });
}

test('a Netlify preview for this site is allowed', async () => {
  await noNetwork()(async () => {
    const res = await call({ q: 'best beach right now', voiceMode: true, palId: 'pelican' }, { origin: 'https://deploy-preview-601--stellular-yeot-4f4d8a.netlify.app' });
    assert.equal(res.statusCode, 200);
    assert.equal(JSON.parse(res.body).source, 'listings');
  });
});

test('a foreign origin is refused', async () => {
  const res = await call({ q: 'beach please' }, { origin: 'https://example.com' });
  assert.equal(res.statusCode, 403);
});

test('answers come only from ShoreList listings, with no outside AI call', async () => {
  for (const k of ['OPENAI_API_KEY', 'XAI_API_KEY', 'ANTHROPIC_API_KEY']) process.env[k] = 'test-key-not-real';
  try {
    await noNetwork()(async () => {
      for (const q of ['where to eat nearby', 'What is the capital of France?', 'tours and boat trips', 'Best beach right now']) {
        const res = await call({ q: q, voiceMode: true, pal: 'Pelican', palId: 'pelican', telemetry: { air: '68°' }, history: [{ role: 'user', content: 'We are in Wilmington.' }] });
        assert.equal(res.statusCode, 200);
        const body = JSON.parse(res.body);
        assert.equal(body.source, 'listings');
        assert.equal(body.model, undefined);
        assert.ok(body.cards.every((c) => c.url.startsWith('/')));
        assert.doesNotMatch(body.speak, /https?:\/\//);
        const sentences = body.speak.match(/[^.!?]+[.!?]+/g) || [];
        assert.ok(sentences.length <= 2);
        assert.doesNotMatch(JSON.stringify(body), /\u2013|\u2014/);
      }
    });
  } finally {
    for (const k of ['OPENAI_API_KEY', 'XAI_API_KEY', 'ANTHROPIC_API_KEY']) delete process.env[k];
  }
});

test('the browser guide and its CSP reach no AI service', () => {
  const src = fs.readFileSync('coastal-pal.js', 'utf8');
  const fn = fs.readFileSync('netlify/functions/coastal-pal.js', 'utf8');
  const headers = fs.readFileSync('_headers', 'utf8');
  for (const text of [src, fn, headers]) {
    assert.doesNotMatch(text, /workers\.dev|api\.openai\.com|api\.x\.ai|api\.anthropic\.com/);
  }
  assert.doesNotMatch(fn, /OPENAI_API_KEY|XAI_API_KEY|ANTHROPIC_API_KEY/);
  assert.doesNotMatch(src, /Live AI/);
  // Honest label: rules-based unless Chrome's own on-device model is already installed, and no download is ever started.
  assert.match(src, /Rules-based guide/);
  assert.match(src, /a === 'available'/);
  assert.doesNotMatch(src, /downloadprogress|monitor\s*:/);
  const brainSrc = fs.readFileSync('coastal-brain.js', 'utf8');
  assert.doesNotMatch(brainSrc, /fetch\(|XMLHttpRequest|sendBeacon|https?:\/\//);
  assert.doesNotMatch(src, /netlify\/functions\/coastal-pal/);
  assert.equal(pal.palIdOf({ palId: 'nope', pal: 'Bald Eagle' }), '');
  assert.equal(pal.palIdOf({ pal: 'Pelican' }), 'pelican');
});

test('an oversized body is rejected', async () => {
  const res = await call('x'.repeat(15000));
  assert.equal(res.statusCode, 413);
});

test('model card urls outside the allowlist are dropped', () => {
  const allow = knowledge.allowUrls(catalog);
  const cards = pal.filterCards([
    { title: 'Invented pier cafe', url: 'https://example.com/cafe' },
    { title: 'Wrightsville Beach', url: 'https://shorelist.net/wrightsville-beach' }
  ], allow, []);
  assert.deepEqual(cards.map((c) => c.url), ['/wrightsville-beach']);
});

test('guide card photos ask Shopify for a small thumbnail', () => {
  const src = fs.readFileSync('coastal-pal.js', 'utf8');
  assert.match(src, /im\.src = shopifyThumb\(c\.img, 200\)/);
  const fn = new Function(src.match(/function shopifyThumb[\s\S]*?\n  \}/)[0] + '; return shopifyThumb;')();
  assert.equal(fn('https://cdn.shopify.com/a/b_2048.jpg', 200), 'https://cdn.shopify.com/a/b_2048.jpg?width=200');
  assert.equal(fn('https://cdn.shopify.com/a/b.jpg?v=1', 200), 'https://cdn.shopify.com/a/b.jpg?v=1&width=200');
  assert.equal(fn('https://cdn.shopify.com/a/b.jpg?width=90', 200), 'https://cdn.shopify.com/a/b.jpg?width=90');
});

// ---- coastal-brain.js: the in-browser brain each animal guide answers with ----
// Event cards come from events-data.json (the daily feed), not from a dated page name.
// A clock pinned to an old day kept offering shows after the morning refresh deleted their files.
global.CoastalKnowledge = knowledge;
const brain = require('../coastal-brain.js');
const eventFeed = JSON.parse(fs.readFileSync('events-data.json', 'utf8'));
const feedDay = String(eventFeed.updated || '');
if (!/^\d{4}-\d{2}-\d{2}$/.test(feedDay)) throw new Error('events-data.json updated must be YYYY-MM-DD');
function at3pmEt(iso) {
  for (let h = 0; h < 36; h++) {
    const d = new Date(iso + 'T00:00:00Z');
    d.setUTCHours(h);
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(d);
    const get = (t) => parts.find((p) => p.type === t).value;
    if (get('year') + '-' + get('month') + '-' + get('day') === iso && get('hour') === '15') return d;
  }
  throw new Error('no 3pm America/New_York on ' + iso);
}
const feedNow = at3pmEt(feedDay);
const liveEvents = (eventFeed.events || []).filter((e) => e && e.id && e.title && e.start && (e.end || e.start) >= feedDay && fs.existsSync('events/' + e.id + '.html')).map((e) => ({
  t: 'event',
  title: e.title,
  sub: [e.time, e.area, e.venue].filter(Boolean).join(' \u00b7 '),
  kw: [e.cat, e.area, e.time, e.tickets, 'event'].filter(Boolean).join(' ').toLowerCase(),
  url: '/events/' + e.id + '.html',
  start: e.start,
  end: e.end || e.start,
  time: e.time || '',
  cat: e.cat || '',
  area: e.area || '',
  tickets: String(e.tickets || '').slice(0, 120)
}));
if (!liveEvents.length) throw new Error('events-data.json has no current event with a page');
const search = JSON.parse(fs.readFileSync('search-index.json', 'utf8'));
search.items = (search.items || []).filter((it) => it.t !== 'event').concat(liveEvents);
const brainIndex = brain.build({
  search: search,
  catalog: catalog,
  directory: JSON.parse(fs.readFileSync('local-directory.json', 'utf8'))
});
const shopIds = new Set(catalog.items.map((it) => it.id));
const liveEventUrls = new Set(liveEvents.map((e) => e.url));
function brainAsk(q, palId, state, now) {
  return brain.respond(q, { palId: palId || 'pelican', index: brainIndex, state: state || {}, now: now || feedNow, knowledge });
}
function cardIsReal(c) {
  assert.ok(c.url.startsWith('/'), c.url);
  const m = c.url.match(/^\/shop\/products\/([^/?#]+)/);
  if (m) assert.ok(shopIds.has(m[1]), 'unknown product ' + m[1]);
  const e = c.url.match(/^\/events\/([^/?#]+\.html)$/);
  if (e) {
    assert.ok(liveEventUrls.has('/events/' + e[1]), 'event card is not a current feed page: ' + e[1]);
    assert.ok(fs.existsSync('events/' + e[1]), 'missing event page ' + e[1]);
  }
}

test('every guide has its own name, voice lines and facts', () => {
  const names = new Set();
  for (const id of brain.IDS) {
    const p = brain.PERSONAS[id];
    assert.ok(p.first && !names.has(p.first), id);
    names.add(p.first);
    for (const k of ['hello', 'open', 'close', 'thanks', 'bye', 'how', 'facts', 'jokes']) assert.ok(p[k].length >= 2, id + ' ' + k);
  }
  assert.equal(names.size, 8);
});

test('weekend events come from the calendar, inside the weekend, with real pages', () => {
  const a = brainAsk("what's going on this weekend");
  assert.equal(a.intent, 'events');
  assert.ok(a.cards.length >= 1);
  a.cards.forEach(cardIsReal);
  assert.ok(a.cards.some((c) => liveEventUrls.has(c.url)), 'weekend answer should name a current event page');
  // Monday 2026-12-14 is only a weekday check. It is not a published event file.
  const r = brain.dateRange('this weekend', '2026-12-14');
  assert.deepEqual([r.from, r.to], ['2026-12-18', '2026-12-20']);
  const moreState = {};
  brainAsk('whats on this weekend', 'pelican', moreState);
  const listed = moreState.last || {};
  // Copy the counts first: asking "more" advances last.shown on the same object.
  const remaining = (listed.results || []).length > (listed.shown || 0);
  const more = brainAsk('more', 'pelican', moreState);
  if (remaining) {
    // Persona openers can sit in front of the more line, for example "Oh, I know this! Here are more:".
    assert.match(more.reply, /Here are more/i);
    more.cards.forEach(cardIsReal);
  } else {
    // A short weekend can list every current event on the first answer.
    assert.match(more.reply, /That's everything I have on that one/);
    assert.equal(more.cards.length, 0);
  }
});

test('shop answers respect a price cap and only show real products', () => {
  const a = brainAsk('a gift for my dad under $50', 'crab');
  assert.equal(a.intent, 'shop');
  assert.ok(a.cards.length >= 1);
  a.cards.forEach((c) => {
    cardIsReal(c);
    const id = c.url.split('/').pop();
    const item = catalog.items.find((it) => it.id === id);
    assert.ok(Number(item.price) <= 50, id);
  });
});

test('tours point to real category pages and listed businesses', () => {
  const a = brainAsk('any kayak tours?', 'heron');
  assert.equal(a.intent, 'cat:kayak-tours');
  assert.ok(a.cards.some((c) => c.url === '/things-to-do/kayak-tours'));
  const dir = JSON.parse(fs.readFileSync('local-directory.json', 'utf8')).filter((b) => (b.c || []).includes('kayak-tours')).map((b) => b.n);
  assert.ok(dir.some((n) => a.reply.includes(n)));
});

test('the guides are honest about what they are and never invent', () => {
  assert.match(brainAsk('are you an AI?', 'shark').reply, /rules-based guide/);
  assert.match(brainAsk('are you real?', 'shark', { ai: true }).reply, /AI built into your Chrome/);
  const u = brainAsk('who won the super bowl in 1987', 'eagle');
  assert.equal(u.intent, 'unknown');
  assert.match(u.reply, /won.t guess|rather say so|outside/);
  assert.match(brainAsk('someone is drowning', 'stingray').reply, /911/);
});

test('small talk, jokes and switching guides work', () => {
  const s = {};
  assert.equal(brainAsk('hi!', 'crab', s).intent, 'hello');
  const j1 = brainAsk('tell me a joke', 'crab', s).reply;
  const j2 = brainAsk('another one', 'crab', s).reply;
  assert.notEqual(j1, j2);
  assert.equal(brainAsk('can I talk to the shark', 'crab', s).switchTo, 'shark');
});

test('no reply uses dashes or banned phrases, and voice stays short', () => {
  const qs = ['hi', 'whats on tonight', 'christmas lights', 'gift under $40', 'best beach right now', 'tell me about 1898', 'fishing charters', 'where to stay', 'where can I eat', 'rainy day ideas', 'who are you', 'fun fact', 'thanks!'];
  for (const id of brain.IDS) {
    const st = {};
    for (const q of qs) {
      const a = brainAsk(q, id, st);
      assert.doesNotMatch(a.reply, /[–—]|cape fear coast|shore thing/i, id + ': ' + q);
      assert.ok((a.speak.match(/[^.!?]+[.!?]+/g) || []).length <= 3, id + ': ' + q);
      a.cards.forEach(cardIsReal);
      assert.ok(a.followups.length >= 2);
    }
  }
});

test('the on-device AI wording guard drops anything not in the facts', () => {
  const res = { core: 'Enchanted Airlie runs through Dec 21, 5:30 PM.', cards: [{ title: 'Enchanted Airlie', text: 'Now through Dec 21, 5:30 PM' }] };
  const al = brain.allowedFor('whats on', res, 'crab');
  assert.ok(brain.guard('Ooh, Enchanted Airlie glows through Dec 21 from 5:30 PM. Go see it!', al));
  assert.equal(brain.guard('Enchanted Airlie runs through Dec 22.', al), '');
  assert.equal(brain.guard('Try Bluewater Grill after Enchanted Airlie!', al), '');
  assert.equal(brain.guard('Book at https://example.com now.', al), '');
});
require('./test-pal-ai.cjs');
