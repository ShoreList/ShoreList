// App API: who is writing. Reviews need a signed-in account (Sign in with Apple or Google), so one
// person gets one review per place and bans stick. We verify the provider's ID token ourselves
// (RS256 against the provider's published keys), with no SDK and no paid service.
// Config (owner sets in Netlify): APP_APPLE_AUDIENCE (the iOS bundle id / Services ID, comma list ok),
// APP_GOOGLE_AUDIENCES (OAuth client ids, comma list). With neither set, writes answer 503.
const crypto = require('crypto');

const PROVIDERS = {
  apple: { iss: ['https://appleid.apple.com'], jwks: 'https://appleid.apple.com/auth/keys', aud: () => list(process.env.APP_APPLE_AUDIENCE) },
  google: { iss: ['https://accounts.google.com', 'accounts.google.com'], jwks: 'https://www.googleapis.com/oauth2/v3/certs', aud: () => list(process.env.APP_GOOGLE_AUDIENCES) },
};
function list(v) { return String(v || '').split(',').map((s) => s.trim()).filter(Boolean); }
function configured() { return Object.values(PROVIDERS).some((p) => p.aud().length > 0); }

const keyCache = new Map(); // url -> { at, keys: Map(kid -> KeyObject) }
let fetchJwks = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error('jwks ' + r.status); return r.json(); };
async function keysFor(url, kid) {
  const c = keyCache.get(url);
  if (c && Date.now() - c.at < 6 * 3600e3 && c.keys.has(kid)) return c.keys;
  const j = await fetchJwks(url);
  const keys = new Map();
  for (const k of (j && j.keys) || []) { if (k && k.kid && k.kty === 'RSA') { try { keys.set(k.kid, crypto.createPublicKey({ key: k, format: 'jwk' })); } catch (e) { /* skip bad key */ } } }
  keyCache.set(url, { at: Date.now(), keys });
  return keys;
}

const b64json = (s) => JSON.parse(Buffer.from(s, 'base64url').toString('utf8'));

// Returns { ok:true, user:{ id, provider, emailVerified } } or { ok:false, why }.
// user.id is a salted hash of provider+sub, so we never store the raw account id or email.
async function verify(authHeader) {
  const m = /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(String(authHeader || '').trim());
  if (!m) return { ok: false, why: 'missing' };
  const [h, p, s] = m[1].split('.');
  let head, claims;
  try { head = b64json(h); claims = b64json(p); } catch (e) { return { ok: false, why: 'malformed' }; }
  if (head.alg !== 'RS256' || typeof head.kid !== 'string') return { ok: false, why: 'alg' };
  const name = Object.keys(PROVIDERS).find((k) => PROVIDERS[k].iss.includes(claims.iss));
  if (!name) return { ok: false, why: 'issuer' };
  const prov = PROVIDERS[name];
  const auds = prov.aud();
  const tokenAud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!auds.length || !tokenAud.some((a) => auds.includes(a))) return { ok: false, why: 'audience' };
  const now = Math.floor(Date.now() / 1000);
  if (!(claims.exp > now - 60) || (claims.iat && claims.iat > now + 300)) return { ok: false, why: 'expired' };
  if (typeof claims.sub !== 'string' || !claims.sub) return { ok: false, why: 'subject' };
  let key;
  try { key = (await keysFor(prov.jwks, head.kid)).get(head.kid); } catch (e) { return { ok: false, why: 'keys' }; }
  if (!key) return { ok: false, why: 'kid' };
  const good = crypto.verify('RSA-SHA256', Buffer.from(h + '.' + p), key, Buffer.from(s, 'base64url'));
  if (!good) return { ok: false, why: 'signature' };
  return { ok: true, user: { id: userId(name, claims.sub), provider: name, emailVerified: claims.email_verified === true || claims.email_verified === 'true' } };
}

function userId(provider, sub) {
  const salt = process.env.APP_USER_SALT || 'shorelist-app-v1';
  return 'u_' + crypto.createHmac('sha256', salt).update(provider + ':' + sub).digest('hex').slice(0, 32);
}

function setFetchJwksForTests(fn) { fetchJwks = fn; keyCache.clear(); }

module.exports = { verify, configured, userId, setFetchJwksForTests };
