// Classic (Lambda-style) functions: booking holds, visitor limits and goods orders need strong Blobs reads.
// Runs the real helpers against a local fake Netlify Blobs server. No network, no orders, charges or bookings.
// Usage: node --test tools/test-blobs-strong-v1.cjs
const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');

// Minimal Blobs edge: GET/PUT by path with etags and if-match / if-none-match:*.
// Netlify's cached and uncached URLs front the same data, so both fakes share one map.
// Site-wide stores live under /<siteID>/site:<store>/<key>.
let n = 0;
function fakeEdge(kv) {
  return new Promise((resolve) => {
    const seen = [];
    const srv = http.createServer((req, res) => {
      seen.push(req.method + ' ' + req.url);
      const path = req.url.split('?')[0];
      if (req.method === 'GET') {
        const v = kv.get(path);
        if (!v) { res.statusCode = 404; return res.end(); }
        res.setHeader('etag', v.etag); return res.end(v.body);
      }
      if (req.method === 'PUT') {
        let body = ''; req.on('data', (c) => { body += c; });
        req.on('end', () => {
          const cur = kv.get(path);
          const im = req.headers['if-match'], inm = req.headers['if-none-match'];
          if ((im && (!cur || cur.etag !== im)) || (inm === '*' && cur)) { res.statusCode = 412; return res.end(); }
          const etag = '"e' + (++n) + '"'; kv.set(path, { body, etag });
          res.setHeader('etag', etag); res.end();
        });
        return;
      }
      res.statusCode = 405; res.end();
    });
    srv.listen(0, '127.0.0.1', () => resolve({ srv, kv, seen, url: 'http://127.0.0.1:' + srv.address().port }));
  });
}
const lambdaEvent = (payload) => ({ blobs: Buffer.from(JSON.stringify(payload)).toString('base64'), headers: { 'x-nf-site-id': 'site', 'x-nf-deploy-id': 'deploy' } });
const stop = (e) => { e.srv.closeAllConnections(); e.srv.close(); };
const quiet = async (fn) => { const e = console.error; console.error = () => {}; try { return await fn(); } finally { console.error = e; } };
const S = require('../netlify/functions/_shared.js');

test('booking holds count through the uncached URL and stop overbooking', async () => {
  const kv = new Map(); const cached = await fakeEdge(kv), uncached = await fakeEdge(kv);
  const ev = lambdaEvent({ url: cached.url, url_uncached: uncached.url, token: 'dummy' });
  const a = await S.reserveSlot(ev, 'op-test', '2026-12-20T10:00', 4, 6, 0, new Set());
  assert.strictEqual(a.ok, true); assert.strictEqual(a.tracked, true);
  const b = await S.reserveSlot(ev, 'op-test', '2026-12-20T10:00', 3, 6, 0, new Set());
  assert.deepStrictEqual(b, { ok: false, reason: 'full', left: 2 });
  await S.releaseSlot(ev, 'op-test', '2026-12-20T10:00', a.holdId);
  const c = await S.reserveSlot(ev, 'op-test', '2026-12-20T10:00', 3, 6, 0, new Set());
  assert.strictEqual(c.ok, true); assert.strictEqual(c.tracked, true);
  assert.ok(!cached.seen.some((r) => r.startsWith('GET')), 'no cached (eventual) reads');
  assert.ok(uncached.seen.some((r) => r.startsWith('GET /site/site:shorelist-holds/')), 'reads went to the uncached URL');
  stop(cached); stop(uncached);
});

test('visitor rate limit is enforced from the shared Blobs counter', async () => {
  const kv = new Map(); const cached = await fakeEdge(kv), uncached = await fakeEdge(kv);
  const ev = lambdaEvent({ url: cached.url, url_uncached: uncached.url, token: 'dummy' });
  const key = 'test-ip-' + Date.now();
  // Another instance already used the allowance: seed the shared counter.
  const r1 = await S.rateLimitDurable(ev, key, 2, 60000);
  assert.strictEqual(r1.ok, true);
  const counterPath = [...kv.keys()].find((k) => k.startsWith('/site/site:shorelist-limits/c/'));
  assert.ok(counterPath, 'counter written to Blobs');
  kv.set(counterPath, { body: '2', etag: '"seed"' });
  const r2 = await S.rateLimitDurable(ev, key, 2, 60000);
  assert.strictEqual(r2.ok, false); assert.ok(r2.retryAfter >= 1);
  assert.ok(!cached.seen.some((r) => r.startsWith('GET')), 'no cached (eventual) reads');
  stop(cached); stop(uncached);
});

test('goods order store does strong reads with the uncached URL', async () => {
  const kv = new Map(); const cached = await fakeEdge(kv), uncached = await fakeEdge(kv);
  const ev = lambdaEvent({ url: cached.url, url_uncached: uncached.url, token: 'dummy' });
  const store = S.getBlobStore(ev, 'shorelist-goods-orders');
  await store.set('order/cs_test_fake', '{"status":"paid"}');
  assert.strictEqual(await store.get('order/cs_test_fake'), '{"status":"paid"}');
  assert.ok(uncached.seen.some((r) => r === 'GET /site/site:shorelist-goods-orders/order/cs_test_fake'));
  assert.ok(!cached.seen.some((r) => r.startsWith('GET')), 'no cached (eventual) reads');
  stop(cached); stop(uncached);
});

test('without an uncached URL nothing breaks: holds fall back to untracked as before', async () => {
  const cached = await fakeEdge(new Map());
  const ev = lambdaEvent({ url: cached.url, token: 'dummy' });
  const r = await quiet(() => S.reserveSlot(ev, 'op-test', '2026-12-21T10:00', 2, 6, 0, new Set()));
  assert.deepStrictEqual(r, { ok: true, tracked: false });
  stop(cached);
});

test('a malformed payload or a non-http uncached URL is ignored', () => {
  assert.doesNotThrow(() => S.getBlobStore({ blobs: 'not base64 json', headers: {} }, 'x'));
  const ev = lambdaEvent({ url: 'http://127.0.0.1:1', url_uncached: 'javascript:alert(1)', token: 'dummy' });
  const store = S.getBlobStore(ev, 'x');
  return assert.rejects(store.get('k'), { name: 'BlobsConsistencyError' });
});
