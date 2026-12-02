// Hourly supplier sync: runs the real handler against a local fake Netlify Blobs server. No network, no supplier calls.
// Usage: node --test tools/test-sync-supplier-orders.mjs
import test from 'node:test';
import assert from 'node:assert';
import http from 'node:http';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

function fakeBlobs(handler) {
  return new Promise((resolve) => {
    const seen = [];
    const srv = http.createServer((req, res) => { seen.push({ host: req.headers.host, url: req.url }); handler(req, res); });
    srv.listen(0, '127.0.0.1', () => resolve({ srv, seen, url: 'http://127.0.0.1:' + srv.address().port }));
  });
}
const ctx = (o) => Buffer.from(JSON.stringify(o)).toString('base64');
const quiet = async (fn) => { const o = [console.log, console.error]; console.log = console.error = () => {}; try { return await fn(); } finally { [console.log, console.error] = o; } };

test('cause: a Lambda-style context (connectLambda) cannot do strong reads', async () => {
  const { srv, url } = await fakeBlobs((req, res) => res.end('{"blobs":[],"directories":[]}'));
  const { getBlobStore } = require('../netlify/functions/_shared.js');
  const event = { blobs: ctx({ url, token: 'dummy' }), headers: { 'x-nf-site-id': 'site', 'x-nf-deploy-id': 'deploy' } };
  await assert.rejects(getBlobStore(event, 'shorelist-goods-orders').list({ prefix: 'order/' }), { name: 'BlobsConsistencyError' });
  srv.close();
});

test('fix: the 2.0 handler lists orders through the uncached URL and answers 200', async () => {
  const cached = await fakeBlobs((req, res) => { res.statusCode = 500; res.end(); });
  const uncached = await fakeBlobs((req, res) => { res.setHeader('content-type', 'application/json'); res.end('{"blobs":[],"directories":[]}'); });
  process.env.NETLIFY_BLOBS_CONTEXT = ctx({ edgeURL: cached.url, uncachedEdgeURL: uncached.url, token: 'dummy', siteID: 'site', deployID: 'deploy' });
  const { default: handler } = await import('../netlify/functions/sync-supplier-orders.mjs');
  const res = await quiet(() => handler(new Request('https://example.invalid/.netlify/functions/sync-supplier-orders', { method: 'POST' })));
  assert.strictEqual(res.status, 200);
  assert.deepStrictEqual(await res.json(), { checked: 0, emailed: 0, retried: 0, errors: 0 });
  assert.ok(uncached.seen.some((r) => r.url.includes('shorelist-goods-orders') && r.url.includes('prefix=order')), 'listing went to the uncached URL');
  assert.strictEqual(cached.seen.length, 0, 'no cached (eventual) reads');
  cached.srv.close(); uncached.srv.close();
});

test('a Blobs failure still answers 500 so the error shows in Netlify', async () => {
  const down = await fakeBlobs((req, res) => { res.statusCode = 403; res.end(); });
  process.env.NETLIFY_BLOBS_CONTEXT = ctx({ edgeURL: down.url, uncachedEdgeURL: down.url, token: 'dummy', siteID: 'site', deployID: 'deploy' });
  const { default: handler } = await import('../netlify/functions/sync-supplier-orders.mjs');
  const res = await quiet(() => handler(new Request('https://example.invalid/', { method: 'POST' })));
  assert.strictEqual(res.status, 500);
  down.srv.close();
});
