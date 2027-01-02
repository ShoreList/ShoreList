// Renders events-data.json into static HTML so search engines and AI crawlers (which mostly do not run JavaScript)
// can read every event: a static list + Event JSON-LD inside events.html, and one page per area under /events/.
// Run after tools/refresh-events.mjs:  node tools/build-events-pages.mjs
import fs from 'node:fs';
import { plainPlace } from './plain-place.mjs';

const SITE = 'https://shorelist.net';
const data = JSON.parse(fs.readFileSync('events-data.json', 'utf8'));
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const esc = (s) => plainPlace(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const d = (s) => new Date(s + 'T12:00:00Z');
const nice = (s) => { const x = d(s); return DOW[x.getUTCDay()] + ', ' + MON[x.getUTCMonth()] + ' ' + x.getUTCDate() + ', ' + x.getUTCFullYear(); };
const short = (s) => { const x = d(s); return MON[x.getUTCMonth()] + ' ' + x.getUTCDate(); };
const eff = (e) => (e.start < today ? today : e.start);
const addDays = (s, n) => { const x = d(s); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const endedBanner = '<p class="ev-ended" role="status">This event has ended. <a href="/events/this-weekend">See what\'s on this weekend</a>.</p>';
const all = (data.events || []).filter((e) => e.end >= today)
  .sort((a, b) => eff(a).localeCompare(eff(b)) || (a.end !== a.start) - (b.end !== b.start) || a.title.localeCompare(b.title));

const CITY = { 'Downtown': 'Wilmington', 'Greater Wilmington': 'Wilmington', 'Wrightsville Beach': 'Wrightsville Beach', 'Carolina Beach': 'Carolina Beach', 'Kure Beach': 'Kure Beach' };
function iso(date, time) {
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(time || '');
  if (!m) return date;
  let h = +m[1] % 12; if (/pm/i.test(m[3])) h += 12;
  // America/New_York offset: EDT (-04:00) from the second Sunday of March to the first Sunday of November, else EST
  const y = +date.slice(0, 4), md = date.slice(5);
  const nth = (mon, n) => { const first = new Date(Date.UTC(y, mon, 1)).getUTCDay(); return String(mon + 1).padStart(2, '0') + '-' + String(1 + ((7 - first) % 7) + 7 * (n - 1)).padStart(2, '0'); };
  const off = md >= nth(2, 2) && md < nth(10, 1) ? '-04:00' : '-05:00';
  return date + 'T' + String(h).padStart(2, '0') + ':' + m[2] + ':00' + off;
}
function when(e) {
  if (e.recurring) return 'Every ' + e.recurring.replace(/s$/, '') + ' through ' + short(e.end);
  if (e.end !== e.start) return short(e.start) + ' to ' + short(e.end) + ', ' + e.end.slice(0, 4);
  return nice(e.start) + (e.time ? ', ' + e.time : '');
}
// ---------- shared card + agenda markup (events.html and every /events/ page use the same design; styles live in /events.css) ----------
const MON3 = MON.map((m) => m.slice(0, 3)), DOW3 = DOW.map((x) => x.slice(0, 3));
const shortAbbr = (s) => { const x = d(s); return MON3[x.getUTCMonth()] + ' ' + x.getUTCDate(); };
const isFree = (e) => /^free/i.test(e.tickets || '');
// Optional events-data.json status. Ticket text that says "sold out" still counts when status is omitted.
const EVENT_STATUS = {
  cancelled: { label: 'Cancelled', eventStatus: 'https://schema.org/EventCancelled' },
  postponed: { label: 'Postponed', eventStatus: 'https://schema.org/EventPostponed' },
  sold_out: { label: 'Sold out', soldOut: true },
  closed: { label: 'Closed', notice: 'This event is closed. Confirm with the organizer before you go.' },
};
function statusKey(e) {
  const raw = String(e && e.status || '').trim().toLowerCase();
  if (raw) {
    if (!EVENT_STATUS[raw]) throw new Error('unknown event status on ' + (e && e.id) + ': ' + e.status);
    return raw;
  }
  return /sold out/i.test(e && e.tickets || '') ? 'sold_out' : '';
}
function statusSchema(e) {
  const row = EVENT_STATUS[statusKey(e)];
  return (row && row.eventStatus) || 'https://schema.org/EventScheduled';
}
function statusBadge(e) {
  const key = statusKey(e);
  if (!key) return '';
  return '<span class="evc-flag evc-flag-' + key + '">' + esc(EVENT_STATUS[key].label) + '</span>';
}
function statusNotice(e) {
  const row = EVENT_STATUS[statusKey(e)];
  return row && row.notice ? '<p class="ev-ended ev-status-note" role="status">' + esc(row.notice) + '</p>' : '';
}
function organizerFrom(e) {
  if (!e || !e.via) return '';
  const via = String(e.via);
  const named = via.match(/:\s*(.+)$/);
  if (named) return named[1].trim();
  return via.replace(/\s+events calendar$/i, '').trim();
}
// An event gets its own page only when its source was checked: curated entries need a verified URL, feed entries come straight from an organizer calendar.
const hasPage = (e) => !!e.verified || e.source !== 'curated';
const slugOf = (e) => String(e.id).toLowerCase();
const pageUrl = (e) => '/events/' + slugOf(e);
const CATS = ['Music', 'Arts', 'Holiday', 'Festival', 'Family', 'History', 'Markets', 'Sports', 'Outdoors'];
const catKey = (c) => (CATS.includes(c) ? c.toLowerCase() : 'other');
const ico = (n, cls) => '<svg class="' + (cls || 'evi') + '" aria-hidden="true" focusable="false"><use href="#ev-i-' + n + '"/></svg>';
const P = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
const SYM = {
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  arts: '<path d="M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z"/><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/>',
  holiday: '<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/><path d="M20 2v4"/><path d="M22 4h-4"/><circle cx="4" cy="20" r="2"/>',
  festival: '<path d="M3.5 21 14 3"/><path d="M20.5 21 10 3"/><path d="M15.5 21 12 15l-3.5 6"/><path d="M2 21h20"/>',
  family: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><path d="M16 3.128a4 4 0 0 1 0 7.744"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><circle cx="9" cy="7" r="4"/>',
  history: '<path d="M3 22h18"/><path d="M6 18v-7"/><path d="M10 18v-7"/><path d="M14 18v-7"/><path d="M18 18v-7"/><path d="m12 2 8 5H4z"/>',
  markets: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
  sports: '<path d="M10 14.66v1.626a2 2 0 0 1-.976 1.696A5 5 0 0 0 7 21.978"/><path d="M14 14.66v1.626a2 2 0 0 0 .976 1.696A5 5 0 0 1 17 21.978"/><path d="M18 9h1.5a1 1 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z"/><path d="M6 9H4.5a1 1 0 0 1 0-5H6"/>',
  outdoors: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>',
  other: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
  cal: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="M12 13v6"/><path d="M9 16h6"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.59 13.51 6.83 3.98"/><path d="m15.41 6.51-6.82 3.98"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  pin: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  out: '<path d="M7 7h10v10"/><path d="M7 17 17 7"/>',
  arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  wave: '<path d="M2 12q2.5 2 5 0t5 0 5 0 5 0"/><path d="M2 19q2.5 2 5 0t5 0 5 0 5 0"/><path d="M2 5q2.5 2 5 0t5 0 5 0 5 0"/>',
  camera: '<path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z"/><circle cx="12" cy="13" r="3"/>',
  ticket: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2"/><path d="M13 17v2"/><path d="M13 11v2"/>'
};
const SPRITE = '<svg width="0" height="0" style="position:absolute;overflow:hidden" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg"><defs>' +
  Object.keys(SYM).map((k) => '<symbol id="ev-i-' + k + '" viewBox="0 0 24 24"><g ' + P + '>' + SYM[k] + '</g></symbol>').join('') + '</defs></svg>';

function item(e) {
  const city = CITY[e.area] || 'Wilmington', free = isFree(e);
  return '<li class="evc" id="ev-' + esc(e.id) + '" data-id="' + esc(e.id) + '" data-start="' + esc(e.start) + '" data-end="' + esc(e.end) + '" data-area="' + esc(e.area) + '" data-cat="' + esc(e.cat) + '" data-city="' + esc(city) + '" data-venue="' + esc(e.venue) + '"' + (free ? ' data-free="1"' : '') + (statusKey(e) ? ' data-status="' + esc(statusKey(e)) + '"' : '') + '>' +
    '<p class="evc-k"><span class="evc-cat">' + ico(catKey(e.cat)) + esc(e.cat) + '</span>' + (free ? '<span class="evc-free">Free</span>' : '') + statusBadge(e) + '</p>' +
    '<h4 class="evc-t">' + (hasPage(e) ? '<a href="' + esc(pageUrl(e)) + '">' : '<a href="' + esc(e.url) + '" rel="noopener" target="_blank">') + esc(e.title) + '</a></h4>' +
    '<p class="evc-w">' + ico('clock') + '<time datetime="' + esc(e.start) + '">' + esc(when(e)) + '</time></p>' +
    '<p class="evc-v">' + ico('pin') + '<span>' + esc(e.venue) + ', ' + esc(city) + ', NC</span></p>' +
    (e.sched || e.tickets ? '<p class="evc-x">' + esc([e.sched, e.tickets].filter(Boolean).join('. ')) + '</p>' : '') +
    (statusKey(e) === 'closed' ? '<p class="evc-x">This event is closed.</p>' : '') +
    '<p class="evc-a"><a class="evc-b" href="' + esc(e.url) + '" rel="noopener" target="_blank">Details' + ico('out') + '<span class="sr"> for ' + esc(e.title) + ' (opens in a new tab)</span></a>' +
    '<button type="button" class="evc-b ef-js" data-ics>' + ico('cal') + 'Add to calendar<span class="sr">: ' + esc(e.title) + '</span></button>' +
    '<button type="button" class="evc-b ef-js" data-share>' + ico('share') + '<span class="evc-sl">Share</span><span class="sr"> ' + esc(e.title) + '</span></button></p></li>';
}
// Agenda: events grouped by the day they start (or today, when already running), inside month blocks. Day headers stick while you scroll.
function groups(list, weekendStart) {
  const days = [];
  for (const e of list) {
    const k = weekendStart && e.start < weekendStart ? 'ongoing' : eff(e);
    let g = days[days.length - 1];
    if (!g || g.day !== k) { g = { day: k, items: [] }; days.push(g); }
    g.items.push(e);
  }
  return days;
}
function agenda(list, opts) {
  const months = [];
  const weekendStart = opts && opts.weekendStart;
  for (const g of groups(list, weekendStart)) {
    const k = g.day === 'ongoing' ? (weekendStart || today).slice(0, 7) : g.day.slice(0, 7);
    let m = months[months.length - 1];
    if (!m || m.key !== k) { m = { key: k, days: [] }; months.push(m); }
    m.days.push(g);
  }
  return '<div class="ev-agenda">' + months.map((m) => {
    const x = d(m.key + '-01');
    return '<div class="evmo" data-m="' + m.key + '"><p class="evm"><span>' + MON[x.getUTCMonth()] + ' ' + x.getUTCFullYear() + '</span></p>' + m.days.map((g) => {
      if (g.day === 'ongoing') return '<section class="evd" id="d-ongoing" data-day="ongoing" aria-labelledby="dh-ongoing"><h3 class="evd-h" id="dh-ongoing" tabindex="-1">Ongoing this weekend</h3><ul class="evd-l">' + g.items.map(item).join('\n') + '</ul></section>';
      const t = d(g.day);
      return '<section class="evd" id="d-' + g.day + '" data-day="' + g.day + '" aria-labelledby="dh-' + g.day + '"><h3 class="evd-h" id="dh-' + g.day + '" tabindex="-1"><span class="evd-dow">' + DOW[t.getUTCDay()] + '<i>,</i></span> <span class="evd-md">' + MON[t.getUTCMonth()] + ' <b>' + t.getUTCDate() + '</b></span></h3><ul class="evd-l">' + g.items.map(item).join('\n') + '</ul></section>';
    }).join('\n') + '</div>';
  }).join('\n') + '<p class="ef-empty ef-js" hidden>No events match those filters. <button type="button" class="ef-reset">Clear filters</button></p></div>';
}
// Month mini-calendar (desktop) and date strip (phones): plain links to the day anchors, so both work without JavaScript.
function calendar(list) {
  const gs = groups(list); if (!gs.length) return '';
  const count = {}; gs.forEach((g) => { count[g.day] = g.items.length; });
  const first = gs[0].day.slice(0, 7), last = gs[gs.length - 1].day.slice(0, 7), months = [];
  for (let y = +first.slice(0, 4), m = +first.slice(5) - 1; ;) { const k = y + '-' + String(m + 1).padStart(2, '0'); months.push([y, m, k]); if (k >= last) break; m++; if (m > 11) { m = 0; y++; } }
  const lab = (k, n) => nice(k).replace(/, \d{4}$/, '') + ': ' + n + (n === 1 ? ' event' : ' events');
  const grid = months.map(([y, m, k], i) => {
    const lead = new Date(Date.UTC(y, m, 1)).getUTCDay(), n = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    let cells = ''; for (let j = 0; j < lead; j++) cells += '<li aria-hidden="true"></li>';
    for (let j = 1; j <= n; j++) { const day = k + '-' + String(j).padStart(2, '0'), c = count[day]; cells += c ? '<li><a href="#d-' + day + '" data-jump="' + day + '" class="' + (c > 2 ? 'c3' : c > 1 ? 'c2' : 'c1') + '" aria-label="' + esc(lab(day, c)) + '">' + j + '</a></li>' : '<li><span>' + j + '</span></li>'; }
    return '<div class="cal-m' + (i === 0 ? ' on' : '') + '" data-m="' + k + '"><p class="cal-t" id="cal-t-' + k + '">' + MON[m] + ' ' + y + '</p><ol class="cal-w" aria-hidden="true">' + ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((x) => '<li>' + x + '</li>').join('') + '</ol><ol class="cal-g" aria-labelledby="cal-t-' + k + '">' + cells + '</ol></div>';
  }).join('');
  let pm = '';
  const strip = gs.map((g) => { const t = d(g.day), mk = g.day.slice(0, 7), sep = mk !== pm ? '<li class="ds-m" aria-hidden="true">' + MON3[t.getUTCMonth()] + '</li>' : ''; pm = mk; return sep + '<li><a href="#d-' + g.day + '" data-jump="' + g.day + '" aria-label="' + esc(DOW3[t.getUTCDay()] + ' ' + t.getUTCDate() + ' ' + MON3[t.getUTCMonth()] + ': ' + g.items.length + (g.items.length === 1 ? ' event' : ' events')) + '"><span>' + DOW3[t.getUTCDay()] + '</span><b>' + t.getUTCDate() + '</b></a></li>'; }).join('');
  return '<div class="ef-cal" role="group" aria-label="Jump to a date"><div class="cal-hd"><p class="cal-k">Jump to a date</p><div class="cal-nav ef-js"><button type="button" class="cal-prev" aria-label="Previous month">' + ico('arrow') + '</button><button type="button" class="cal-next" aria-label="Next month">' + ico('arrow') + '</button></div></div>' + grid + '<p class="cal-note">Marked days have events starting that day.</p></div>' +
    '<ol class="ef-strip" aria-label="Jump to a date">' + strip + '</ol>';
}
const chip = (attr, val, label, on, icon) => '<button type="button" class="ef-chip" ' + attr + '="' + esc(val) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + (icon ? ico(icon) : '') + esc(label) + '</button>';
// Search box and filter chips. Only shown when JavaScript is running (html.js); events-feed.js wires them to the cards already in the page.
function tools(list, opts) {
  const areas = AREAS.map((a) => a.area).filter((a) => list.some((e) => e.area === a));
  const cats = CATS.concat(list.map((e) => e.cat).filter((c) => !CATS.includes(c))).filter((c, i, arr) => arr.indexOf(c) === i && list.some((e) => e.cat === c));
  return '<div class="ef-tools ef-js"><div class="ef-top"><label class="ef-search">' + ico('search') + '<span class="sr">Search events</span><input type="search" id="ef-q" placeholder="Search events, venues, artists" autocomplete="off" enterkeyhint="search"/></label>' +
    '<div class="ef-quick" role="group" aria-label="Quick filters">' + (opts.weekend ? chip('data-when', 'weekend', 'This weekend', false, 'other') : '') + chip('data-free', '1', 'Free', false, 'ticket') + '</div></div>' +
    (opts.areas && areas.length > 1 ? '<div class="ef-row" role="group" aria-label="Filter by area"><span class="ef-lab">Area</span><div class="ef-scroll">' + chip('data-area', '', 'All areas', true) + areas.map((a) => chip('data-area', a, a, false)).join('') + '</div></div>' : '') +
    (cats.length > 1 ? '<div class="ef-row" role="group" aria-label="Filter by type"><span class="ef-lab">Type</span><div class="ef-scroll">' + chip('data-cat', '', 'All types', true) + cats.map((c) => chip('data-cat', c, c, false, catKey(c))).join('') + '</div></div>' : '') +
    '<p class="ef-status"><span class="ef-count" role="status" aria-live="polite">' + list.length + (list.length === 1 ? ' event' : ' events') + '</span><button type="button" class="ef-reset" hidden>Clear filters</button></p></div>';
}
const AREAS = [
  { slug: 'downtown-wilmington', area: 'Downtown', name: 'Downtown Wilmington', guide: '/downtown', blurb: 'Concerts, theater, markets, parades and history events along the Riverwalk and in the historic district.' },
  { slug: 'wrightsville-beach', area: 'Wrightsville Beach', name: 'Wrightsville Beach', guide: '/wrightsville-beach', blurb: 'Tree lightings, the holiday flotilla, races, plunges and community events on the island.' },
  { slug: 'carolina-beach', area: 'Carolina Beach', name: 'Carolina Beach', guide: '/carolina-beach', blurb: 'Boardwalk and lake events, parades, markets, movies and seasonal celebrations.' },
  { slug: 'kure-beach', area: 'Kure Beach', name: 'Kure Beach', guide: '/kure-beach', blurb: 'Markets, holiday gatherings, plunges and events near the pier and Fort Fisher.' },
  { slug: 'greater-wilmington', area: 'Greater Wilmington', name: 'Greater Wilmington', guide: '/things-to-do', blurb: 'Museum exhibitions, garden light shows, campus concerts and races across the wider city.' }
];
// "Staying nearby" text per area is read from tools/where-to-stay.json (the same copy used on /where-to-stay).
const STAY = JSON.parse(fs.readFileSync('tools/where-to-stay.json', 'utf8')).areas;
const STAY_OF = { 'Downtown': 0, 'Wrightsville Beach': 1, 'Carolina Beach': 2, 'Kure Beach': 3 };
const BEACH_PARKING = 'Wrightsville Beach, Carolina Beach and Kure Beach each set their own paid parking seasons, hours and rates, usually paid by app or kiosk, so check the town website and arrive early on busy days.';
const areaAbout = (a) => STAY[STAY_OF[a.area]] ? '<section class="ed-venue"><h2>About ' + esc(a.name) + '</h2><p>' + esc(STAY[STAY_OF[a.area]][1] + ' ' + STAY[STAY_OF[a.area]][2]) + '</p><p>' + esc(a.blurb) + ' ' + (a.area === 'Downtown' ? '' : esc(BEACH_PARKING)) + ' See the <a href="' + a.guide + '">' + esc(a.name) + ' guide</a> for things to do and the <a href="/where-to-stay">where to stay page</a> to compare areas.</p></section>' : '';
const areaLinks = (skip) => '<nav class="ef-areas" aria-label="Events by area"><p class="cal-k">Browse by area</p><ul>' +
  (skip === '/events' ? '' : '<li><a href="/events">All events<span>' + all.length + '</span></a></li>') +
  AREAS.filter((a) => '/events/' + a.slug !== skip).map((a) => '<li><a href="/events/' + a.slug + '">' + esc(a.name) + ' events<span>' + all.filter((e) => e.area === a.area).length + '</span></a></li>').join('') +
  (skip === '/events/this-weekend' ? '' : '<li><a href="/events/this-weekend">This weekend<span>' + wk.length + '</span></a></li>') + '</ul>' +
  (MONTHS.some((m) => m.page) ? '<p class="cal-k" style="margin-top:14px">Browse by month</p><ul>' + MONTHS.filter((m) => m.page && '/events/' + m.slug !== skip).map((m) => '<li><a href="/events/' + m.slug + '">' + esc(m.name) + ' events<span>' + m.list.length + '</span></a></li>').join('') + (skip === '/events/by-month' ? '' : '<li><a href="/events/by-month">Events by month</a></li>') + '</ul>' : '') + '</nav>';
// The whole feed block: tools, calendar, agenda. Identical structure with and without JavaScript, so nothing moves when the script starts.
function feed(list, opts) {
  return tools(list, opts) + '<div class="ef-body"><div class="ef-side">' + calendar(list) + areaLinks(opts.path) + '</div>' + agenda(list, opts) + '</div>';
}

// this weekend: Friday to Sunday of the current week (or the coming one)
const t = d(today), dow = t.getUTCDay();
const fri = new Date(t); fri.setUTCDate(t.getUTCDate() + (dow === 0 ? -2 : dow === 6 ? -1 : 5 - dow));
const sun = new Date(fri); sun.setUTCDate(fri.getUTCDate() + 2);
const f = fri.toISOString().slice(0, 10), s = sun.toISOString().slice(0, 10), from = f < today ? today : f;
const wk = all.filter((e) => e.start <= s && e.end >= from);

// ---------- events by month ----------
// A month lists every upcoming event that overlaps it (so running exhibitions appear in each month they cover).
// Dedicated month pages exist only for future months with at least MONTH_MIN events, so no page is thin; the hub /events/by-month covers every month in the feed.
const MONTH_MIN = 8;
// Owner request, Dec 29, 2026: publish March and April 2027 in the same format as January and February, even while those months are still filling.
const FORCE_MONTHS = new Set(['2027-03', '2027-04']);
const monthKeys = [...new Set(all.flatMap((e) => { const out = []; for (let k = eff(e).slice(0, 7); k <= e.end.slice(0, 7); k = nextMonth(k)) out.push(k); return out; }))].sort();
function nextMonth(k) { let y = +k.slice(0, 4), m = +k.slice(5); m++; if (m > 12) { m = 1; y++; } return y + '-' + String(m).padStart(2, '0'); }
const monthName = (k) => MON[+k.slice(5) - 1] + ' ' + k.slice(0, 4);
const monthSlug = (k) => MON[+k.slice(5) - 1].toLowerCase() + '-' + k.slice(0, 4);
const inMonth = (e, k) => eff(e).slice(0, 7) <= k && e.end.slice(0, 7) >= k;
const MONTHS = monthKeys.map((k) => ({ k, name: monthName(k), slug: monthSlug(k), list: all.filter((e) => inMonth(e, k)) }));
MONTHS.forEach((m) => { m.page = m.k > today.slice(0, 7) && m.list.length > 0 && (m.list.length >= MONTH_MIN || FORCE_MONTHS.has(m.k)); });
const topCats = (list) => { const c = {}; list.forEach((e) => { c[e.cat] = (c[e.cat] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])); };
const catPhrase = (list, n) => topCats(list).slice(0, n).map(([c, k]) => k + ' ' + c.toLowerCase()).join(', ');
const catNames = (list, n) => topCats(list).slice(0, n).map(([c]) => c.toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' and $1') + ' events';

function listDescription(e) {
  return e.title + ' at ' + e.venue + ' in ' + (CITY[e.area] || 'Wilmington') + ', NC.' + (e.tickets ? ' Tickets and admission: ' + e.tickets + '.' : ' Ticket price is not stated.');
}
function listImage(e) {
  const file = { Downtown: 'shorelist-hero-riverwalk-bridge', 'Greater Wilmington': 'shorelist-hero-riverwalk-bridge', 'Wrightsville Beach': 'shorelist-hero-wb-southend', 'Carolina Beach': 'shorelist-hero-cb-dunes', 'Kure Beach': 'shorelist-hero-kure-dawn2' }[e.area] || 'shorelist-hero-riverwalk-bridge';
  return 'https://cdn.shopify.com/s/files/1/0686/5213/8580/files/' + file + '_1200x630_crop_center.jpg';
}
function listOffers(e) {
  const t = e.tickets || '';
  const amounts = [...t.matchAll(/\$(\d+(?:\.\d{1,2})?)/g)].map((m) => +m[1]);
  const availability = (String(e.status || '').toLowerCase() === 'sold_out' || /sold out/i.test(t)) ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock';
  if (amounts.length === 1) return { '@type': 'Offer', url: e.url, price: amounts[0], priceCurrency: 'USD', availability };
  if (amounts.length > 1) return { '@type': 'AggregateOffer', url: e.url, lowPrice: Math.min(...amounts), highPrice: Math.max(...amounts), priceCurrency: 'USD', availability };
  if (/^free\b/i.test(t) && !/\bwith\b|not (stated|listed)|no admission/i.test(t)) return { '@type': 'Offer', url: e.url, price: 0, priceCurrency: 'USD', availability };
  // No stated price: omit offers rather than invent a price.
  return undefined;
}
function ld(list, name, url) {
  return { '@context': 'https://schema.org', '@type': 'ItemList', name, url: SITE + url, numberOfItems: list.length,
    itemListElement: list.map((e, i) => ({ '@type': 'ListItem', position: i + 1, item: Object.assign({
      '@type': 'Event', name: e.title, description: listDescription(e), startDate: iso(e.start, e.time), endDate: e.end,
      eventStatus: statusSchema(e), eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      location: { '@type': 'Place', name: e.venue, address: { '@type': 'PostalAddress', addressLocality: CITY[e.area] || 'Wilmington', addressRegion: 'NC', addressCountry: 'US' } },
      image: e.image || listImage(e),
      organizer: { '@type': 'Organization', name: e.organizer || organizerFrom(e) || e.venue },
      url: e.url }, listOffers(e) ? { offers: listOffers(e) } : {}, /^free/i.test(e.tickets || '') ? { isAccessibleForFree: true } : {}) })) };
}
const script = (o) => '<script type="application/ld+json">' + JSON.stringify(o).replace(/</g, '\\u003c') + '</script>';
function between(html, tag, inner) {
  const a = '<!--' + tag + '-->', b = '<!--/' + tag + '-->', i = html.indexOf(a), j = html.indexOf(b);
  if (i < 0 || j < 0) throw new Error('marker ' + tag + ' missing');
  return html.slice(0, i + a.length) + '\n' + inner + '\n' + html.slice(j);
}

// ---------- events.html: hero facts + this-weekend row, the full static agenda (enhanced in place by events-feed.js) and JSON-LD ----------
function wkWhen(e) {
  if (e.recurring) return 'Every ' + e.recurring.replace(/s$/, '');
  if (e.end !== e.start) return e.start < from ? 'Through ' + shortAbbr(e.end) : shortAbbr(e.start) + ' to ' + shortAbbr(e.end);
  return DOW[d(e.start).getUTCDay()] + (e.time ? ', ' + e.time : '');
}
const tile = (e) => '<li data-end="' + esc(e.end) + '"><a href="#ev-' + esc(e.id) + '"><span class="wk-c">' + ico(catKey(e.cat)) + esc(e.cat) + '</span><strong>' + esc(e.title) + '</strong><span class="wk-w">' + esc(wkWhen(e)) + '</span><span class="wk-v">' + esc(e.venue) + '</span></a></li>';
const WK_MAX = 6, freeCount = all.filter(isFree).length;
const lead = wk.length ? wk : all.slice(0, 4);
const heroBlock = '<ul class="hero-facts"><li><b>' + all.length + '</b> upcoming events</li><li><b>' + wk.length + '</b> this weekend</li><li><b>' + freeCount + '</b> listed as free</li><li>Updated <b>' + esc(shortAbbr(data.updated || today)) + '</b></li></ul>' +
  '<section class="wk" aria-labelledby="wk-h"><div class="wk-hd"><h2 id="wk-h">' + (wk.length ? 'This weekend <span>' + shortAbbr(f) + ' to ' + shortAbbr(s) + '</span>' : 'Coming up next') + '</h2><a href="/events/this-weekend">This weekend' + ico('arrow') + '</a></div>' +
  '<ul class="wk-row">' + lead.slice(0, WK_MAX).map(tile).join('') + (lead.length > WK_MAX ? '<li class="wk-more"><a href="/events/this-weekend"><strong>' + (lead.length - WK_MAX) + ' more this weekend</strong><span class="wk-w">See the full weekend guide</span></a></li>' : '') + '</ul></section>';

let ev = fs.readFileSync('events.html', 'utf8');
// The hero "Updated" line sits outside EV-HERO. Rewrite it from the feed date on every run, same wording as the area pages.
ev = between(ev, 'EV-UPDATED', '    <p class="ev-updated">Updated ' + esc(nice(data.updated || today)) + ' ET.</p>');
ev = between(ev, 'EV-HERO', heroBlock);
ev = between(ev, 'EV-STATIC', SPRITE + '<div class="ef-in"><p class="ef-eye"><i></i>Checked against organizer pages, refreshed daily</p><h2>Upcoming events in Wilmington, NC and the beaches</h2><p class="ef-sub">Every date below comes from an official or organizer page. Past events drop off on their own. Confirm details with the venue before you go.</p>' +
  feed(all, { areas: true, weekend: true, path: '/events' }) + '<p class="ef-note">Updated ' + esc(nice(data.updated || today)) + '. Confirm details with the venue before you go.</p></div>');
fs.writeFileSync('events.html', ev);

// ---------- area and weekend pages ----------
const CDN = 'https://cdn.shopify.com/s/files/1/0686/5213/8580/files/';
const cc = (who, lic, licUrl, file) => 'Photo: ' + who + ', <a href="' + licUrl + '" target="_blank" rel="noopener license">' + lic + '</a>, via <a href="https://commons.wikimedia.org/wiki/File:' + file + '" target="_blank" rel="noopener">Wikimedia Commons</a>';
// Hero photos, all real photographs: credited Wikimedia Commons pictures hosted on the Shopify CDN.
const CREDIT = {
  southend: cc('FOCIIS Photography', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/', 'Wrightsville_Beach_South_End.jpg'),
  dunes: cc('Mx. Granger', 'CC0', 'https://creativecommons.org/publicdomain/zero/1.0/', 'Carolina_Beach_1.jpg'),
  kure: cc('Staniulis', 'CC0', 'https://creativecommons.org/publicdomain/zero/1.0/', 'Kure_Beach_(13_April_2025).jpg')
};
const PHOTO = {
  bridge: { file: 'shorelist-real-dt-bridge', w: 1920, h: 1371, alt: 'The Wilmington Riverwalk at sunset with the Memorial Bridge lit in the distance', credit: cc('Unexpected Snacks', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/', 'Wilmington,_NC_Riverwalk_and_Cape_Fear_Memorial_Bridge_at_Sunset.jpg') },
  riverwalk: { file: 'shorelist-real-dt-riverwalk', w: 1000, h: 667, alt: 'Shops and restaurants along the Wilmington Riverwalk beside the river', credit: cc('Jason W. Smith', 'CC BY-SA 3.0', 'https://creativecommons.org/licenses/by-sa/3.0/', 'Wilmington_Riverwalk.jpg') },
  bench: { file: 'shorelist-real-dt-bench', w: 1000, h: 715, alt: 'A bench on the Wilmington Riverwalk at sunset', credit: cc('Unexpected Snacks', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/', 'Wilmington,_NC_Riverwalk_Bench_at_Sunset.jpg') },
  wrightsville: { file: 'shorelist-hero-wb-southend', crop: 'center', w: 1920, h: 1072, alt: 'The south end of Wrightsville Beach from the air, with surf along the point and Masonboro Inlet beyond', credit: CREDIT.southend },
  carolina: { file: 'shorelist-hero-cb-dunes', crop: 'bottom', w: 1920, h: 1072, alt: 'A wooden walkway over the dunes to the ocean at Carolina Beach', credit: CREDIT.dunes },
  kure: { file: 'shorelist-hero-kure-dawn2', crop: 'bottom', w: 1920, h: 1072, alt: 'Dawn over the ocean at Kure Beach, seen above the dunes and two beach walkways', credit: CREDIT.kure }
};
const AREA_PHOTO = { 'downtown-wilmington': 'riverwalk', 'wrightsville-beach': 'wrightsville', 'carolina-beach': 'carolina', 'kure-beach': 'kure', 'greater-wilmington': 'bridge' };
// Share (Open Graph) images: real, credited Wikimedia Commons photographs cut to 1200x630 by the Shopify CDN.
// Each page shares its own hero photo when that photo is real and large enough; otherwise the real photo for its area, credited under the hero.
const SHARE = {
  bridge: { file: 'shorelist-hero-riverwalk-bridge', alt: 'The Wilmington Riverwalk at sunset with the Memorial Bridge lit in the distance', credit: PHOTO.bridge.credit },
  southend: { file: 'shorelist-hero-wb-southend', alt: 'The south end of Wrightsville Beach from the air, with surf along the point and Masonboro Inlet beyond', credit: CREDIT.southend },
  dunes: { file: 'shorelist-hero-cb-dunes', alt: 'A wooden walkway over the dunes to the ocean at Carolina Beach', credit: CREDIT.dunes },
  kure: { file: 'shorelist-hero-kure-dawn2', alt: 'Dawn over the ocean at Kure Beach, seen above the dunes and two beach walkways', credit: CREDIT.kure }
};
const SHARE_OF = { bridge: 'bridge', riverwalk: 'bridge', bench: 'bridge', wrightsville: 'southend', carolina: 'dunes', kure: 'kure' };
const shareOf = (photo) => SHARE[SHARE_OF[Object.keys(PHOTO).find((k) => PHOTO[k] === photo)] || 'bridge'];
// hero credit line: the hero photo's credit, plus the share image's credit when the share image is a different photo
const creditLine = (photo) => { const sh = shareOf(photo); return photo.credit + (sh.credit === photo.credit ? '' : ' &middot; ' + sh.credit.replace(/^Photo: /, 'Share image: ')); };
const ogTags = (sh) => `<meta property="og:image" content="${CDN}${sh.file}_1200x630_crop_center.jpg"/><meta property="og:image:width" content="1200"/><meta property="og:image:height" content="630"/><meta property="og:image:alt" content="${esc(sh.alt)}"/><meta name="twitter:card" content="summary_large_image"/><meta name="twitter:image" content="${CDN}${sh.file}_1200x630_crop_center.jpg"/>`;
// Real JPG originals are cut to the 16:9 hero frame by the Shopify CDN (crop), which is lighter than sending the full 4:3 photo.
const heroSrc = (p, w) => p.crop ? `${CDN}${p.file}_${w}x${Math.round(w * 1072 / 1920)}_crop_${p.crop}.jpg` : `${CDN}${p.file}_${w}x.webp`;
const heroImg = (p) => p.local
  ? `<picture>${p.avif ? `<source type="image/avif" srcset="${p.avif}" sizes="100vw"/>` : ''}<source type="image/webp" srcset="${p.webp}" sizes="100vw"/><img class="ev-hero-img" width="${p.w}" height="${p.h}" src="${p.src}" alt="${esc(p.alt)}" fetchpriority="high" decoding="async"/></picture>`
  : p.file === 'shorelist-real-dt-bench'
  ? `<picture><source type="image/avif" srcset="/img/perf/bench-640.avif 640w, /img/perf/bench-750.avif 750w, /img/perf/bench-960.avif 960w, /img/perf/bench-1280.avif 1280w" sizes="100vw"/><source type="image/webp" srcset="/img/perf/bench-640.webp 640w, /img/perf/bench-750.webp 750w, /img/perf/bench-960.webp 960w, /img/perf/bench-1280.webp 1280w" sizes="100vw"/><img class="ev-hero-img" width="1280" height="915" src="/img/perf/bench-960.webp" alt="${esc(p.alt)}" fetchpriority="high" decoding="async"/></picture>`
  : `<img class="ev-hero-img" width="${p.w}" height="${p.h}" src="${heroSrc(p, 1280)}" srcset="${heroSrc(p, 1280)} 1280w, ${heroSrc(p, 1920)} 1920w" sizes="100vw" alt="${esc(p.alt)}" fetchpriority="high" decoding="async"/>`;
// Event detail heroes use a photo that already passed the brightness and sharpness gate.
// Downtown riverwalk is 1000px wide. Wrightsville southend measures dim. Carolina dunes and Kure dawn measure soft.
const EVENT_HERO = {
  bridge: { local: true, src: '/img/hero/sl-bridge-1920.webp', webp: '/img/hero/sl-bridge-1080.webp 1080w, /img/hero/sl-bridge-1920.webp 1920w', w: 1920, h: 1371, alt: 'The Wilmington Riverwalk at sunset with the Memorial Bridge lit in the distance', credit: PHOTO.bridge.credit },
  beach: { local: true, src: '/img/hero/rj-beach/dune-path-1600.webp', avif: '/img/hero/rj-beach/dune-path-780.avif 780w, /img/hero/rj-beach/dune-path-1170.avif 1170w, /img/hero/rj-beach/dune-path-1600.avif 1600w', webp: '/img/hero/rj-beach/dune-path-780.webp 780w, /img/hero/rj-beach/dune-path-1170.webp 1170w, /img/hero/rj-beach/dune-path-1600.webp 1600w', w: 1600, h: 2133, alt: 'A sandy path through the dunes toward the beach', credit: 'Photo: RJ Brideau / ShoreList' }
};
const eventHero = (a) => (a.slug === 'wrightsville-beach' || a.slug === 'carolina-beach' || a.slug === 'kure-beach') ? EVENT_HERO.beach : EVENT_HERO.bridge;
const onward = (links) => '<nav class="ev-on" aria-label="Plan the rest of your visit"><h2>Plan the rest of your visit</h2><ul>' + links.map(([href, label, sub]) => '<li><a href="' + href + '"><strong>' + esc(label) + '</strong><span>' + esc(sub) + '</span>' + ico('arrow') + '</a></li>').join('') + '</ul></nav>';
// Shared document head, nav and footer for every /events/ page (identical markup for area, weekend and event pages).
const headHtml = (path, title, desc, lds, robots, share = SHARE.bridge) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="google-site-verification" content="3JjpZAoyT4PeULTXMoVbipWnRfQvZCUpEgURuR2lMWg" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover"/>
<meta name="theme-color" content="#0E1F33"/>
<meta name="robots" content="${robots || 'index,follow'}"/>
<link rel="canonical" href="${SITE}${path}"/>
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}"/>
<meta property="og:title" content="${esc(title)}"/><meta property="og:description" content="${esc(desc)}"/><meta property="og:type" content="website"/><meta property="og:url" content="${SITE}${path}"/>
${ogTags(share)}
<link rel="icon" href="/favicon.ico"/><link rel="apple-touch-icon" href="/icons/apple-touch-icon.png"/>
<script>document.documentElement.className+=' js'</script>
<script>
window.addEventListener('load',function(){
  function load(){
    if(document.querySelector('script[data-sl-ga]'))return;
    var tag=document.createElement('script');
    tag.async=true;
    tag.setAttribute('data-sl-ga','1');
    tag.src='https://www.googletagmanager.com/gtag/js?id=G-EN91RH3PZV';
    document.head.appendChild(tag);
  }
  document.addEventListener('pointerdown',load,{once:true,passive:true});
  setTimeout(function(){if(window.requestIdleCallback)requestIdleCallback(load);else load();},5000);
});
</script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-EN91RH3PZV');</script>
<link rel="manifest" href="/manifest.webmanifest"/>
<link rel="preload" as="font" type="font/woff2" href="/fonts/libre-caslon-display-400-latin.woff2" crossorigin/><link rel="preload" as="font" type="font/woff2" href="/fonts/dm-sans-400-latin.woff2" crossorigin/><style id="sl-fonts">@font-face{font-family:"DM Sans";font-style:normal;font-weight:400;font-display:swap;src:url("/fonts/dm-sans-400-latin.woff2") format("woff2")}@font-face{font-family:"DM Sans";font-style:normal;font-weight:500;font-display:swap;src:url("/fonts/dm-sans-500-latin.woff2") format("woff2")}@font-face{font-family:"Libre Caslon Display";font-style:normal;font-weight:400;font-display:swap;src:url("/fonts/libre-caslon-display-400-latin.woff2") format("woff2")}</style>
${lds.map(script).join('\n')}`;
const NAV = `<a class="skip-link" href="#main">Skip to content</a>
<nav class="ev-nav" aria-label="Primary"><a class="nav-logo" href="/" aria-label="ShoreList home">Shore<span>List</span></a><div class="nav-right"><a href="/events">Events</a><a href="/things-to-do">Things to Do</a><a href="/shore-picks">Shore Picks</a><a class="nav-book" href="/things-to-do">Book Experiences</a></div></nav>`;
const FOOT = `<footer class="ev-foot"><div>&copy; 2026 ShoreList LLC &middot; Wilmington, NC &amp; the Beaches</div><div><a href="/events">Events Guide</a><a href="/live">ShoreList Live</a><a href="/things-to-do">Things to Do</a><a href="/shore-picks">Shore Picks</a><a href="/where-to-stay">Where to Stay</a><a href="/wilmington-weather">Weather</a><a href="/guides">PDF Guides</a><a href="/prints">Art Prints</a><a href="/shipping-returns">Shipping &amp; Returns</a><a href="/size-guide">Size Guide</a><a href="/gift-guide">Gift Guide</a><a href="/how-we-verify">How we verify</a><a href="/legal">Privacy &amp; Terms</a></div></footer>`;
function page({ path, title, desc, h1, lede, list, crumb, h2, intro, photo, links, extra, moreLd, weekendStart }) {
  const lds = [
    { '@context': 'https://schema.org', '@type': 'CollectionPage', name: title, url: SITE + path, dateModified: data.updated || today },
    ld(list, title, path),
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [['ShoreList', '/'], ['Events', '/events'], [crumb, path]].map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: SITE + u })) },
  ].concat(moreLd || []);
  const weekend = path === '/events/this-weekend';
  const heroPreload = weekend
    ? `<link rel="preload" as="image" type="image/avif" href="/img/perf/bench-640.avif" imagesrcset="/img/perf/bench-640.avif 640w, /img/perf/bench-750.avif 750w, /img/perf/bench-960.avif 960w, /img/perf/bench-1280.avif 1280w" imagesizes="100vw" fetchpriority="high"/>\n<style id="sl-critical">body.ev-page{margin:0;font-family:"DM Sans",sans-serif;background:#F4F1EA;color:#0E1F33}.ev-nav{display:flex;align-items:center;justify-content:space-between;min-height:64px;padding:0 16px;background:#0E1F33}.ev-nav .nav-logo{font-family:"Libre Caslon Display",Georgia,serif;font-size:1.42rem;color:#D9C7A3;text-decoration:none}.ev-hero{position:relative;isolation:isolate;overflow:hidden;background:#0E1F33;color:#F4F1EA;padding:48px 18px 34px}.ev-hero picture,.ev-page .ev-hero-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.ev-hero h1{font-family:"Libre Caslon Display",Georgia,serif;font-weight:400;font-size:clamp(2.1rem,5.2vw,3.6rem);line-height:1.02;color:#F4F1EA}.ev-page .ev-hero h1 em{color:#D9C7A3;font-style:normal}@media(max-width:760px){.ev-nav .nav-right a:not(.nav-book){display:none}}</style>\n`
    : '';
  const sheets = `<link rel="stylesheet" href="/events.css"/>\n<link rel="stylesheet" href="/luxe.css"/>\n<link rel="stylesheet" href="/tokens.css"/>`;
  return `${headHtml(path, title, desc, lds, '', shareOf(photo))}
${heroPreload}${sheets}
<script data-idle="/luxe.js"></script>
</head>
<body class="ev-page">
${NAV}
<main id="main">
<header class="ev-hero ev-hero-sub">
  ${heroImg(photo)}
  <div class="ev-wrap">
    <p class="ev-eye"><i></i>Events</p>
    <h1>${h1}</h1>
    <p class="ev-updated">Updated ${esc(nice(data.updated || today))} ET.</p>
    <p class="ev-lede">${esc(lede)}</p>
    <ul class="hero-facts"><li><b>${list.length}</b> ${list.length === 1 ? 'event listed' : 'events listed'}</li><li>Updated <b>${esc(shortAbbr(data.updated || today))}</b></li></ul>
    <div class="ev-jump"><a href="/events">All events</a>${AREAS.filter((a) => '/events/' + a.slug !== path).slice(0, 4).map((a) => `<a href="/events/${a.slug}">${esc(a.name)}</a>`).join('')}${path === '/events/this-weekend' ? '' : '<a href="/events/this-weekend">This weekend</a>'}<a href="/events/by-month">By month</a></div>
  </div>
  <p class="hero-credit">${creditLine(photo)}</p>
</header>
<section id="events-feed" aria-label="${esc(crumb)}">
${SPRITE}<div class="ef-in"><h2>${esc(h2)}</h2><p class="ef-sub">${esc(intro)}</p>
${list.length ? feed(list, { areas: path === '/events/this-weekend', weekend: path !== '/events/this-weekend', path, weekendStart }) : '<p class="ef-none">Nothing is listed here right now. See <a href="/events">all Wilmington events</a>.</p>'}
<p class="ef-note">Updated ${esc(nice(data.updated || today))}. Dates and times come from official and organizer pages; confirm with the venue before you go.</p>
${extra || ''}
${onward(links)}
</div></section>
</main>
${FOOT}
<script data-idle="/shore-plus.js"></script>
<script data-idle="/events-feed.js"></script>
<script src="/idle-boot.js" defer></script>
</body>
</html>
`;
}
fs.mkdirSync('events', { recursive: true });
for (const a of AREAS) {
  const list = all.filter((e) => e.area === a.area);
  fs.writeFileSync(`events/${a.slug}.html`, page({
    path: '/events/' + a.slug, crumb: a.name + ' events',
    title: `${a.name}, NC Events: What's On | ShoreList`,
    desc: `Upcoming events in ${a.name}, NC: ${a.blurb.charAt(0).toLowerCase() + a.blurb.slice(1)} Updated daily.`.slice(0, 158),
    h1: `${esc(a.name)} <em>events</em>`, lede: a.blurb + ' Updated daily from official and organizer calendars.', list,
    h2: `Upcoming in ${a.name}`, intro: 'Listed by date, soonest first. Each title links to the organizer or venue page.',
    photo: PHOTO[AREA_PHOTO[a.slug]], extra: areaAbout(a),
    links: [[a.guide, a.guide === '/things-to-do' ? 'Wilmington area guide' : a.name + ' guide', 'What to see and do nearby'], ['/things-to-do', 'Things to do', 'Tours and experiences you can book'], ['/shore-picks', 'Where to eat', 'Local picks for before or after'], ['/where-to-stay', 'Where to stay', 'Areas and places to base yourself']]
  }));
}
{
  const monD = (iso) => MON[d(iso).getUTCMonth()].slice(0, 3) + ' ' + d(iso).getUTCDate();
  const longD = (iso) => MON[d(iso).getUTCMonth()] + ' ' + d(iso).getUTCDate();
  let wtitle = 'Things to Do in Wilmington NC This Weekend (' + monD(f) + ' to ' + monD(s) + ')';
  if (wtitle.length > 60) wtitle = 'Things to Do in Wilmington NC This Weekend';
  const stamp = new Date().toLocaleString('en-US', { timeZone: 'America/New_York', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  const ops = JSON.parse(fs.readFileSync('data/operators.json', 'utf8'));
  const tourLink = {
    'wwt-candlelight': '/tours/holiday-victorians-by-candlelight',
    'wwt-original': '/tours/history-architecture-walking-tour',
    'wwt-happyhour': '/tours/historic-happy-hour-tour',
    'wwt-speakeasy': '/tours/speakeasy-walking-tour',
    'cbt-mural': '/tours/carolina-beach-mural-tour',
    'cbt-divebar': '/tours/carolina-beach-dive-bar-tour',
  };
  const tours = [];
  for (const tour of ops.tours || []) {
    if (!tourLink[tour.id]) continue;
    const hits = [];
    for (const rule of (tour.schedule && tour.schedule.rules) || []) {
      if (rule.from > s || rule.from < f) continue;
      if (rule.from < today) continue;
      for (const slot of rule.slots || []) {
        if (new Date(iso(rule.from, slot)).getTime() <= Date.now()) continue;
        hits.push(nice(rule.from) + ', ' + slot);
      }
    }
    if (hits.length) tours.push({ name: tour.name, href: tourLink[tour.id], when: hits.slice(0, 3).join('; '), price: '$' + Math.round(tour.priceCents / 100) });
  }
  const tourHtml = tours.length
    ? '<h2>Book with a local guide</h2><ul class="tour-dates">' + tours.map((t) => '<li><a href="' + t.href + '">' + esc(t.name) + '</a><span>' + esc(t.price) + ' · ' + esc(t.when) + '</span></li>').join('') + '</ul>'
    : '<h2>Book with a local guide</h2><p>No ShoreList walking tour is scheduled between ' + esc(longD(f)) + ' and ' + esc(longD(s)) + '. <a href="/things-to-do/walking-tours">See the walking tours</a>.</p>';
  const towns = ['Downtown', 'Wrightsville Beach', 'Carolina Beach', 'Kure Beach'];
  const townHtml = towns.map((town) => {
    const rows = wk.filter((e) => e.area === town || (town === 'Downtown' && e.area === 'Greater Wilmington'));
    if (!rows.length) return '<p>' + esc(town) + ': no listing in this weekend window.</p>';
    return '<h3>' + esc(town) + '</h3><ul>' + rows.map((e) => '<li><a href="' + esc(hasPage(e) ? pageUrl(e) : e.url) + '">' + esc(e.title) + '</a></li>').join('') + '</ul>';
  }).join('');
  const family = wk.filter((e) => e.cat === 'Family');
  const faq = [
    ['What is there to do in Wilmington this weekend with kids?', family.length ? 'Family listings in this weekend window: ' + family.map((e) => e.title).join(', ') + '. See the kids and families guide.' : 'No event in this weekend window is tagged Family. See the kids and families guide.'],
    ['Where is the weekend list updated?', 'This page lists Friday to Sunday events from organizer pages. The updated line at the top is the build time in Eastern Time.'],
    ['Are there ShoreList tours this weekend?', tours.length ? 'Yes. ' + tours.map((t) => t.name + ' at ' + t.price).join('; ') + '.' : 'No ShoreList walking tour has a remaining departure in this weekend window. See the walking tours.'],
    ['What can we do if it rains?', 'See the museums and attractions page for indoor stops, and the Wilmington weather page for the forecast, tides and water temperature.'],
  ];
  const faqHtml = '<h2>Weekend questions</h2>' + faq.map(([q, a]) => '<h3>' + esc(q) + '</h3><p>' + esc(a) + '</p>').join('')
    + '<p><a href="/guide/kids-families">Kids and families</a>. <a href="/things-to-do/walking-tours">Walking tours</a>. <a href="/things-to-do/museums">Museums and attractions</a>. <a href="/wilmington-weather">Wilmington weather</a>.</p>';
  const extra = '<p class="ev-updated">Weekend dates: ' + esc(longD(f)) + ' to ' + esc(longD(s)) + ', ' + esc(s.slice(0, 4)) + '. Updated ' + esc(stamp) + ' ET.</p>'
    + '<p>Forecast, tides and water temperature: <a href="/wilmington-weather">Wilmington weather and beach report</a>. Live conditions: <a href="/live">ShoreList Live</a>. Winter plans: <a href="/wilmington-nc-in-winter">Wilmington in winter</a>.</p>'
    + tourHtml
    + '<h2>This weekend by town</h2>' + townHtml
    + '<h2>Eat and drink</h2><p>Shore Picks lists restaurants, coffee and bars ShoreList has checked. <a href="/shore-picks">See Shore Picks</a>.</p>'
    + '<p>Rainy day backup: <a href="/things-to-do/museums">museums and attractions</a>. Family picks: <a href="/guide/kids-families">kids and families</a>.</p>'
    + faqHtml;
  const faqLd = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  if (/[\u2013\u2014]/.test(extra + wtitle)) throw new Error('dash in weekend page');
  fs.writeFileSync('events/this-weekend.html', page({
    path: '/events/this-weekend', crumb: 'This weekend',
    title: wtitle,
    desc: `Wilmington NC events this weekend, ${short(f)} to ${short(s)}: the Friday to Sunday calendar for downtown, Wrightsville Beach, Carolina Beach and Kure Beach.`,
    h1: 'Things to do in Wilmington, NC this <em>weekend</em>',
    lede: `This weekend's Wilmington events calendar runs ${short(f)} to ${short(s)}, ${s.slice(0, 4)}. The full calendar is on the events page.`,
    list: wk,
    weekendStart: f,
    h2: `What's on, ${short(f)} to ${short(s)}`,
    intro: 'Friday through Sunday, including shows and exhibitions already running. Each title links to the organizer or venue page.',
    photo: PHOTO.bench,
    extra,
    moreLd: [faqLd],
    links: [['/wilmington-weather', 'Weekend weather', 'Forecast, tides and water temperature'], ['/things-to-do', 'Things to do', 'Tours and experiences you can book'], ['/shore-picks', 'Where to eat', 'Local picks for before or after'], ['/guide/kids-families', 'Kids and families', 'Family listings from official pages']]
  }));
}

const MONTH_LINKS = [['/events/this-weekend', 'This weekend', 'What is on Friday to Sunday'], ['/things-to-do', 'Things to do', 'Tours and experiences you can book'], ['/where-to-stay', 'Where to stay', 'Areas and places to base yourself'], ['/wilmington-nc-parking', 'Parking guide', 'Downtown decks and beach lots']];
const monthPages = MONTHS.filter((m) => m.page);
monthPages.forEach((m, i) => {
  const free = m.list.filter(isFree).length, areas = AREAS.filter((a) => m.list.some((e) => e.area === a.area)).map((a) => a.name);
  const sib = monthPages.filter((x) => x !== m).map((x) => ['/events/' + x.slug, x.name + ' events', x.list.length + ' events listed']);
  fs.writeFileSync('events/' + m.slug + '.html', page({
    path: '/events/' + m.slug, crumb: m.name + ' events',
    title: `Wilmington, NC Events in ${m.name} | ShoreList`,
    desc: `${m.list.length} events in Wilmington, NC and the beaches in ${m.name}, by date, including ${catNames(m.list, 3)}. Updated daily from official calendars.`.slice(0, 160),
    h1: `Wilmington, NC events in <em>${esc(m.name)}</em>`,
    lede: `${m.list.length} ${m.list.length === 1 ? 'event is' : 'events are'} listed for ${m.name} across ${areas.join(', ').replace(/, ([^,]*)$/, ' and $1')}. That includes ${catNames(m.list, 3)}${free ? ', and ' + free + ' listed as free' : ''}.${m.list.length < MONTH_MIN ? ' This is every date organizers have published so far. The calendar adds more as they are listed.' : ''}`,
    list: m.list, h2: `Events in ${m.name}`, intro: 'Listed by date, soonest first, including exhibitions that are already running. Each title links to the organizer or venue page.',
    photo: PHOTO.riverwalk,
    links: sib.concat(MONTH_LINKS).slice(0, 4),
    extra: m.list.length < MONTH_MIN ? '<h2>What is listed for ' + esc(m.name) + '</h2><p>These are the dates organizers have published for ' + esc(m.name) + '. Each line names the venue and the organizer page. Confirm the time before you go, because listings can change.</p><ul>' + m.list.map((e) => '<li><a href="' + esc(hasPage(e) ? pageUrl(e) : e.url) + '">' + esc(e.title) + '</a>: ' + esc(when(e)) + ' at ' + esc(e.venue) + ', ' + esc(CITY[e.area] || 'Wilmington') + ', NC. <a href="' + esc(e.url) + '" rel="noopener" target="_blank">Organizer page</a>.</li>').join('') + '</ul><p>The full calendar is on <a href="/events">Wilmington events</a>, and every month in the feed is on <a href="/events/by-month">events by month</a>. For the forecast before you travel, see <a href="/wilmington-weather">Wilmington weather</a>. Downtown deck locations are on the <a href="/wilmington-nc-parking">parking guide</a>. Tonight and the coast planner are on <a href="/live">ShoreList Live</a>.</p>' : ''
  }));
});
{
  // hub: /events/by-month
  const path = '/events/by-month', title = 'Wilmington, NC Events by Month | ShoreList';
  const first = MONTHS[0], last = MONTHS[MONTHS.length - 1];
  const desc = `Wilmington, NC and beach events by month, ${first ? first.name : ''}${last && last !== first ? ' to ' + last.name : ''}: ${all.length} upcoming concerts, markets, festivals and holiday events, updated daily.`.slice(0, 160);
  const monthPicker = MONTHS.length > 1 ? '<nav class="ev-month-picker" aria-label="Jump to a month"><p>Jump to a month</p><ul>' +
    MONTHS.map((m) => '<li><a href="#mo-' + m.slug + '">' + esc(m.name) + '</a></li>').join('') + '</ul></nav>' : '';
  const hl = (m) => m.list.filter((e) => e.end === e.start).slice(0, 8);
  const sec = MONTHS.map((m) => '<section class="hv-mo" aria-labelledby="mo-' + m.slug + '"><h2 id="mo-' + m.slug + '" tabindex="-1">' + esc(m.name) + ' <span>' + m.list.length + (m.list.length === 1 ? ' event' : ' events') + '</span></h2>' +
    '<p>' + esc(catPhrase(m.list, 4)) + '.</p>' +
    (hl(m).length ? '<nav class="ed-more" aria-label="Highlights in ' + esc(m.name) + '"><ul>' + hl(m).map((e) => '<li><a href="' + esc(hasPage(e) ? pageUrl(e) : e.url) + '"' + (hasPage(e) ? '' : ' rel="noopener" target="_blank"') + '><strong>' + esc(e.title) + '</strong><span>' + esc(when(e)) + ' at ' + esc(e.venue) + '</span></a></li>').join('') + '</ul></nav>' : '') +
    '<p>' + (m.page ? '<a href="/events/' + m.slug + '">See all ' + m.list.length + ' events in ' + esc(m.name) + '</a>' : '<a href="/events">See every event on the main events calendar</a>') + '</p></section>').join('\n');
  const lds = [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [['ShoreList', '/'], ['Events', '/events'], ['Events by month', path]].map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: SITE + u })) }];
  const photo = PHOTO.bridge;
  fs.writeFileSync('events/by-month.html', `${headHtml(path, title, desc, lds, '', shareOf(photo))}
<link rel="stylesheet" href="/events.css"/>
<link rel="stylesheet" href="/luxe.css"/>
<link rel="stylesheet" href="/tokens.css"/>
<script data-idle="/luxe.js"></script>
<link rel="stylesheet" href="/ocean-chrome.css"/>
<link rel="stylesheet" href="/ocean-events-tours.css"/>
</head>
<body class="ev-page">
${NAV}
<main id="main">
<header class="ev-hero ev-hero-sub">
  ${heroImg(photo)}
  <div class="ev-wrap">
    <p class="ev-eye"><i></i>Events</p>
    <h1>Wilmington, NC events <em>by month</em></h1>
    <p class="ev-lede">${all.length} upcoming events in Wilmington, Wrightsville Beach, Carolina Beach and Kure Beach${first ? ', from ' + first.name + (last !== first ? ' through ' + last.name : '') : ''}. Pick a month to plan around.</p>
    <div class="ev-jump"><a href="/events">All events</a><a href="/events/this-weekend">This weekend</a>${AREAS.slice(0, 3).map((a) => `<a href="/events/${a.slug}">${esc(a.name)}</a>`).join('')}<a href="/events/by-month">By month</a></div>
  </div>
  <p class="hero-credit">${creditLine(photo)}</p>
</header>
<section id="events-feed" aria-label="Events by month">
${SPRITE}<div class="ef-in hv">
${monthPicker}
<p>Listings refresh daily as organizers publish more dates. Open an event for details and a source link, or use the main calendar for the full list.</p>
${sec}
<h2>Planning around a month</h2>
<p>Read the <a href=\"/wilmington-nc-parking\">parking guide</a> before you drive to a parade or tree lighting, since each beach town sets its own parking rules. Winter listings include indoor concerts, jazz nights, theater and museum exhibitions as well as outdoor events. Check the <a href=\"/wilmington-weather\">live forecast</a> the day before you go, and use <a href=\"/where-to-stay\">where to stay</a> to pick a base.</p>
<h2>Events by place</h2>
<p>Events cluster in different parts of the area. Downtown Wilmington, along the Riverwalk and the historic district, has the most concerts, theater and history events. Wrightsville Beach, Carolina Beach and Kure Beach hold tree lightings, parades, holiday markets and plunges, and Greater Wilmington covers museum exhibitions and campus concerts. Pick a place to see every date there.</p>
<ul class="hv-l">${AREAS.map((a) => '<li><a href="/events/' + a.slug + '">' + esc(a.name) + ' events</a>: ' + all.filter((e) => e.area === a.area).length + ' listed. ' + esc(a.blurb) + '</li>').join('')}</ul>
<p class="ef-note">Updated ${esc(nice(data.updated || today))}. Dates and times come from official and organizer pages; confirm with the venue before you go. <a href="/how-we-verify">How we verify events</a>.</p>
${onward([['/events', 'All events', 'The full searchable calendar'], ['/events/this-weekend', 'This weekend', 'What is on Friday to Sunday'], ['/wilmington-nc-parking', 'Parking guide', 'Downtown decks and beach lots'], ['/where-to-stay', 'Where to stay', 'Areas and places to base yourself']])}
</div></section>
</main>
${FOOT}
<script data-idle="/shore-plus.js"></script>
<script src="/idle-boot.js" defer></script>
</body>
</html>
`);
}
console.log('events static:', all.length, 'events;', AREAS.map((a) => a.slug + ' ' + all.filter((e) => e.area === a.area).length).join(', ') + '; weekend ' + wk.length);

// ---------- one page per event: /events/<id>.html plus a static /events/<id>.ics ----------
// Only events whose source was checked get a page (hasPage). Everything shown comes from fields in events-data.json; nothing is invented.
// Past events are not in `all`, so their files are deleted here on every run (the daily workflow commits the deletions).
const RESERVED = new Set(AREAS.map((a) => a.slug).concat(['this-weekend', 'by-month'], MONTHS.map((m) => m.slug)));
const AREA_OF = Object.fromEntries(AREAS.map((a) => [a.area, a]));
const pastPages = (data.events || []).filter((e) => e.end < today && hasPage(e));
const evPages = all.filter(hasPage).concat(pastPages);
// Venue facts (address, parking) come only from tools/venue-facts.json, each entry sourced from the venue's own page.
// An event page is indexable only when its venue has facts there; otherwise the page is noindex and stays out of the sitemap.
const VENUES = JSON.parse(fs.readFileSync('tools/venue-facts.json', 'utf8'));
const venueOf = (e) => (e.venue !== '_note' && Object.prototype.hasOwnProperty.call(VENUES, e.venue) ? VENUES[e.venue] : null);
// Pages whose slug is a feed record id (a Localist or hash id, not words) are thin duplicates of the curated listing, so they stay noindex.
const feedSlug = (e) => /localist|-[0-9a-f]{8}-\d{4}-\d{2}-\d{2}$/i.test(e.id);
const indexable = (e) => !!venueOf(e) && !venueOf(e).noindex && !e.noindex && !feedSlug(e);

const GETTING = {
  'Downtown': 'Downtown Wilmington is compact and walkable: the Riverwalk, the historic district, restaurants and shops sit close together.',
  'Greater Wilmington': 'This venue is in the wider Wilmington area, so plan on driving or taking a ride.',
  'Wrightsville Beach': 'Wrightsville Beach is about 20 minutes east of downtown Wilmington.',
  'Carolina Beach': 'Carolina Beach is about 30 minutes south of downtown Wilmington, on Pleasure Island.',
  'Kure Beach': 'Kure Beach is just past Carolina Beach on the same island, south of downtown Wilmington.'
};
const clip = (str, n) => { if (str.length <= n) return str; const c = str.slice(0, n - 1); return c.slice(0, c.lastIndexOf(' ')).replace(/[,;:.\s]+$/, '') + '…'; };
const sentence = (str) => String(str).trim().replace(/[.\s]+$/, '') + '.';
const cityOf = (e) => CITY[e.area] || 'Wilmington';
const longDate = (x) => short(x) + ', ' + x.slice(0, 4);
const whenFull = (e) => e.recurring || e.end === e.start ? when(e) : longDate(e.start) + ' to ' + longDate(e.end) + (e.time ? ', starting ' + e.time : '');
const dateTag = (e) => (e.start > today ? short(e.start) : 'through ' + short(e.end));
const weekdayOf = (s) => DOW[d(s).getUTCDay()];
const whenProse = (e) => {
  if (e.recurring) return 'It runs every ' + e.recurring.replace(/s$/, '') + ' through ' + nice(e.end) + '.';
  if (e.end !== e.start) {
    const sameMonth = e.start.slice(0, 7) === e.end.slice(0, 7);
    const range = sameMonth
      ? weekdayOf(e.start) + ' to ' + weekdayOf(e.end) + ', ' + MON[d(e.start).getUTCMonth()] + ' ' + d(e.start).getUTCDate() + ' to ' + d(e.end).getUTCDate() + ', ' + e.end.slice(0, 4)
      : nice(e.start) + ' to ' + nice(e.end);
    const timeBit = e.time && !(e.sched && e.sched.toLowerCase().includes(String(e.time).toLowerCase())) ? ', starting at ' + e.time : '';
    return 'It runs ' + range + timeBit + '.';
  }
  return 'It is on ' + nice(e.start) + (e.time ? ' at ' + e.time : '') + '.';
};
const schedProse = (sched) => {
  if (!sched) return '';
  let s = String(sched).trim().replace(/;\s*/g, ', and ');
  s = s.charAt(0).toUpperCase() + s.slice(1);
  return sentence(s);
};
const ticketProse = (tickets) => {
  if (!tickets) return '';
  const s = String(tickets).trim();
  if (/^free$/i.test(s)) return 'Admission is free.';
  if (/^tickets required$/i.test(s)) return 'Tickets are required.';
  if (/^registration required$/i.test(s)) return 'Registration is required.';
  if (/^museum admission$/i.test(s)) return 'Museum admission applies.';
  let out = s
    .replace(/^Tickets required,\s*/i, 'Tickets are ')
    .replace(/^Registration required,\s*/i, 'Registration is ')
    .replace(/^Registration \$/i, 'Registration is $')
    .replace(/;\s*packages available/i, ', with packages available')
    .replace(/;\s*price not listed/i, ', and the price is not listed')
    .replace(/;\s*price not on listing/i, ', and the price is not on the listing');
  return sentence(out);
};
const descOf = (e) => [e.title + ' is at ' + e.venue + ' in ' + cityOf(e) + ', NC.', whenProse(e), schedProse(e.sched), ticketProse(e.tickets)].filter(Boolean).join(' ');
const metaOf = (e) => clip(e.title + ': ' + whenFull(e) + ' at ' + e.venue + ', ' + cityOf(e) + ', NC.' + (e.tickets ? ' ' + sentence(e.tickets) : ''), 158);
// Offers only from ticket/price text in the data. Dollar amounts become prices; "Free" (with no "with", "not stated" or "not listed" hedge) is price 0.
function offersOf(e) {
  const t = e.tickets;
  const url = e.url, amounts = [...(t || '').matchAll(/\$(\d+(?:\.\d{1,2})?)/g)].map((m) => +m[1]);
  const avail = (statusKey(e) === 'sold_out' || /sold out/i.test(t || '')) ? { availability: 'https://schema.org/SoldOut' } : { availability: 'https://schema.org/InStock' };
  if (amounts.length === 1) return Object.assign({ '@type': 'Offer', url, price: amounts[0], priceCurrency: 'USD' }, avail);
  if (amounts.length > 1) return Object.assign({ '@type': 'AggregateOffer', url, lowPrice: Math.min(...amounts), highPrice: Math.max(...amounts), priceCurrency: 'USD' }, avail);
  if (/^free\b/i.test(t || '') && !/\bwith\b|not (stated|listed)|no admission/i.test(t || '')) return Object.assign({ '@type': 'Offer', url, price: 0, priceCurrency: 'USD' }, avail);
  return null; // no stated price: do not invent one
}
function eventImage(e) {
  const a = AREA_OF[e.area] || AREAS[0];
  const photo = PHOTO[AREA_PHOTO[a.slug]] || PHOTO.bridge;
  const sh = shareOf(photo);
  return CDN + sh.file + '_1200x630_crop_center.jpg';
}
function eventLd(e) {
  const o = { '@context': 'https://schema.org', '@type': 'Event', name: e.title, description: descOf(e), startDate: iso(e.start, e.time) };
  // Google asks for endDate. A start time alone is not an end time, so a single-day timed event ends on its own date.
  o.endDate = e.end;
  o.eventStatus = statusSchema(e);
  o.eventAttendanceMode = 'https://schema.org/OfflineEventAttendanceMode';
  const addr = { '@type': 'PostalAddress', addressLocality: cityOf(e), addressRegion: 'NC', addressCountry: 'US' };
  const va = venueOf(e) && /^(.+?),\s*[^,]+,\s*NC\s+(\d{5})\s*$/.exec(venueOf(e).address || '');
  if (va) { addr.streetAddress = va[1]; addr.postalCode = va[2]; } // only from the sourced venue-facts address
  o.location = { '@type': 'Place', name: e.venue, address: addr };
  o.organizer = { '@type': 'Organization', name: e.organizer || organizerFrom(e) || e.venue };
  const offer = offersOf(e);
  if (offer) o.offers = offer;
  if (isFree(e)) o.isAccessibleForFree = true;
  o.image = e.image || eventImage(e);
  if (e.performer) o.performer = { '@type': 'Person', name: e.performer };
  o.url = SITE + pageUrl(e);
  return o;
}
function icsOf(e) {
  const esc2 = (x) => String(x).replace(/[\;,]/g, '\\$&').replace(/\n/g, '\\n');
  const stamp = (data.updated || today).replace(/-/g, '') + 'T000000Z', day = (x) => x.replace(/-/g, '');
  const next = (x) => { const t2 = d(x); t2.setUTCDate(t2.getUTCDate() + 1); return t2.toISOString().slice(0, 10); };
  const when2 = e.time ? ['DTSTART:' + new Date(iso(e.start, e.time)).toISOString().replace(/[-:]|\.\d+/g, '')] : ['DTSTART;VALUE=DATE:' + day(e.start), 'DTEND;VALUE=DATE:' + day(next(e.end))];
  const note = [e.sched, e.tickets && 'Tickets and admission: ' + e.tickets, 'Confirm details with the organizer: ' + e.url].filter(Boolean).join('\n');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ShoreList//Events//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT', 'UID:' + e.id + '@shorelist.net', 'DTSTAMP:' + stamp].concat(when2,
    ['SUMMARY:' + esc2(e.title), 'LOCATION:' + esc2(e.venue + ', ' + cityOf(e) + ', NC'), 'DESCRIPTION:' + esc2(note), 'URL:' + e.url, 'END:VEVENT', 'END:VCALENDAR']).join('\r\n') + '\r\n';
}
// Page <title> stays within 62 characters: full form first, then shorter suffixes, then a clipped event name.
const TITLE_MAX = 60;
function titleOf(e) {
  const sufs = [', ' + dateTag(e) + ': ' + cityOf(e) + ', NC | ShoreList', ', ' + dateTag(e) + ' | ShoreList', ' | ShoreList'];
  for (const sx of sufs) if (e.title.length + sx.length <= TITLE_MAX) return e.title + sx;
  const sx = sufs[sufs.length - 1];
  return clip(e.title, TITLE_MAX - sx.length) + sx;
}
// Recurring events share a name, so a second page with the same name gets its date in the H1 to stay distinct.
const titleCount = {};
for (const x of evPages) titleCount[x.title] = (titleCount[x.title] || 0) + 1;
const h1Of = (e) => (titleCount[e.title] > 1 ? e.title + ', ' + short(e.start) : e.title);
const fact = (k, v) => '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>';
function venueBlock(e) {
  const v = venueOf(e), here = all.filter((x) => x.venue === e.venue && x.id !== e.id && hasPage(x));
  const facts = v ? [['Address', v.address], ['Parking', v.parking]].concat(v.hours ? [['Hours', v.hours]] : []) : [];
  const src = v ? ' Source: <a href="' + esc(v.source) + '" rel="noopener" target="_blank">' + esc(new URL(v.source).hostname.replace(/^www\./, '')) + '</a>, checked November 2026.' : '';
  return (v ? '<section class="ed-venue" aria-labelledby="ed-venue-h"><h2 id="ed-venue-h">Getting to ' + esc(e.venue) + '</h2>' +
    '<p>' + esc(e.venue) + ' is at ' + esc(v.address) + '. ' + esc([v.about, v.area_note, GETTING[e.area]].filter(Boolean).join(' ')) + '</p>' +
    '<dl class="ed-dl">' + facts.map(([k, t]) => fact(k, esc(t))).join('') + '</dl>' +
    '<h3>Plan your day</h3><p>Check the <a href="/wilmington-weather">Wilmington weather page</a> for the hourly and 7 day forecast before you go, and use the Add to calendar button above to save the date. ' + (e.area === 'Downtown' || e.area === 'Greater Wilmington' ? '' : esc(BEACH_PARKING)) + '</p>' +
    (STAY[STAY_OF[e.area]] ? '<h3>Staying nearby</h3><p>' + esc(STAY[STAY_OF[e.area]][1] + ' ' + STAY[STAY_OF[e.area]][2]) + ' <a href="/where-to-stay">Compare areas on the where to stay page</a>.</p>' : '') +
    '<p class="ef-note">Venue details are taken from the venue or operator page and can change.' + src + '</p></section>' : '') +
    (here.length ? '<nav class="ed-more" aria-label="More at ' + esc(e.venue) + '"><h3>Also at ' + esc(e.venue) + '</h3><ul>' + here.slice(0, 6).map((x) => '<li><a href="' + esc(pageUrl(x)) + '"><strong>' + esc(x.title) + '</strong><span>' + esc(when(x)) + '</span></a></li>').join('') + '</ul></nav>' : '');
}
function eventPage(e) {
  const a = AREA_OF[e.area] || AREAS[0], city = cityOf(e), path = pageUrl(e), title = titleOf(e);
  const photo = eventHero(a);
  const lds = [eventLd(e), { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [['ShoreList', '/'], ['Events', '/events'], [a.name + ' events', '/events/' + a.slug], [e.title, path]].map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: SITE + u })) }];
  const more = all.filter((x) => x.area === e.area && x.id !== e.id && hasPage(x)).slice(0, 4);
  const links = [['/events/' + a.slug, a.name + ' events', 'All upcoming events in this area'], ['/events/this-weekend', 'This weekend', 'What else is on Friday to Sunday'], [a.guide, a.guide === '/things-to-do' ? 'Wilmington area guide' : a.name + ' guide', 'Things to do nearby'], ['/things-to-do', 'Things to do', 'Tours and experiences you can book'], ['/where-to-stay', 'Where to stay', 'Areas and places to base yourself'], ['/wilmington-weather', 'Weather', 'Forecast and beach report']];
  return `${headHtml(path, title, metaOf(e), lds, indexable(e) ? '' : 'noindex,follow', shareOf(photo))}
<link rel="stylesheet" href="/events.css"/>
<link rel="stylesheet" href="/luxe.css"/>
<link rel="stylesheet" href="/tokens.css"/>
<script data-idle="/luxe.js"></script>
</head>
<body class="ev-page">
${NAV}
<main id="main">
<header class="ev-hero ev-hero-sub ev-hero-detail">
  ${heroImg(photo)}
  <div class="ev-hero-panel">
  <div class="ev-wrap">
    <p class="ev-eye"><i></i>${esc(e.cat)} event${statusBadge(e)}</p>
    <h1>${esc(h1Of(e))}</h1>${statusNotice(e)}${e.end < today ? '\n    ' + endedBanner : ''}
    <ul class="hero-facts"><li><time datetime="${esc(e.start)}">${esc(whenFull(e))}</time></li><li>${esc(e.venue)}, ${esc(city)}</li></ul>
    <p class="ed-act">${e.end < today ? '<a class="ed-btn" href="/events/this-weekend">See what\'s on this weekend</a><a class="ed-btn ed-alt" href="' + esc(e.url) + '" rel="noopener" target="_blank">' + ico('ticket') + 'Tickets and event details' + ico('out') + '<span class="sr"> for ' + esc(e.title) + ' (opens in a new tab)</span></a>' : '<a class="ed-btn" href="' + esc(e.url) + '" rel="noopener" target="_blank">' + ico('ticket') + 'Tickets and event details' + ico('out') + '<span class="sr"> for ' + esc(e.title) + ' (opens in a new tab)</span></a>'}<a class="ed-btn ed-alt" href="${esc(path)}.ics" download="${esc(e.id)}.ics">${ico('cal')}Add to calendar<span class="sr">: ${esc(e.title)} (.ics file)</span></a></p>
    <div class="ev-jump"><a href="/events/${a.slug}">${esc(a.name)} events</a><a href="/events">All events</a><a href="/events/this-weekend">This weekend</a><a href="/events/by-month">By month</a></div>
  </div>
  <p class="hero-credit">${creditLine(photo)}</p>
  </div>
</header>
<section id="events-feed" aria-label="Event details">
<div class="ef-in">
<h2>About this event</h2>
<p class="ed-lede">${esc(descOf(e))}</p>
<dl class="ed-dl">${fact('When', '<time datetime="' + esc(e.start) + '">' + esc(whenFull(e)) + '</time>')}${fact('Where', esc(e.venue) + ', ' + esc(city) + ', NC')}${fact('Area', '<a href="/events/' + a.slug + '">' + esc(a.name) + '</a>')}${fact('Type', esc(e.cat))}${e.sched ? fact('Schedule', esc(e.sched)) : ''}${e.tickets ? fact('Tickets and admission', esc(e.tickets)) : ''}</dl>
<p class="ef-note">Dates and times come from official and organizer pages and can change. Confirm with the organizer before you go.${e.verified ? ' Source we checked: <a href="' + esc(e.verified) + '" rel="noopener" target="_blank">' + esc(new URL(e.verified).hostname.replace(/^www\./, '')) + '</a>.' : ''} <a href="/how-we-verify">How we verify events</a>.</p>
<section class="ed-night" aria-labelledby="ed-night-h"><h2 id="ed-night-h">Make a night of it</h2><ul><li><a href="/things-to-do/walking-tours">Downtown walking tours</a></li><li><a href="/shore-picks">Shore Picks dinner spots</a></li><li><a href="/events/this-weekend">This weekend in Wilmington</a></li></ul></section>
${venueBlock(e)}
${more.length ? '<nav class="ed-more" aria-label="More events in ' + esc(a.name) + '"><h3>More in ' + esc(a.name) + '</h3><ul>' + more.map((x) => '<li><a href="' + esc(pageUrl(x)) + '"><strong>' + esc(x.title) + '</strong><span>' + esc(when(x)) + '</span></a></li>').join('') + '</ul></nav>' : ''}
${SPRITE}${onward(links)}
</div></section>
</main>
${FOOT}
<div class="ed-sticky" id="ed-sticky" hidden><p>${esc(whenFull(e))}</p>${e.end < today ? '<a href="/events/this-weekend">See what\'s on this weekend</a>' : '<a href="' + esc(e.url) + '" rel="noopener" target="_blank">Tickets and event details<span class="sr"> for ' + esc(e.title) + ' (opens in a new tab)</span></a>'}</div>
<script src="/event-sticky.js" defer></script>
<script data-idle="/shore-plus.js"></script>
<script src="/idle-boot.js" defer></script>
</body>
</html>
`;
}
const keepFiles = new Set(['carolina-beach.html', 'downtown-wilmington.html', 'greater-wilmington.html', 'kure-beach.html', 'this-weekend.html', 'wrightsville-beach.html', 'by-month.html'].concat(monthPages.map((m) => m.slug + '.html')));
const seenSlug = new Set(), meta = new Set(), titles = new Set(), sm = {};
for (const e of evPages) {
  if (!/^[A-Za-z0-9][A-Za-z0-9-]*$/.test(e.id) || RESERVED.has(e.id) || seenSlug.has(e.id.toLowerCase())) throw new Error('bad or duplicate event slug: ' + e.id);
  seenSlug.add(e.id.toLowerCase());
  const html = eventPage(e), ics = icsOf(e);
  if (titles.has(titleOf(e)) || meta.has(metaOf(e))) throw new Error('duplicate title or meta description: ' + e.id);
  titles.add(titleOf(e)); meta.add(metaOf(e));
  const slug = slugOf(e);
  const hp = 'events/' + slug + '.html', ip = 'events/' + slug + '.ics';
  const changed = !fs.existsSync(hp) || fs.readFileSync(hp, 'utf8') !== html || !fs.existsSync(ip) || fs.readFileSync(ip, 'utf8') !== ics;
  sm[e.id] = changed;
  sm[slug] = changed;
  if (changed) { fs.writeFileSync(hp, html); fs.writeFileSync(ip, ics); }
  keepFiles.add(slug + '.html'); keepFiles.add(slug + '.ics');
}
let removed = 0;
for (const f of fs.readdirSync('events')) if (!keepFiles.has(f) && /\.(html|ics)$/.test(f)) { fs.unlinkSync('events/' + f); removed++; }

