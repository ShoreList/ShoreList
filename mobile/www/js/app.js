import { answer } from './ask.js';

const SITE = 'https://shorelist.net';
const FEED = `${SITE}/.netlify/functions/app-today`;
const cap = window.Capacitor;
const native = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
// Native plugins on device; every call site has a web fallback.
const P = {};
if (native && cap.registerPlugin) {
  for (const n of ['Preferences', 'Browser', 'Haptics', 'App', 'SpeechRecognition', 'WidgetBridge', 'ShoreNav']) P[n] = cap.registerPlugin(n);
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

const state = { market: 'wilmington-nc', town: '', feed: null, index: null, saved: [] };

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

async function loadIndex() {
  // Fresh listings from the site, with a copy bundled in the app for first launch offline.
  state.index = await getJSON(`${SITE}/search-index.json`, 'data/search-index.json');
}

// ---------- rendering ----------
const bookmark = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4V3Z"/></svg>';
function isSaved(url) { return state.saved.some((s) => s.url === url); }
function card(it) {
  const pressed = isSaved(it.url);
  return `<li class="card"><a href="${esc(it.url)}" data-open><span class="t">${esc(it.title)}</span>${it.sub ? `<span class="s">${esc(it.sub)}</span>` : ''}</a>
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
  $('#exploreList').innerHTML = (f.experiences || []).map((x) => `<li><a href="${esc(x.url)}" data-open>${esc(x.title)}</a></li>`).join('')
    + `<li><a href="${esc(f.links.beaches)}" data-open>Beaches</a></li><li><a href="${esc(f.links.planner)}" data-open>Trip planner</a></li>`
    + `<li><a href="${esc(f.links.shop || `${SITE}/shop`)}" data-open>Shop</a></li>`;
  const m = f.markets?.find((x) => x.id === state.market);
  const town = f.towns?.find((x) => x.id === state.town);
  $('#placeName').textContent = town ? `${town.name}, ${m?.name?.split(',').pop()?.trim() || ''}`.replace(/, $/, '') : m?.name || 'Wilmington, NC';
}

function renderSaved() {
  $('#savedList').innerHTML = state.saved.map(card).join('');
  $('#savedEmpty').hidden = state.saved.length > 0;
}

// ---------- tabs ----------
// Today, Explore, The List, Trips, and Search or ask. On iOS the system tab bar
// (ShoreNav) owns selection and tells the page; elsewhere the Material bar does.
const TABS = ['today', 'explore', 'list', 'trips', 'search'];
let nativeTabs = false;
function go(tab, fromNative = false) {
  if (!TABS.includes(tab)) tab = 'today';
  document.querySelectorAll('.pane').forEach((p) => { p.hidden = p.dataset.tab !== tab; });
  document.querySelectorAll('.tabs [data-go]').forEach((b) => {
    if (b.dataset.go === tab) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  if (nativeTabs && !fromNative) P.ShoreNav.select({ tab }).catch(() => {});
  if (tab === 'trips') renderSaved();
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
function ask(q) {
  q = String(q || '').trim();
  if (!q) return;
  $('#askInput').value = q;
  const a = answer(q, { feed: state.feed, index: state.index });
  lastText = [a.text, ...a.items.map((i) => i.title)].join('. ');
  $('#answer').innerHTML = `<p>${esc(a.text)}<button type="button" class="speak" id="speakBtn">Read aloud</button></p>
    <ul class="cards">${a.items.map(card).join('')}</ul>
    ${a.link ? `<p><a href="${esc(a.link)}" data-open>See all on ShoreList</a></p>` : ''}
    <p class="src">Matched from ShoreList listings. Not AI.</p>`;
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
  const s = e.target.closest('[data-save]');
  if (s) {
    tap();
    const it = JSON.parse(s.dataset.save);
    state.saved = isSaved(it.url) ? state.saved.filter((x) => x.url !== it.url) : [it, ...state.saved].slice(0, 200);
    await store.set('saved', JSON.stringify(state.saved));
    document.querySelectorAll('[data-save]').forEach((b) => { const u = JSON.parse(b.dataset.save).url; b.setAttribute('aria-pressed', String(isSaved(u))); });
    if (!$('[data-tab=trips]').hidden) renderSaved();
    return;
  }
  const t = e.target.closest('[data-go]');
  if (t) {
    tap();
    go(t.dataset.go);
    if (t.dataset.go === 'search') $('#askInput').focus();
    return;
  }
  if (e.target.closest('#askChips button')) return ask(e.target.textContent);
  if (e.target.id === 'speakBtn') return speak(lastText);
  if (e.target.closest('#micBtn')) return startVoice();
  if (e.target.closest('#placeBtn')) { fillPlaces(); return $('#placeSheet').showModal(); }
});
$('#askForm').addEventListener('submit', (e) => { e.preventDefault(); ask($('#askInput').value); });
$('#placeSheet').addEventListener('close', async () => {
  if ($('#placeSheet').returnValue !== 'ok') return;
  state.market = $('#marketSel').value || state.market;
  state.town = $('#townSel').value;
  await store.set('market', state.market);
  await store.set('town', state.town);
  await loadFeed();
  renderToday();
});

// Deep links from widgets, the watch and Siri: shorelist://ask?q=..., shorelist://today
function route(url) {
  try {
    const u = new URL(url);
    const where = u.host || u.pathname.replace(/^\/+/, '');
    const alias = { ask: 'search', saved: 'trips' };
    const tab = alias[where] || where;
    if (tab === 'search') { go('search'); if (u.searchParams.get('q')) ask(u.searchParams.get('q')); }
    else if (TABS.includes(tab)) go(tab);
  } catch { /* ignore malformed links */ }
}
if (P.App) {
  P.App.addListener('appUrlOpen', (d) => route(d.url));
  P.App.addListener('resume', () => { pendingAsk(); loadFeed().then(renderToday); });
}

// A question asked through Siri ("Ask ShoreList") waits in the App Group until the app opens.
async function pendingAsk() {
  if (!P.WidgetBridge) return;
  try {
    const { question } = await P.WidgetBridge.takePendingAsk();
    if (question) { go('search'); ask(question); }
  } catch { /* Android and older builds have no pending ask */ }
}

// ---------- start ----------
(async () => {
  if (P.ShoreNav) {
    try {
      const r = await P.ShoreNav.ready();
      nativeTabs = true;
      document.documentElement.dataset.tabs = 'native';
      if (r?.tab && r.tab !== 'today') go(r.tab, true);
    } catch (e) { console.info('ShoreNav unavailable:', e?.message || e); /* the Material bar stays */ }
  } else {
    console.info('ShoreNav not registered; native =', native);
  }
  state.market = (await store.get('market')) || state.market;
  state.town = (await store.get('town')) || '';
  try { state.saved = JSON.parse((await store.get('saved')) || '[]'); } catch { state.saved = []; }
  const cached = await store.get('feedCache');
  if (cached) { try { state.feed = JSON.parse(cached); renderToday(); } catch { /* stale cache */ } }
  await Promise.all([loadFeed(), loadIndex()]);
  renderToday();
  if (P.App) { const l = await P.App.getLaunchUrl(); if (l && l.url) route(l.url); }
  pendingAsk();
  document.documentElement.dataset.native = String(native);
})();
