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
  assert.match(a.cards[2].price, /\$72/);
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
  assert.match(src, /not AI/);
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
