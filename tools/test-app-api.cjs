// App API (/api/app/v1/*): locations, places, concierge, reviews with fake-review protection, booking delegation.
// Runs the real router against an in-memory Blobs store, fake Apple/Google signing keys and a mocked Stripe. No network.
// Usage: node --test tools/test-app-api.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

process.env.APP_GOOGLE_AUDIENCES = 'test-client';
process.env.APP_USER_SALT = 'test-salt';
process.env.DASHBOARD_PASSWORD = 'owner-pass';
process.env.STRIPE_SECRET_KEY = 'sk_test_fake';
delete process.env.URL;
delete process.env.ANTHROPIC_API_KEY;
delete process.env.APP_AI_OFF;

const S = require('../netlify/functions/_shared.js');
const A = require('../netlify/functions/_app/auth.js');
const R = require('../netlify/functions/_app/reviews.js');
const C = require('../netlify/functions/_app/cities.js');
const Q = require('../netlify/functions/_app/concierge.js');
const router = require('../netlify/functions/_app/router.js');
const AI = require('../netlify/functions/_app/ai.js');

// ---------- in-memory Blobs with etags ----------
function memStores() {
  const stores = new Map();
  return (name) => {
    if (!stores.has(name)) {
      const m = new Map(); let n = 0;
      stores.set(name, {
        _m: m,
        async get(k) { return m.has(k) ? m.get(k).v : null; },
        async getWithMetadata(k) { return m.has(k) ? { data: m.get(k).v, etag: m.get(k).e } : null; },
        async set(k, v, o) {
          const cur = m.get(k);
          if (o && o.onlyIfNew && cur) return { modified: false };
          if (o && o.onlyIfMatch && (!cur || cur.e !== o.onlyIfMatch)) return { modified: false };
          m.set(k, { v: String(v), e: 'e' + (++n) }); return { modified: true };
        },
        async delete(k) { m.delete(k); },
      });
    }
    return stores.get(name);
  };
}

// ---------- fake Google signing key ----------
const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = Object.assign(publicKey.export({ format: 'jwk' }), { kid: 'k1', alg: 'RS256', use: 'sig' });
A.setFetchJwksForTests(async () => ({ keys: [jwk] }));
function token(sub, extra) {
  const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const h = b({ alg: 'RS256', kid: 'k1', typ: 'JWT' });
  const p = b(Object.assign({ iss: 'https://accounts.google.com', aud: 'test-client', sub, iat: now, exp: now + 3600, email_verified: true }, extra || {}));
  const s = crypto.sign('RSA-SHA256', Buffer.from(h + '.' + p), privateKey).toString('base64url');
  return 'Bearer ' + h + '.' + p + '.' + s;
}

// ---------- mocked Stripe ----------
const stripeCalls = [];
const aiCalls = [];
let aiReply = async () => { throw new Error('no AI reply set'); };
const aiJson = (obj, stop) => async () => ({ ok: true, status: 200, json: async () => ({ stop_reason: stop || 'end_turn', content: [{ type: 'text', text: JSON.stringify(obj) }] }) });
let paid = new Set();
global.fetch = async (url, opts) => {
  url = String(url);
  if (url === 'https://api.anthropic.com/v1/messages') { aiCalls.push(JSON.parse(opts.body)); return aiReply(opts); }
  stripeCalls.push({ url, method: (opts && opts.method) || 'GET' });
  const ok = (j) => ({ ok: true, status: 200, json: async () => j });
  if (url.startsWith('https://api.stripe.com/v1/checkout/sessions?')) return ok({ data: [], has_more: false });
  if (url === 'https://api.stripe.com/v1/checkout/sessions') return ok({ id: 'cs_test_abc123', url: 'https://checkout.stripe.com/c/pay/cs_test_abc123#frag' });
  const m = url.match(/checkout\/sessions\/(cs_test_[A-Za-z0-9]+)$/);
  if (m) return ok({ id: m[1], payment_status: paid.has(m[1]) ? 'paid' : 'unpaid' });
  throw new Error('unexpected fetch ' + url);
};

let storeFor = memStores();
let ipN = 0;
async function call(method, path, body, headers) {
  const h = Object.assign({ 'content-type': 'application/json', 'x-nf-client-connection-ip': '10.0.0.' + (++ipN % 250) }, headers || {});
  const req = new Request('https://shorelist.net/api/app/v1/' + path, { method, headers: h, body: body == null ? undefined : JSON.stringify(body) });
  const res = await router.handle(req, storeFor);
  return { status: res.status, body: await res.json() };
}
const quiet = async (fn) => { const o = console.error; console.error = () => {}; try { return await fn(); } finally { console.error = o; } };
const GOOD = 'The guides knew every street and the stories were wonderful for our whole family.';

