// App API: rankings and reviews for places (beaches, restaurants, stores, services, experiences).
// Honesty rules (CLAUDE.md "never invent reviews") and the FTC rule on consumer reviews (16 CFR Part 465):
// only real signed-in people write reviews; nothing is seeded; a review is never held or hidden because
// of its star rating; ShoreList's own bookable listings get no ranking boost.
// Storage: Netlify Blobs store "shorelist-app-reviews" (free on the current plan).
const crypto = require('crypto');

const STORE = 'shorelist-app-reviews';
const LIMITS = { minText: 20, maxText: 2000, perPlace: 500, reportsToHold: 3, burstNew: 5, burstWindowMs: 24 * 3600e3 };
const PRIOR = { C: 3, mean: 4.0 };
const DAY = 24 * 3600e3;

// ---------- Screening: what makes a review live, held for a person to check, or refused ----------
const CONTACT_RE = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|io|co|biz|info)\b|[\w.+-]+@[\w-]+\.[\w.]+|\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4})/i;
// Small list on purpose: slurs and obvious abuse go to a person, not an automatic ban.
const ABUSE = ['fuck', 'shit', 'cunt', 'bitch', 'asshole', 'retard', 'faggot', 'nigger', 'whore', 'slut'];
const normText = (t) => String(t).toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const textHash = (t) => crypto.createHash('sha256').update(normText(t)).digest('hex').slice(0, 24);
const cleanText = (t) => String(t == null ? '' : t).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]+/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();

function screenText(text) {
  const flags = [];
  const letters = text.replace(/[^A-Za-z]/g, '');
  if (CONTACT_RE.test(text)) flags.push('contact');
  const words = normText(text).split(' ');
  if (words.some((w) => ABUSE.includes(w))) flags.push('abuse');
  if (letters.length >= 20 && letters.replace(/[^A-Z]/g, '').length / letters.length > 0.6) flags.push('shouting');
  if (/(.)\1{6,}/.test(text)) flags.push('repeated');
  if (new Set(words).size < Math.min(5, words.length)) flags.push('low-effort');
  return flags;
}

// Weight a review counts for in rankings. Verified = paid ShoreList booking for this place.
function weightFor(r, acct, now) {
  if (r.verified) return 1;
  const ageDays = (now - (acct.first || now)) / DAY;
  return ageDays >= 7 && (acct.liveCount || 0) >= 1 ? 0.7 : 0.4;
}

// ---------- Rankings ----------
// Bayesian average: a place needs real weight before it can outrank a well-reviewed one.
function score(st, mean) { return st && st.w > 0 ? (PRIOR.C * mean + st.wr) / (PRIOR.C + st.w) : null; }
function cityMean(stats) {
  let w = 0, wr = 0;
  for (const s of Object.values(stats || {})) { w += s.w || 0; wr += s.wr || 0; }
  return w >= 10 ? wr / w : PRIOR.mean;
}
function rank(places, stats) {
  const mean = cityMean(stats);
  return places.map((p) => {
    const st = stats[p.id];
    const sc = score(st, mean);
    return { p, st, sc };
  }).sort((a, b) => (b.sc != null) - (a.sc != null) || (b.sc || 0) - (a.sc || 0) || ((b.st && b.st.n) || 0) - ((a.st && a.st.n) || 0) || a.p.name.localeCompare(b.p.name))
    .map(({ p, st, sc }) => ({ ...publicPlace(p), rating: summary(st, sc) }));
}
function summary(st, sc) {
  if (!st || !st.n) return { count: 0, average: null, score: null, verified: 0 };
  return { count: st.n, average: Math.round((st.sum / st.n) * 10) / 10, score: sc == null ? null : Math.round(sc * 100) / 100, verified: st.verified || 0 };
}
function publicPlace(p) {
  const o = { id: p.id, kind: p.kind, name: p.name, area: p.area, categories: p.categories || [] };
  if (p.blurb) o.blurb = p.blurb;
  if (p.url) o.url = p.url;
  if (p.website) o.website = p.website;
  if (p.bookable) o.bookable = p.bookable;
  return o;
}
// Stats are rebuilt from the live reviews of one place, so they can never drift from what is shown.
function placeStats(reviews, accounts, now) {
  const live = reviews.filter((r) => r.status === 'live');
  if (!live.length) return null;
  let w = 0, wr = 0, sum = 0, verified = 0;
  for (const r of live) { const k = r.weight != null ? r.weight : weightFor(r, accounts[r.user] || {}, now); w += k; wr += k * r.rating; sum += r.rating; if (r.verified) verified++; }
  return { n: live.length, sum, w: Math.round(w * 1000) / 1000, wr: Math.round(wr * 1000) / 1000, verified, last: Math.max(...live.map((r) => r.at)) };
}
function publicReview(r) {
  return { id: r.id, rating: r.rating, text: r.text, at: new Date(r.at).toISOString(), verifiedVisit: !!r.verified, edited: !!r.edited };
}