// ---------- /how-we-verify: process facts only, taken from tools/refresh-events.mjs and .github/workflows/refresh-events.yml ----------
{
  const path = '/how-we-verify', title = 'How ShoreList Verifies Events in Wilmington, NC', desc = 'Where ShoreList event listings come from, how often they refresh, what verified means here, and how to send a correction.';
  const lds = [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [['ShoreList', '/'], ['Events', '/events'], ['How we verify', path]].map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: SITE + u })) }];
  const photo = PHOTO.bridge;
  const html = `${headHtml(path, title, desc, lds, '', shareOf(photo))}
<link rel="stylesheet" href="/events.css"/>
<link rel="stylesheet" href="/luxe.css"/>
<link rel="stylesheet" href="/tokens.css"/>
<script data-idle="/luxe.js"></script>
</head>
<body class="ev-page">
${NAV}
<main id="main">
<header class="ev-hero ev-hero-sub">
  ${heroImg(photo)}
  <div class="ev-wrap">
    <p class="ev-eye"><i></i>Events</p>
    <h1>How ShoreList <em>verifies</em> events</h1>
    <p class="ev-lede">Where our event listings come from, how often they refresh, and what to do if something is wrong.</p>
    <div class="ev-jump"><a href="/events">All events</a><a href="/events/this-weekend">This weekend</a><a href="/events/by-month">By month</a></div>
  </div>
  <p class="hero-credit">${creditLine(photo)}</p>
</header>
<section id="events-feed" aria-label="How we verify events">
<div class="ef-in hv">
<h2>Where listings come from</h2>
<p>Event listings come from two places. Some are entered by ShoreList from organizer, venue and town pages. Others are read automatically from public calendar feeds (iCal) that organizers publish themselves.</p>
<h2>How often they refresh</h2>
<p>A refresh is scheduled three times a day. It re-reads the calendar feeds and keeps the listings ShoreList entered by hand. An event page stays up after the end date, with a note that it has ended. It leaves the sitemap 14 days after that end date. Calendar-feed events are kept only for the next 120 days. If a feed cannot be reached on a given day, its last known listings stay in place instead of disappearing. After each refresh, the events pages are rebuilt and published automatically.</p>
<h2>What verified means here</h2>
<p>An event gets its own page only when it points to a source we checked (the &ldquo;Source we checked&rdquo; link on that page) or comes straight from the organizer&rsquo;s own calendar feed. Listings without either stay in the date lists and link to the organizer&rsquo;s page, but have no page of their own. Verified is not a guarantee: organizers change dates, times and prices, so confirm with the organizer before you go.</p>
<p>Event pages show only details held in our listing data. If a price, address, organizer or photo is not in the data, the page leaves it out rather than guessing.</p>
<h2>Report a correction</h2>
<p>If a date, time, venue or link is wrong, email <a href="mailto:rj@shorelist.net">rj@shorelist.net</a> with the event name, the page address and, if you have it, a link to the organizer&rsquo;s page showing the right details.</p>
<h2>What we do not do</h2>
<ul class="hv-l"><li>No paid rankings. Events are listed in date order.</li><li>No fake reviews.</li></ul>
${SPRITE}${onward([['/events', 'All events', 'Upcoming events in Wilmington and the beaches'], ['/events/this-weekend', 'This weekend', 'What is on Friday to Sunday'], ['/things-to-do', 'Things to do', 'Tours and experiences you can book']])}
</div></section>
</main>
${FOOT.replace('<a href="/things-to-do">Things to Do</a>', '<a href="/things-to-do">Things to Do</a><a href="/shore-intelligence">Shore Intelligence</a>')}
<script data-idle="/shore-plus.js"></script>
<script src="/idle-boot.js" defer></script>
</body>
</html>
`;
  fs.writeFileSync('how-we-verify.html', html);
}
{
  let hub = fs.readFileSync('events.html', 'utf8');
  hub = between(hub, 'EV-LD', script({ '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Events in Wilmington, NC', url: SITE + '/events', dateModified: data.updated || today }) + '\n' + script(ld(all.slice(0, 60), 'Upcoming events in Wilmington, NC', '/events')));
  fs.writeFileSync('events.html', hub);
}