test('locations lists Wilmington as the live default', async () => {
  const r = await call('GET', 'locations');
  assert.equal(r.status, 200);
  assert.equal(r.body.default, 'wilmington-nc');
  assert.equal(r.body.locations[0].booking, true);
  assert.equal((await call('GET', 'places?city=atlantis')).status, 404);
  assert.equal((await call('GET', 'places?city=../etc')).status, 400);
});

test('places come only from data ShoreList already publishes, with no invented ratings', async () => {
  const r = await call('GET', 'places?limit=200');
  assert.equal(r.status, 200);
  assert.ok(r.body.total >= 100);
  assert.ok(r.body.places.every((p) => p.rating.count === 0 && p.rating.average === null));
  assert.equal(r.body.places.filter((p) => p.kind === 'restaurant').length, 0, 'no restaurant data source yet, so none listed');
  const beaches = await call('GET', 'places?kind=beach');
  assert.deepEqual(beaches.body.places.map((p) => p.id).sort(), ['carolina-beach', 'kure-beach', 'wrightsville-beach']);
  const wwt = await call('GET', 'places/wilmington-walking-tours');
  assert.equal(wwt.status, 200);
  assert.ok(wwt.body.place.bookable.some((t) => t.id === 'wwt-original'));
  assert.deepEqual(wwt.body.reviews, []);
});

test('concierge answers from listings, says it is not AI, and admits gaps', async () => {
  const k = await call('POST', 'ask', { q: 'kayak tours in wrightsville' });
  assert.equal(k.status, 200);
  assert.equal(k.body.mode, 'rules');
  assert.match(k.body.label, /Not AI/);
  assert.ok(k.body.items.length > 0 && /kayak/i.test(k.body.items[0].name));
  const food = await call('POST', 'ask', { q: 'best seafood dinner downtown' });
  assert.equal(food.body.items.length, 0);
  assert.match(food.body.text, /does not list restaurants/);
  const walk = Q.answer('speakeasy walking tour', C.getPlaces('wilmington-nc').list, {});
  assert.equal(walk.items[0].id, 'wilmington-walking-tours');
  assert.equal(walk.items[0].bookable, true);
  assert.equal((await call('POST', 'ask', {})).status, 400);
});

test('screening flags links, phone numbers, shouting and abuse', () => {
  assert.deepEqual(R.screenText(GOOD), []);
  assert.ok(R.screenText('Great tour, book direct at www.example.com for less').includes('contact'));
  assert.ok(R.screenText('Call 910-555-0100 for the real deal on tours here').includes('contact'));
  assert.ok(R.screenText('THIS WAS THE WORST TOUR I HAVE EVER BEEN ON EVER').includes('shouting'));
});

test('reviews need sign-in, then go live, edit in place, and update the ranking', async () => {
  storeFor = memStores();
  assert.equal((await call('POST', 'reviews', { placeId: 'kure-beach', rating: 5, text: GOOD })).status, 401);
  const bad = await call('POST', 'reviews', { placeId: 'kure-beach', rating: 5, text: GOOD }, { authorization: token('alice', { aud: 'someone-else' }) });
  assert.equal(bad.status, 401, 'token for another app is refused');
  const r1 = await call('POST', 'reviews', { placeId: 'kure-beach', rating: 5, text: GOOD }, { authorization: token('alice') });
  assert.equal(r1.status, 201);
  assert.equal(r1.body.status, 'live');
  assert.equal(r1.body.review.verifiedVisit, false);
  const r2 = await call('POST', 'reviews', { placeId: 'kure-beach', rating: 4, text: GOOD + ' Parking was tight.' }, { authorization: token('alice') });
  assert.equal(r2.status, 201);
  assert.equal(r2.body.review.edited, true);
  const one = await call('GET', 'places/kure-beach');
  assert.equal(one.body.reviews.length, 1, 'one review per person per place');
  assert.equal(one.body.place.rating.count, 1);
  assert.equal(one.body.place.rating.average, 4);
  const top = await call('GET', 'places?kind=beach');
  assert.equal(top.body.places[0].id, 'kure-beach', 'the rated beach ranks first');
  assert.equal((await call('POST', 'reviews', { placeId: 'kure-beach', rating: 6, text: GOOD }, { authorization: token('bob') })).status, 400);
  assert.equal((await call('POST', 'reviews', { placeId: 'kure-beach', rating: 5, text: 'great' }, { authorization: token('bob') })).status, 400);
  assert.equal((await call('POST', 'reviews', { placeId: 'nowhere', rating: 5, text: GOOD }, { authorization: token('bob') })).status, 404);
});

