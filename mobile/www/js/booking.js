// Booking helpers for the app. Pure functions, no DOM, so test/booking.test.mjs can run them.
// Tours, prices and schedules come from operators-public.json, the same file the website's
// booking widget reads. The server checks every date, time and price again at checkout.

export const TZ = 'America/New_York';
export const MAX_PARTY = 12; // create-checkout accepts 1 to 12

export function nyToday(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(now);
}
export function addDays(ymd, n) {
  const d = new Date(ymd + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Same rule order as slotsFor() in netlify/functions/_shared.js and getSlots() in category-app.js. */
export function slotsFor(sched, ymd) {
  for (const r of sched.rules || []) {
    if (r.mdFrom && r.mdUntil) {
      const md = ymd.slice(5);
      const hit = r.mdFrom <= r.mdUntil ? md >= r.mdFrom && md <= r.mdUntil : md >= r.mdFrom || md <= r.mdUntil;
      if (hit) return r.slots;
    } else {
      if (r.from && ymd < r.from) continue;
      if (r.until && ymd > r.until) continue;
      return r.slots;
    }
  }
  return sched.slots || [];
}

/** Times this tour really runs on a date, or [] when it does not run. */
export function runsOn(sched, ymd) {
  const d = new Date(ymd + 'T00:00:00Z');
  if (!(sched.days || []).includes(d.getUTCDay())) return [];
  if (sched.months && !sched.months.includes(d.getUTCMonth())) return [];
  return slotsFor(sched, ymd);
}

/** Minutes after midnight for "4:30 PM". */
export function slotMinutes(slot) {
  const m = /^(\d{1,2}):(\d{2})\s*([AP]M)$/i.exec(String(slot).trim());
  if (!m) return null;
  return ((+m[1] % 12) + (m[3].toUpperCase() === 'PM' ? 12 : 0)) * 60 + +m[2];
}
function nyMinutesNow(now) {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(now);
  const v = (t) => +(p.find((x) => x.type === t)?.value || 0);
  return v('hour') * 60 + v('minute');
}

/** Times still open to book: today drops times that have already started. */
export function openSlots(sched, ymd, now = new Date()) {
  const slots = runsOn(sched, ymd);
  if (ymd !== nyToday(now)) return slots;
  const cut = nyMinutesNow(now);
  return slots.filter((s) => { const m = slotMinutes(s); return m == null || m > cut; });
}

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** The 14 day strip, starting today. */
export function dateStrip(sched, now = new Date(), n = 14) {
  const start = nyToday(now);
  return Array.from({ length: n }, (_, i) => {
    const date = addDays(start, i);
    const d = new Date(date + 'T00:00:00Z');
    return { date, dow: DOW[d.getUTCDay()], day: d.getUTCDate(), mon: MON[d.getUTCMonth()], slots: openSlots(sched, date, now) };
  });
}

/** First date in the next 60 days with an open time, or ''. */
export function firstOpenDate(sched, now = new Date()) {
  const start = nyToday(now);
  for (let i = 0; i < 60; i++) { const d = addDays(start, i); if (openSlots(sched, d, now).length) return d; }
  return '';
}

export function longDate(ymd) {
  const d = new Date(ymd + 'T00:00:00Z');
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
}

export function money(cents) {
  return '$' + (cents / 100).toFixed(cents % 100 ? 2 : 0);
}
export function moneyExact(cents) { return '$' + (cents / 100).toFixed(2); }

/** Every live tour in operators-public.json, keyed by id. */
export function toursById(pub) {
  const out = new Map();
  for (const list of Object.values(pub?.categories || {})) {
    for (const t of list || []) if (t && t.live && t.id && t.schedule) out.set(t.id, t);
  }
  return out;
}

/** Where to meet, from the tour note's first sentence when it says so. */
export function meetLine(note) {
  const m = /^(Meet[^.]*)\./.exec(String(note || '').trim());
  return m ? m[1] : '';
}

/** Map search for a place with no coordinates: name, area and state. */
export function mapsUrl(place, platform) {
  const q = encodeURIComponent([place.name, place.area && place.area !== place.name ? place.area : '', 'NC'].filter(Boolean).join(', '));
  return platform === 'ios' ? `https://maps.apple.com/?q=${q}` : `https://www.google.com/maps/search/?api=1&query=${q}`;
}

/** Checks the details form the way create-checkout does, so the person hears it before the network. */
export function checkDetails({ name, email }) {
  if (!String(name || '').trim()) return 'Please enter your full name.';
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(String(email || '').trim())) return 'Please enter a valid email address.';
  return '';
}

// ---------- trips: bookings made in the app, kept on this device ----------
const SESSION_RE = /\/(cs_(?:test|live)_[A-Za-z0-9]+)/;
/** The Stripe Checkout session id inside a checkout URL, or ''. */
export function sessionFromUrl(url) { return (String(url || '').match(SESSION_RE) || [])[1] || ''; }
/** Checkout pages expire after about 30 minutes; an unpaid trip older than this is dropped. */
export const CHECKOUT_OPEN_MS = 40 * 60000;

export function upsertTrip(list, trip) {
  return (list || []).filter((t) => t.session !== trip.session).concat(trip).slice(-30);
}
/** Drops unpaid checkouts that have expired and paid trips more than 60 days past. */
export function tidyTrips(list, now = new Date()) {
  const oldest = addDays(nyToday(now), -60);
  return (list || []).filter((t) => t && t.session && t.date && (t.paid ? t.date >= oldest : now.getTime() - (t.at || 0) < CHECKOUT_OPEN_MS));
}
const tripKey = (t) => t.date + String(slotMinutes(t.slot)).padStart(4, '0');
/** Paid and still-open trips from today on, soonest first. */
export function upcomingTrips(list, now = new Date()) {
  const today = nyToday(now);
  return tidyTrips(list, now).filter((t) => t.date >= today).sort((a, b) => (tripKey(a) < tripKey(b) ? -1 : 1));
}

/** Minutes from a tour tag such as "1 Hr 40 Min", "About 2.5 Hours" or "90 Min"; 120 when none. */
export function durationMinutes(tags) {
  for (const tag of tags || []) {
    const s = String(tag);
    const h = /(\d+(?:\.\d+)?)\s*(?:hr|hour)s?(?:\s*(\d+)\s*min)?/i.exec(s);
    if (h) return Math.round(parseFloat(h[1]) * 60) + (h[2] ? parseInt(h[2], 10) : 0);
    const m = /(\d+)\s*min/i.exec(s);
    if (m) return parseInt(m[1], 10);
  }
  return 120;
}

/** Epoch milliseconds for a wall-clock time in New York on ymd, daylight saving included. */
export function nyEpoch(ymd, minutes) {
  const [y, mo, d] = ymd.split('-').map(Number);
  const wall = Date.UTC(y, mo - 1, d, Math.floor(minutes / 60), minutes % 60);
  const offsetAt = (ms) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
      .formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - ms;
  };
  let guess = wall - offsetAt(wall);
  guess = wall - offsetAt(guess);
  return guess;
}

