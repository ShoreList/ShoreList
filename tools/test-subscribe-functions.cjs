'use strict';
const { test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const substack = require('../netlify/functions/subscribe-substack.js');
const shop = require('../netlify/functions/subscribe-shop.js');

const origin = { origin: 'https://shorelist.net', 'content-type': 'application/json', 'x-nf-client-connection-ip': '203.0.113.9' };

function event(body, headers) {
  return { httpMethod: 'POST', headers: Object.assign({}, origin, headers || {}), body: JSON.stringify(body) };
}

let calls;
const realFetch = global.fetch;
beforeEach(() => {
  calls = [];
  delete process.env.SHOPIFY_ADMIN_TOKEN;
});
afterEach(() => { global.fetch = realFetch; delete process.env.SHOPIFY_ADMIN_TOKEN; });

test('substack rejects a missing origin, a bad email and missing consent', async () => {
  global.fetch = async () => { throw new Error('network should not run'); };
  assert.equal((await substack.handler({ httpMethod: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).statusCode, 403);
  assert.equal((await substack.handler(event({ email: 'nope', consent: 'shore-report-v1' }))).statusCode, 400);
  assert.equal((await substack.handler(event({ email: 'reader@example.invalid' }))).statusCode, 400);
});

test('substack success does not call Formspree and does not echo the email', async () => {
  global.fetch = async (url, options) => {
    calls.push({ url: String(url), body: options.body });
    return { ok: true, status: 200, text: async () => '{}' };
  };
  const res = await substack.handler(event({ email: 'reader@example.invalid', consent: 'shore-report-v1', source: '/weekly' }));
  const body = JSON.parse(res.body);
  assert.equal(res.statusCode, 200);
  assert.equal(body.ok, true);
  assert.equal(body.subscribed, true);
  assert.equal(body.backup, false);
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /theshorereport\.substack\.com\/api\/v1\/free/);
  assert.doesNotMatch(res.body, /reader@example/);
});

test('substack falls back to Formspree when Substack fails', async () => {
  global.fetch = async (url, options) => {
    calls.push(String(url));
    if (String(url).includes('substack.com')) return { ok: false, status: 503, text: async () => 'no' };
    return { ok: true, status: 200, text: async () => '{"ok":true}' };
  };
  const res = await substack.handler(event({ email: 'reader@example.invalid', consent: 'shore-report-v1' }));
  const body = JSON.parse(res.body);
  assert.equal(res.statusCode, 200);
  assert.equal(body.subscribed, false);
  assert.equal(body.backup, true);
  assert.equal(calls.length, 2);
  assert.match(calls[1], /formspree\.io/);
});

test('shop signup uses Formspree when no Shopify token is set and still returns the 15% code', async () => {
  global.fetch = async (url) => {
    calls.push(String(url));
    return { ok: true, status: 200, text: async () => '{"ok":true}' };
  };
  const res = await shop.handler(event({ email: 'buyer@example.invalid', email_marketing_consent: 'yes', source: '/shop' }));
  const body = JSON.parse(res.body);
  assert.equal(res.statusCode, 200);
  assert.equal(body.ok, true);
  assert.equal(body.subscribed, false);
  assert.equal(body.code, 'SHOREWELCOME15');
  assert.equal(body.percent, 15);
  assert.equal(calls.length, 1);
  assert.match(calls[0], /formspree\.io/);
  assert.doesNotMatch(res.body, /buyer@example/);
});

test('shop signup creates a Shopify marketing customer when the token is set', async () => {
  process.env.SHOPIFY_ADMIN_TOKEN = 'test-token';
  global.fetch = async (url, options) => {
    calls.push({ url: String(url), body: options.body, token: options.headers['X-Shopify-Access-Token'] });
    if (String(url).includes('myshopify.com')) {
      return { ok: true, status: 200, text: async () => JSON.stringify({ data: { customerCreate: { customer: { id: 'gid://shopify/Customer/1' }, userErrors: [] } } }) };
    }
    return { ok: true, status: 200, text: async () => '{"ok":true}' };
  };
  const res = await shop.handler(event({ email: 'buyer@example.invalid', email_marketing_consent: 'yes' }));
  const body = JSON.parse(res.body);
  assert.equal(body.subscribed, true);
  assert.equal(body.code, 'SHOREWELCOME15');
  assert.equal(calls[0].token, 'test-token');
  assert.match(calls[0].body, /customerCreate/);
  assert.doesNotMatch(JSON.stringify(calls[0]), /test-token-leaked/);
});