test('copied text, contact info and bursts of new accounts are held for a person', async () => {
  storeFor = memStores();
  await call('POST', 'reviews', { placeId: 'carolina-beach', rating: 5, text: GOOD }, { authorization: token('a1') });
  const dup = await call('POST', 'reviews', { placeId: 'carolina-beach', rating: 5, text: GOOD }, { authorization: token('a2') });
  assert.equal(dup.status, 409, 'the same words from another account are refused');
  const spam = await call('POST', 'reviews', { placeId: 'carolina-beach', rating: 5, text: 'Loved it, message me at deals@example.com for a discount' }, { authorization: token('a3') });
  assert.equal(spam.status, 202);
  assert.equal(spam.body.status, 'pending');
  for (let i = 0; i < 5; i++) await call('POST', 'reviews', { placeId: 'wrightsville-beach', rating: 5, text: GOOD + ' Visit number ' + i + ' was lovely.' }, { authorization: token('burst' + i) });
  const sixth = await call('POST', 'reviews', { placeId: 'wrightsville-beach', rating: 5, text: GOOD + ' Sixth new account in a day.' }, { authorization: token('burst5') });
  assert.equal(sixth.status, 202, 'a sixth brand-new account in 24 hours waits for a person');
  const st = await call('GET', 'places/carolina-beach');
  assert.equal(st.body.place.rating.count, 1, 'held reviews do not count');
});

test('three reports hold a review; moderation approves or removes; three removals ban', async () => {
  storeFor = memStores();
  const r = await call('POST', 'reviews', { placeId: 'kure-beach', rating: 1, text: GOOD + ' But the pier was closed.' }, { authorization: token('target') });
  const id = r.body.review.id;
  for (const who of ['r1', 'r2', 'r2', 'r3']) await call('POST', 'reviews/' + id + '/report', { placeId: 'kure-beach' }, { authorization: token(who) });
  assert.equal((await call('GET', 'places/kure-beach')).body.reviews.length, 0, 'held after three different reporters');
  assert.equal((await call('GET', 'admin/queue')).status, 401);
  const q = await call('GET', 'admin/queue', null, { 'x-admin-key': 'owner-pass' });
  assert.equal(q.status, 200);
  assert.equal(q.body.queue[0].id, id);
  const ok = await call('POST', 'admin/moderate', { placeId: 'kure-beach', reviewId: id, action: 'approve' }, { 'x-admin-key': 'owner-pass' });
  assert.equal(ok.body.status, 'live');
  assert.equal((await call('GET', 'places/kure-beach')).body.reviews.length, 1);
  const places = ['kure-beach', 'carolina-beach', 'wrightsville-beach'];
  for (let i = 0; i < 3; i++) {
    const w = await call('POST', 'reviews', { placeId: places[i], rating: 1, text: 'Trolling review number ' + i + ' with enough words to pass.' }, { authorization: token('troll') });
    await call('POST', 'admin/moderate', { placeId: places[i], reviewId: w.body.review.id, action: 'remove' }, { 'x-admin-key': 'owner-pass' });
  }
  const banned = await call('POST', 'reviews', { placeId: 'kure-beach', rating: 1, text: 'Back again with another review here.' }, { authorization: token('troll') });
  assert.equal(banned.status, 403);
});

