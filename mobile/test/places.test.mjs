import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ranked, groupedForDo, matchPlaces, ratingText, bookable, categoryLabel } from '../www/js/places.js';

const { places } = JSON.parse(readFileSync(new URL('../../data/places/wilmington-nc.json', import.meta.url)));

test('before reviews, The List shows every beach in name order with no ranking', () => {
  const r = ranked(places, 'beaches');
  assert.equal(r.reviewed, false);
  assert.deepEqual(r.rows.map((p) => p.name), ['Carolina Beach', 'Kure Beach', 'Wrightsville Beach']);
  assert.equal(ratingText(r.rows[0]), 'No reviews yet');
});

test('with reviews, The List orders by the service score', () => {
  const ps = [
    { name: 'A Beach', kind: 'beach', rating: { count: 3, average: 4.1, score: 4.05 } },
    { name: 'B Beach', kind: 'beach', rating: { count: 9, average: 4.8, score: 4.6 } },
    { name: 'C Beach', kind: 'beach' },
  ];
  const r = ranked(ps, 'beaches');
  assert.equal(r.reviewed, true);
  assert.deepEqual(r.rows.map((p) => p.name), ['B Beach', 'A Beach', 'C Beach']);
  assert.equal(ratingText(ps[1]), '★ 4.8 · 9 reviews');
  assert.equal(ratingText({ rating: { count: 1, average: 5 } }), '★ 5.0 · 1 review');
});

test('Explore Do groups every experience and landmark, never beaches', () => {
  const g = groupedForDo(places);
  const n = g.reduce((a, x) => a + x.places.length, 0);
  assert.equal(n, places.filter((p) => p.kind !== 'beach').length);
  assert.ok(g.every((x) => x.places.every((p) => p.kind !== 'beach')));
  assert.equal(categoryLabel('ebike-rentals'), 'E-bike rentals');
  assert.equal(categoryLabel('walking-tours'), 'Walking tours');
});

test('a typed name finds the place; a question finds none', () => {
  assert.equal(matchPlaces(places, 'kure')[0].name, 'Kure Beach');
  assert.ok(matchPlaces(places, 'battleship').some((p) => p.name === 'Battleship North Carolina'));
  assert.deepEqual(matchPlaces(places, 'what is on tonight'), []);
  assert.deepEqual(matchPlaces(places, 'ok'), []);
});

test('Book this week only lists bookable places', () => {
  const b = bookable(places, 3);
  assert.ok(b.length > 0 && b.every((p) => p.bookable.length));
});

test('no dashes or "AI" claims slip into visible app copy', () => {
  const html = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8').replace(/<svg[\s\S]*?<\/svg>/g, '');
  const js = readFileSync(new URL('../www/js/app.js', import.meta.url), 'utf8');
  for (const s of [html, js]) assert.ok(!/[–—]/.test(s), 'en or em dash in copy');
  // AI is named only in the on-device label, the opt-in and its setting, and the opt-in names Anthropic.
  const bare = ['Not AI.', 'answer written by AI?', 'Allow AI answers', 'AI answers'].reduce((t, x) => t.split(x).join(''), js.replace(/^\s*\/\/.*$/gm, ''));
  assert.doesNotMatch(bare, /\bAI\b/, 'AI named outside the label and opt-in');
  assert.match(js, /answer written by AI\? Your question would be sent to Anthropic/);
});
