import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { answer, intent, tokens, serverAnswer } from '../www/js/ask.js';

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


test('serverAnswer keeps the label as sent and maps items to cards', () => {
  const s = serverAnswer({ mode: 'ai', label: 'AI answer by Claude (Anthropic).', text: ' Try the museum. ', items: [
    { id: 'cameron-art-museum', name: 'Cameron Art Museum', area: 'Greater Wilmington', url: '/landmarks/cam', rating: { count: 3, average: 4.67 } },
    { id: 'x', name: 'Elsewhere', website: 'https://example.com/a' },
    { id: 'y', name: 'Bad link', website: 'javascript:alert(1)' },
  ] }, { known: new Set(['cameron-art-museum']) });
  assert.equal(s.label, 'AI answer by Claude (Anthropic).');
  assert.equal(s.text, 'Try the museum.');
  assert.deepEqual(s.items[0], { title: 'Cameron Art Museum', sub: 'Greater Wilmington · 4.7 stars', url: 'https://shorelist.net/landmarks/cam', place: 'cameron-art-museum' });
  assert.equal(s.items[1].url, 'https://example.com/a');
  assert.equal(s.items[2].url, 'https://shorelist.net');
});

test('serverAnswer refuses malformed or error replies', () => {
  assert.equal(serverAnswer(null), null);
  assert.equal(serverAnswer({ error: 'Too many questions' }), null);
  assert.equal(serverAnswer({ text: 'x', items: [] }), null);
  assert.equal(serverAnswer({ text: '', label: 'l', items: [] }), null);
});
