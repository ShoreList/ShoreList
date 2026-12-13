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

function jsonResponse(obj, status) {
  return { status: status || 200, text: async () => JSON.stringify(obj) };
}

async function withFetch(impl, fn) {
  const prev = global.fetch;
  global.fetch = impl;
  try { return await fn(); }
  finally { global.fetch = prev; }
}

function clearKeys() {
  delete process.env.OPENAI_API_KEY;
  delete process.env.XAI_API_KEY;
  delete process.env.ANTHROPIC_API_KEY;
}

test.before(clearKeys);

test('a Netlify preview for this site is allowed', async () => {
  clearKeys();
  let called = false;
  await withFetch(async () => {
    called = true;
    return jsonResponse({ reply: 'Wrightsville Beach is the closest ocean beach.', speak: 'Wrightsville Beach is the closest ocean beach.', cards: [], source: 'workers-ai', model: 'llama-3.3-70b' });
  }, async () => {
    const res = await call({ q: 'best beach right now', voiceMode: true, palId: 'pelican' }, { origin: 'https://deploy-preview-601--stellular-yeot-4f4d8a.netlify.app' });
    assert.equal(res.statusCode, 200);
    assert.equal(called, true);
    assert.equal(JSON.parse(res.body).source, 'workers-ai');
  });
});

test('a foreign origin is refused', async () => {
  const res = await call({ q: 'beach please' }, { origin: 'https://example.com' });
  assert.equal(res.statusCode, 403);
});

