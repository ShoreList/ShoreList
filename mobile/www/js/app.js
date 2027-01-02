import { answer, serverAnswer } from './ask.js';
import { LIST_SEGMENTS, EXPLORE_SEGMENTS, ranked, groupedForDo, bookable, matchPlaces, ratingText, categoryLabel, count } from './places.js';
import { toursById, dateStrip, firstOpenDate, openSlots, longDate, money, moneyExact, meetLine, mapsUrl, checkDetails, MAX_PARTY, sessionFromUrl, upsertTrip, tidyTrips, upcomingTrips, meetingNote, calendarEvent, webLink } from './booking.js';
import { canSignIn, signIn } from './auth.js';

const SITE = 'https://shorelist.net';
const FEED = `${SITE}/.netlify/functions/app-today`;
const API = `${SITE}/api/app/v1`;
const cap = window.Capacitor;
const native = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
// Native plugins on device; every call site has a web fallback.
const P = {};
if (native && cap.registerPlugin) {
  for (const n of ['Preferences', 'Browser', 'Haptics', 'App', 'SpeechRecognition', 'WidgetBridge', 'ShoreNav', 'ShoreCalendar']) P[n] = cap.registerPlugin(n);
}
const $ = (s) => document.querySelector(s);

// ---------- storage (Preferences on device, localStorage on the web) ----------
const store = {
  async get(k) {
    if (P.Preferences) return (await P.Preferences.get({ key: k })).value;
    return localStorage.getItem(k);
  },
  async set(k, v) {
    if (P.Preferences) return P.Preferences.set({ key: k, value: v });
    localStorage.setItem(k, v);
  },
};

const state = { market: 'wilmington-nc', town: '', feed: null, index: null, places: [], saved: [], exploreSeg: 'do', listSeg: 'beaches', tripsSeg: 'upcoming', tours: new Map(), mine: {}, guest: {}, trips: [], blocked: [], ai: '' };
const platform = cap && cap.getPlatform ? cap.getPlatform() : 'web';

function open(url) {
  const abs = url.startsWith('http') ? url : SITE + url;
  if (P.Browser) return P.Browser.open({ url: abs, presentationStyle: 'popover' });
  window.open(abs, '_blank', 'noopener');
}
function tap() { if (P.Haptics) P.Haptics.impact({ style: 'LIGHT' }).catch(() => {}); }
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

// ---------- data ----------
async function getJSON(url, fallback) {
  try {
    const r = await fetch(url, { headers: { accept: 'application/json' } });
    if (!r.ok) throw new Error(r.status);
    const j = await r.json();
    return j;
  } catch {
    return fallback ? fetch(fallback).then((r) => r.json()).catch(() => null) : null;
  }
}

async function loadFeed() {
  const q = new URLSearchParams({ market: state.market });
  if (state.town) q.set('town', state.town);
  const fresh = await getJSON(`${FEED}?${q}`);
  if (fresh) {
    state.feed = fresh;
    await store.set('feedCache', JSON.stringify(fresh));
  } else {
    const c = await store.get('feedCache');
    state.feed = c ? JSON.parse(c) : null;
  }
  // Widgets and the watch read the same market setting through the App Group / SharedPreferences.
  if (P.WidgetBridge) P.WidgetBridge.setPlace({ market: state.market, town: state.town }).catch(() => {});
}

async function loadPlaces() {
  // Ratings come from the review service; the bundled copy covers first launch offline.
  const q = new URLSearchParams({ city: state.market, sort: 'name', limit: '200' });
  const j = await getJSON(`${API}/places?${q}`, state.market === 'wilmington-nc' ? 'data/places-wilmington-nc.json' : null);
  state.places = j?.places || [];
}

async function loadTours() {
  // The same public tour table the website's booking widget reads; the server re-checks everything at checkout.
  state.tours = toursById(await getJSON(`${SITE}/operators-public.json`, 'data/operators-public.json'));
}

async function loadIndex() {
  // Fresh listings from the site, with a copy bundled in the app for first launch offline.
  state.index = await getJSON(`${SITE}/search-index.json`, 'data/search-index.json');
}

// ---------- rendering ----------
const bookmark = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4V3Z"/></svg>';
function isSaved(url) { return state.saved.some((s) => s.url === url); }
function card(it) {
  const pressed = isSaved(it.url);
  const link = it.place ? `data-place="${esc(it.place)}"` : 'data-open';
  return `<li class="card"><a href="${esc(it.url)}" ${link}><span class="t">${esc(it.title)}</span>${it.sub ? `<span class="s">${esc(it.sub)}</span>` : ''}</a>
  <button class="save" data-save='${esc(JSON.stringify({ title: it.title, sub: it.sub || '', url: it.url }))}' aria-pressed="${pressed}" aria-label="${pressed ? 'Remove from' : 'Add to'} saved">${bookmark}</button></li>`;
}
function eventItem(e) { return { title: e.title, sub: [e.venue || e.area, e.schedule].filter(Boolean).join(' · '), url: e.url }; }

function renderToday() {
  const f = state.feed;
  const tz = f?.market?.timeZone || 'America/New_York';
  $('#todayDate').textContent = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: tz });
  if (!f) { $('#feedNote').textContent = "You're offline. Today's calendar will load when you're back online."; return; }
  if (f.sun) {
    const t = (iso) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: tz });
    $('#sunrise').textContent = t(f.sun.sunrise);
    $('#sunset').textContent = t(f.sun.sunset);
    $('#sun').hidden = false;
  }
  $('#todayList').innerHTML = f.today.events.map((e) => card(eventItem(e))).join('') || '<li class="note">Nothing listed for today yet.</li>';
  $('#weekList').innerHTML = f.thisWeek.events.map((e) => card(eventItem(e))).join('') || '<li class="note">Nothing else listed this week yet.</li>';
  $('#feedNote').textContent = f.eventsUpdated ? `Calendar updated ${new Date(f.eventsUpdated).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}.` : '';
  const m = f.markets?.find((x) => x.id === state.market);
  const town = f.towns?.find((x) => x.id === state.town);
  $('#placeName').textContent = town ? `${town.name}, ${m?.name?.split(',').pop()?.trim() || ''}`.replace(/, $/, '') : m?.name || 'Wilmington, NC';
}

// Today's two place sections, once places have loaded.
function renderTodayPlaces() {
  const top = ranked(state.places, 'beaches');
  $('#todayRanks').innerHTML = top.rows.slice(0, 3).map((p, i) => rankRow(p, top.reviewed ? i + 1 : 0)).join('');
  $('#todayList3').hidden = !top.rows.length;
  const b = bookable(state.places, 3);
  $('#bookList').innerHTML = b.map((p) => card({ title: p.name, sub: [p.area, p.bookable.length > 1 ? `${p.bookable.length} tours` : p.bookable[0].name].join(' · '), url: p.url || SITE, place: p.id })).join('');
  $('#todayBook').hidden = !b.length;
}

