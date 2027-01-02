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

test('chip row and photo credit sit below the event hero', () => {
  for (const html of [jazz, tig]) {
    const hero = html.match(/<header class="ev-hero[\s\S]*?<\/header>/)[0];
    assert.match(hero, /ev-hero-panel/);
    assert.doesNotMatch(hero, /ev-jump/);
    assert.doesNotMatch(hero, /hero-credit/);
    assert.match(html, /<div class="ev-detail-nav">[\s\S]*ev-jump[\s\S]*hero-credit/);
    const panel = hero.match(/<div class="ev-hero-panel">([\s\S]*?)<\/div>\s*<\/div>\s*<\/header>/);
    assert.ok(panel, 'hero panel should close before the header ends');
    assert.match(panel[1], /hero-facts/);
    assert.match(panel[1], /ed-act/);
  }
});

test('mobile sticky ticket bar yields to the signup sheet', () => {
  const css = fs.readFileSync('events.css', 'utf8');
  assert.match(css, /body:has\(\.sl-pop:not\(\[hidden\]\)\) \.ed-sticky\{display:none\}/);
});

test('ended events keep the weekend button and hide calendar and tickets', () => {
  const plunge = fs.readFileSync('events/wrightsville-plunge-2027-01-01.html', 'utf8');
  assert.match(plunge, /This event has ended/);
  assert.match(plunge, /<a class="ed-btn" href="\/events\/this-weekend">See what's on this weekend<\/a>/);
  assert.doesNotMatch(plunge, /Add to calendar/);
  assert.doesNotMatch(plunge, /Tickets and event details/);
  assert.doesNotMatch(plunge, /<a class="ed-btn ed-alt"/);
});
