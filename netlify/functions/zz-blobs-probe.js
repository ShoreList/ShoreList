// TEMPORARY diagnostic for a deploy preview only. Never merged. Prints key names and booleans, no values.
const S = require('./_shared.js');
exports.handler = async (event) => {
  const out = { hasBlobs: typeof event.blobs === 'string', keys: [], hasUncached: false, uncachedHttps: false, strongGet: 'not run' };
  try { const d = JSON.parse(Buffer.from(event.blobs || '', 'base64').toString('utf8')); out.keys = Object.keys(d || {}).sort(); out.hasUncached = typeof d.url_uncached === 'string'; out.uncachedHttps = out.hasUncached && d.url_uncached.startsWith('https://'); } catch (e) { out.keys = ['decode failed']; }
  try { const st = S.getBlobStore(event, 'diag-probe'); const v = st ? await st.get('nothing-here') : 'no store'; out.strongGet = v === null ? 'ok' : String(typeof v); } catch (e) { out.strongGet = (e && e.name) || 'error'; }
  return { statusCode: 200, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' }, body: JSON.stringify(out) };
};
