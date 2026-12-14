import { test } from 'node:test';
import assert from 'node:assert/strict';
import { webLink } from '../www/js/booking.js';

test('tour pages open the tour booking screen', () => {
  assert.equal(webLink('https://shorelist.net/tours/history-architecture-walking-tour'), 'shorelist://book?tour=wwt-original&place=wilmington-walking-tours');
  assert.equal(webLink('https://www.shorelist.net/tours/carolina-beach-mural-tour.html'), 'shorelist://book?tour=cbt-mural&place=carolina-beach-tours');
});
test('beach pages open the beach', () => {
  assert.equal(webLink('https://shorelist.net/kure-beach'), 'shorelist://place?id=kure-beach');
  assert.equal(webLink('https://shorelist.net/carolina-beach.html'), 'shorelist://place?id=carolina-beach');
});
test('anything else opens Today, and other hosts pass through', () => {
  assert.equal(webLink('https://shorelist.net/tours/not-a-tour'), 'shorelist://today');
  assert.equal(webLink('https://example.com/tours/x'), 'https://example.com/tours/x');
});
