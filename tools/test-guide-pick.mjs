// Any-3 guide pack: the server picks the $35 price and the three files.
// Run: node tools/test-guide-pick.mjs   (fetch is mocked; nothing leaves the machine)
import assert from 'node:assert';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
process.env.STRIPE_SECRET_KEY = 'sk_test_dummy';
delete process.env.URL;
const S = require('../netlify/functions/_shared.js');
const tests = [];
const t = (name, fn) => tests.push([name, fn]);
let calls = [];
let session = null;
global.fetch = async (url, o = {}) => {
  calls.push({ url: String(url), o });
  if (String(url).includes('/checkout/sessions/') && (!o.method || o.method === 'GET')) {
    return { ok: true, status: 200, json: async () => session };
  }
  if (String(url) === 'https://api.stripe.com/v1/checkout/sessions') {
    return { ok: true, status: 200, json: async () => ({ url: 'https://checkout.stripe.com/c/pay/cs_test_pick3bundle01' }) };
  }
  return { ok: true, status: 200, json: async () => ({}) };
};
const SITE = 'https://shorelist.net';
const post = (data, ip) => ({ httpMethod: 'POST', headers: { origin: SITE, 'x-nf-client-connection-ip': ip || ('203.0.113.' + Math.floor(Math.random() * 200)) }, body: JSON.stringify(data) });
const fresh = (f) => { for (const k of Object.keys(require.cache)) if (k.includes('/netlify/functions/')) delete require.cache[k]; return require('../netlify/functions/' + f).handler; };
const stripeBody = () => new URLSearchParams(calls.find((c) => c.o && c.o.method === 'POST' && c.url === 'https://api.stripe.com/v1/checkout/sessions').o.body);
const THREE = ['beach-day-field-guide', 'wilmington-with-kids', 'on-the-water-wilmington'];

t('3 valid guide ids: checkout URL, server price 3500, three ids stored', async () => {
  calls = [];
  const r = await fresh('create-guide-checkout.js')(post({ bundle: THREE, price: 1, cents: 100, amount: 1400 }));
  assert.strictEqual(r.statusCode, 200);
  const body = JSON.parse(r.body);
  assert.strictEqual(body.url, 'https://checkout.stripe.com/c/pay/cs_test_pick3bundle01');
  const p = stripeBody();
  assert.strictEqual(p.get('line_items[0][price_data][unit_amount]'), '3500');
  assert.strictEqual(p.get('line_items[0][price_data][product_data][name]'), 'Any 3 ShoreList guides');
  assert.strictEqual(p.get('metadata[guideIds]'), THREE.join(','));
  assert.strictEqual(p.get('metadata[product]'), 'guide-pick-3');
  assert.strictEqual(p.get('line_items[1][price_data][unit_amount]'), '245');
});

t('2 ids, 4 ids, duplicates and unknown ids are rejected', async () => {
  const cases = [
    THREE.slice(0, 2),
    THREE.concat('winter-in-wilmington'),
    ['beach-day-field-guide', 'beach-day-field-guide', 'wilmington-with-kids'],
    ['beach-day-field-guide', 'wilmington-with-kids', 'not-a-guide'],
    ['beach-day-field-guide', 'wilmington-with-kids', 'print-old-baldy-lighthouse-silhouette'],
    'beach-day-field-guide',
  ];
  for (const bundle of cases) {
    calls = [];
    const r = await fresh('create-guide-checkout.js')(post({ bundle, price: 3500 }));
    assert.strictEqual(r.statusCode, 400, JSON.stringify(bundle));
    assert(!calls.some((c) => c.url === 'https://api.stripe.com/v1/checkout/sessions'));
  }
});

t('a single guide is still $14 when no bundle is sent', async () => {
  calls = [];
  const r = await fresh('create-guide-checkout.js')(post({ product: 'beach-day-field-guide', bundlePrice: 3500 }));
  assert.strictEqual(r.statusCode, 200);
  assert.strictEqual(stripeBody().get('line_items[0][price_data][unit_amount]'), '1400');
  assert.strictEqual(stripeBody().get('metadata[guideIds]'), 'beach-day-field-guide');
});

t('a paid 3-pack session delivers all 3 PDFs and refuses a fourth', async () => {
  session = { payment_status: 'paid', amount_total: 3745, metadata: { kind: 'guide', product: 'guide-pick-3', guideIds: THREE.join(',') } };
  const sid = 'cs_test_pick3bundle01';
  const get = fresh('get-guide-session.js');
  const listed = await get({ httpMethod: 'GET', headers: { origin: SITE, 'x-nf-client-connection-ip': '203.0.113.50' }, queryStringParameters: { session_id: sid } });
  assert.strictEqual(listed.statusCode, 200);
  const guides = JSON.parse(listed.body).guides.map((g) => g.id);
  assert.deepStrictEqual(guides, THREE);
  const dl = fresh('guide-download.js');
  for (const id of THREE) {
    const r = await dl({ httpMethod: 'GET', headers: { origin: SITE, 'x-nf-client-connection-ip': '203.0.113.51' }, queryStringParameters: { session_id: sid, file: id } });
    assert.strictEqual(r.statusCode, 200, id);
    assert.strictEqual(r.headers['Content-Type'], 'application/pdf');
    assert(r.body && r.body.length > 100, id);
  }
  const no = await dl({ httpMethod: 'GET', headers: { origin: SITE, 'x-nf-client-connection-ip': '203.0.113.52' }, queryStringParameters: { session_id: sid, file: 'winter-in-wilmington' } });
  assert.strictEqual(no.statusCode, 404);
});

let failed = 0;
for (const [name, fn] of tests) {
  try { await fn(); console.log('ok', name); }
  catch (e) { failed++; console.error('FAIL', name, e); }
}
if (failed) process.exit(1);
console.log(tests.length + ' passed');
