import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const jazz = fs.readFileSync('events/47th-annual-north-carolina-jazz-festival-2027-02-04.html', 'utf8');
const tig = fs.readFileSync('events/tig-notaro-2027-01-08.html', 'utf8');

test('event detail pages keep seasonless chips and ticket-first layout', () => {
  for (const html of [jazz, tig]) {
    assert.match(html, /Tickets and event details/);
    assert.match(html, /\/events\/by-month/);
    const jump = html.match(/<div class="ev-jump">([\s\S]*?)<\/div>/)[1];
    assert.doesNotMatch(jump, /Christmas events/);
    assert.doesNotMatch(jump, /New Year/);
    assert.match(html, /ev-hero-detail/);
  }
});

test('jazz About copy is sentences from the listing facts', () => {
  const lede = jazz.match(/<p class="ed-lede">([^<]+)<\/p>/)[1];
  assert.equal(lede.includes('Date:'), false);
  assert.equal(lede.includes('Schedule:'), false);
  assert.equal(lede.includes('Tickets and admission:'), false);
  assert.match(lede, /Hotel Ballast/);
  assert.match(lede, /Thursday to Saturday/);
  assert.match(lede, /7:30 pm/);
  assert.match(lede, /Patrons Jazz Brunch/);
  assert.match(lede, /\$65 per night/);
  assert.match(lede, /packages available/);
});

test('event detail heroes use gated local photos', () => {
  assert.match(jazz, /\/img\/hero\/sl-bridge-1920\.webp/);
  assert.doesNotMatch(jazz, /shorelist-real-dt-riverwalk/);
  assert.match(jazz, /ev-hero-panel/);
});

test('ended events lead with the weekend button', () => {
  const plunge = fs.readFileSync('events/wrightsville-plunge-2027-01-01.html', 'utf8');
  assert.match(plunge, /<a class="ed-btn" href="\/events\/this-weekend">See what's on this weekend<\/a>/);
  assert.match(plunge, /<a class="ed-btn ed-alt" href="https:\/\/www\.wrightsvilleplunge\.com/);
  assert.doesNotMatch(plunge, /<a class="ed-btn" href="https:\/\/www\.wrightsvilleplunge\.com/);
});