// Explore and search rows: area eyebrow (the group heading already names the
// kind), the name, and one line only when there is something to say.
function placeRow(p, withKind = false) {
  const area = p.area && p.area !== p.name ? p.area : '';
  const eyebrow = [area, withKind ? categoryLabel(p.categories?.[0]) : ''].filter(Boolean).join(' · ');
  const line = p.bookable?.length ? 'Book on ShoreList' : '';
  return `<li class="prow"><a href="${esc(p.url || p.website || SITE)}" data-place="${esc(p.id)}">
    ${eyebrow ? `<span class="e">${esc(eyebrow)}</span>` : ''}<span class="t">${esc(p.name)}</span>${line ? `<span class="s">${esc(line)}</span>` : ''}</a></li>`;
}
function rankRow(p, n) {
  const area = p.area && p.area !== p.name ? p.area : '';
  return `<li class="rrow"><a href="${esc(p.url || p.website || SITE)}" data-place="${esc(p.id)}">
    ${n ? `<span class="n" aria-label="Number ${n}">${n}</span>` : ''}<span class="b">${area ? `<span class="e">${esc(area)}</span>` : ''}<span class="t">${esc(p.name)}</span></span>
    <span class="r">${esc(ratingText(p))}</span></a></li>`;
}

function segButtons(el, segs, current, attr) {
  el.innerHTML = segs.map((x) => `<button type="button" role="tab" data-${attr}="${esc(x.id)}" aria-selected="${x.id === current}">${esc(x.label)}</button>`).join('');
}

function renderExplore() {
  segButtons($('#exploreSeg'), EXPLORE_SEGMENTS, state.exploreSeg, 'explore');
  const f = state.feed;
  const body = $('#exploreBody');
  const seg = state.exploreSeg;
  if (seg === 'do') {
    const groups = groupedForDo(state.places);
    body.innerHTML = groups.length
      ? groups.map((g) => `<h2>${esc(g.label)}</h2><ul class="prows">${g.places.map((p) => placeRow(p)).join('')}</ul>`).join('')
      : `<p class="note">${navigator.onLine === false ? "You're offline. Places load when you're back online." : 'Loading places.'}</p>`;
  } else if (seg === 'beaches') {
    const list = state.places.filter((p) => p.kind === 'beach');
    body.innerHTML = `<ul class="prows">${list.map((p) => placeRow(p)).join('')}</ul>`
      + (f?.links?.beaches ? `<button type="button" class="more" data-href="${esc(f.links.beaches)}">Beach guide on ShoreList</button>` : '');
  } else if (seg === 'events') {
    const ev = [...(f?.today?.events || []), ...(f?.thisWeek?.events || [])];
    body.innerHTML = ev.length ? `<ul class="cards">${ev.map((e) => card(eventItem(e))).join('')}</ul>` : '<p class="note">No events listed this week yet.</p>';
    body.innerHTML += `<button type="button" class="more" data-href="${esc(`${SITE}/events`)}">All events on ShoreList</button>`;
  } else {
    body.innerHTML = `<p class="lede">ShoreList Originals and beach house gear, from the shop on shorelist.net.</p>
      <button type="button" class="more" data-href="${esc(f?.links?.shop || `${SITE}/shop`)}">Open the shop</button>`;
  }
}

function renderList() {
  segButtons($('#listSeg'), LIST_SEGMENTS, state.listSeg, 'listseg');
  const r = ranked(state.places, state.listSeg);
  $('#listRows').innerHTML = r.rows.map((p, i) => rankRow(p, r.reviewed && count(p) ? i + 1 : 0)).join('');
  $('#listNote').textContent = !state.places.length ? 'Loading places.' : r.reviewed ? '' : 'No reviews yet in this category. Rankings appear as reviews come in.';
}

