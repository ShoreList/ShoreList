// Coastal pal cloud AI (netlify/functions/pal-ai.js): limits, caps, checks and fallbacks. No network: fetch is mocked.
const test = require('node:test');
const assert = require('node:assert');
const S = require('../netlify/functions/_shared.js');
const pal = require('../netlify/functions/pal-ai.js');

function fakeStore() {
  const m = new Map(); let n = 0; const st = { m };
  st.getWithMetadata = async (k) => { const v = m.get(k); return v ? { data: v.data, etag: v.etag } : null; };
  st.set = async (k, data, o = {}) => {
    const v = m.get(k);
    if (o.onlyIfNew && v) return { modified: false };
    if (o.onlyIfMatch !== undefined && (!v || v.etag !== o.onlyIfMatch)) return { modified: false };
    m.set(k, { data, etag: 'e' + (++n) }); return { modified: true };
  };
  return st;
}
let ipN = 0;
function evt(body, ip) {
  return { httpMethod: 'POST', headers: { origin: 'https://shorelist.net', 'x-nf-client-connection-ip': ip || ('10.0.0.' + (++ipN)) }, body: JSON.stringify(body) };
}
let calls = [];
function mockClaude(reply, extra) {
  calls = [];
  global.fetch = async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body), headers: init.headers });
    return { ok: true, status: 200, json: async () => Object.assign({ stop_reason: 'end_turn', content: [{ type: 'text', text: reply }] }, extra || {}) };
  };
}
async function run(body, ip) { const r = await pal.handler(evt(body, ip)); return JSON.parse(r.body); }
function setup(env) {
  process.env.ANTHROPIC_API_KEY = 'test-key';
  delete process.env.PAL_AI_OFF; delete process.env.PAL_AI_DAILY_CAP; delete process.env.PAL_AI_MONTHLY_CAP;
  Object.assign(process.env, env || {});
  const store = fakeStore();
  S.setBlobStoreFactory(() => store);
  return store;
}

test('no key: says not configured and calls nothing', async () => {
  setup(); delete process.env.ANTHROPIC_API_KEY; mockClaude('hi');
  const j = await run({ q: 'hello there' });
  assert.strictEqual(j.reason, 'not_configured');
  assert.strictEqual(j.ready, undefined);
  assert.strictEqual(calls.length, 0);
});

test('probe: ready without a model call', async () => {
  setup(); mockClaude('hi');
  const j = await run({ probe: true });
  assert.strictEqual(j.ready, true);
  assert.strictEqual(calls.length, 0);
});

test('general question: answered by Claude Haiku with the persona and ShoreList facts', async () => {
  setup(); mockClaude('Paris is the capital of France. Fancy a croissant? I prefer fish.');
  const j = await run({ q: 'what is the capital of france?', palId: 'pelican', history: [{ role: 'assistant', content: 'hi' }, { role: 'user', content: 'hey' }, { role: 'assistant', content: 'Hey!' }] });
  assert.strictEqual(j.ok, true);
  assert.match(j.reply, /Paris/);
  const b = calls[0].body;
  assert.strictEqual(b.model, 'claude-haiku-5-5');
  assert.match(b.system, /Pearl/);
  assert.match(b.system, /ACCURACY RULE/);
  assert.strictEqual(b.messages[0].role, 'user');
  assert.strictEqual(b.messages[b.messages.length - 1].role, 'user');
  assert.match(b.messages[b.messages.length - 1].content, /SHORELIST FACTS/);
  for (let i = 1; i < b.messages.length; i++) assert.notStrictEqual(b.messages[i].role, b.messages[i - 1].role);
  assert.strictEqual(calls[0].headers['x-api-key'], 'test-key');
});

test('an invented price or clock time is refused, so the free answer shows', async () => {
  setup(); mockClaude('The kayak tour is $9999 and starts at 3:17 PM.');
  assert.strictEqual((await run({ q: 'how much is a kayak tour' })).reason, 'checked_out');
  setup(); mockClaude('It starts at 11:43 PM sharp.');
  assert.strictEqual((await run({ q: 'when does the parade start' })).reason, 'checked_out');
});

test('links and long dashes are kept out', async () => {
  setup(); mockClaude('See https://example.com for more.');
  assert.strictEqual((await run({ q: 'where can I read more' })).reason, 'checked_out');
  setup(); mockClaude('Sunny today — great for a walk.');
  assert.strictEqual((await run({ q: 'nice day for a walk?' })).reply, 'Sunny today, great for a walk.');
});

test('safety questions stay on the exact rules answer', async () => {
  setup(); mockClaude('whatever');
  const j = await run({ q: 'help, someone is drowning, emergency' });
  assert.strictEqual(j.reason, 'rules_first');
  assert.strictEqual(calls.length, 0);
});

test('refusal and upstream errors fall back', async () => {
  setup(); mockClaude('', { stop_reason: 'refusal', content: [] });
  assert.strictEqual((await run({ q: 'tell me something' })).reason, 'refusal');
  setup(); global.fetch = async () => ({ ok: false, status: 529, json: async () => ({}) });
  assert.strictEqual((await run({ q: 'tell me something' })).reason, 'upstream_529');
});

test('per visitor limit: 8 a minute', async () => {
  setup(); mockClaude('Sure thing.');
  let last;
  for (let i = 0; i < 9; i++) last = await run({ q: 'tell me a joke' }, '10.9.9.9');
  assert.strictEqual(last.reason, 'slow_down');
  assert.strictEqual(calls.length, 8);
});

test('hard monthly cap stops spending', async () => {
  setup({ PAL_AI_MONTHLY_CAP: '2' }); mockClaude('Sure thing.');
  await run({ q: 'tell me a joke' }); await run({ q: 'tell me a joke' });
  assert.strictEqual((await run({ q: 'tell me a joke' })).reason, 'site_cap');
  assert.strictEqual(calls.length, 2);
});

test('no durable counter: never spends', async () => {
  setup(); S.setBlobStoreFactory(() => null); mockClaude('Sure thing.');
  assert.strictEqual((await run({ q: 'tell me a joke' })).reason, 'site_cap');
  assert.strictEqual(calls.length, 0);
});

test('kill switch and other origins', async () => {
  setup({ PAL_AI_OFF: '1' }); mockClaude('x');
  assert.strictEqual((await run({ q: 'hello there' })).reason, 'not_configured');
  setup(); const r = await pal.handler({ httpMethod: 'POST', headers: { origin: 'https://evil.example' }, body: '{"q":"hi there"}' });
  assert.strictEqual(r.statusCode, 403);
});

test('ShoreList facts are found server side', () => {
  const f = pal.facts('gifts under $50', 'crab', {});
  assert.match(f.text, /\$/);
  assert.ok(f.text.length > 40);
});
