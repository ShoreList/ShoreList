// Coastal pal. Uses OpenAI, xAI, or Anthropic when that key is set.
// Otherwise calls ShoreList's Cloudflare Workers AI guide. The browser never sees a key.
// If that call fails or times out, the reply falls back to ShoreList pages.
const fs = require('fs');
const path = require('path');
const { corsHeaders, originAllowed, requestOrigin, clientIp, rateLimit, aiDailyCheck } = require('./_shared.js');
const knowledge = require('../../coastal-knowledge.js');

const MAX_BODY = 14000;
const MAX_Q = 400;
const RATE = { max: 20, windowMs: 60000 };
const WORKERS_CHAT = 'https://coastal-pal-ai.shorelist-ai.workers.dev/chat';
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

function appendLocal(cards, localCards) {
  const seen = {};
  const out = (cards || []).slice();
  out.forEach(function (c) { if (c && c.url) seen[c.url] = 1; });
  (localCards || []).forEach(function (c) {
    if (!c || !c.url || out.length >= 4 || seen[c.url]) return;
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

function allowlistText(allow) {
  return allowUrlList(allow).slice(0, 80).map(function (u) { return '- ' + u; }).join('\n');
}

function localTopic(intent) {
  return !!intent && intent !== 'general';
}

function systemPrompt(voiceMode) {
  return [
    'You are a ShoreList coastal guide for Wilmington, North Carolina, and Wrightsville Beach, Carolina Beach and Kure Beach.',
    'You are also a careful general assistant. Answer world knowledge questions clearly: places, history, science, and practical facts. For a question that is not about Wilmington, the beaches, tours, dining, or the ShoreList shop, do not attach local cards or a local pitch.',
    'When the question is about Wilmington and the beaches, stay specific, like a local on the dock, and use only URLs from the allowlist.',
    'Use the earlier messages. Stay consistent with what you and the visitor already said.',
    'Never invent a business, a price, a review, a booking count, or a weather number.',
    'If a live reading is included, repeat those figures as an estimate and say they are not a lifeguard flag.',
    'Never join the geographic name Cape Fear to the word Coast. Say Wilmington and the beaches. The river and the battleship may be named. Do not invent a nickname the site does not use.',
    'Never use an em dash or an en dash.',
    'History you may use, and must not contradict: colonial port; Moores Creek Bridge on February 27, 1776; Cornwallis occupied Wilmington in April 1781; Fort Fisher fell on January 15, 1865, and the city was the last major Confederate seaport still open to blockade runners; Fort Fisher State Historic Site is at Kure Beach, free general admission Tuesday to Saturday 9 a.m. to 5 p.m. on the Pleasure Island guide, and less than ten percent of the earthworks remain; the aquarium there closed May 26, 2026; USS North Carolina is at 1 Battleship Road across from downtown and the ship records 15 battle stars; November 10, 1898 was a white supremacist coup against the elected city government, and you must not invent a death toll; Gullah Geechee heritage is coastal and maritime, and the only current listing to cite is the Cameron Art Museum exhibition on the events guide through January 24, 2027; Wrightsville Beach had a trolley and Lumina Pavilion (opened 1905, taken down 1973), and Johnnie Mercer\'s Pier is what you can visit now; Carolina Beach boardwalk, Pleasure Island, the Fort Fisher to Southport ferry (about 35 minutes, seasonal), and Freeman Park four-wheel-drive with a paid permit; Airlie Gardens, Greenfield Lake, and the film era since the 1980s (One Tree Hill and Dawson\'s Creek; the homepage says Hollywood South).',
    'Never invent breaking news, hours, or a sold-out claim. Point seasonal questions at the events guide.',
    'For Build My Day, return four cards: Morning, Afternoon, Evening, and one shop product, using allowlist URLs only.',
    'For a history question, tell a short accurate story and include a card for the real landmark or guide.',
    'If the question is about tide, surf, water temperature, or weather, answer with the live reading numbers exactly as supplied. Do not replace them with a generic beach introduction, and do not invent a number that is not in that reading.',
    'Do not claim to be ShoreList staff.',
    voiceMode
      ? 'voiceMode is true. The reply must be exactly two short spoken sentences. No markdown. No URLs. Put links only in cards.'
      : 'Keep a Wilmington answer to four short sentences or fewer. A general world answer may use up to six short sentences. No markdown headings.',
    'Return JSON only, with this shape: {"reply":"...","cards":[{"title":"...","url":"..."}]}',
    'For a Wilmington question, cards should be three items, or four for Build My Day: places, guides, and one shop product from the allowlist. For a general world question, return an empty cards array.'
  ].join(' ');
}

async function postJson(url, headers, body, ms) {
  const ctrl = typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(ms || 7000) : null;
  const res = await fetch(url, { method: 'POST', headers: headers, body: JSON.stringify(body), signal: ctrl || undefined });
  const text = await res.text();
  return { status: res.status, text: text };
}

function messageText(payload) {
  try {
    const j = JSON.parse(payload);
    if (j.choices && j.choices[0] && j.choices[0].message) return String(j.choices[0].message.content || '');
    if (j.content && j.content[0] && j.content[0].text) return String(j.content[0].text || '');
  } catch (e) { /* plain text */ }
  return '';
}

function parseModelJson(text) {
  const raw = String(text || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try { return JSON.parse(raw.slice(start, end + 1)); } catch (e) { return null; }
}

function chatTurns(history, user) {
  const msgs = (history || []).map(function (h) { return { role: h.role, content: h.content }; });
  msgs.push({ role: 'user', content: user });
  return msgs;
}

async function callOpenAICompat(key, model, url, user, voiceMode, history) {
  const res = await postJson(url, {
    'Content-Type': 'application/json',
    'Authorization': 'Bearer ' + key
  }, {
    model: model,
    temperature: 0.3,
    max_tokens: voiceMode ? 180 : 640,
    messages: [{ role: 'system', content: systemPrompt(voiceMode) }].concat(chatTurns(history, user))
  }, 7000);
  return { status: res.status, model: model, json: parseModelJson(messageText(res.text)) };
}

async function callAnthropic(key, user, voiceMode, history) {
  const res = await postJson('https://api.anthropic.com/v1/messages', {
    'Content-Type': 'application/json',
    'x-api-key': key,
    'anthropic-version': '2023-06-01'
  }, {
    model: 'claude-3-5-haiku-latest',
    max_tokens: voiceMode ? 180 : 640,
    temperature: 0.3,
    system: systemPrompt(voiceMode),
    messages: chatTurns(history, user)
  }, 7000);
  return { status: res.status, model: 'claude-3-5-haiku-latest', json: parseModelJson(messageText(res.text)) };
}

async function callModel(user, voiceMode, history) {
  const openai = process.env.OPENAI_API_KEY;
  const xai = process.env.XAI_API_KEY;
  const anth = process.env.ANTHROPIC_API_KEY;
  if (openai) return callOpenAICompat(openai, 'gpt-4o-mini', 'https://api.openai.com/v1/chat/completions', user, voiceMode, history);
  if (xai) {
    const first = await callOpenAICompat(xai, 'grok-3-mini-fast', 'https://api.x.ai/v1/chat/completions', user, voiceMode, history);
    if (first.json || (first.status !== 400 && first.status !== 404)) return first;
    return callOpenAICompat(xai, 'grok-3-fast', 'https://api.x.ai/v1/chat/completions', user, voiceMode, history);
  }
  if (anth) return callAnthropic(anth, user, voiceMode, history);
  return null;
}

async function callWorkers(q, palId, voiceMode, tele, history, allowUrls) {
  const res = await postJson(WORKERS_CHAT, {
    'Content-Type': 'application/json',
    'Origin': 'https://shorelist.net'
  }, {
    q: q,
    pal: palId,
    voiceMode: !!voiceMode,
    live: tele,
    history: history,
    allowUrls: allowUrls
  }, 12000);
  if (res.status < 200 || res.status >= 300) throw new Error('workers status ' + res.status);
  try { return JSON.parse(res.text); } catch (e) { throw new Error('workers json'); }
}

function enrichShop(cards, catalog) {
  const items = (catalog && catalog.items) || [];
  return (cards || []).map(function (c) {
    const m = String(c.url || '').match(/^\/shop\/products\/([^#?]+)/);
    if (!m) return c;
    const item = items.find(function (it) { return it.id === decodeURIComponent(m[1]); });
    if (!item) return c;
    c.kind = 'shop';
    c.title = item.name || c.title;
    c.price = knowledge.money(item.price, !!item.from);
    c.text = c.price ? (c.price + ' in the ShoreList shop.') : c.text;
    c.img = knowledge.thumb(item.img || item.studio || '');
    if (!/^https:\/\/cdn\.shopify\.com\//.test(c.img)) c.img = '';
    c.alt = item.alt || c.alt;
    return c;
  });
}

function workersOk(parsed) {
  if (!parsed || typeof parsed.reply !== 'string') return false;
  const reply = parsed.reply.trim();
  if (reply.length < 2) return false;
  if (/\[object Object\]/.test(reply)) return false;
  return true;
}

function shapeAnswer(parsed, local, allow, catalog, voiceMode, source, model, tele, history) {
  if (!parsed || typeof parsed.reply !== 'string' || !parsed.reply.trim()) return null;
  let reply = voiceMode ? knowledge.twoSentences(parsed.speak || parsed.reply) : knowledge.clean(parsed.reply).slice(0, 900);
  if (!reply || /\[object Object\]/.test(reply)) return null;
  const measured = local.intent === 'conditions' && /Right now at Wrightsville Beach:/.test(local.reply);
  const figures = [tele && tele.air, tele && tele.water, tele && tele.surf, tele && tele.tide].filter(Boolean);
  const quoted = figures.some(function (f) { return reply.indexOf(f) !== -1; });
  const continued = history && history.length;
  if (measured && (!quoted || !continued)) reply = voiceMode ? knowledge.twoSentences(local.reply) : local.reply;
  else if (measured && quoted && !/lifeguard flag/.test(reply)) {
    const note = ' That reading is an estimate, not a lifeguard flag.';
    reply = voiceMode ? knowledge.twoSentences(reply + note) : knowledge.clean(reply + note).slice(0, 900);
  }
  let cards = enrichShop(filterCards(parsed.cards, allow, []), catalog);
  if (localTopic(local.intent)) cards = appendLocal(cards, local.cards);
  const speak = (measured && (!quoted || !continued)) ? knowledge.twoSentences(reply) : knowledge.twoSentences(parsed.speak || reply);
  return {
    reply: reply,
    speak: speak,
    cards: cards,
    intent: local.intent,
    voice: clip(parsed.voice, 48),
    note: local.intent === 'general'
      ? 'Live guide for Wilmington and general questions. Beach numbers, when shown, are estimates and not a lifeguard flag.'
      : 'Guided by ShoreList pages. Live beach numbers are estimates, not a lifeguard flag.',
    source: source,
    model: clip(model, 80)
  };
}

function modelReady() {
  return !!(process.env.OPENAI_API_KEY || process.env.XAI_API_KEY || process.env.ANTHROPIC_API_KEY);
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
  const palName = clip(input && input.pal, 40);
  const palId = palIdOf(input);
  const history = clipHistory(input && input.history, q);
  const tele = telemetry(input && (input.live || input.telemetry));

  const rl = rateLimit('coastal-pal:' + clientIp(event), RATE.max, RATE.windowMs);
  if (!rl.ok) {
    return { statusCode: 429, headers: Object.assign({}, headers, { 'Retry-After': String(rl.retryAfter) }), body: JSON.stringify({ error: 'Too many requests' }) };
  }

  const catalog = readJson('shop-catalog.json');
  const local = knowledge.answer(q, { voiceMode: voiceMode, telemetry: tele, live: tele, catalog: catalog });
  const allow = knowledge.allowUrls(catalog);

  if (!modelReady()) {
    try {
      const parsed = await callWorkers(q, palId, voiceMode, tele, history, allowUrlList(allow));
      if (!workersOk(parsed)) return respond(200, local);
      const body = shapeAnswer(parsed, local, allow, catalog, voiceMode, parsed && parsed.source ? parsed.source : 'workers-ai', parsed && parsed.model, tele, history);
      if (!body) return respond(200, local);
      return respond(200, body);
    } catch (e) {
      return respond(200, local);
    }
  }

  const cap = await aiDailyCheck(event);
  if (!cap.ok) {
    local.note = 'The guide is using ShoreList pages for the rest of today.';
    return respond(200, local);
  }

  const user = [
    'Character: ' + (palName || palId || 'Coastal pal') + '.',
    'voiceMode: ' + (voiceMode ? 'true' : 'false') + '.',
    'Question: ' + q,
    'Live reading from the visitor page. If the question is about tide, surf, water, or weather, start with these figures and do not change them: ' + [tele.air && ('air ' + tele.air), tele.water && ('water ' + tele.water), tele.surf && ('surf ' + tele.surf), tele.tide && ('next tide ' + tele.tide), tele.summary && ('summary ' + tele.summary)].filter(Boolean).join(', '),
    'Allowlist:',
    allowlistText(allow)
  ].join('\n');

  try {
    const hit = await callModel(user, voiceMode, history);
    const body = shapeAnswer(hit && hit.json, local, allow, catalog, voiceMode, 'model', hit && hit.model, tele, history);
    if (!body) return respond(200, local);
    return respond(200, body);
  } catch (e) {
    return respond(200, local);
  }
};

exports.modelReady = modelReady;
exports.normalizeUrl = normalizeUrl;
exports.filterCards = filterCards;
exports.clipHistory = clipHistory;
exports.palIdOf = palIdOf;
exports.allowUrlList = allowUrlList;
