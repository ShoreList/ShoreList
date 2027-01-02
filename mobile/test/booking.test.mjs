import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { slotsFor, runsOn, openSlots, dateStrip, firstOpenDate, slotMinutes, toursById, money, moneyExact, meetLine, mapsUrl, checkDetails, nyToday } from '../www/js/booking.js';

const pub = JSON.parse(readFileSync(new URL('../../operators-public.json', import.meta.url)));

test('dated rules pick the slots, defaults otherwise', () => {
  const s = { days: [0, 1, 2, 3, 4, 5, 6], slots: ['9:00 AM'], rules: [{ from: '2026-12-09', until: '2026-12-09', slots: ['10:00 AM', '4:30 PM'] }, { mdFrom: '12-20', mdUntil: '01-05', slots: ['6:00 PM'] }] };
  assert.deepEqual(slotsFor(s, '2026-12-09'), ['10:00 AM', '4:30 PM']);
  assert.deepEqual(slotsFor(s, '2026-12-10'), ['9:00 AM']);
  assert.deepEqual(slotsFor(s, '2027-01-02'), ['6:00 PM']);
});

test('days and months limit when a tour runs', () => {
  const s = { days: [1], months: [11], slots: ['5:00 PM'] };
  assert.deepEqual(runsOn(s, '2026-12-14'), ['5:00 PM']); // a December Monday
  assert.deepEqual(runsOn(s, '2026-12-15'), []);
  assert.deepEqual(runsOn(s, '2027-01-04'), []);
});

test('today drops times that already started, in New York time', () => {
  const s = { days: [0, 1, 2, 3, 4, 5, 6], slots: ['10:00 AM', '4:30 PM'] };
  const now = new Date('2026-12-14T17:00:00Z'); // 12:00 PM in New York
  assert.equal(nyToday(now), '2026-12-14');
  assert.deepEqual(openSlots(s, '2026-12-14', now), ['4:30 PM']);
  assert.deepEqual(openSlots(s, '2026-12-15', now), ['10:00 AM', '4:30 PM']);
  assert.equal(slotMinutes('12:00 PM'), 720);
  assert.equal(slotMinutes('12:30 AM'), 30);
});

test('the date strip is 14 days from today and marks days with no tours', () => {
  const s = { days: [5, 6], slots: ['7:00 PM'] };
  const strip = dateStrip(s, new Date('2026-12-14T15:00:00Z'));
  assert.equal(strip.length, 14);
  assert.equal(strip[0].date, '2026-12-14');
  assert.deepEqual(strip.filter((d) => d.slots.length).map((d) => d.dow), ['Fri', 'Sat', 'Fri', 'Sat']);
  assert.equal(firstOpenDate(s, new Date('2026-12-14T15:00:00Z')), '2026-12-18');
});

test('only live tours from operators-public.json are bookable in the app', () => {
  const t = toursById(pub);
  assert.ok(t.size > 0);
  for (const tour of t.values()) {
    assert.equal(tour.live, true);
    assert.ok(Number.isInteger(tour.priceCents) && tour.priceCents > 0);
    assert.ok(Array.isArray(tour.schedule.days));
  }
  const places = JSON.parse(readFileSync(new URL('../../data/places/wilmington-nc.json', import.meta.url))).places;
  for (const p of places) for (const b of p.bookable || []) assert.ok(t.has(b.id), `${b.id} is listed as bookable but is not a live tour`);
});

test('money, meet line, maps and the details check', () => {
  assert.equal(money(2500), '$25');
  assert.equal(money(2550), '$25.50');
  assert.equal(moneyExact(5000), '$50.00');
  assert.equal(meetLine('Meet outside the Front Street Inn. Offered daily.'), 'Meet outside the Front Street Inn');
  assert.equal(meetLine('December evenings.'), '');
  assert.match(mapsUrl({ name: 'Kure Beach', area: 'Kure Beach' }, 'ios'), /^https:\/\/maps\.apple\.com\/\?q=Kure%20Beach%2C%20NC$/);
  assert.match(mapsUrl({ name: 'Fort Fisher', area: 'Kure Beach' }, 'android'), /google\.com\/maps\/search/);
  assert.equal(checkDetails({ name: '', email: 'a@b.co' }), 'Please enter your full name.');
  assert.equal(checkDetails({ name: 'Pat', email: 'nope' }), 'Please enter a valid email address.');
  assert.equal(checkDetails({ name: 'Pat', email: 'pat@example.com' }), '');
});

