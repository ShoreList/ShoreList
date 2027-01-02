// ShoreList: shop welcome signup. Subscribes the address to Shopify email
// marketing when SHOPIFY_ADMIN_TOKEN is set, then falls back to Formspree.
// The welcome code is SHOREWELCOME15. This function never creates or edits discounts.
// Never logs the email address.

const { corsHeaders, originAllowed, clientIp, rateLimitDurable } = require('./_shared.js');

const FORMSPREE = 'https://formspree.io/f/xeevzzqd';
const STORE = 'https://shorelist.myshopify.com';
const API = STORE + '/admin/api/2025-10/graphql.json';
const CODE = 'SHOREWELCOME15';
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

async function shopify(token, query, variables) {
  const result = await postJson(API, { query, variables }, { 'X-Shopify-Access-Token': token }, 8000);
  if (!result.ok || !result.data || result.data.errors) return null;
  return result.data.data || null;
}

async function subscribeShopify(email) {
  const token = String(process.env.SHOPIFY_ADMIN_TOKEN || '').trim();
  if (!token) return { subscribed: false, reason: 'no-token' };
  const consent = {
    marketingState: 'SUBSCRIBED',
    marketingOptInLevel: 'SINGLE_OPT_IN',
    consentUpdatedAt: new Date().toISOString(),
  };
  const created = await shopify(token, `mutation Create($input: CustomerInput!) {
    customerCreate(input: $input) { customer { id } userErrors { field message } }
  }`, { input: { email, emailMarketingConsent: consent, tags: ['shorelist-shop-welcome'] } });
  if (created && created.customerCreate && created.customerCreate.customer && created.customerCreate.customer.id) {
    return { subscribed: true };
  }
  const found = await shopify(token, `query Find($id: CustomerIdentifierInput!) {
    customerByIdentifier(identifier: $id) { id }
  }`, { id: { emailAddress: email } });
  const id = found && found.customerByIdentifier && found.customerByIdentifier.id;
  if (!id) return { subscribed: false, reason: 'shopify' };
  const updated = await shopify(token, `mutation Consent($input: CustomerEmailMarketingConsentUpdateInput!) {
    customerEmailMarketingConsentUpdate(input: $input) { customer { id } userErrors { field message } }
  }`, { input: { customerId: id, emailMarketingConsent: consent } });
  const errors = updated && updated.customerEmailMarketingConsentUpdate && updated.customerEmailMarketingConsentUpdate.userErrors;
  if (updated && updated.customerEmailMarketingConsentUpdate && updated.customerEmailMarketingConsentUpdate.customer && !(errors && errors.length)) {
    return { subscribed: true };
  }
  return { subscribed: false, reason: 'shopify' };
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: corsHeaders(event), body: '' };
  if (event.httpMethod !== 'POST') return reply(event, 405, { ok: false, error: 'POST only' });
  if (!originAllowed(event)) return reply(event, 403, { ok: false, error: 'Forbidden' });

  const body = readBody(event);
  if (!body) return reply(event, 400, { ok: false, error: 'Bad request' });
  const email = cleanEmail(body.email);
  const consent = String(body.email_marketing_consent || body.consent || '').trim();
  if (!email) return reply(event, 400, { ok: false, error: 'Enter a valid email address.' });
  if (consent !== 'yes' && consent !== 'shop-welcome-v1') {
    return reply(event, 400, { ok: false, error: 'Confirm that you want shop emails.' });
  }

  const ip = clientIp(event);
  const limit = await rateLimitDurable(event, 'shopsub:' + ip, 6, 60000);
  if (!limit.ok) return reply(event, 429, { ok: false, error: 'Requests are temporarily limited.' });

  const shop = await subscribeShopify(email);
  const backup = await postJson(FORMSPREE, {
    email,
    email_marketing_consent: 'yes',
    consent_captured_at: new Date().toISOString(),
    list: 'ShoreList shop email requests',
    source: String(body.source || '/shop').slice(0, 120),
    _subject: 'ShoreList email permission and welcome code request',
  }, {}, 8000);

  if (shop.subscribed) {
    return reply(event, 200, { ok: true, subscribed: true, backup: !!backup.ok, code: CODE, percent: 15 });
  }
  if (backup.ok) {
    return reply(event, 200, { ok: true, subscribed: false, backup: true, code: CODE, percent: 15 });
  }
  if (backup.status === 429) return reply(event, 429, { ok: false, error: 'Requests are temporarily limited.' });
  return reply(event, 502, { ok: false, error: 'Could not confirm receipt.' });
};

exports._test = { cleanEmail, CODE };
