// ShoreList app feed: one small, public, read-only JSON for the phone app, its
// home-screen and lock-screen widgets, watch complications and glasses views.
// GET /.netlify/functions/app-today?market=wilmington-nc[&town=wrightsville-beach]
//
// Everything here comes from files already published on the site
// (events-data.json, search-index.json, data/market.json). Sun times are
// computed locally with the NOAA solar equations, so the feed makes no network
// calls, needs no keys and costs nothing to run. Live conditions (tides, surf,
// water temperature) stay with the pages that already show their source.
const market = require('../../data/market.json');
const { items } = require('../../search-index.json');
const eventsData = require('../../events-data.json');

const SITE = 'https://shorelist.net';
const DEFAULT_TZ = 'America/New_York';
// Markets the app can switch between. The list itself is data/cities.json, the
// same file the app API (/api/app/v1/locations) reads, so there is one list.
// Each live city needs its local data (towns, stations) in the shape of
// data/market.json; today that is Wilmington only.
const cities = require('../../data/cities.json');
const MARKET_DATA = { [market.id]: market };
const MARKETS = cities.cities.filter((c) => c.live && MARKET_DATA[c.id]).map((c) => Object.assign({ tz: c.timezone }, MARKET_DATA[c.id]));
const DEFAULT_MARKET = MARKETS.some((m) => m.id === cities.default) ? cities.default : MARKETS[0].id;

function marketTz(m) { return m.tz || DEFAULT_TZ; }

// Calendar date (YYYY-MM-DD) for an instant in a time zone.
function localDate(now, tz) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const get = (t) => p.find((x) => x.type === t).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function addDays(ymd, n) {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// NOAA solar position equations (General Solar Position, NOAA Global Monitoring
// Laboratory). Returns sunrise and sunset as UTC instants for a calendar date,
// or null at latitudes with no rise or set that day. Accurate to about a minute.
function sunTimes(ymd, lat, lon) {
  const rad = Math.PI / 180;
  const noonUtc = Date.parse(`${ymd}T12:00:00Z`);
  const start = Date.UTC(Number(ymd.slice(0, 4)), 0, 1);
  const n = Math.floor((noonUtc - start) / 86400000) + 1;
  const g = (2 * Math.PI / 365) * (n - 1);
  const eqtime = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const cosHa = Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(decl)) - Math.tan(lat * rad) * Math.tan(decl);
  if (cosHa < -1 || cosHa > 1) return null;
  const ha = Math.acos(cosHa) / rad;
  const midnight = Date.parse(`${ymd}T00:00:00Z`);
  const at = (minutes) => new Date(midnight + Math.round(minutes * 60000)).toISOString().replace(/\.\d{3}Z$/, 'Z');
  return { sunrise: at(720 - 4 * (lon + ha) - eqtime), sunset: at(720 - 4 * (lon - ha) - eqtime) };
}

function townPoint(m, townId) {
  const pts = (m.stations && m.stations.points) || {};
  if (townId && pts[townId]) return { id: townId, ...pts[townId] };
  const first = Object.keys(pts)[0];
  return first ? { id: first, ...pts[first] } : null;
}

// An event is on a date when the date falls between its start and end (inclusive).
function onDate(e, ymd) {
  const end = e.end || e.start;
  return e.start <= ymd && ymd <= end;
}

function eventCard(e) {
  return {
    id: e.id,
    title: e.title,
    venue: e.venue || null,
    area: e.area || null,
    category: e.cat || null,
    start: e.start,
    end: e.end || e.start,
    schedule: e.sched || null,
    tickets: e.tickets || null,
    url: e.url || `${SITE}/events`,
  };
}

// Short events are better widget material than months-long exhibitions.
function spanDays(e) {
  return Math.round((Date.parse(e.end || e.start) - Date.parse(e.start)) / 86400000);
}

function build(m, now, townId) {
  const tz = marketTz(m);
  const today = localDate(now, tz);
  const weekEnd = addDays(today, 6);
  const all = (eventsData.events || []).filter((e) => e && e.start && e.title);
  const todays = all.filter((e) => onDate(e, today)).sort((a, b) => spanDays(a) - spanDays(b));
  const week = all
    .filter((e) => e.start > today && e.start <= weekEnd)
    .sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
  const pt = townPoint(m, townId);
  const sun = pt ? sunTimes(today, pt.lat, pt.lon) : null;
  const experiences = items.filter((i) => i.t === 'cat').slice(0, 8).map((i) => ({
    title: i.title,
    summary: i.sub || null,
    url: SITE + i.url,
  }));
  return {
    schema: 1,
    market: { id: m.id, name: m.name, timeZone: tz },
    markets: MARKETS.map((x) => ({ id: x.id, name: x.name })),
    towns: (m.towns || []).map((t) => ({ id: t.id, name: t.name })),
    date: today,
    generatedAt: now.toISOString().replace(/\.\d{3}Z$/, 'Z'),
    sun: sun ? { town: pt.id, ...sun, source: 'Computed with the NOAA solar equations, about one minute accuracy' } : null,
    today: { count: todays.length, events: todays.slice(0, 6).map(eventCard) },
    thisWeek: { count: week.length, events: week.slice(0, 10).map(eventCard) },
    experiences,
    eventsUpdated: eventsData.updated || null,
    links: {
      events: `${SITE}/events`,
      experiences: `${SITE}/things-to-do`,
      planner: `${SITE}/planner`,
      beaches: `${SITE}/beaches`,
      shop: `${SITE}/shop`,
      ask: `${SITE}/?ask=1`,
    },
  };
}

exports.handler = async (event) => {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    // Widgets refresh on a schedule; a ten minute edge cache keeps the feed cheap.
    'Cache-Control': 'public, max-age=300, s-maxage=600',
  };
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers, body: '' };
  if (event.httpMethod !== 'GET' && event.httpMethod !== 'HEAD') return { statusCode: 405, headers, body: '{}' };
  const q = event.queryStringParameters || {};
  const id = String(q.market || DEFAULT_MARKET).slice(0, 60);
  const m = MARKETS.find((x) => x.id === id);
  if (!m) return { statusCode: 404, headers, body: JSON.stringify({ error: 'unknown market', markets: MARKETS.map((x) => x.id) }) };
  const town = typeof q.town === 'string' && /^[a-z0-9-]{1,60}$/.test(q.town) ? q.town : null;
  const body = JSON.stringify(build(m, new Date(), town));
  return { statusCode: 200, headers, body: event.httpMethod === 'HEAD' ? '' : body };
};

exports._test = { sunTimes, localDate, onDate, build };
