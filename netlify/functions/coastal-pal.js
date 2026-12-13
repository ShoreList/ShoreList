// Coastal pal. Uses a fast model only when OPENAI_API_KEY, XAI_API_KEY or
// ANTHROPIC_API_KEY is set. Otherwise answers from ShoreList pages and the
// shop catalog. The browser never sees a key.
const fs = require('fs');
const path = require('path');
const { corsHeaders, originAllowed, requestOrigin, clientIp, rateLimit, aiDailyCheck } = require('./_shared.js');
const knowledge = require('../../coastal-knowledge.js');

const MAX_BODY = 6000;
const MAX_Q = 400;
const RATE = { max: 20, windowMs: 60000 };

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

function allowlistText(allow) {
  return Object.keys(allow).filter(function (u) { return u.indexOf('#') === -1; }).slice(0, 80).map(function (u) { return '- ' + u; }).join('\n');
}

function systemPrompt(voiceMode) {
  return [
    'You are a ShoreList coastal guide for Wilmington, North Carolina, and Wrightsville Beach, Carolina Beach and Kure Beach.',
    'Speak as the named character: warm, brief, and specific, like a local on the dock.',
    'Use only URLs from the allowlist. Never invent a business, a price, a review, a booking count, or a weather number.',
    'If a live reading is included, repeat those figures as an estimate and say they are not a lifeguard flag.',
    'Never join the geographic name Cape Fear to the word Coast. Say Wilmington and the beaches. The river and the battleship may be named. Do not invent a nickname the site does not use.',
    'Never use an em dash or an en dash.',
    'History you may use, and must not contradict: colonial port; Moores Creek Bridge on February 27, 1776; Cornwallis occupied Wilmington in April 1781; Fort Fisher fell on January 15, 1865, and the city was the last major Confederate seaport still open to blockade runners; Fort Fisher State Historic Site is at Kure Beach, free general admission Tuesday to Saturday 9 a.m. to 5 p.m. on the Pleasure Island guide, and less than ten percent of the earthworks remain; the aquarium there closed May 26, 2026; USS North Carolina is at 1 Battleship Road across from downtown and the ship records 15 battle stars; November 10, 1898 was a white supremacist coup against the elected city government, and you must not invent a death toll; Gullah Geechee heritage is coastal and maritime, and the only current listing to cite is the Cameron Art Museum exhibition on the events guide through January 24, 2027; Wrightsville Beach had a trolley and Lumina Pavilion (opened 1905, taken down 1973), and Johnnie Mercer\'s Pier is what you can visit now; Carolina Beach boardwalk, Pleasure Island, the Fort Fisher to Southport ferry (about 35 minutes, seasonal), and Freeman Park four-wheel-drive with a paid permit; Airlie Gardens, Greenfield Lake, and the film era since the 1980s (One Tree Hill and Dawson\'s Creek; the homepage says Hollywood South).',
    'Never invent breaking news, hours, or a sold-out claim. Point seasonal questions at the events guide.',
    'For Build My Day, return four cards: Morning, Afternoon, Evening, and one shop product, using allowlist URLs only.',
    'For a history question, tell a short accurate story and include a card for the real landmark or guide.',
    'If the question is about tide, surf, water temperature, or weather, answer with the live reading numbers exactly as supplied. Do not replace them with a generic beach introduction, and do not invent a number that is not in that reading.',
    'Do not claim to be ShoreList staff, and do not call yourself a general internet model.',
    voiceMode
      ? 'voiceMode is true. The reply must be exactly two short spoken sentences. No markdown. No URLs. Put links only in cards.'
      : 'Keep the reply to four short sentences or fewer. No markdown headings.',
    'Return JSON only, with this shape: {"reply":"...","cards":[{"title":"...","url":"..."}]}',
    'cards should be three items, or four for Build My Day: places, guides, and one shop product from the allowlist.'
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

async function callOpenAICompat(key, model, url, user, voiceMode) {
  const res = await postJson(url, {
    'Content-Type': 'application/json',
    'Authorization': 'Bearer ' + key
  }, {
    model: model,
    temperature: 0.3,
    max_tokens: voiceMode ? 160 : 480,
    messages: [
      { role: 'system', content: systemPrompt(voiceMode) },
      { role: 'user', content: user }
    ]
  }, 7000);
  return { status: res.status, model: model, json: parseModelJson(messageText(res.text)) };
}

async function callAnthropic(key, user, voiceMode) {
  const res = await postJson('https://api.anthropic.com/v1/messages', {
    'Content-Type': 'application/json',
    'x-api-key': key,
    'anthropic-version': '2023-06-01'
  }, {
    model: 'claude-3-5-haiku-latest',
    max_tokens: voiceMode ? 160 : 480,
    temperature: 0.3,
    system: systemPrompt(voiceMode),
    messages: [{ role: 'user', content: user }]
  }, 7000);
  return { status: res.status, model: 'claude-3-5-haiku-latest', json: parseModelJson(messageText(res.text)) };
}

async function callModel(user, voiceMode) {
  const openai = process.env.OPENAI_API_KEY;
  const xai = process.env.XAI_API_KEY;
  const anth = process.env.ANTHROPIC_API_KEY;
  if (openai) return callOpenAICompat(openai, 'gpt-4o-mini', 'https://api.openai.com/v1/chat/completions', user, voiceMode);
  if (xai) {
    const first = await callOpenAICompat(xai, 'grok-3-mini-fast', 'https://api.x.ai/v1/chat/completions', user, voiceMode);
    if (first.json || (first.status !== 400 && first.status !== 404)) return first;
    return callOpenAICompat(xai, 'grok-3-fast', 'https://api.x.ai/v1/chat/completions', user, voiceMode);
  }
  if (anth) return callAnthropic(anth, user, voiceMode);
  return null;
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
  const pal = clip(input && input.pal, 40);
  const tele = telemetry(input && (input.live || input.telemetry));

  const rl = rateLimit('coastal-pal:' + clientIp(event), RATE.max, RATE.windowMs);
  if (!rl.ok) {
    return { statusCode: 429, headers: Object.assign({}, headers, { 'Retry-After': String(rl.retryAfter) }), body: JSON.stringify({ error: 'Too many requests' }) };
  }

  const catalog = readJson('shop-catalog.json');
  const local = knowledge.answer(q, { voiceMode: voiceMode, telemetry: tele, live: tele, catalog: catalog });
  const allow = knowledge.allowUrls(catalog);

  if (!modelReady()) return respond(200, local);

  const cap = await aiDailyCheck(event);
  if (!cap.ok) {
    local.note = 'The guide is using ShoreList pages for the rest of today.';
    return respond(200, local);
  }

  const user = [
    'Character: ' + (pal || 'Coastal pal') + '.',
    'voiceMode: ' + (voiceMode ? 'true' : 'false') + '.',
    'Question: ' + q,
    'Live reading from the visitor page. If the question is about tide, surf, water, or weather, start with these figures and do not change them: ' + [tele.air && ('air ' + tele.air), tele.water && ('water ' + tele.water), tele.surf && ('surf ' + tele.surf), tele.tide && ('next tide ' + tele.tide), tele.summary && ('summary ' + tele.summary)].filter(Boolean).join(', '),
    'Allowlist:',
    allowlistText(allow)
  ].join('\n');

  try {
    const hit = await callModel(user, voiceMode);
    const parsed = hit && hit.json;
    if (!parsed || typeof parsed.reply !== 'string' || !parsed.reply.trim()) return respond(200, local);
    let reply = voiceMode ? knowledge.twoSentences(parsed.reply) : knowledge.clean(parsed.reply).slice(0, 700);
    if (!reply) return respond(200, local);
    if (local.intent === 'conditions' && /Right now at Wrightsville Beach:/.test(local.reply)) {
      reply = voiceMode ? knowledge.twoSentences(local.reply) : local.reply;
    }
    return respond(200, {
      reply: reply,
      speak: knowledge.twoSentences(reply),
      cards: enrichShop(filterCards(parsed.cards, allow, local.cards), catalog),
      intent: local.intent,
      note: 'Guided by ShoreList pages. Live beach numbers are estimates, not a lifeguard flag.',
      source: 'model',
      model: hit.model || ''
    });
  } catch (e) {
    return respond(200, local);
  }
};

exports.modelReady = modelReady;
exports.normalizeUrl = normalizeUrl;
exports.filterCards = filterCards;