function renderTrips() {
  document.querySelectorAll('[data-trips]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.trips === state.tripsSeg)));
  $('#tripsUpcoming').hidden = state.tripsSeg !== 'upcoming';
  $('#tripsSaved').hidden = state.tripsSeg !== 'saved';
  renderUpcoming();
  renderSaved();
}

// ---------- trips: bookings made in this app, kept on this device ----------
function saveTrips() { state.trips = tidyTrips(state.trips); return store.set('trips', JSON.stringify(state.trips)); }
function tripRow(t) {
  const tour = state.tours.get(t.tour);
  return `<li><button type="button" class="trip" data-trip="${esc(t.session)}">
    <span class="when">${esc(t.slot)}</span>
    <span class="what">${esc(tour?.business || 'Your booking')}</span>
    <span class="sub">${esc(longDate(t.date))} · ${t.party} ${t.party === 1 ? 'guest' : 'guests'}${t.paid ? '' : ' · Checkout not finished'}</span>
  </button></li>`;
}
function renderUpcoming() {
  const list = upcomingTrips(state.trips);
  $('#tripList').innerHTML = list.map(tripRow).join('');
  $('#tripsEmpty').hidden = list.length > 0;
}
/** Asks the site whether a checkout was paid. 'paid', 'unpaid' or 'offline'. */
async function checkTrip(t) {
  if (t.paid) return 'paid';
  try {
    const r = await fetch(`${SITE}/.netlify/functions/get-session?id=${encodeURIComponent(t.session)}`, { headers: { accept: 'application/json' } });
    if (r.status === 200) {
      const j = await r.json();
      if (j.paid) {
        t.paid = true;
        if (Number.isFinite(j.amount)) t.amount = j.amount;
        await saveTrips();
        return 'paid';
      }
    }
    return r.status === 404 || r.status === 400 ? 'unpaid' : 'offline';
  } catch { return 'offline'; }
}
async function refreshTrips() {
  const open = state.trips.filter((t) => !t.paid);
  if (!open.length) return;
  await Promise.all(open.map(checkTrip));
  if (currentTab === 'trips' && !stack.length) renderUpcoming();
}

function renderSaved() {
  $('#savedList').innerHTML = state.saved.map(card).join('');
  $('#savedEmpty').hidden = state.saved.length > 0;
}

// ---------- place detail, booking and reviews ----------
// One detail view over the tabs, with a back stack. Each screen re-renders from state, so
// Back always returns to what the person last saw.
const stack = [];
let currentTab = 'today';
const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
function placeById(id) { return state.places.find((p) => p.id === id); }
function kindLabel(p) {
  if (p.kind === 'beach') return 'Beach';
  if (p.kind === 'landmark') return 'Landmark';
  return categoryLabel(p.categories?.[0]) || 'Experience';
}
function showDetail(screen) {
  stack.push(screen);
  drawDetail();
}
function replaceDetail(screen) {
  stack.pop();
  showDetail(screen);
}
function drawDetail() {
  const top = stack[stack.length - 1];
  const d = $('#detail');
  if (!top) { d.hidden = true; d.innerHTML = ''; go(currentTab); return; }
  document.querySelectorAll('.pane[data-tab]').forEach((p) => { p.hidden = true; });
  d.hidden = false;
  d.innerHTML = `<button type="button" class="back" data-back><span aria-hidden="true">‹</span> Back</button>` + top.render();
  top.after?.();
  $('#view').focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
const top0 = () => stack[stack.length - 1];
function back() {
  if (!stack.length) return false;
  stack.pop();
  drawDetail();
  return true;
}

// Place detail: eyebrow, Caslon name, rating, actions, tours to book, reviews.
function placeScreen(id) {
  const scr = { id, reviews: null, error: '' };
  scr.render = () => {
    const p = placeById(id);
    if (!p) return `<p class="note">${state.places.length ? 'This place is no longer listed.' : 'Loading.'}</p>`;
    const area = p.area && p.area !== p.name ? p.area : '';
    const mine = state.mine[id];
    const n = count(p);
    const site = p.url || p.website;
    const tours = (p.bookable || []).map((b) => ({ b, t: state.tours.get(b.id) }));
    const reviewBtn = mine ? 'Edit review' : n ? 'Write a review' : 'Be the first to review';
    return `<p class="eyebrow">${esc([kindLabel(p), area].filter(Boolean).join(' · '))}</p>
      <h1>${esc(p.name)}</h1>
      <p class="rating">${n ? `<span aria-label="${Number(p.rating.average).toFixed(1)} out of 5 stars">${esc(ratingText(p))}</span>` : 'No reviews yet'}</p>
      ${p.blurb && !tours.length ? `<p class="lede">${esc(p.blurb)}</p>` : ''}
      <div class="acts">
        <button type="button" data-href="${esc(mapsUrl(p, platform))}">Directions</button>
        ${site ? `<button type="button" data-href="${esc(site)}">${p.url ? 'On ShoreList' : 'Website'}</button>` : ''}
        <button type="button" data-save='${esc(JSON.stringify({ title: p.name, sub: area || kindLabel(p), url: site || SITE, place: p.id }))}' aria-pressed="${isSaved(site || SITE)}">${isSaved(site || SITE) ? 'Saved' : 'Save'}</button>
      </div>
      ${tours.length ? `<h2>Book</h2><ul class="trows">${tours.map(({ b, t }) => `<li><button type="button" data-tour="${esc(b.id)}" data-from="${esc(p.id)}">
        <span class="t">${esc(t?.business || b.name)}</span><span class="s">${t ? `${esc(money(t.priceCents))} ${esc(t.priceLabel || '')}` : 'Book on shorelist.net'}</span></button></li>`).join('')}</ul>` : ''}
      <h2>Reviews</h2>
      ${scr.flash ? `<p class="ok" role="status">${esc(scr.flash)}</p>` : ''}
      ${mine ? `<div class="mine"><p class="k">${mine.status === 'pending' ? 'Being checked' : 'Your review'}</p>
        <p class="stars" aria-label="${mine.rating} out of 5 stars">${stars(mine.rating)}</p><p>${esc(mine.text)}</p>
        ${mine.status === 'pending' ? '<p class="note">Held for a quick check before it shows. Only you can see it until then.</p>' : ''}</div>` : ''}
      ${scr.reviews == null ? `<p class="note">${scr.error ? esc(scr.error) : 'Loading reviews.'}</p>`
        : scr.reviews.length ? `<ul class="revs">${scr.reviews.filter((r) => r.id !== mine?.id).map((r) => reviewRow(r, p)).join('')}</ul>`
        : mine ? '' : '<p class="note">No reviews yet.</p>'}
      <button type="button" class="more" data-review="${esc(p.id)}">${reviewBtn}</button>`;
  };
  scr.after = () => {
    if (scr.loading || scr.reviews != null) return;
    scr.loading = true;
    getJSON(`${API}/places/${encodeURIComponent(id)}?city=${encodeURIComponent(state.market)}${hideQuery()}`).then((j) => {
      scr.loading = false;
      if (j?.place) { const i = state.places.findIndex((x) => x.id === id); if (i >= 0) state.places[i] = Object.assign({}, state.places[i], j.place); }
      if (j?.reviews) scr.reviews = j.reviews;
      else scr.error = navigator.onLine === false ? "You're offline. Reviews load when you're back online." : 'Reviews could not load just now.';
      if (stack[stack.length - 1] === scr) drawDetail();
    });
  };
  return scr;
}

function reviewRow(r, p) {
  const when = new Date(r.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  return `<li class="rev"><p class="stars" aria-label="${r.rating} out of 5 stars">${stars(r.rating)}</p>
    <p class="meta">${esc(when)}${r.edited ? ' · Edited' : ''}${r.verifiedVisit && p.bookable?.length ? ' · Verified visit' : ''}</p>
    <p>${esc(r.text)}</p>
    <button type="button" class="link" data-report="${esc(r.id)}" data-place-id="${esc(p.id)}">Report</button></li>`;
}

// Sign in once per session; the ID token goes in the Authorization header.
let token = null;
async function ensureToken() {
  if (token) return token;
  if (!canSignIn()) return null;
  token = await signIn();
  return token;
}
async function postJSON(path, body, auth) {
  const headers = { 'content-type': 'application/json', accept: 'application/json' };
  if (auth) headers.authorization = `Bearer ${auth}`;
  try {
    const r = await fetch(`${API}/${path}`, { method: 'POST', headers, body: JSON.stringify(body) });
    let j = {};
    try { j = await r.json(); } catch { j = {}; }
    return { status: r.status, body: j };
  } catch {
    return { status: 0, body: { error: navigator.onLine === false ? "You're offline. Try again when you're back online." : 'That did not go through. Please try again.' } };
  }
}

// Review: stars and a few sentences. The service's own sentence is shown for every outcome.
function reviewScreen(id) {
  const p = placeById(id);
  const mine = state.mine[id];
  const scr = { rating: mine?.rating || 0, text: mine?.text || '', msg: '', busy: false };
  scr.render = () => `<p class="eyebrow">${esc(p.name)}</p><h1>${mine ? 'Edit review' : 'Your review'}</h1>
    <form id="revForm" class="form">
      <fieldset class="starpick"><legend>Your rating</legend>
        ${[1, 2, 3, 4, 5].map((n) => `<label><input type="radio" name="rating" value="${n}"${scr.rating === n ? ' checked' : ''}><span aria-hidden="true">${n <= scr.rating ? '★' : '☆'}</span><span class="sr">${n} ${n === 1 ? 'star' : 'stars'}</span></label>`).join('')}
      </fieldset>
      <label for="revText">What should people know?</label>
      <textarea id="revText" maxlength="2000" rows="6">${esc(scr.text)}</textarea>
      <p class="note"><span id="revCount">${scr.text.length}/2000</span> · At least 20 characters.</p>
      <p class="err" role="alert">${esc(scr.msg)}</p>
      <button type="submit" class="primary"${scr.busy ? ' disabled' : ''}>${scr.busy ? 'Posting' : 'Post review'}</button>
    </form>`;
  scr.after = () => {
    $('#revText').addEventListener('input', (e) => { scr.text = e.target.value; $('#revCount').textContent = `${scr.text.length}/2000`; });
    $('#revForm').addEventListener('change', (e) => { if (e.target.name === 'rating') { scr.rating = +e.target.value; scr.text = $('#revText').value; drawDetail(); } });
    $('#revForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      scr.text = $('#revText').value;
      if (!scr.rating) { scr.msg = 'Pick a rating from 1 to 5 stars.'; return drawDetail(); }
      if (scr.text.trim().length < 20) { scr.msg = 'Tell people a little more (at least 20 characters).'; return drawDetail(); }
      scr.busy = true; scr.msg = ''; drawDetail();
      let auth;
      try { auth = await ensureToken(); } catch { auth = null; }
      if (!auth) { scr.busy = false; scr.msg = 'Sign in to post your review. Your words are kept.'; return drawDetail(); }
      const r = await postJSON('reviews', { city: state.market, placeId: id, rating: scr.rating, text: scr.text.trim() }, auth);
      scr.busy = false;
      if (r.status === 201 || r.status === 202) {
        state.mine[id] = { id: r.body.review?.id, rating: scr.rating, text: scr.text.trim(), status: r.body.status || (r.status === 202 ? 'pending' : 'live') };
        await store.set('myReviews', JSON.stringify(state.mine));
        tap();
        stack.pop();
        const top = stack[stack.length - 1];
        if (top) { top.reviews = null; top.flash = r.body.message; }
        return drawDetail();
      }
      if (r.status === 401) token = null;
      scr.msg = r.status === 503 ? 'Reviews are paused for now.' : r.body.error || 'That did not go through. Please try again.';
      drawDetail();
    });
  };
  return scr;
}
function signInNeeded() {
  return { render: () => `<h1>Sign in to review</h1><p class="lede">${platform === 'android'
    ? 'Writing reviews on Android opens with Google sign-in, coming soon. Reading them works now.'
    : 'Reviews are written in the ShoreList app on iPhone, with Sign in with Apple.'}</p>` };
}

// ---------- You: where, what's yours, your reviews, account and about ----------
// Opens from the round button at the top right. Saved places and trips live on this phone;
// reviews live on ShoreList and need Sign in with Apple to list or delete.
const you = { reviews: null, msg: '', busy: false };
async function getMine(auth) {
  try {
    const r = await fetch(`${API}/me`, { headers: { accept: 'application/json', authorization: `Bearer ${auth}` } });
    let j = {};
    try { j = await r.json(); } catch { j = {}; }
    return { status: r.status, body: j };
  } catch {
    return { status: 0, body: { error: navigator.onLine === false ? "You're offline. Try again when you're back online." : 'That did not go through. Please try again.' } };
  }
}
async function loadMine() {
  you.busy = true; you.msg = ''; drawDetail();
  let auth;
  try { auth = await ensureToken(); } catch { auth = null; }
  if (!auth) { you.busy = false; return drawDetail(); }
  const r = await getMine(auth);
  you.busy = false;
  if (r.status === 200) {
    you.reviews = r.body.reviews || [];
    // The server's list is the truth for "Edit review" in this city.
    state.mine = Object.fromEntries(you.reviews.filter((x) => x.city === state.market).map((x) => [x.placeId, { id: x.review.id, rating: x.review.rating, text: x.review.text, status: x.status }]));
    await store.set('myReviews', JSON.stringify(state.mine));
  } else {
    if (r.status === 401) token = null;
    you.msg = r.status === 503 ? 'Reviews are paused for now.' : r.body.error || 'That did not go through. Please try again.';
  }
  drawDetail();
}
function youRow(attrs, main, sub) {
  return `<li><button type="button" class="yrow" ${attrs}><span class="ym">${main}</span>${sub ? `<span class="ys">${sub}</span>` : ''}</button></li>`;
}
function youScreen() {
  const scr = { you: true };
  scr.render = () => {
    const m = state.feed?.markets?.find((x) => x.id === state.market);
    const town = (state.feed?.towns || []).find((t) => t.id === state.town);
    const saved = state.saved.length;
    const upcoming = upcomingTrips(state.trips).filter((t) => t.paid).length;
    const nRev = you.reviews ? you.reviews.length : Object.keys(state.mine).length;
    const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
    let reviews;
    if (you.reviews) {
      reviews = you.reviews.length
        ? `<ul class="rows">${you.reviews.map((x) => {
          const p = x.city === state.market ? placeById(x.placeId) : null;
          const name = p?.name || x.placeId.replace(/-/g, ' ');
          return youRow(p ? `data-place="${esc(p.id)}"` : 'disabled', esc(name), `<span aria-hidden="true">${stars(x.review.rating)}</span><span class="sr">${x.review.rating} of 5 stars</span> · ${x.status === 'pending' ? 'Being checked' : 'Live'}`);
        }).join('')}</ul>`
        : '<p class="note">No reviews yet. Rate a place from its page and it shows here.</p>';
    } else if (canSignIn()) {
      reviews = `<button type="button" class="more" data-you="reviews"${you.busy ? ' disabled' : ''}>${you.busy ? 'Signing in' : 'Show my reviews'}</button>
        <p class="note">Uses Sign in with Apple. ShoreList keeps no name or email with your reviews.</p>`;
    } else {
      reviews = `<p class="note">${platform === 'android' ? 'Writing reviews on Android opens with Google sign-in, coming soon. Reading them works now.' : 'Reviews are written in the ShoreList app on iPhone, with Sign in with Apple.'}</p>`;
    }
    return `<p class="eyebrow">ShoreList</p><h1>You</h1>
      <p class="facts">${plural(saved, 'saved', 'saved')} · ${plural(upcoming, 'upcoming tour', 'upcoming tours')} · ${plural(nRev, 'review', 'reviews')}</p>
      <h2>Where</h2>
      <ul class="rows">${youRow('data-you="place"', esc(m?.name || 'Wilmington, NC'), esc(town?.name || 'Anywhere nearby'))}</ul>
      <h2>Questions</h2>
      <ul class="rows">${youRow('data-you="ai"', 'AI answers', state.ai === 'yes' ? 'On. Your questions go to Anthropic, which writes the answer with Claude. Tap to turn off.' : 'Off. Answers come from ShoreList listings on this phone. Tap to turn on.')}</ul>
      <h2>Yours</h2>
      <ul class="rows">
        ${youRow('data-you="saved"', 'Saved places', esc(saved ? plural(saved, 'place', 'places') : 'Nothing saved yet'))}
        ${youRow('data-you="trips"', 'Upcoming tours', esc(upcoming ? plural(upcoming, 'booking', 'bookings') : 'No bookings yet'))}
      </ul>
      <h2>Your reviews</h2>
      <p class="err" role="alert">${esc(you.msg)}</p>
      ${reviews}
      ${canSignIn() ? `<h2 id="you-account">Account</h2><ul class="rows">
        ${token ? youRow('data-you="signout"', 'Sign out', '') : ''}
        ${youRow('data-you="delete"', 'Delete account', 'Removes your reviews from ShoreList')}
      </ul>` : ''}
      ${state.blocked.length ? `<ul class="rows">${youRow('data-you="unblock"', 'Hidden reviewers', `${plural(state.blocked.length, 'person', 'people')} hidden on this phone. Tap to show them again.`)}</ul>` : ''}
      <p class="note">Saved places and trips stay on this phone. Deleting the app without a backup loses them.</p>
      <h2 id="you-about">About</h2>
      <ul class="rows">
        ${youRow(`data-href="${SITE}/how-we-verify"`, 'How reviews are checked', '')}
        ${youRow(`data-href="${SITE}/legal"`, 'Privacy and terms', '')}
      </ul>
      ${state.version ? `<p class="note">ShoreList ${esc(state.version)}</p>` : ''}`;
  };
  return scr;
}
// Blocking (App Store guideline 1.2): a report returns an opaque tag for that review's author.
// The tags stay on this phone and ride along when reviews load, so the server leaves that person out.
function hideQuery() { return state.blocked.length ? `&hide=${state.blocked.map(encodeURIComponent).join(',')}` : ''; }
function reportScreen(reviewId, placeId) {
  const scr = { msg: '', busy: false };
  scr.render = () => `<p class="eyebrow">Review</p><h1>Report this review?</h1>
    <p class="lede">A person at ShoreList reads every reported review. Three reports take a review down until it's checked.</p>
    <p class="note">You also won't see reviews from this person again on this phone. You can undo that from You.</p>
    <p class="err" role="alert">${esc(scr.msg)}</p>
    <button type="button" class="primary danger" data-you="confirm"${scr.busy ? ' disabled' : ''}>${scr.busy ? 'Reporting' : 'Report and hide'}</button>
    <button type="button" class="more" data-back>Cancel</button>`;
  scr.confirm = async () => {
    scr.busy = true; scr.msg = ''; drawDetail();
    let auth;
    try { auth = await ensureToken(); } catch { auth = null; }
    if (!auth) { scr.busy = false; scr.msg = 'Reporting uses Sign in with Apple, so each person counts once.'; return drawDetail(); }
    const r = await postJSON(`reviews/${encodeURIComponent(reviewId)}/report`, { city: state.market, placeId }, auth);
    scr.busy = false;
    if (r.status === 202) {
      if (r.body.block && !state.blocked.includes(r.body.block)) {
        state.blocked = [r.body.block, ...state.blocked].slice(0, 100);
        await store.set('blockedAuthors', JSON.stringify(state.blocked));
      }
      tap();
      stack.pop();
      const ps = top0();
      if (ps && 'reviews' in ps) { ps.reviews = null; ps.loading = false; ps.flash = "Reported. You won't see this person's reviews again."; }
      return drawDetail();
    }
    if (r.status === 401) token = null;
    scr.msg = r.body.error || 'That did not go through. Please try again.';
    drawDetail();
  };
  return scr;
}
function deleteScreen() {
  const scr = { msg: '', busy: false };
  scr.render = () => `<p class="eyebrow">Account</p><h1>Delete your account?</h1>
    <p class="lede">This removes every review you posted on ShoreList and the link between your bookings and your sign-in. It can't be undone.</p>
    <p class="note">Paid bookings stay booked, and Stripe keeps your receipts. Saved places and trips on this phone stay until you delete the app.</p>
    <p class="err" role="alert">${esc(scr.msg)}</p>
    <button type="button" class="primary danger" data-you="confirm"${scr.busy ? ' disabled' : ''}>${scr.busy ? 'Deleting' : 'Delete account'}</button>
    <button type="button" class="more" data-back>Keep my account</button>`;
  scr.confirm = async () => {
    scr.busy = true; scr.msg = ''; drawDetail();
    // Always a fresh sign-in, so only the account holder can delete.
    token = null;
    let auth;
    try { auth = await ensureToken(); } catch { auth = null; }
    if (!auth) { scr.busy = false; scr.msg = 'Sign in with Apple to confirm it is you.'; return drawDetail(); }
    const r = await postJSON('me/delete', { confirm: 'delete' }, auth);
    scr.busy = false;
    if (r.status === 200) {
      token = null;
      state.mine = {};
      you.reviews = null;
      await store.set('myReviews', '{}');
      tap();
      return replaceDetail({ render: () => `<p class="eyebrow">Account</p><h1>Your account is deleted.</h1>
        <p class="lede">Your reviews and the link to your sign-in are gone from ShoreList.</p>
        <button type="button" class="primary" data-done>Done</button>` });
    }
    if (r.status === 401) token = null;
    scr.msg = r.status === 503 ? 'Accounts open when app sign-in is set up.' : r.body.error || 'That did not go through. Please try again.';
    drawDetail();
  };
  return scr;
}

// Booking 1: date, time and guests.
function bookScreen(tourId, placeId) {
  const t = state.tours.get(tourId);
  const scr = { date: '', slot: '', party: 2 };
  if (!t) return { render: () => `<h1>Book on ShoreList</h1><p class="lede">This tour books on shorelist.net for now.</p><button type="button" class="more" data-href="${esc(placeById(placeId)?.url || SITE)}">Open on ShoreList</button>` };
  scr.date = firstOpenDate(t.schedule);
  scr.render = () => {
    const days = dateStrip(t.schedule);
    const slots = scr.date ? openSlots(t.schedule, scr.date) : [];
    if (!slots.includes(scr.slot)) scr.slot = slots.length === 1 ? slots[0] : '';
    const later = scr.date && !days.some((d) => d.date === scr.date);
    const p = placeById(placeId);
    return `<p class="eyebrow">${esc([categoryLabel(p?.categories?.[0]), t.operator].filter(Boolean).join(' · '))}</p>
      <h1>${esc(t.business)}</h1>
      ${t.title ? `<p class="lede">${esc(t.title)}</p>` : ''}
      ${t.tags?.length ? `<p class="facts">${esc(t.tags.join(' · '))}</p>` : ''}
      <p class="price">${esc(money(t.priceCents))} <span>${esc(t.priceLabel || '')}</span></p>
      <h2>Date</h2>
      <div class="strip" role="radiogroup" aria-label="Date">${days.map((d) => `<button type="button" role="radio" data-date="${d.date}" aria-checked="${d.date === scr.date}"${d.slots.length ? '' : ' disabled'} aria-label="${esc(longDate(d.date))}${d.slots.length ? '' : ', no tours'}">
        <span class="dw">${d.dow}</span><span class="dn">${d.day}</span><span class="dm">${d.slots.length ? d.mon : 'No tours'}</span></button>`).join('')}</div>
      ${later ? `<p class="note">Next open date: ${esc(longDate(scr.date))}.</p>` : ''}
      ${!scr.date ? '<p class="note">No open dates in the next two months. New dates are added as the guide sets them.</p>' : `
      <h2>Time</h2>
      <ul class="slots" role="radiogroup" aria-label="Time">${slots.map((s) => `<li><button type="button" role="radio" data-slot="${esc(s)}" aria-checked="${s === scr.slot}">${esc(s)}</button></li>`).join('')}</ul>
      <h2>Guests</h2>
      <div class="stepper"><button type="button" data-party="-1" aria-label="One fewer guest"${scr.party <= 1 ? ' disabled' : ''}>−</button><span aria-live="polite">${scr.party} ${scr.party === 1 ? 'guest' : 'guests'}</span><button type="button" data-party="1" aria-label="One more guest"${scr.party >= MAX_PARTY ? ' disabled' : ''}>+</button></div>
      <div class="bar"><p>${scr.party} × ${esc(money(t.priceCents))}, before tax <b>${esc(moneyExact(t.priceCents * scr.party))}</b></p>
      <button type="button" class="primary" data-continue${scr.slot ? '' : ' disabled'}>${scr.slot ? 'Continue' : 'Choose a time'}</button></div>`}`;
  };
  scr.pick = (k, v) => { if (k === 'date') { scr.date = v; scr.slot = ''; } if (k === 'slot') scr.slot = v; if (k === 'party') scr.party = Math.min(MAX_PARTY, Math.max(1, scr.party + v)); drawDetail(); };
  scr.next = () => showDetail(detailsScreen(t, scr.date, scr.slot, scr.party));
  return scr;
}

// Booking 2: your details, then Stripe's secure page. The app never sends a price.
function detailsScreen(t, date, slot, party) {
  const g = state.guest;
  const scr = { msg: '', busy: false };
  const meet = meetLine(t.note);
  scr.render = () => `<p class="eyebrow">${esc(t.business)}</p><h1>Your details</h1>
    <p class="lede">${esc(longDate(date))} at ${esc(slot)} · ${party} ${party === 1 ? 'guest' : 'guests'}</p>
    ${meet ? `<p class="note">${esc(meet)}.</p>` : ''}
    <form id="guestForm" class="form" autocomplete="on">
      <label for="gName">Full name</label><input id="gName" name="name" autocomplete="name" value="${esc(g.name || '')}" required>
      <label for="gEmail">Email</label><input id="gEmail" name="email" type="email" autocomplete="email" inputmode="email" value="${esc(g.email || '')}" required>
      <label for="gPhone">Phone (optional)</label><input id="gPhone" name="phone" type="tel" autocomplete="tel" value="${esc(g.phone || '')}">
      <p class="sum">${party} × ${esc(money(t.priceCents))}, before tax <b>${esc(moneyExact(t.priceCents * party))}</b></p>
      <p class="note">Tax and the total show on the secure checkout page before you pay.</p>
      ${t.note ? `<h2>Before you book</h2><p class="small">${esc(t.note)}</p>` : ''}
      <p class="err" role="alert">${esc(scr.msg)}</p>
      <button type="submit" class="primary"${scr.busy ? ' disabled' : ''}>${scr.busy ? 'Opening checkout' : 'Continue to secure checkout'}</button>
      <p class="note center">Apple Pay, Google Pay or card on Stripe's secure page</p>
    </form>`;
  scr.after = () => $('#guestForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = { name: $('#gName').value.trim(), email: $('#gEmail').value.trim(), phone: $('#gPhone').value.trim() };
    state.guest = v;
    store.set('guest', JSON.stringify(v));
    scr.msg = checkDetails(v);
    if (scr.msg) return drawDetail();
    scr.busy = true; drawDetail();
    const plat = platform === 'ios' || platform === 'android' ? platform : 'app';
    const r = await postJSON('book', { city: state.market, tourId: t.id, date, timeSlot: slot, partySize: party, guestName: v.name, guestEmail: v.email, guestPhone: v.phone, platform: plat });
    scr.busy = false;
    if (r.status === 200 && r.body.url) {
      tap();
      const trip = { session: sessionFromUrl(r.body.url), url: r.body.url, tour: t.id, place: placeId, date, slot, party, at: Date.now(), paid: false };
      if (trip.session) { state.trips = upsertTrip(state.trips, trip); saveTrips(); }
      open(r.body.url);
      return replaceDetail(openedScreen(trip));
    }
    scr.msg = r.status === 409 ? 'Booking opens soon in this city.' : r.body.error || 'Checkout could not be started. Please try again.';
    drawDetail();
  });
  return scr;
}

// Back from Stripe: checkout stays open until the site says the session is paid.
function openedScreen(trip) {
  const t = state.tours.get(trip.tour);
  const scr = { opened: trip, state: '' };
  scr.render = () => `<p class="eyebrow">${esc(t?.business || 'ShoreList')}</p>
    <h1>${scr.state === 'checking' ? 'Confirming your booking.' : 'Finish on the secure page.'}</h1>
    <p class="lede">${esc(longDate(trip.date))} at ${esc(trip.slot)} · ${trip.party} ${trip.party === 1 ? 'guest' : 'guests'}</p>
    ${scr.state === 'unpaid' ? '<p>Not paid yet. Nothing has been charged.</p>' : scr.state === 'offline' ? '<p class="err">We could not check your booking. Check your connection and try again.</p>' : '<p>Once you pay, your booking shows here and in Trips. Stripe emails the receipt.</p>'}
    <button type="button" class="primary" data-href="${esc(trip.url)}">Open checkout again</button>
    <div class="pair"><button type="button" class="more" data-check>I've paid, check again</button><button type="button" class="more" data-done>Done</button></div>`;
  scr.check = async () => {
    scr.state = 'checking'; drawDetail();
    const r = await checkTrip(trip);
    if (stack[stack.length - 1] !== scr) return;
    if (r === 'paid') { tap(); return replaceDetail(confirmedScreen(trip)); }
    scr.state = r; drawDetail();
  };
  return scr;
}

// Booking confirmed: what, when, where to meet, and the calendar.
function confirmedScreen(trip) {
  const t = state.tours.get(trip.tour);
  const p = placeById(trip.place);
  const meet = meetingNote(t?.note);
  const scr = { msg: '' };
  const paid = Number.isFinite(trip.amount) ? `Paid ${moneyExact(trip.amount)}. ` : '';
  const host = t?.title && t?.operator ? `${t.title} for ${t.operator}.` : t?.operator ? `${t.operator} hosts this tour.` : '';
  scr.render = () => `<p class="eyebrow">Booked · ${esc(t?.operator || 'ShoreList')}</p>
    <h1>You're booked.</h1>
    <p class="lede">${esc(t?.business || '')}</p>
    <p class="big">${esc(trip.slot)}</p>
    <p class="facts">${esc(longDate(trip.date))} · ${trip.party} ${trip.party === 1 ? 'guest' : 'guests'}</p>
    ${meet ? `<p>${esc(meet)}</p>` : ''}
    <p class="note">${esc(`${paid}Stripe emails your receipt. ${host}`.trim())}</p>
    <button type="button" class="primary" data-calendar>Add to Calendar</button>
    ${scr.msg ? `<p class="ok" role="status">${esc(scr.msg)}</p>` : ''}
    <div class="pair">${p ? `<button type="button" class="more" data-href="${esc(mapsUrl(p, platform))}">Directions</button>` : ''}<button type="button" class="more" data-done>Done</button></div>`;
  scr.calendar = async () => {
    const ev = calendarEvent(trip, t, p);
    if (P.ShoreCalendar) {
      try {
        const r = await P.ShoreCalendar.add(ev);
        if (r?.added) { scr.msg = 'Added to your calendar.'; drawDetail(); }
        return;
      } catch { /* falls through to the web calendar */ }
    }
    const fmt = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, '');
    open(`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(ev.title)}&dates=${fmt(ev.start)}/${fmt(ev.end)}&location=${encodeURIComponent(ev.location)}&details=${encodeURIComponent(ev.notes)}`);
  };
  return scr;
}

