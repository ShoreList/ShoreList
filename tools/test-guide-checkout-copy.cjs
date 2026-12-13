const test = require('node:test');
const assert = require('node:assert/strict');
const { handler } = require('../netlify/functions/create-guide-checkout.js');

test('guide checkout identifies December without changing prices, guide IDs, tax or other checkout fields', async (t) => {
  const key = 'STRIPE_SECRET_KEY';
  const previous = process.env[key];
  process.env[key] = 'sk_test_checkout_fixture';
  t.after(() => {
    if (previous === undefined) delete process.env[key];
    else process.env[key] = previous;
  });
  const sent = [];
  t.mock.method(global, 'fetch', async (url, options) => {
    assert.equal(url, 'https://api.stripe.com/v1/checkout/sessions');
    assert.equal(options.method, 'POST');
    sent.push(new URLSearchParams(options.body));
    return { ok: true, json: async () => ({ url: 'https://checkout.example.test/session' }) };
  });
  const holiday = 'wilmington-holidays-2026';
  const beach = 'beach-day-field-guide';
  const family = 'wilmington-with-kids';
  const print = 'print-tide-chart-one-tidal-day';
  const fixtures = [
    [{product: holiday}, 1400, 98, holiday, /15-page PDF download, December 2026 edition.*December 7, 2026 through January 1, 2027/],
    [{product: beach}, 1400, 98, beach, /November 2026 edition/],
    [{bundle:[holiday, beach, family]}, 3500, 245, [holiday, beach, family].join(','), /^Wilmington Holidays 2026, The Beach Day Field Guide, Wilmington with Kids$/],
    [{product:'guide-bundle'}, 3900, 273, [beach, 'wilmington-in-three-days', family, 'winter-in-wilmington'].join(','), /November 2026 edition/],
    [{product:print}, 1200, 84, print, /Print-ready PDF poster/],
  ];
  const base = 'line_items[0][price_data]';
  for (const [request, price, tax, ids, description] of fixtures) {
    const res = await handler({httpMethod:'POST',headers:{origin:'https://shorelist.net','x-nf-client-connection-ip':'203.0.113.18'},body:JSON.stringify(request)});
    assert.equal(res.statusCode, 200);
    const payload = sent.at(-1);
    assert.match(payload.get(base+'[product_data][description]'), description);
    assert.equal(payload.get(base+'[unit_amount]'), String(price));
    assert.equal(payload.get('line_items[1][price_data][unit_amount]'), String(tax));
    assert.equal(payload.get('metadata[guideIds]'), ids);
    assert.equal(payload.get('mode'), 'payment');
    assert.equal(payload.get('line_items[0][quantity]'), '1');
    assert.equal(payload.get('cancel_url').endsWith(request.product === print ? '/prints' : '/guides'), true);
  }
  assert.equal(sent.length, fixtures.length);
});