/** Where to meet, from a tour's note: "Outside the Front Street Inn", or ''. */
export function meetPlace(note) {
  const m = /^Meet\s+(?:at\s+)?(.+)$/i.exec(meetLine(note));
  return m ? m[1].charAt(0).toUpperCase() + m[1].slice(1) : '';
}
/** The sentence that says how the meeting point arrives, when the note has no fixed one. */
export function meetingNote(note) {
  if (meetLine(note)) return meetLine(note) + '.';
  return (/[^.]*meeting (?:point|place)[^.]*\./i.exec(String(note || '')) || [''])[0].trim();
}

/** A calendar event for a booked trip. */
export function calendarEvent(trip, tour, place) {
  const start = nyEpoch(trip.date, slotMinutes(trip.slot));
  const where = meetPlace(tour?.note);
  const guests = `${trip.party} ${trip.party === 1 ? 'guest' : 'guests'}.`;
  return {
    title: tour ? [tour.business, tour.operator].filter(Boolean).join(', ') : 'ShoreList booking',
    start,
    end: start + durationMinutes(tour?.tags) * 60000,
    location: where ? `${where}, Wilmington, NC` : [place?.name, place?.area, 'NC'].filter(Boolean).join(', '),
    notes: [guests, 'Booked on ShoreList.', meetingNote(tour?.note)].filter(Boolean).join(' '),
  };
}

// Universal links: shorelist.net tour and beach pages open the same screens in the app.
const TOUR_PAGES = {
  'history-architecture-walking-tour': 'wwt-original', 'historic-happy-hour-tour': 'wwt-happyhour',
  'speakeasy-walking-tour': 'wwt-speakeasy', 'holiday-victorians-by-candlelight': 'wwt-candlelight',
  'carolina-beach-mural-tour': 'cbt-mural', 'carolina-beach-dive-bar-tour': 'cbt-divebar',
};
const BEACH_PAGES = ['wrightsville-beach', 'carolina-beach', 'kure-beach'];
export function webLink(url) {
  const u = new URL(url);
  if (!/^(www\.)?shorelist\.net$/.test(u.host)) return url;
  const path = u.pathname.replace(/\.html$/, '').replace(/\/+$/, '');
  const tour = /^\/tours\/([a-z0-9-]+)$/.exec(path);
  if (tour && TOUR_PAGES[tour[1]]) {
    const id = TOUR_PAGES[tour[1]];
    return `shorelist://book?tour=${id}&place=${id.startsWith('cbt-') ? 'carolina-beach-tours' : 'wilmington-walking-tours'}`;
  }
  const beach = path.slice(1);
  if (BEACH_PAGES.includes(beach)) return `shorelist://place?id=${beach}`;
  return 'shorelist://today';
}