// ---------- tabs ----------
// Today, Explore, The List, Trips, and Search or ask. On iOS the system tab bar
// (ShoreNav) owns selection and tells the page; elsewhere the Material bar does.
const TABS = ['today', 'explore', 'list', 'trips', 'search'];
let nativeTabs = false;
function go(tab, fromNative = false) {
  if (!TABS.includes(tab)) tab = 'today';
  currentTab = tab;
  stack.length = 0;
  const d = $('#detail');
  d.hidden = true;
  d.innerHTML = '';
  document.querySelectorAll('.pane[data-tab]').forEach((p) => { p.hidden = p.dataset.tab !== tab; });
  document.querySelectorAll('.tabs [data-go]').forEach((b) => {
    if (b.dataset.go === tab) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  if (nativeTabs && !fromNative) P.ShoreNav.select({ tab }).catch(() => {});
  if (tab === 'trips') renderTrips();
  if (tab === 'explore') renderExplore();
  if (tab === 'list') renderList();
  $('#view').focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
window.addEventListener('shoreTab', (e) => {
  go(e.tab, true);
  if (e.tab === 'search' && !$('#askInput').value) $('#askInput').focus();
});

// ---------- ask ----------
let lastText = '';
function speak(text) {
  if ('speechSynthesis' in window) { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(text)); }
}
let askSeq = 0;
function ask(q) {
  q = String(q || '').trim();
  if (!q) return;
  $('#askInput').value = q;
  const seq = ++askSeq;
  const a = answer(q, { feed: state.feed, index: state.index });
  const hits = matchPlaces(state.places, q);
  lastText = [a.text, ...a.items.map((i) => i.title)].join('. ');
  const at = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  $('#askStart').hidden = true;
  // The on-device answer shows at once; the concierge's answer replaces it when it arrives.
  const draw = (text, items, link, label) => {
    $('#answer').innerHTML = (hits.length ? `<h2>Places</h2><ul class="prows">${hits.map((p) => placeRow(p, true)).join('')}</ul><h2>Answer</h2>` : '')
      + `<p>${esc(text)}<button type="button" class="speak" id="speakBtn">Read aloud</button></p>
      <ul class="cards">${items.map(card).join('')}</ul>
      ${link ? `<p><a href="${esc(link)}" data-open>See all on ShoreList</a></p>` : ''}
      <p class="src">${esc(label)} <span class="at">${esc(at)}</span></p>`;
  };
  draw(a.text, a.items, a.link, 'Matched from ShoreList listings. Not AI.');
  // AI answers send the question to Anthropic, so they wait for the person's own yes (App Review 5.1.2).
  if (state.ai !== 'yes') {
    if (!state.ai) $('#answer').insertAdjacentHTML('beforeend', `<div class="aiask" id="aiAsk"><p class="note">Want a fuller answer written by AI? Your question would be sent to Anthropic, the company that makes Claude. Places still come only from ShoreList listings. You can change this under You.</p>
      <button type="button" class="more" data-ai="yes" data-q="${esc(q)}">Allow AI answers</button> <button type="button" class="more" data-ai="no">No thanks</button></div>`);
    return;
  }
  $('#answer').setAttribute('aria-busy', 'true');
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 9000);
  fetch(`${API}/ask`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ q: q.slice(0, 300), city: state.market }), signal: ctl.signal })
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => {
      if (seq !== askSeq) return;
      const s = serverAnswer(j, { site: SITE, known: new Set(state.places.map((p) => p.id)) });
      if (!s) return;
      lastText = [s.text, ...s.items.map((i) => i.title)].join('. ');
      draw(s.text, s.items, s.items.length ? '' : a.link, s.label);
    })
    .catch(() => {})
    .finally(() => { clearTimeout(timer); if (seq === askSeq) $('#answer').removeAttribute('aria-busy'); });
}