// /this-weekend is a 301 to /events/this-weekend. The duplicate page is not rebuilt.
if (fs.existsSync('this-weekend.html')) fs.unlinkSync('this-weekend.html');
// ---------- sitemap.xml: the block between the markers lists the event pages (everything else in the file is hand-kept) ----------
{
  const smp = 'sitemap.xml'; let x = fs.readFileSync(smp, 'utf8');
  const A = '  <!-- event-pages:start (written by tools/build-events-pages.mjs) -->', B = '  <!-- event-pages:end -->';
  const prev = {}; const i0 = x.indexOf(A), j0 = x.indexOf(B);
  if (i0 >= 0 && j0 >= 0) for (const m of x.slice(i0, j0).matchAll(/<loc>https:\/\/shorelist\.net\/events\/([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod>/g)) prev[m[1]] = m[2];
  const lines = [{ u: '/events/by-month', f: 'daily', p: '0.7' }].concat(monthPages.map((m) => ({ u: '/events/' + m.slug, f: 'daily', p: '0.7' }))).map((o) => '  <url><loc>' + SITE + o.u + '</loc><lastmod>' + (data.updated || today) + '</lastmod><changefreq>' + o.f + '</changefreq><priority>' + o.p + '</priority></url>').concat(evPages.filter((e) => indexable(e) && addDays(e.end, 14) >= today).map((e) => '  <url><loc>' + SITE + pageUrl(e) + '</loc><lastmod>' + (sm[e.id] || !prev[slugOf(e)] ? (data.updated || today) : prev[slugOf(e)]) + '</lastmod><changefreq>daily</changefreq><priority>0.6</priority></url>'));
  const block = A + '\n' + lines.join('\n') + '\n' + B;
  if (i0 >= 0 && j0 >= 0) x = x.slice(0, i0) + block + x.slice(j0 + B.length);
  else x = x.replace('</urlset>', block + '\n</urlset>');
  const seenLoc = new Set();
  x = x.split('\n').filter((line) => {
    const loc = line.match(/<loc>([^<]+)<\/loc>/);
    if (!loc) return true;
    if (seenLoc.has(loc[1])) return false;
    seenLoc.add(loc[1]);
    return true;
  }).join('\n');
  fs.writeFileSync(smp, x);
}
console.log('event pages:', evPages.length, 'written/kept;', removed, 'stale files removed;', all.length - evPages.length, 'upcoming events without a checked source get no page');