// ---------- Blob helpers (store passed in; tests use an in-memory store) ----------
async function getJSON(store, key, def) { try { const v = await store.get(key, { type: 'text' }); return v ? JSON.parse(v) : def; } catch (e) { if (e && e.message === 'unavailable') throw e; return def; } }
async function update(store, key, fn, blobUpdate) {
  let out;
  await blobUpdate(store, key, (cur) => { let v = null; try { v = cur ? JSON.parse(cur) : null; } catch (e) { v = null; } const r = fn(v); if (r === undefined) return undefined; out = r; return JSON.stringify(r); });
  return out;
}
const placeKey = (city, id) => 'place/' + city + '/' + id;
const userKey = (u) => 'user/' + u;

// ---------- Write a review ----------
// Returns { status, body }. ctx: { store, blobUpdate, city, place, user, rating, text, now, verifyBooking }.
async function submit(ctx) {
  const { store, blobUpdate, city, place, user, now } = ctx;
  const rating = Number(ctx.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { status: 400, body: { error: 'Pick a rating from 1 to 5 stars.' } };
  const text = cleanText(ctx.text);
  if (text.length < LIMITS.minText) return { status: 400, body: { error: 'Tell people a little more (at least 20 characters).' } };
  if (text.length > LIMITS.maxText) return { status: 400, body: { error: 'Please keep reviews under 2,000 characters.' } };

  const acct = (await getJSON(store, userKey(user.id), null)) || { first: now, liveCount: 0, strikes: 0 };
  if (acct.banned) return { status: 403, body: { error: 'This account can no longer post reviews.' } };
  if (Array.isArray(acct.ownPlaces) && acct.ownPlaces.includes(city + '/' + place.id)) return { status: 403, body: { error: 'Owners and staff cannot review their own business.' } };

  const verified = !!(ctx.verifyBooking && (await ctx.verifyBooking()));
  const flags = screenText(text);
  const hash = textHash(text);
  const dup = await getJSON(store, 'hash/' + city + '/' + hash, null);
  if (dup && dup.user !== user.id) return { status: 409, body: { error: 'This review matches one already posted.' } };

  let saved, held = false;
  const doc = await update(store, placeKey(city, place.id), (cur) => {
    const d = cur || { reviews: [] };
    const recentNew = d.reviews.filter((r) => r.newAcct && now - r.at < LIMITS.burstWindowMs && r.user !== user.id).length;
    const isNew = now - (acct.first || now) < DAY;
    const reasons = flags.slice();
    if (isNew && !verified && recentNew >= LIMITS.burstNew) reasons.push('burst');
    const idx = d.reviews.findIndex((r) => r.user === user.id && r.status !== 'removed');
    const base = idx >= 0 ? d.reviews[idx] : { id: 'rv_' + crypto.randomBytes(8).toString('hex'), user: user.id, created: now };
    const r = { ...base, rating, text, at: now, verified: verified || !!base.verified, newAcct: isNew, flags: reasons, status: reasons.length ? 'held' : 'live', reports: [], hash };
    if (idx >= 0) { r.edited = true; d.reviews[idx] = r; } else { if (d.reviews.length >= LIMITS.perPlace) d.reviews.shift(); d.reviews.push(r); }
    r.weight = weightFor(r, acct, now);
    held = r.status === 'held';
    saved = r;
    return d;
  }, blobUpdate);

  await update(store, 'hash/' + city + '/' + hash, () => ({ user: user.id, ref: city + '/' + place.id + '/' + saved.id }), blobUpdate);
  await update(store, userKey(user.id), (cur) => {
    const a = cur || acct;
    a.first = a.first || now;
    a.reviews = Object.assign({}, a.reviews, { [city + '/' + place.id]: saved.id });
    a.liveCount = Object.keys(a.reviews).length;
    return a;
  }, blobUpdate);
  if (held) await update(store, 'queue/' + city, (cur) => { const q = (cur || []).filter((x) => x.id !== saved.id); q.push({ id: saved.id, place: place.id, flags: saved.flags, at: now }); return q.slice(-1000); }, blobUpdate);
  await refreshStats(store, blobUpdate, city, place.id, doc, now);

  return { status: held ? 202 : 201, body: { review: publicReview(saved), status: held ? 'pending' : 'live', message: held ? 'Thanks. A person will check this review before it shows.' : 'Thanks. Your review is live.' } };
}

async function refreshStats(store, blobUpdate, city, placeId, doc, now) {
  const st = placeStats((doc && doc.reviews) || [], {}, now);
  await update(store, 'stats/' + city, (cur) => { const s = cur || {}; if (st) s[placeId] = st; else delete s[placeId]; return s; }, blobUpdate);
}

// Blocking: a reporter gets an opaque tag for the review's author and keeps it on their phone.
// Only that reporter ever sees the tag, so it links nothing for anyone else.
const TAG_RE = /^[A-Za-z0-9_-]{22}$/;
function blockTag(authorId) {
  const salt = process.env.APP_USER_SALT || 'shorelist-app-v1';
  return crypto.createHmac('sha256', salt).update('block:' + authorId).digest('base64url').slice(0, 22);
}
function hideSet(raw) {
  return new Set(String(raw || '').split(',').filter((t) => TAG_RE.test(t)).slice(0, 100));
}

// Three different people reporting a live review sends it to a person. A report never deletes by itself.
async function report(ctx) {
  const { store, blobUpdate, city, placeId, reviewId, user, now } = ctx;
  let found = false, nowHeld = false, own = false, author = null;
  const doc = await update(store, placeKey(city, placeId), (cur) => {
    if (!cur) return undefined;
    const r = cur.reviews.find((x) => x.id === reviewId && x.status !== 'removed');
    if (!r) return undefined;
    found = true;
    author = r.user;
    if (r.user === user.id) { own = true; return undefined; }
    if ((r.reports || []).includes(user.id)) return undefined;
    r.reports = (r.reports || []).concat(user.id);
    if (r.status === 'live' && r.reports.length >= LIMITS.reportsToHold) { r.status = 'held'; r.flags = (r.flags || []).concat('reported'); nowHeld = true; }
    return cur;
  }, blobUpdate);
  if (!found) return { status: 404, body: { error: 'Review not found.' } };
  if (own) return { status: 400, body: { error: 'That is your own review.' } };
  if (nowHeld) {
    await update(store, 'queue/' + city, (cur) => { const q = cur || []; q.push({ id: reviewId, place: placeId, flags: ['reported'], at: now }); return q.slice(-1000); }, blobUpdate);
    await refreshStats(store, blobUpdate, city, placeId, doc, now);
  }
  return { status: 202, body: { ok: true, block: blockTag(author) } };
}

// Owner moderation: approve or remove a held review. Never edits the words.
async function moderate(ctx) {
  const { store, blobUpdate, city, placeId, reviewId, action, now } = ctx;
  if (!['approve', 'remove'].includes(action)) return { status: 400, body: { error: 'action must be approve or remove' } };
  let found = null;
  const doc = await update(store, placeKey(city, placeId), (cur) => {
    if (!cur) return undefined;
    const r = cur.reviews.find((x) => x.id === reviewId);
    if (!r) return undefined;
    r.status = action === 'approve' ? 'live' : 'removed';
    r.moderatedAt = now;
    found = r;
    return cur;
  }, blobUpdate);
  if (!found) return { status: 404, body: { error: 'Review not found.' } };
  if (action === 'remove') await update(store, userKey(found.user), (a) => { if (!a) return undefined; a.strikes = (a.strikes || 0) + 1; if (a.strikes >= 3) a.banned = true; return a; }, blobUpdate);
  await update(store, 'queue/' + city, (cur) => (cur || []).filter((x) => x.id !== reviewId), blobUpdate);
  await refreshStats(store, blobUpdate, city, placeId, doc, now);
  return { status: 200, body: { ok: true, status: found.status } };
}

// ---------- The member's own account ----------
const splitRef = (ref) => { const i = ref.indexOf('/'); return [ref.slice(0, i), ref.slice(i + 1)]; };

// Their own reviews, live or held for a person, newest first. Used by the app's You screen and "Edit review".
async function mine(store, uid) {
  const a = await getJSON(store, userKey(uid), null);
  const out = [];
  for (const [ref, id] of Object.entries((a && a.reviews) || {})) {
    const [city, placeId] = splitRef(ref);
    const d = await getJSON(store, placeKey(city, placeId), { reviews: [] });
    const r = d.reviews.find((x) => x.id === id && x.user === uid);
    if (!r || r.status === 'removed') continue;
    out.push({ city, placeId, status: r.status === 'held' ? 'pending' : 'live', review: publicReview(r) });
  }
  return out.sort((x, y) => (x.review.at < y.review.at ? 1 : -1));
}

// Delete account (App Store rule 5.1.1(v)): every review they wrote, its duplicate-text marker, its place in the
// moderation queue, their booking links and their account record. A banned account keeps only its ban, under the
// same salted hash, so deleting cannot be used to post again. Reports they made on other people's reviews hold only
// that salted hash and stay, so a held review is not released by its reporter leaving.
async function deleteAccount(ctx) {
  const { store, blobUpdate, user, now } = ctx;
  const a = await getJSON(store, userKey(user.id), null);
  let removed = 0;
  for (const ref of Object.keys((a && a.reviews) || {})) {
    const [city, placeId] = splitRef(ref);
    let gone = [];
    const doc = await update(store, placeKey(city, placeId), (cur) => {
      if (!cur) return undefined;
      gone = cur.reviews.filter((r) => r.user === user.id);
      if (!gone.length) return undefined;
      cur.reviews = cur.reviews.filter((r) => r.user !== user.id);
      return cur;
    }, blobUpdate);
    if (!gone.length) continue;
    removed += gone.filter((r) => r.status !== 'removed').length;
    const ids = new Set(gone.map((r) => r.id));
    for (const r of gone) {
      if (!r.hash) continue;
      const k = 'hash/' + city + '/' + r.hash;
      const h = await getJSON(store, k, null);
      if (h && h.user === user.id) await store.delete(k);
    }
    await update(store, 'queue/' + city, (cur) => (cur && cur.some((x) => ids.has(x.id)) ? cur.filter((x) => !ids.has(x.id)) : undefined), blobUpdate);
    await refreshStats(store, blobUpdate, city, placeId, doc, now);
  }
  await store.delete('booked/' + user.id);
  if (a && a.banned) await update(store, userKey(user.id), () => ({ banned: true, first: a.first, deletedAt: now }), blobUpdate);
  else if (a) await store.delete(userKey(user.id));
  return { status: 200, body: { ok: true, removed, message: 'Your account and reviews are deleted.' } };
}

async function placeReviews(store, city, placeId, limit, hide) {
  const d = await getJSON(store, placeKey(city, placeId), { reviews: [] });
  const live = d.reviews.filter((r) => r.status === 'live' && !(hide && hide.size && hide.has(blockTag(r.user))));
  return live.sort((a, b) => b.at - a.at).slice(0, limit || 20).map(publicReview);
}
async function cityStats(store, city) { return getJSON(store, 'stats/' + city, {}); }
async function queue(store, city) { return getJSON(store, 'queue/' + city, []); }

module.exports = { STORE, LIMITS, screenText, weightFor, rank, summary, score, cityMean, placeStats, submit, report, moderate, placeReviews, cityStats, queue, publicPlace, textHash, mine, deleteAccount, blockTag, hideSet };