let listening = false;
async function startVoice() {
  const btn = $('#micBtn');
  if (P.SpeechRecognition) {
    const SR = P.SpeechRecognition;
    const { available } = await SR.available();
    if (!available) return voiceUnavailable();
    const perm = await SR.requestPermissions();
    if (perm.speechRecognition !== 'granted') return voiceUnavailable('Microphone access is off. You can turn it on in Settings.');
    btn.setAttribute('aria-pressed', 'true');
    try {
      const r = await SR.start({ language: 'en-US', maxResults: 1, partialResults: false, popup: false });
      if (r && r.matches && r.matches[0]) ask(r.matches[0]);
    } finally { btn.setAttribute('aria-pressed', 'false'); }
    return;
  }
  const W = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!W) return voiceUnavailable();
  if (listening) return;
  const rec = new W();
  rec.lang = 'en-US';
  rec.onresult = (e) => ask(e.results[0][0].transcript);
  rec.onend = () => { listening = false; btn.setAttribute('aria-pressed', 'false'); };
  listening = true;
  btn.setAttribute('aria-pressed', 'true');
  rec.start();
}
function voiceUnavailable(msg) { $('#answer').innerHTML = `<p class="note">${esc(msg || 'Voice input is not available on this device. Typing works the same.')}</p>`; }

