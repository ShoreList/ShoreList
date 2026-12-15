// Router for the app API at /api/app/v1/* (see netlify/functions/app-api.mjs for the endpoint list).
// Plain CommonJS with a store supplier passed in, so tests run it with an in-memory store and no packages.
const crypto = require('node:crypto');
const S = require('../_shared.js');
const C = require('./cities.js');
const A = require('./auth.js');
const R = require('./reviews.js');
const Q = require('./concierge.js');
const AI = require('./ai.js');
const checkout = require('../create-checkout.js');
const availability = require('../get-availability.js');

const DAY = 86400000;
const PREFIX = '/api/app/v1/';

function json(status, body, extra) {
  return new Response(JSON.stringify(body), { status, headers: Object.assign({ 'content-type': 'application/json', 'cache-control': 'no-store' }, extra || {}) });
}
function lambdaEvent(req, method, body, query) {
  const headers = {};
  for (const [k, v] of req.headers) headers[k.toLowerCase()] = v;
  return { httpMethod: method, headers, body: body == null ? '' : body, queryStringParameters: query || {} };
}
async function readBody(req) {
  const t = (await req.text()).slice(0, 10000);
  try { const v = JSON.parse(t || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; } catch (e) { return null; }
}
function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a || '')).digest();
  const hb = crypto.createHash('sha256').update(String(b || '')).digest();
  return crypto.timingSafeEqual(ha, hb);
}
async function limited(ev, key, max, windowMs) {
  const r = await S.rateLimitDurable(ev, key, max, windowMs);
  return r.ok ? null : json(429, { error: 'Too many requests. Please try again later.' }, { 'retry-after': String(r.retryAfter) });
}
function cityOr404(id) {
  if (id && !C.ID_RE.test(id)) return { err: json(400, { error: 'Unknown location.' }) };
  const city = C.getCity(id);
  return city && city.live ? { city } : { err: json(404, { error: 'That location is not open yet.' }) };
}

// A paid ShoreList booking for this place by this account makes the review a "verified visit".
async function verifyBooking(store, uid, placeId) {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return false;
  let doc;
  try { const v = await store.get('booked/' + uid, { type: 'text' }); doc = v ? JSON.parse(v) : null; } catch (e) { return false; }
  const mine = ((doc && doc.items) || []).filter((b) => b.place === placeId).slice(-3);
  for (const b of mine) {
    try {
      const r = await fetch('https://api.stripe.com/v1/checkout/sessions/' + encodeURIComponent(b.session), { headers: { Authorization: 'Bearer ' + key } });
      const s = r.ok ? await r.json() : null;
      if (s && s.payment_status === 'paid') return true;
    } catch (e) { /* treat as unverified */ }
  }
  return false;
}

