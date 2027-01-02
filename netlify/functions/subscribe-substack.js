// ShoreList: Shore Report signup. Posts to The Shore Report on Substack,
// then falls back to the existing Formspree request if Substack does not accept it.
// Never logs the email address.

const { corsHeaders, originAllowed, clientIp, rateLimitDurable } = require('./_shared.js');

const SUBSTACK = 'https://theshorereport.substack.com/api/v1/free';
const FORMSPREE = 'https://formspree.io/f/xeevzzqd';
const MAX_BODY = 2000;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function reply(event, status, body) {
  return { statusCode: status, headers: corsHeaders(event, { 'Cache-Control': 'no-store' }), body: JSON.stringify(body) };
}

function readBody(event) {
  const raw = event.isBase64Encoded ? Buffer.from(event.body || '', 'base64').toString('utf8') : String(event.body || '');
  if (raw.length > MAX_BODY) return null;
  const type = String((event.headers && (event.headers['content-type'] || event.headers['Content-Type'])) || '');
  if (/application\/json/i.test(type) || raw.trim().startsWith('{')) {
    try { return JSON.parse(raw); } catch (e) { return null; }
  }
  const out = {};
  for (const part of raw.split('&')) {
    if (!part) continue;
    const i = part.indexOf('=');
    const k = decodeURIComponent((i < 0 ? part : part.slice(0, i)).replace(/\+/g, ' '));
    const v = decodeURIComponent((i < 0 ? '' : part.slice(i + 1)).replace(/\+/g, ' '));
    out[k] = v;
  }
  return out;
}

function cleanEmail(value) {
  const email = String(value || '').trim();
  if (!email || email.length > 254 || !EMAIL.test(email)) return '';
  return email;
}

async function postJson(url, body, headers, ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: Object.assign({ Accept: 'application/json', 'Content-Type': 'application/json' }, headers || {}),
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
    return { ok: res.ok, status: res.status, data };
  } catch (e) {
    return { ok: false, status: 0, data: null };
  } finally {
    clearTimeout(timer);
  }
}

function substackAccepted(result) {
  if (!result || !result.ok) return false;
  const data = result.data || {};
  if (data.error || data.errors) return false;
  return true;
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: corsHeaders(event), body: '' };
  if (event.httpMethod !== 'POST') return reply(event, 405, { ok: false, error: 'POST only' });
  if (!originAllowed(event)) return reply(event, 403, { ok: false, error: 'Forbidden' });

  const body = readBody(event);
  if (!body) return reply(event, 400, { ok: false, error: 'Bad request' });
  const email = cleanEmail(body.email);
  const consent = String(body.consent || '').trim();
  if (!email) return reply(event, 400, { ok: false, error: 'Enter a valid email address.' });
  if (!consent) return reply(event, 400, { ok: false, error: 'Confirm that you want The Shore Report by email.' });

  const ip = clientIp(event);
  const limit = await rateLimitDurable(event, 'substack:' + ip, 6, 60000);
  if (!limit.ok) return reply(event, 429, { ok: false, error: 'Requests are temporarily limited.' });

  const source = String(body.source || '/weekly').slice(0, 120);
  const substack = await postJson(SUBSTACK, {
    email,
    first_url: 'https://shorelist.net' + (source.startsWith('/') ? source : '/weekly'),
    current_url: 'https://shorelist.net' + (source.startsWith('/') ? source : '/weekly'),
    source: 'shorelist',
  }, { 'User-Agent': 'ShoreListShoreReport/1.0' }, 8000);

  if (substackAccepted(substack)) {
    return reply(event, 200, { ok: true, subscribed: true, backup: false });
  }

  const backup = await postJson(FORMSPREE, {
    email,
    consent,
    list: 'The Shore Report',
    source,
    _subject: 'The Shore Report signup request',
  }, {}, 8000);

  if (backup.ok) return reply(event, 200, { ok: true, subscribed: false, backup: true });
  if (backup.status === 429) return reply(event, 429, { ok: false, error: 'Requests are temporarily limited.' });
  return reply(event, 502, { ok: false, error: 'Could not confirm receipt.' });
};

exports._test = { cleanEmail, substackAccepted, readBody };