// ---------- place switcher ----------
function fillPlaces() {
  const f = state.feed;
  const markets = f?.markets?.length ? f.markets : [{ id: 'wilmington-nc', name: 'Wilmington, NC' }];
  $('#marketSel').innerHTML = markets.map((m) => `<option value="${esc(m.id)}"${m.id === state.market ? ' selected' : ''}>${esc(m.name)}</option>`).join('');
  $('#townSel').innerHTML = '<option value="">Anywhere nearby</option>' + (f?.towns || []).map((t) => `<option value="${esc(t.id)}"${t.id === state.town ? ' selected' : ''}>${esc(t.name)}</option>`).join('');
}

// ---------- events ----------
document.addEventListener('click', async (e) => {
  const a = e.target.closest('[data-open]');
  if (a) { e.preventDefault(); tap(); return open(a.getAttribute('href')); }
  const pl = e.target.closest('[data-place]');
  if (pl) { e.preventDefault(); tap(); return showDetail(placeScreen(pl.dataset.place)); }
  if (e.target.closest('[data-back]')) { tap(); return back(); }
  if (e.target.closest('[data-done]')) { tap(); stack.length = 0; return drawDetail(); }
  const tp = e.target.closest('[data-trip]');
  if (tp) {
    tap();
    const trip = state.trips.find((x) => x.session === tp.dataset.trip);
    if (!trip) return renderUpcoming();
    if (trip.paid) return showDetail(confirmedScreen(trip));
    showDetail(openedScreen(trip));
    return stack[stack.length - 1].check();
  }
  const ab = e.target.closest('[data-ai]');
  if (ab) {
    tap();
    state.ai = ab.dataset.ai === 'yes' ? 'yes' : 'no';
    await store.set('aiAnswers', state.ai);
    if (state.ai === 'yes' && ab.dataset.q) return ask(ab.dataset.q);
    return $('#aiAsk')?.remove();
  }
  const yb = e.target.closest('[data-you]');
  if (yb) {
    tap();
    const k = yb.dataset.you;
    if (k === 'open') { stack.length = 0; return showDetail(youScreen()); }
    if (k === 'place') { fillPlaces(); return $('#placeSheet').showModal(); }
    if (k === 'saved' || k === 'trips') { state.tripsSeg = k === 'saved' ? 'saved' : 'upcoming'; return go('trips'); }
    if (k === 'reviews') return loadMine();
    if (k === 'signout') { token = null; you.reviews = null; you.msg = ''; return drawDetail(); }
    if (k === 'delete') return showDetail(deleteScreen());
    if (k === 'ai') { state.ai = state.ai === 'yes' ? 'no' : 'yes'; await store.set('aiAnswers', state.ai); return drawDetail(); }
    if (k === 'unblock') { state.blocked = []; await store.set('blockedAuthors', '[]'); return drawDetail(); }
    if (k === 'confirm' && top0()?.confirm) return top0().confirm();
    return;
  }
  const tr = e.target.closest('[data-tour]');
  if (tr) { tap(); return showDetail(bookScreen(tr.dataset.tour, tr.dataset.from)); }
  const top = stack[stack.length - 1];
  const bd = e.target.closest('[data-date]');
  if (bd && top?.pick) { tap(); return top.pick('date', bd.dataset.date); }
  const bs = e.target.closest('[data-slot]');
  if (bs && top?.pick) { tap(); return top.pick('slot', bs.dataset.slot); }
  const bp = e.target.closest('[data-party]');
  if (bp && top?.pick) { tap(); return top.pick('party', +bp.dataset.party); }
  if (e.target.closest('[data-continue]') && top?.next) { tap(); return top.next(); }
  if (e.target.closest('[data-check]') && top?.check) { tap(); return top.check(); }
  if (e.target.closest('[data-calendar]') && top?.calendar) { tap(); return top.calendar(); }
  const rv = e.target.closest('[data-review]');
  if (rv) { tap(); return showDetail(canSignIn() ? reviewScreen(rv.dataset.review) : signInNeeded()); }
  const rp = e.target.closest('[data-report]');
  if (rp) {
    tap();
    if (!canSignIn()) { rp.textContent = 'Sign in on iPhone to report'; rp.disabled = true; return; }
    return showDetail(reportScreen(rp.dataset.report, rp.dataset.placeId));
  }
  const s = e.target.closest('[data-save]');
  if (s) {
    tap();
    const it = JSON.parse(s.dataset.save);
    state.saved = isSaved(it.url) ? state.saved.filter((x) => x.url !== it.url) : [it, ...state.saved].slice(0, 200);
    await store.set('saved', JSON.stringify(state.saved));
    document.querySelectorAll('[data-save]').forEach((b) => { const u = JSON.parse(b.dataset.save).url; b.setAttribute('aria-pressed', String(isSaved(u))); });
    if (!$('[data-tab=trips]').hidden) renderSaved();
    if (stack.length) drawDetail();
    return;
  }
  const h = e.target.closest('[data-href]');
  if (h) { tap(); return open(h.dataset.href); }
  const xs = e.target.closest('[data-explore]');
  if (xs) { tap(); state.exploreSeg = xs.dataset.explore; return renderExplore(); }
  const ls = e.target.closest('[data-listseg]');
  if (ls) { tap(); state.listSeg = ls.dataset.listseg; return renderList(); }
  const ts = e.target.closest('[data-trips]');
  if (ts) { tap(); state.tripsSeg = ts.dataset.trips; return renderTrips(); }
  const bl = e.target.closest('[data-list]');
  if (bl) { tap(); state.listSeg = bl.dataset.list; return go('list'); }
  const t = e.target.closest('[data-go]');
  if (t) {
    tap();
    go(t.dataset.go);
    if (t.dataset.go === 'search') $('#askInput').focus();
    return;
  }
  if (e.target.closest('#askChips button')) return ask(e.target.closest('button').textContent);
  if (e.target.id === 'speakBtn') return speak(lastText);
  if (e.target.closest('#micBtn')) return startVoice();
  if (e.target.closest('#placeBtn')) { fillPlaces(); return $('#placeSheet').showModal(); }
});
$('#askForm').addEventListener('submit', (e) => { e.preventDefault(); ask($('#askInput').value); });
$('#askInput').addEventListener('input', () => { if (!$('#askInput').value) { $('#askStart').hidden = false; $('#answer').innerHTML = ''; } });
$('#placeSheet').addEventListener('close', async () => {
  if ($('#placeSheet').returnValue !== 'ok') return;
  state.market = $('#marketSel').value || state.market;
  state.town = $('#townSel').value;
  await store.set('market', state.market);
  await store.set('town', state.town);
  await Promise.all([loadFeed(), loadPlaces()]);
  renderToday();
  renderTodayPlaces();
  if (top0()?.you) drawDetail();
});

