const assert = require('node:assert/strict');
const { test } = require('node:test');
const { handler, _test } = require('../netlify/functions/app-today.js');

const get = (q = {}, method = 'GET') => handler({ httpMethod: method, headers: {}, queryStringParameters: q });
const minutes = (iso) => { const d = new Date(iso); return d.getUTCHours() * 60 + d.getUTCMinutes(); };

test('sun times match published NOAA values for Wrightsville Beach within three minutes', () => {
  // Typical published solstice times for Wilmington, NC: Dec 21 sunrise about 07:15 EST, sunset about 17:07 EST;
  // Jun 21 sunrise about 06:02 EDT, sunset about 20:26 EDT. The test allows three minutes either way.
  const dec = _test.sunTimes('2026-12-21', 34.2097, -77.7964);
  assert.ok(Math.abs(minutes(dec.sunrise) - (12 * 60 + 15)) <= 3, dec.sunrise);
  assert.ok(Math.abs(minutes(dec.sunset) - (22 * 60 + 7)) <= 3, dec.sunset);
  const jun = _test.sunTimes('2026-06-21', 34.2097, -77.7964);
  assert.ok(Math.abs(minutes(jun.sunrise) - (10 * 60 + 2)) <= 3, jun.sunrise);
  assert.ok(Math.abs(minutes(jun.sunset) + 24 * 60 - (24 * 60 + 26)) <= 3, jun.sunset);
});

test('local date follows the market time zone, not UTC', () => {
  assert.equal(_test.localDate(new Date('2026-12-04T03:30:00Z'), 'America/New_York'), '2026-12-03');
});

test('multi-day events count on every day they run', () => {
  const e = { start: '2026-12-01', end: '2026-12-05' };
  assert.ok(_test.onDate(e, '2026-12-03'));
  assert.ok(!_test.onDate(e, '2026-12-06'));
  assert.ok(_test.onDate({ start: '2026-12-03' }, '2026-12-03'));
});

test('feed is public, cacheable JSON with the market list and links', async () => {
  const r = await get();
  assert.equal(r.statusCode, 200);
  assert.equal(r.headers['Access-Control-Allow-Origin'], '*');
  assert.match(r.headers['Cache-Control'], /s-maxage=600/);
  const d = JSON.parse(r.body);
  assert.equal(d.market.id, 'wilmington-nc');
  assert.ok(d.markets.length >= 1);
  assert.ok(d.towns.some((t) => t.id === 'wrightsville-beach'));
  assert.ok(Array.isArray(d.today.events) && Array.isArray(d.thisWeek.events));
  assert.ok(d.experiences.every((x) => x.url.startsWith('https://shorelist.net/')));
  assert.ok(d.sun && d.sun.sunrise < d.sun.sunset);
});

test('a town picks its own sun point; bad input is ignored or refused', async () => {
  const kure = JSON.parse((await get({ town: 'kure-beach' })).body);
  assert.equal(kure.sun.town, 'kure-beach');
  const odd = JSON.parse((await get({ town: '<script>' })).body);
  assert.equal(odd.sun.town, 'wrightsville-beach');
  const unknown = await get({ market: 'nowhere' });
  assert.equal(unknown.statusCode, 404);
  assert.deepEqual(JSON.parse(unknown.body).markets, ['wilmington-nc']);
  assert.equal((await get({}, 'POST')).statusCode, 405);
  assert.equal((await get({}, 'HEAD')).body, '');
});

test('market list is data/cities.json, the same list the app API reads', async () => {
  const cities = require('../data/cities.json');
  const r = await get({});
  const d = JSON.parse(r.body);
  assert.equal(d.market.id, cities.default);
  assert.deepEqual(d.markets.map((m) => m.id), cities.cities.filter((c) => c.live).map((c) => c.id));
});