test('booking goes through the existing checkout and a paid visit marks the review verified', async () => {
  storeFor = memStores();
  const tour = S.getTour('wwt-original');
  let date = '', slot = '';
  for (let i = 1; i < 120 && !date; i++) {
    const d = S.addDays(S.todayNY(), i);
    const s = (S.slotsFor(tour, d) || [])[0];
    if (s && !S.checkDateSlot(tour, d, s)) { date = d; slot = s; }
  }
  assert.ok(date, 'found a bookable date');
  const before = stripeCalls.length;
  const b = await call('POST', 'book', { tourId: 'wwt-original', date, timeSlot: slot, partySize: 2, guestName: 'Test Guest', guestEmail: 'guest@example.com', platform: 'ios' }, { authorization: token('booker') });
  assert.equal(b.status, 200);
  assert.match(b.body.url, /^https:\/\/checkout\.stripe\.com\//);
  assert.ok(stripeCalls.slice(before).some((c) => c.method === 'POST' && c.url.endsWith('/checkout/sessions')));
  const unknown = await call('POST', 'book', { tourId: 'made-up', date, timeSlot: slot, partySize: 2, guestName: 'X', guestEmail: 'x@example.com' });
  assert.equal(unknown.status, 400);
  const notPaid = await call('POST', 'reviews', { placeId: 'wilmington-walking-tours', rating: 5, text: GOOD }, { authorization: token('booker') });
  assert.equal(notPaid.body.review.verifiedVisit, false, 'an unpaid checkout is not a visit');
  paid.add('cs_test_abc123');
  const after = await call('POST', 'reviews', { placeId: 'wilmington-walking-tours', rating: 5, text: GOOD + ' Worth every penny.' }, { authorization: token('booker') });
  assert.equal(after.body.review.verifiedVisit, true);
});

test('a reporter can hide every review by that author, and only on their own phone', async () => {
  storeFor = memStores();
  const a = await call('POST', 'reviews', { placeId: 'kure-beach', rating: 1, text: 'Rude staff and a rude experience overall, would not go back.' }, { authorization: token('rude') });
  await call('POST', 'reviews', { placeId: 'carolina-beach', rating: 2, text: 'Crowded and loud all afternoon, not what we hoped for.' }, { authorization: token('rude') });
  await call('POST', 'reviews', { placeId: 'kure-beach', rating: 5, text: GOOD }, { authorization: token('kind') });
  const own = await call('POST', 'reviews/' + a.body.review.id + '/report', { placeId: 'kure-beach' }, { authorization: token('rude') });
  assert.equal(own.status, 400, 'no reporting your own review');
  const rep = await call('POST', 'reviews/' + a.body.review.id + '/report', { placeId: 'kure-beach' }, { authorization: token('blocker') });
  assert.equal(rep.status, 202);
  assert.match(rep.body.block, /^[A-Za-z0-9_-]{22}$/);
  const again = await call('POST', 'reviews/' + a.body.review.id + '/report', { placeId: 'kure-beach' }, { authorization: token('blocker') });
  assert.equal(again.body.block, rep.body.block, 'a repeat report gets the same tag and counts once');
  const hidden = await call('GET', 'places/kure-beach?hide=' + rep.body.block);
  assert.equal(hidden.body.reviews.length, 1);
  assert.equal(hidden.body.reviews[0].rating, 5, 'the other person still shows');
  assert.equal((await call('GET', 'places/carolina-beach?hide=' + rep.body.block)).body.reviews.length, 0, 'their reviews elsewhere hide too');
  assert.equal((await call('GET', 'places/kure-beach')).body.reviews.length, 2, 'everyone else still sees both');
  assert.equal((await call('GET', 'places/kure-beach?hide=not-a-tag,' + 'x'.repeat(40))).body.reviews.length, 2, 'junk tags are ignored');
  assert.ok(!JSON.stringify(hidden.body).includes(rep.body.block), 'reviews never carry the tag');
});

test('members see their own reviews and can delete their account and everything tied to it', async () => {
  storeFor = memStores();
  const admin = { 'x-admin-key': 'owner-pass' };
  assert.equal((await call('GET', 'me')).status, 401, 'needs sign-in');
  const live = await call('POST', 'reviews', { placeId: 'kure-beach', rating: 5, text: GOOD }, { authorization: token('alice') });
  const held = await call('POST', 'reviews', { placeId: 'carolina-beach', rating: 4, text: 'Great sunsets, see more at www.example.com for photos.' }, { authorization: token('alice') });
  assert.equal(held.status, 202);
  await call('POST', 'reviews', { placeId: 'kure-beach', rating: 3, text: GOOD + ' Bob liked the pier best.' }, { authorization: token('bob') });
  await storeFor(R.STORE).set('booked/' + A.userId('google', 'alice'), JSON.stringify({ items: [{ session: 'cs_test_x', place: 'wilmington-walking-tours' }] }));

  const me = await call('GET', 'me', null, { authorization: token('alice') });
  assert.equal(me.status, 200);
  assert.deepEqual(me.body.reviews.map((r) => [r.placeId, r.status]).sort(), [['carolina-beach', 'pending'], ['kure-beach', 'live']]);
  assert.equal(me.body.reviews.find((r) => r.placeId === 'kure-beach').review.id, live.body.review.id);
  assert.ok(!JSON.stringify(me.body).includes('alice'), 'no account id comes back');
  assert.equal((await call('GET', 'me', null, { authorization: token('nobody') })).body.reviews.length, 0);

  assert.equal((await call('POST', 'me/delete', {}, { authorization: token('alice') })).status, 400, 'needs the confirm word');
  assert.equal((await call('POST', 'me/delete', { confirm: 'delete' })).status, 401);
  const del = await call('POST', 'me/delete', { confirm: 'delete' }, { authorization: token('alice') });
  assert.equal(del.status, 200);
  assert.equal(del.body.removed, 2);
  const kure = await call('GET', 'places/kure-beach');
  assert.equal(kure.body.reviews.length, 1, "other people's reviews stay");
  assert.equal(kure.body.place.rating.count, 1, 'ranking recounted');
  assert.equal(kure.body.place.rating.average, 3);
  assert.equal((await call('GET', 'admin/queue', null, admin)).body.queue.length, 0, 'their held review leaves the queue');
  assert.equal((await call('GET', 'me', null, { authorization: token('alice') })).body.reviews.length, 0);
  const keys = [...storeFor(R.STORE)._m.keys()].filter((k) => k.startsWith('user/') || k.startsWith('booked/') || k.startsWith('hash/'));
  assert.ok(!keys.some((k) => k.includes(A.userId('google', 'alice'))), 'account record and booking links are gone');
  const again = await call('POST', 'reviews', { placeId: 'kure-beach', rating: 5, text: GOOD }, { authorization: token('carol') });
  assert.equal(again.status, 201, 'their words no longer block anyone');

  const places = ['kure-beach', 'carolina-beach', 'wrightsville-beach'];
  for (let i = 0; i < 3; i++) {
    const w = await call('POST', 'reviews', { placeId: places[i], rating: 1, text: 'Trolling review number ' + i + ' with enough words to pass.' }, { authorization: token('leaver') });
    await call('POST', 'admin/moderate', { placeId: places[i], reviewId: w.body.review.id, action: 'remove' }, admin);
  }
  assert.equal((await call('POST', 'me/delete', { confirm: 'delete' }, { authorization: token('leaver') })).status, 200);
  const back = await call('POST', 'reviews', { placeId: 'kure-beach', rating: 1, text: 'Back again after deleting my account.' }, { authorization: token('leaver') });
  assert.equal(back.status, 403, 'a ban outlives a deleted account');
});

test('a store failure answers 500 without leaking details', async () => {
  const broken = () => ({ get: async () => { throw new Error('unavailable'); }, getWithMetadata: async () => { throw new Error('unavailable'); }, set: async () => { throw new Error('unavailable'); } });
  const req = new Request('https://shorelist.net/api/app/v1/places', { headers: { 'x-nf-client-connection-ip': '10.9.9.9' } });
  const res = await quiet(() => router.handle(req, broken));
  assert.equal(res.status, 500);
  assert.deepEqual(await res.json(), { error: 'Something went wrong. Please try again.' });
});

// ---------- paid AI concierge (RJ, Dec 15: "Use paid AI") ----------
async function withAi(env, fn) {
  const keep = {};
  for (const k of Object.keys(env)) { keep[k] = process.env[k]; if (env[k] == null) delete process.env[k]; else process.env[k] = env[k]; }
  storeFor = memStores(); aiCalls.length = 0;
  try { return await fn(); } finally { for (const k of Object.keys(keep)) { if (keep[k] == null) delete process.env[k]; else process.env[k] = keep[k]; } }
}

test('with a key, Claude answers, says it is AI by Claude, and can only name real ShoreList places', async () => {
  await withAi({ ANTHROPIC_API_KEY: 'sk-ant-test' }, async () => {
    aiReply = aiJson({ text: 'For history, take the Wilmington Walking Tours candlelight walk.', place_ids: ['wilmington-walking-tours', 'made-up-bistro', 'wilmington-walking-tours'] });
    const r = await call('POST', 'ask', { q: 'something historic tonight?' });
    assert.equal(r.status, 200);
    assert.equal(r.body.mode, 'ai');
    assert.match(r.body.label, /AI answer by Claude \(Anthropic\)/);
    assert.match(r.body.label, /sent to Anthropic/);
    assert.deepEqual(r.body.items.map((i) => i.id), ['wilmington-walking-tours']);
    assert.equal(r.body.items[0].bookable, true);
    const sent = aiCalls[0];
    assert.equal(sent.model, 'claude-haiku-5-5');
    assert.equal(sent.output_config.format.type, 'json_schema');
    assert.match(sent.system[0].text, /wilmington-walking-tours \| Wilmington Walking Tours/);
    assert.equal(sent.system[0].cache_control.type, 'ephemeral');
  });
});

test('an invented price, a link, a refusal, an error or bad JSON all fall back to the free rules answer', async () => {
  await withAi({ ANTHROPIC_API_KEY: 'sk-ant-test' }, async () => {
    const cases = [
      aiJson({ text: 'The walking tour is $45 a person.', place_ids: [] }),
      aiJson({ text: 'See wilmingtonwalkingtours.com for times.', place_ids: [] }),
      aiJson({ text: 'Opens at 9 pm.', place_ids: [] }),
      aiJson({ text: 'No.', place_ids: [] }, 'refusal'),
      async () => ({ ok: false, status: 529, json: async () => ({}) }),
      async () => ({ ok: true, status: 200, json: async () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'not json' }] }) }),
      async () => { throw new Error('network'); },
    ];
    for (const c of cases) {
      aiReply = c;
      const r = await quiet(() => call('POST', 'ask', { q: 'walking tours' }));
      assert.equal(r.status, 200);
      assert.equal(r.body.mode, 'rules');
      assert.equal(r.body.label, 'Matched from ShoreList listings. Not AI.');
    }
    assert.equal(aiCalls.length, cases.length);
  });
});