// Deep links from widgets, the watch and Siri: shorelist://ask?q=..., shorelist://today,
// shorelist://place?id=...(&report=reviewId), shorelist://book?tour=...&place=..., shorelist://trip?session=..., shorelist://you
function route(url) {
  try {
    const u = new URL(/^https?:/.test(url) ? webLink(url) : url);
    const where = u.host || u.pathname.replace(/^\/+/, '');
    const alias = { ask: 'search', saved: 'trips' };
    const tab = alias[where] || where;
    if (tab === 'search') { go('search'); if (u.searchParams.get('q')) ask(u.searchParams.get('q')); }
    else if (tab === 'place' && u.searchParams.get('id')) { stack.length = 0; showDetail(placeScreen(u.searchParams.get('id'))); if (u.searchParams.get('report') && canSignIn()) showDetail(reportScreen(u.searchParams.get('report'), u.searchParams.get('id'))); }
    else if (tab === 'you') { stack.length = 0; showDetail(youScreen()); if (u.searchParams.get('step') === 'delete' && canSignIn()) showDetail(deleteScreen()); else if (u.searchParams.get('at') === 'account') $('#you-account, #you-about')?.scrollIntoView({ block: 'start' }); }
    else if (tab === 'trip' && u.searchParams.get('session')) {
      const trip = state.trips.find((x) => x.session === u.searchParams.get('session'));
      go('trips');
      if (trip) showDetail(trip.paid ? confirmedScreen(trip) : openedScreen(trip));
    }
    else if (tab === 'book' && u.searchParams.get('tour')) {
      stack.length = 0;
      (state.tours.size ? Promise.resolve() : loadTours()).then(() => {
        showDetail(bookScreen(u.searchParams.get('tour'), u.searchParams.get('place') || ''));
        // at=end opens at the checkout bar, for the simulator shots of the bottom of the screen.
        if (u.searchParams.get('at') === 'end') requestAnimationFrame(() => window.scrollTo(0, document.documentElement.scrollHeight));
      });
    }
    else if (TABS.includes(tab)) go(tab);
  } catch { /* ignore malformed links */ }
}
if (P.App) {
  P.App.addListener('appUrlOpen', (d) => route(d.url));
  P.App.addListener('backButton', () => { if (!back() && currentTab !== 'today') go('today'); });
  P.App.addListener('resume', () => { pendingAsk(); loadFeed().then(renderToday); afterCheckout(); });
}