async function route(req, storeFor) {
  const url = new URL(req.url);
  const path = url.pathname.startsWith(PREFIX) ? url.pathname.slice(PREFIX.length).replace(/\/+$/, '') : '';
  const parts = path.split('/').filter(Boolean);
  const q = Object.fromEntries(url.searchParams);
  const method = req.method;
  const ev = lambdaEvent(req, method, null, q);
  const ip = S.clientIp(ev);
  const store = storeFor(R.STORE);
  const now = Date.now();

  if (method === 'OPTIONS') return new Response(null, { status: 204, headers: { 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type, authorization' } });
  const slow = await limited(ev, 'app:' + ip, 300, 60 * 60000);
  if (slow) return slow;

  // ---- Public reads ----
  if (method === 'GET' && path === 'locations') return json(200, { default: C.getCity('').id, locations: C.listCities() }, { 'cache-control': 'public, max-age=300' });

  if (method === 'GET' && parts[0] === 'places' && parts.length <= 2) {
    const { city, err } = cityOr404(q.city);
    if (err) return err;
    const { list, byId } = C.getPlaces(city.id);
    const stats = await R.cityStats(store, city.id);
    if (parts.length === 2) {
      const p = byId.get(parts[1]);
      if (!p) return json(404, { error: 'Place not found.' });
      const [ranked] = R.rank([p], stats);
      return json(200, { place: ranked, reviews: await R.placeReviews(store, city.id, p.id, 20, R.hideSet(q.hide)) });
    }
    let rows = list;
    if (q.kind) rows = rows.filter((p) => p.kind === q.kind);
    if (q.category) rows = rows.filter((p) => (p.categories || []).includes(q.category));
    let out = R.rank(rows, stats);
    if (q.sort === 'name') out = out.sort((a, b) => a.name.localeCompare(b.name));
    const limit = Math.min(Math.max(parseInt(q.limit, 10) || 50, 1), 200);
    return json(200, { city: city.id, total: out.length, places: out.slice(0, limit) });
  }

  if (method === 'POST' && path === 'ask') {
    const b = await readBody(req);
    if (!b || typeof b.q !== 'string' || !b.q.trim()) return json(400, { error: 'Ask a question.' });
    const { city, err } = cityOr404(b.city);
    if (err) return err;
    const slowAsk = await limited(ev, 'app-ask:' + ip, 60, 60 * 60000);
    if (slowAsk) return slowAsk;
    const { list, byId } = C.getPlaces(city.id);
    const ratings = Object.fromEntries(R.rank(list, await R.cityStats(store, city.id)).filter((p) => p.rating.count).map((p) => [p.id, p.rating]));
    const q2 = b.q.slice(0, 300);
    // Claude answers when it is switched on and under its caps; anything else gets the free rules answer.
    const ai = await AI.answer(ev, ip, q2, city, list, byId, ratings);
    return json(200, Object.assign({ city: city.id }, ai || Q.answer(q2, list, ratings)));
  }

  if (method === 'GET' && path === 'availability') {
    const { city, err } = cityOr404(q.city);
    if (err) return err;
    if (!city.booking) return json(409, { error: 'Booking is not open in this location yet.' });
    const r = await availability.handler(lambdaEvent(req, 'GET', null, { operatorId: q.tourId, year: q.year, month: q.month }));
    return new Response(r.body, { status: r.statusCode, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  }

  if (method === 'POST' && path === 'book') {
    const b = await readBody(req);
    if (!b) return json(400, { error: 'Invalid request body' });
    const { city, err } = cityOr404(b.city);
    if (err) return err;
    if (!city.booking) return json(409, { error: 'Booking is not open in this location yet.' });
    const slowBook = await limited(ev, 'app-book:' + ip, 10, 60 * 60000);
    if (slowBook) return slowBook;
    const { list } = C.getPlaces(city.id);
    const place = list.find((p) => (p.bookable || []).some((t) => t.id === b.tourId));
    if (!place) return json(400, { error: 'That experience is not open for booking yet.' });
    const platform = ['ios', 'android', 'watchos', 'wearos', 'glasses'].includes(b.platform) ? b.platform : 'app';
    const fwd = { operatorId: b.tourId, date: b.date, timeSlot: b.timeSlot, partySize: b.partySize, guestName: b.guestName, guestEmail: b.guestEmail, guestPhone: b.guestPhone, notes: b.notes, attrib: { utm_source: 'shorelist-app', utm_medium: platform } };
    const cev = lambdaEvent(req, 'POST', JSON.stringify(fwd), {});
    cev.headers.origin = S.ORIGINS[0]; // native apps send no Origin; this only shapes create-checkout's CORS header
    const r = await checkout.handler(cev);
    let out = {};
    try { out = JSON.parse(r.body || '{}'); } catch (e) { out = {}; }
    if (r.statusCode === 200 && out.url) {
      const auth = req.headers.get('authorization');
      const session = (String(out.url).match(/\/(cs_(?:test|live)_[A-Za-z0-9]+)/) || [])[1];
      if (auth && session && A.configured()) {
        const v = await A.verify(auth);
        if (v.ok) {
          try { await S.blobUpdate(store, 'booked/' + v.user.id, (cur) => { const d = cur ? JSON.parse(cur) : { items: [] }; d.items = d.items.concat({ session, place: place.id, tour: b.tourId, at: now }).slice(-50); return JSON.stringify(d); }); } catch (e) { console.error('app-api book record:', e.message); }
        }
      }
      return json(200, { url: out.url });
    }
    return json(r.statusCode || 500, out.error ? { error: out.error } : { error: 'Checkout could not be started.' });
  }

  // ---- Signed-in writes ----
  if (method === 'POST' && parts[0] === 'reviews') {
    if (!A.configured()) return json(503, { error: 'Reviews open when app sign-in is set up.' });
    const v = await A.verify(req.headers.get('authorization'));
    if (!v.ok) return json(401, { error: 'Please sign in again.' });
    const b = await readBody(req);
    if (!b) return json(400, { error: 'Invalid request body' });
    const { city, err } = cityOr404(b.city);
    if (err) return err;
    const place = C.getPlaces(city.id).byId.get(String(b.placeId || ''));
    if (!place) return json(404, { error: 'Place not found.' });
    const blobUpdate = S.blobUpdate;

    if (parts.length === 1) {
      const slowU = await limited(ev, 'app-review-u:' + v.user.id, 5, DAY);
      if (slowU) return slowU;
      const slowI = await limited(ev, 'app-review-ip:' + ip, 20, DAY);
      if (slowI) return slowI;
      const r = await R.submit({ store, blobUpdate, city: city.id, place, user: v.user, rating: b.rating, text: b.text, now, verifyBooking: () => verifyBooking(store, v.user.id, place.id) });
      return json(r.status, r.body);
    }
    if (parts.length === 3 && parts[2] === 'report') {
      const slowR = await limited(ev, 'app-report:' + v.user.id, 20, DAY);
      if (slowR) return slowR;
      const r = await R.report({ store, blobUpdate, city: city.id, placeId: place.id, reviewId: parts[1], user: v.user, now });
      return json(r.status, r.body);
    }
  }

  // ---- The member's own account: their reviews, and delete account ----
  if (parts[0] === 'me' && ((method === 'GET' && parts.length === 1) || (method === 'POST' && parts.length === 2 && parts[1] === 'delete'))) {
    if (!A.configured()) return json(503, { error: 'Accounts open when app sign-in is set up.' });
    const v = await A.verify(req.headers.get('authorization'));
    if (!v.ok) return json(401, { error: 'Please sign in again.' });
    if (method === 'GET') {
      const slowM = await limited(ev, 'app-me:' + v.user.id, 120, DAY);
      if (slowM) return slowM;
      return json(200, { reviews: await R.mine(store, v.user.id) });
    }
    const b = await readBody(req);
    if (!b || b.confirm !== 'delete') return json(400, { error: 'Confirm to delete your account.' });
    const slowD = await limited(ev, 'app-delete:' + v.user.id, 5, DAY);
    if (slowD) return slowD;
    const r = await R.deleteAccount({ store, blobUpdate: S.blobUpdate, user: v.user, now });
    return json(r.status, r.body);
  }

  // ---- Owner moderation ----
  if (parts[0] === 'admin') {
    const pass = process.env.DASHBOARD_PASSWORD;
    const fail = S.rateLimit('app-admin-fail:' + ip, 5, 15 * 60000, { peek: true });
    if (!fail.ok) return json(429, { error: 'Too many tries. Wait a few minutes.' }, { 'retry-after': String(fail.retryAfter) });
    if (!pass || !safeEqual(req.headers.get('x-admin-key'), pass)) { S.rateRecord('app-admin-fail:' + ip, 15 * 60000); return json(401, { error: 'Not allowed.' }); }
    S.rateReset('app-admin-fail:' + ip);
    if (method === 'GET' && parts[1] === 'queue') {
      const { city, err } = cityOr404(q.city);
      if (err) return err;
      return json(200, { city: city.id, queue: await R.queue(store, city.id) });
    }
    if (method === 'POST' && parts[1] === 'moderate') {
      const b = await readBody(req);
      if (!b) return json(400, { error: 'Invalid request body' });
      const { city, err } = cityOr404(b.city);
      if (err) return err;
      const r = await R.moderate({ store, blobUpdate: S.blobUpdate, city: city.id, placeId: String(b.placeId || ''), reviewId: String(b.reviewId || ''), action: b.action, now });
      return json(r.status, r.body);
    }
  }

  return json(404, { error: 'Not found.' });
}

// storeFor(name) returns a Netlify Blobs store (or a test double with the same get/getWithMetadata/set).
async function handle(req, storeFor) {
  try {
    S.setBlobStoreFactory(storeFor);
    return await route(req, storeFor);
  } catch (err) {
    console.error('app-api error:', (err && err.name) || 'Error', (err && err.message) || String(err));
    return json(500, { error: 'Something went wrong. Please try again.' });
  }
}

module.exports = { handle, verifyBooking };
