'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const today = require('../today-open.js');
const hours = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'venue-hours.json'), 'utf8'));
const feed = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'events-data.json'), 'utf8'));

const cam = {
  title: 'Rooted in Memory: The Gullah Geechee Vision of Jonathan Green',
  start: '2026-06-19',
  end: '2027-01-24',
  venue: 'Cameron Art Museum',
  sched: 'Open during museum hours through Jan 24, 2027'
};
const trees = {
  title: 'Cape Fear Festival of Trees',
  start: '2026-12-08',
  end: '2027-01-03',
  venue: 'Discovery Bay at Independence Mall',
  sched: 'Daily during mall hours'
};
const dated = {
  title: 'Evening show',
  start: '2027-01-01',
  end: '2027-01-01',
  venue: 'Thalian Hall',
  time: '7:30 PM'
};

assert.equal(today.holidayName('2027-01-01'), 'new-years-day');
assert.equal(today.venueStatus(hours, 'Cameron Art Museum', '2027-01-01', 9 * 60).open, false);
assert.equal(today.venueStatus(hours, 'Cameron Art Museum', '2027-01-01', 9 * 60).reason, 'holiday-closed');
assert.equal(today.venueStatus(hours, 'Cameron Art Museum', '2027-01-04', 12 * 60).open, false);
assert.equal(today.venueStatus(hours, 'Cameron Art Museum', '2027-01-02', 12 * 60).open, true);
assert.equal(today.eventOpenToday(cam, hours, '2027-01-01', 9 * 60), false);
assert.equal(today.eventOpenToday(trees, hours, '2027-01-01', 9 * 60), true);
assert.equal(today.eventOpenToday(trees, hours, '2027-01-01', 20 * 60), false);
assert.equal(today.eventOpenToday(dated, hours, '2027-01-01', 9 * 60), true);

const open = today.openToday(feed.events, hours, '2027-01-01', 9 * 60);
assert.equal(open.some(e => /Jonathan Green/.test(e.title)), false);
assert.equal(open.some(e => e.venue === 'Cameron Art Museum'), false);
assert.ok(open.some(e => /Festival of Trees/.test(e.title)));

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
assert.match(html, /launch-tile" href="\/events"><img src="\/img\/home\/wilm-river-card\.webp"/);
assert.doesNotMatch(html, /launch-tile" href="\/events"><img src="https:\/\/cdn\.shopify\.com[^"]*ghost-tours/);
assert.match(html, /today-open\.js/);
assert.match(html, /<span>Tonight<\/span>/);
assert.match(html, /<span>Beaches<\/span>/);
assert.match(html, /<span>Guides<\/span>/);

console.log('today-open: closed venues stay off the Today strip');