test('new screens keep the copy rules: no dashes, no AI', () => {
  const src = readFileSync(new URL('../www/js/app.js', import.meta.url), 'utf8') + readFileSync(new URL('../www/js/booking.js', import.meta.url), 'utf8');
  const strings = src.match(/`[^`]*`|'[^'\n]*'/g).join('\n');
  assert.doesNotMatch(strings, /[–—]/);
  // AI appears only in the on-device label and the opt-in that names Anthropic.
  const allowed = ['Matched from ShoreList listings. Not AI.', 'answer written by AI?', 'Allow AI answers', 'AI answers'];
  assert.doesNotMatch(allowed.reduce((t, x) => t.split(x).join(''), strings), /\bAI\b/);
});

// ---------- trips ----------
import { sessionFromUrl, upsertTrip, tidyTrips, upcomingTrips, durationMinutes, nyEpoch, meetPlace, meetingNote, calendarEvent, CHECKOUT_OPEN_MS } from '../www/js/booking.js';

test('session id comes out of a Stripe checkout URL', () => {
  assert.equal(sessionFromUrl('https://checkout.stripe.com/c/pay/cs_live_a1B2c3D4e5#fid'), 'cs_live_a1B2c3D4e5');
  assert.equal(sessionFromUrl('https://example.com/nothing'), '');
});

test('trips: unpaid checkouts expire, upcoming sorts by date and time', () => {
  const now = new Date('2026-12-14T15:00:00Z');
  const t = (o) => Object.assign({ session: 'cs_test_' + Math.random().toString(36).slice(2), date: '2026-12-16', slot: '10:00 AM', party: 2, at: now.getTime(), paid: true }, o);
  let list = [];
  list = upsertTrip(list, t({ session: 'cs_test_late', slot: '4:30 PM' }));
  list = upsertTrip(list, t({ session: 'cs_test_early', slot: '10:00 AM' }));
  list = upsertTrip(list, t({ session: 'cs_test_stale', paid: false, at: now.getTime() - CHECKOUT_OPEN_MS - 1 }));
  list = upsertTrip(list, t({ session: 'cs_test_open', paid: false, date: '2026-12-15' }));
  list = upsertTrip(list, t({ session: 'cs_test_past', date: '2026-12-10' }));
  assert.equal(tidyTrips(list, now).length, 4);
  assert.deepEqual(upcomingTrips(list, now).map((x) => x.session), ['cs_test_open', 'cs_test_early', 'cs_test_late']);
  assert.equal(upsertTrip(list, t({ session: 'cs_test_late', paid: true })).filter((x) => x.session === 'cs_test_late').length, 1);
});

test('tour durations read from every live tour tag', () => {
  assert.equal(durationMinutes(['1 Hr 40 Min']), 100);
  assert.equal(durationMinutes(['21+', 'About 2 Hr 15 Min']), 135);
  assert.equal(durationMinutes(['About 2.5 Hours']), 150);
  assert.equal(durationMinutes(['1.5 Hours']), 90);
  assert.equal(durationMinutes(['90 Min']), 90);
  assert.equal(durationMinutes(['Carolina Beach']), 120);
});

test('New York times convert with daylight saving', () => {
  assert.equal(new Date(nyEpoch('2026-12-16', 600)).toISOString(), '2026-12-16T15:00:00.000Z');
  assert.equal(new Date(nyEpoch('2026-07-04', 16 * 60 + 30)).toISOString(), '2026-07-04T20:30:00.000Z');
});

test('meeting point and calendar event come from the tour itself', () => {
  const pub = JSON.parse(readFileSync(new URL('../../operators-public.json', import.meta.url)));
  const tours = toursById(pub);
  const wwt = tours.get('wwt-original');
  assert.equal(meetPlace(wwt.note), 'Outside the Front Street Inn');
  const ev = calendarEvent({ date: '2026-12-16', slot: '10:00 AM', party: 2 }, wwt, null);
  assert.equal(ev.title, 'History & Architecture Walking Tour, Wilmington Walking Tours');
  assert.equal(ev.end - ev.start, 100 * 60000);
  assert.match(ev.location, /^Outside the Front Street Inn, Wilmington, NC$/);
  assert.equal(ev.notes, '2 guests. Booked on ShoreList. Meet outside the Front Street Inn.');
  for (const t of tours.values()) {
    const note = meetingNote(t.note);
    assert.ok(!/[–—]/.test(note), t.id);
  }
  assert.match(meetingNote(tours.get('cbt-mural').note), /^Meeting point is confirmed with your booking\.$/);
});