// Closing the checkout sheet, or coming back to the app, checks whether the booking was paid.
function afterCheckout() {
  const top = stack[stack.length - 1];
  if (top?.opened && !top.opened.paid) return top.check();
  refreshTrips();
}
if (P.Browser) P.Browser.addListener('browserFinished', afterCheckout);

// A question asked through Siri ("Ask ShoreList") waits in the App Group until the app opens.
async function pendingAsk() {
  if (!P.WidgetBridge) return;
  try {
    const { question } = await P.WidgetBridge.takePendingAsk();
    if (question) { go('search'); ask(question); }
  } catch { /* Android and older builds have no pending ask */ }
}

// ---------- start ----------
let launchOpen = '';
(async () => {
  if (P.ShoreNav) {
    try {
      const r = await P.ShoreNav.ready();
      nativeTabs = true;
      document.documentElement.dataset.tabs = 'native';
      if (r?.tab && r.tab !== 'today') go(r.tab, true);
      if (r?.open) launchOpen = r.open;
    } catch (e) { console.info('ShoreNav unavailable:', e?.message || e); /* the Material bar stays */ }
  } else {
    console.info('ShoreNav not registered; native =', native);
  }
  state.market = (await store.get('market')) || state.market;
  state.ai = ['yes', 'no'].includes(await store.get('aiAnswers')) ? await store.get('aiAnswers') : '';
  try { const b = JSON.parse((await store.get('blockedAuthors')) || '[]'); state.blocked = Array.isArray(b) ? b.filter((t) => /^[A-Za-z0-9_-]{22}$/.test(t)).slice(0, 100) : []; } catch { state.blocked = []; }
  state.town = (await store.get('town')) || '';
  try { state.saved = JSON.parse((await store.get('saved')) || '[]'); } catch { state.saved = []; }
  try { state.mine = JSON.parse((await store.get('myReviews')) || '{}'); } catch { state.mine = {}; }
  try { state.guest = JSON.parse((await store.get('guest')) || '{}'); } catch { state.guest = {}; }
  try { state.trips = tidyTrips(JSON.parse((await store.get('trips')) || '[]')); } catch { state.trips = []; }
  if (P.App) P.App.getInfo().then((i) => { state.version = `${i.version} (${i.build})`; }).catch(() => {});
  const cached = await store.get('feedCache');
  if (cached) { try { state.feed = JSON.parse(cached); renderToday(); } catch { /* stale cache */ } }
  await Promise.all([loadFeed(), loadIndex(), loadPlaces(), loadTours()]);
  renderToday();
  renderTodayPlaces();
  if (stack.length) drawDetail();
  const cur = TABS.find((t) => !$(`[data-tab=${t}]`).hidden);
  if (cur === 'explore') renderExplore();
  if (cur === 'list') renderList();
  if (cur === 'trips') renderTrips();
  refreshTrips();
  if (P.App) { const l = await P.App.getLaunchUrl(); if (l && l.url) route(l.url); }
  if (launchOpen) route(launchOpen);
  pendingAsk();
  document.documentElement.dataset.native = String(native);
})();
