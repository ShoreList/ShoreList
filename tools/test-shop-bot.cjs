const assert = require('node:assert/strict');
const { test } = require('node:test');
const { handler } = require('../netlify/functions/shop-bot.js');

test('Tidebot endpoint is rules-only: no network call, pages keep their instant picks', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => assert.fail('unexpected network request'));
  const res = await handler({ httpMethod: 'POST', headers: { origin: 'https://shorelist.net' }, body: JSON.stringify({ q: 'coastal gift', ids: ['cap'] }) });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(JSON.parse(res.body), { ok: false, reason: 'off' });
  assert.equal((await handler({ httpMethod: 'POST', headers: { origin: 'https://example.com' }, body: '{}' })).statusCode, 403);
  assert.equal(fetch.mock.callCount(), 0);
});