test('kill switch, day cap, per-device cap and a missing counter store all stop spending', async () => {
  aiReply = aiJson({ text: 'Try the beach.', place_ids: ['wrightsville-beach'] });
  await withAi({ ANTHROPIC_API_KEY: 'sk-ant-test', APP_AI_OFF: '1' }, async () => {
    assert.equal((await call('POST', 'ask', { q: 'beach' })).body.mode, 'rules');
    assert.equal(aiCalls.length, 0);
  });
  await withAi({ ANTHROPIC_API_KEY: 'sk-ant-test', APP_AI_DAILY_CAP: '2' }, async () => {
    const modes = [];
    for (let i = 0; i < 4; i++) modes.push((await call('POST', 'ask', { q: 'beach' })).body.mode);
    assert.deepEqual(modes, ['ai', 'ai', 'rules', 'rules']);
    assert.equal(aiCalls.length, 2);
  });
  await withAi({ ANTHROPIC_API_KEY: 'sk-ant-test', APP_AI_PER_DEVICE_DAY: '1' }, async () => {
    const h = { 'x-nf-client-connection-ip': '10.9.9.9' };
    assert.equal((await call('POST', 'ask', { q: 'beach' }, h)).body.mode, 'ai');
    assert.equal((await call('POST', 'ask', { q: 'beach' }, h)).body.mode, 'rules');
  });
  await withAi({ ANTHROPIC_API_KEY: 'sk-ant-test' }, async () => {
    const base = storeFor;
    storeFor = (name) => (name === 'shorelist-limits' ? null : base(name));
    assert.equal((await quiet(() => call('POST', 'ask', { q: 'beach' }))).body.mode, 'rules');
    assert.equal(aiCalls.length, 0);
  });
});

test('the reply check keeps prices and times that ShoreList lists and strips formatting', () => {
  assert.equal(AI.check('**Sunset** is lovely \u2014 go.', 'x'), 'Sunset is lovely, go.');
  assert.equal(AI.check('It is $25.', 'tour $25 per person'), 'It is $25.');
  assert.equal(AI.check('Starts at 6 pm.', 'candlelight 6 PM'), 'Starts at 6 pm.');
  assert.equal(AI.check('Starts at 6 pm.', 'candlelight 6:00 PM'), 'Starts at 6 pm.');
  assert.equal(AI.check('Starts at 7 pm.', 'candlelight 6 PM'), '');
  // The 9 in 12:19 PM is not 9 pm. This is the minute the check job failed on.
  assert.equal(AI.check('Opens at 9 pm.', 'Now Friday, December 18, 2026 at 12:19 PM'), '');
  assert.equal(AI.check('Opens at 9 pm.', 'Now Friday, December 18, 2026 at 9:19 PM'), '');
  assert.equal(AI.check('It is 12:19 pm.', 'Now Friday, December 18, 2026 at 12:19 PM'), 'It is 12:19 pm.');
});
