// ShoreList shop bot ("Tidebot") endpoint.
//
// Tidebot is rules-based: the page ranks the live shop catalog in the browser with
// simple matching rules, and this endpoint never calls an AI model or a paid API.
// It stays as a stable URL for older cached pages and always answers ok:false with
// reason "off", which tells those pages to keep their instant, in-browser picks.
const { corsHeaders, originAllowed } = require('./_shared.js');

exports.handler = async (event) => {
  const headers = corsHeaders(event, { 'Cache-Control': 'no-store' });
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers, body: '' };
  if (event.httpMethod !== 'POST') return { statusCode: 405, headers, body: '{}' };
  if (!originAllowed(event)) return { statusCode: 403, headers, body: '{}' };
  return { statusCode: 200, headers, body: JSON.stringify({ ok: false, reason: 'off' }) };
};