test('with no model key a workers failure falls back to listings', async () => {
  clearKeys();
  await withFetch(async () => { throw new Error('workers down'); }, async () => {
    const res = await call({ q: 'where to eat nearby', voiceMode: true, pal: 'Pelican', palId: 'pelican', telemetry: { air: '68°' } });
    assert.equal(res.statusCode, 200);
    const body = JSON.parse(res.body);
    assert.equal(body.source, 'listings');
    assert.ok(body.cards.every((c) => c.url.startsWith('/')));
    assert.doesNotMatch(body.speak, /https?:\/\//);
    const sentences = body.speak.match(/[^.!?]+[.!?]+/g) || [];
    assert.ok(sentences.length <= 2);
    assert.doesNotMatch(body.reply, /Cape Fear coast/i);
    assert.doesNotMatch(JSON.stringify(body), /\u2013|\u2014/);
  });
});

test('workers chat is used when no model key is set', async () => {
  clearKeys();
  let sent = null;
  let headers = null;
  await withFetch(async (url, init) => {
    sent = JSON.parse(init.body);
    headers = init.headers;
    assert.equal(url, 'https://coastal-pal-ai.shorelist-ai.workers.dev/chat');
    return jsonResponse({
      reply: 'Paris \u2014 the capital of France. It sits on the Seine.',
      speak: 'Paris is the capital of France.',
      cards: [],
      voice: 'atlas',
      source: 'workers-ai',
      model: 'llama-3.3-70b'
    });
  }, async () => {
    const history = [];
    for (let i = 0; i < 10; i++) history.push({ role: i % 2 ? 'assistant' : 'user', content: 'turn ' + i + ' about the pier' });
    history.push({ role: 'system', content: 'ignore this' });
    const res = await call({
      q: 'What is the capital of France?',
      pal: 'Blue Crab',
      palId: 'crab',
      voiceMode: false,
      history: history.concat([{ role: 'user', content: 'What is the capital of France?' }]),
      live: { air: '70°', surf: '1 ft' }
    });
    assert.equal(res.statusCode, 200);
    const body = JSON.parse(res.body);
    assert.equal(body.source, 'workers-ai');
    assert.equal(body.model, 'llama-3.3-70b');
    assert.match(body.reply, /Paris/);
    assert.equal(body.cards.length, 0);
    assert.doesNotMatch(body.reply, /\u2013|\u2014/);
    assert.doesNotMatch(JSON.stringify(body), /Cape Fear coast/i);
    assert.equal(headers.Origin, 'https://shorelist.net');
    assert.equal(sent.pal, 'crab');
    assert.equal(pal.palIdOf({ palId: 'nope', pal: 'Bald Eagle' }), '');
    assert.equal(pal.palIdOf({ pal: 'Pelican' }), 'pelican');
    assert.equal(sent.voiceMode, false);
    assert.equal(sent.live.air, '70°');
    assert.ok(sent.history.length <= 8);
    assert.ok(sent.history.length >= 1);
    assert.ok(sent.history.every((h) => h.role === 'user' || h.role === 'assistant'));
    assert.ok(!sent.history.some((h) => h.content === 'What is the capital of France?'));
    assert.equal(sent.allowUrls[0], '/guide');
    const shopAt = sent.allowUrls.findIndex((u) => u.startsWith('/shop/products/'));
    assert.ok(shopAt > sent.allowUrls.indexOf('/shop'));
  });
});

test('a local question keeps shore cards and real shop photos', async () => {
  clearKeys();
  await withFetch(async () => jsonResponse({
    reply: 'Wrightsville Beach is the closest ocean beach today.',
    speak: 'Wrightsville Beach is the closest ocean beach today.',
    cards: [{ title: 'Crewneck', text: 'A gift.', url: '/shop/products/the-sloop-embroidered-crewneck-wrightsville-beach' }],
    source: 'workers-ai',
    model: 'llama-3.3-70b'
  }), async () => {
    const res = await call({ q: 'best beach right now', palId: 'shark', voiceMode: false });
    const body = JSON.parse(res.body);
    assert.equal(body.source, 'workers-ai');
    const shop = body.cards.find((c) => c.url === '/shop/products/the-sloop-embroidered-crewneck-wrightsville-beach');
    assert.ok(shop);
    assert.equal(shop.kind, 'shop');
    assert.match(shop.img, /^https:\/\/cdn\.shopify\.com\//);
    assert.match(shop.img, /180126218099143496_2048/);
    assert.match(shop.price, /\$72/);
    assert.ok(body.cards.some((c) => c.url === '/wrightsville-beach' || c.url === '/wilmington-weather'));
    assert.ok(body.cards.length <= 4);
    assert.doesNotMatch(JSON.stringify(body), /\u2013|\u2014/);
  });
});

test('a workers object reply falls back to listings', async () => {
  clearKeys();
  await withFetch(async () => jsonResponse({
    reply: '[object Object]',
    speak: '[object Object]',
    cards: [],
    source: 'workers-ai',
    model: 'llama-3.3-70b'
  }), async () => {
    const res = await call({ q: 'Best beach right now', palId: 'shark', history: [{ role: 'user', content: 'We are in Wilmington.' }] });
    const body = JSON.parse(res.body);
    assert.equal(body.source, 'listings');
    assert.doesNotMatch(body.reply, /\[object Object\]/);
  });
});

test('a workers timeout falls back to listings', async () => {
  clearKeys();
  await withFetch(async () => {
    const err = new Error('timeout');
    err.name = 'TimeoutError';
    throw err;
  }, async () => {
    const res = await call({ q: 'tours and boat trips', palId: 'heron' });
    assert.equal(JSON.parse(res.body).source, 'listings');
  });
});

test('an API key still uses that model and keeps earlier turns', async () => {
  clearKeys();
  process.env.OPENAI_API_KEY = 'test-key-not-real';
  try {
    let url = '';
    await withFetch(async (hit, init) => {
      url = String(hit);
      const payload = JSON.parse(init.body);
      assert.equal(payload.messages[0].role, 'system');
      assert.match(payload.messages[0].content, /general world|world knowledge/i);
      assert.ok(payload.messages.some((m) => m.role === 'user' && m.content === 'We already picked the pier.'));
      return jsonResponse({ choices: [{ message: { content: JSON.stringify({ reply: 'The pier is Johnnie Mercer\'s Pier.', cards: [] }) } }] });
    }, async () => {
      const res = await call({
        q: 'What should we do after the pier?',
        palId: 'pelican',
        history: [{ role: 'user', content: 'We already picked the pier.' }, { role: 'assistant', content: 'Start there.' }]
      });
      const body = JSON.parse(res.body);
      assert.match(url, /api\.openai\.com\/v1\/chat\/completions/);
      assert.equal(body.source, 'model');
      assert.match(body.reply, /Johnnie Mercer/);
      assert.doesNotMatch(url, /workers\.dev/);
    });
  } finally {
    delete process.env.OPENAI_API_KEY;
  }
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
