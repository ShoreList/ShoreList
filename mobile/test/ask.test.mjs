import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { answer, intent, tokens } from '../www/js/ask.js';

const index = JSON.parse(readFileSync(new URL('../../search-index.json', import.meta.url)));
const feed = {
  market: { id: 'wilmington-nc', name: 'Wilmington, NC', timeZone: 'America/New_York' },
  towns: [{ id: 'wrightsville-beach', name: 'Wrightsville Beach' }],
  sun: { town: 'wrightsville-beach', sunrise: '2026-12-03T12:00:00Z', sunset: '2026-12-03T22:02:00Z' },
  today: { count: 1, events: [{ title: 'Holiday Flotilla', venue: 'Wrightsville Beach', category: 'Festival', url: 'https://shorelist.net/events/x' }] },
  thisWeek: { count: 0, events: [] },
  links: { events: 'https://shorelist.net/events', experiences: 'https://shorelist.net/things-to-do' },
};

test('intent routing', () => {
  assert.equal(intent('when is sunset'), 'sun');
  assert.equal(intent("what's on tonight"), 'today');
  assert.equal(intent('anything this weekend'), 'week');
  assert.equal(intent('ghost tour'), 'search');
});

test('synonyms widen the search', () => {
  assert.ok(tokens('spooky walk').includes('ghost'));
});

test('sun answer uses the feed and the market time zone', () => {
  const a = answer('when is sunset', { feed, index });
  assert.match(a.text, /sunset is 5:02 PM/);
  assert.match(a.text, /Wrightsville Beach/);
});

test('tonight lists feed events', () => {
  const a = answer('what is happening tonight', { feed, index });
  assert.equal(a.items[0].title, 'Holiday Flotilla');
});

test('search finds real listings and never invents', () => {
  const a = answer('ghost tours', { feed, index });
  assert.ok(a.items.length > 0);
  for (const it of a.items) assert.ok(index.items.some((i) => i.title === it.title));
  const none = answer('zzqx unicorn submarine', { feed, index });
  assert.equal(none.items.length, 0);
  assert.equal(none.source, 'From ShoreList listings');
});
