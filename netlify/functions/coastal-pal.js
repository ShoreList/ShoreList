// Coastal pal. Answers only from ShoreList's own pages, listings and shop catalog (coastal-knowledge.js).
// Rules based: no AI model, no paid inference and no outside AI service (master mandate, Dec 2, 2026).
const fs = require('fs');
const path = require('path');
const { corsHeaders, originAllowed, requestOrigin, clientIp, rateLimit } = require('./_shared.js');
const knowledge = require('../../coastal-knowledge.js');

const MAX_BODY = 14000;
const MAX_Q = 400;
const RATE = { max: 20, windowMs: 60000 };
const PAL_IDS = { alligator: 1, shark: 1, pelican: 1, eagle: 1, fish: 1, heron: 1, stingray: 1, crab: 1 };
const KEY_PAGES = ['/guide', '/planner', '/beaches', '/shop', '/wrightsville-beach', '/carolina-beach', '/kure-beach', '/downtown', '/wilmington-weather', '/events', '/events/this-weekend', '/shore-picks', '/things-to-do', '/pleasure-island', '/masonboro-island', '/wilmington-nc-parking', '/cams'];

function readJson(name) {
  const dirs = [path.join(__dirname, '..', '..'), __dirname, process.env.LAMBDA_TASK_ROOT || '/var/task', process.cwd()];
  for (const d of dirs) {
    try { return JSON.parse(fs.readFileSync(path.join(d, name), 'utf8')); } catch (e) { /* next path */ }
  }
  return null;
}

function palOriginOk(event) {
  if (originAllowed(event)) return true;
  const o = requestOrigin(event);
  if (!o) return false;
  let host = '';
  try { host = new URL(o).hostname.toLowerCase(); } catch (e) { return false; }
  const extras = [process.env.DEPLOY_PRIME_URL, process.env.DEPLOY_URL, process.env.URL];
  for (const u of extras) {
    if (!u) continue;
    try { if (new URL(u).origin === o) return true; } catch (e) { /* skip */ }
  }
  if (!host.endsWith('.netlify.app')) return false;
  return host.indexOf('shorelist') !== -1 || host === 'stellular-yeot-4f4d8a.netlify.app' || host.endsWith('--stellular-yeot-4f4d8a.netlify.app');
}

function clip(s, n) {
  return String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);
}

function telemetry(raw) {
  const t = raw && typeof raw === 'object' ? raw : {};
  return {
    air: clip(t.air, 32),
    water: clip(t.water, 32),
    surf: clip(t.surf, 32),
    tide: clip(t.tide, 48),
    summary: clip(t.summary, 180),
    spot: clip(t.spot, 40)
  };
}

function palIdOf(input) {
  const id = clip(input && input.palId, 24).toLowerCase();
  if (PAL_IDS[id]) return id;
  const legacy = clip(input && input.pal, 24).toLowerCase();
  if (PAL_IDS[legacy]) return legacy;
  return '';
}

function clipHistory(raw, q) {
  const turns = [];
  const list = Array.isArray(raw) ? raw : [];
  for (let i = 0; i < list.length; i++) {
    const t = list[i];
    if (!t || typeof t !== 'object') continue;
    const role = t.role === 'user' || t.role === 'assistant' ? t.role : '';
    if (!role) continue;
    const content = clip(knowledge.clean(t.content), 500);
    if (!content) continue;
    turns.push({ role: role, content: content });
  }
  const out = turns.slice(-8);
  const current = clip(q, 500);
  if (current && out.length && out[out.length - 1].role === 'user' && out[out.length - 1].content === current) out.pop();
  return out;
}

function normalizeUrl(u) {
  const s = String(u || '').trim();
  if (!s) return '';
  try {
    if (s.charAt(0) === '/') return s;
    const url = new URL(s);
    if (url.protocol !== 'https:') return '';
    if (url.hostname === 'shorelist.net' || url.hostname === 'www.shorelist.net') return url.pathname + url.hash;
  } catch (e) { return ''; }
  return '';
}

function filterCards(cards, allow, localCards) {
  const out = [];
  const seen = {};
  (Array.isArray(cards) ? cards : []).forEach(function (c) {
    if (!c || out.length >= 4) return;
    const url = normalizeUrl(c.url);
    const key = url.split('#')[0];
    if (!url || (!allow[url] && !allow[key]) || seen[url]) return;
    seen[url] = 1;
    out.push({
      kind: c.kind || 'link',
      title: knowledge.clean(c.title).slice(0, 120) || 'ShoreList',
      text: knowledge.clean(c.text).slice(0, 180),
      url: url,
      img: '',
      alt: '',
      price: ''
    });
  });
  (localCards || []).forEach(function (c) {
    if (out.length >= 4 || seen[c.url]) return;
    seen[c.url] = 1;
    out.push(c);
  });
  return out.slice(0, 4);
}

function allowUrlList(allow) {
  const keys = Object.keys(allow || {}).filter(function (u) { return u.charAt(0) === '/' && u.indexOf('#') === -1; });
  function rank(u) {
    const i = KEY_PAGES.indexOf(u);
    if (i !== -1) return i;
    if (u.indexOf('/shop/products/') === 0) return 1000;
    if (u.indexOf('/things-to-do/') === 0 || u.indexOf('/guides/') === 0) return 2000;
    return 3000;
  }
  keys.sort(function (a, b) {
    const d = rank(a) - rank(b);
    if (d) return d;
    return a < b ? -1 : a > b ? 1 : 0;
  });
  return keys.slice(0, 180);
}

exports.handler = async function (event) {
  const headers = corsHeaders(event, { 'Cache-Control': 'no-store' });
  const respond = (statusCode, body) => ({ statusCode: statusCode, headers: headers, body: JSON.stringify(body || {}) });
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: headers, body: '' };
  if (event.httpMethod !== 'POST') return respond(405, { error: 'POST only' });
  if (!palOriginOk(event)) return respond(403, { error: 'Origin not allowed' });
  const size = Buffer.byteLength(event.body || '', event.isBase64Encoded ? 'base64' : 'utf8');
  if (size > MAX_BODY) return respond(413, { error: 'Too large' });

  let input;
  try {
    input = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || '', 'base64').toString('utf8') : (event.body || '{}'));
  } catch (e) {
    return respond(400, { error: 'Bad JSON' });
  }
  const q = clip(input && input.q, MAX_Q);
  if (q.length < 2) return respond(400, { error: 'Ask a question' });
  const voiceMode = !!(input && input.voiceMode);
  const tele = telemetry(input && (input.live || input.telemetry));

  const rl = rateLimit('coastal-pal:' + clientIp(event), RATE.max, RATE.windowMs);
  if (!rl.ok) {
    return { statusCode: 429, headers: Object.assign({}, headers, { 'Retry-After': String(rl.retryAfter) }), body: JSON.stringify({ error: 'Too many requests' }) };
  }

  const catalog = readJson('shop-catalog.json');
  return respond(200, knowledge.answer(q, { voiceMode: voiceMode, telemetry: tele, live: tele, catalog: catalog }));
};

exports.normalizeUrl = normalizeUrl;
exports.filterCards = filterCards;
exports.clipHistory = clipHistory;
exports.palIdOf = palIdOf;
exports.allowUrlList = allowUrlList;
