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
  assert.doesNotMatch(strings.replace('Matched from ShoreList listings. Not AI.', ''), /\bAI\b/);
});
