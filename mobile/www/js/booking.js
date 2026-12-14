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
