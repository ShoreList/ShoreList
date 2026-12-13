'use strict';
// Local proof for the Business page’s native service navigation. No network.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const root = join(__dirname, '..');
const business = fs.readFileSync(join(root, 'business.html'), 'utf8');

function section() {
  return business.slice(business.indexOf('id="business-directory"'), business.indexOf('class="sb-section bh-own-work"'));
}
function localFile(link) {
  const [pathname, hash] = link.split('#');
  const file = join(root, pathname + '.html');
  assert.ok(fs.existsSync(file), pathname);
  if (hash) {
    const html = fs.readFileSync(file, 'utf8');
    assert.ok(html.includes('id="' + hash + '"'), link);
  }
}
test('service jump links resolve to keyboard-focusable cards, with no client script', () => {
  const html = section();
  const jumps = [...html.matchAll(/<a href="#(business-[^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(jumps, ['business-reach', 'business-content', 'business-build']);
  for (const target of jumps) {
    assert.ok(html.includes('id="' + target + '" tabindex="-1" aria-labelledby='));
  }
  assert.doesNotMatch(html, /<script\b|\bonclick=/i);
});
test('one real destination per card, preserving existing four routes and three offer anchors', () => {
  const cards = [...section().matchAll(/<article class="bh-card"[^>]*>[\s\S]*?<\/article>/g)].map(match => match[0]);
  assert.equal(cards.length, 6);
  const expected = ['/advertise#social', '/advertise#placements', '/advertise#services',
    '/wilmington-nc-web-design', '/wilmington-nc-logo-design', '/advertise#services'];
  for (const [i, card] of cards.entries()) {
    const links = [...card.matchAll(/<a class="bh-card-link" href="([^"]+)"/g)].map(match => match[1]);
    assert.deepEqual(links, [expected[i]]);
    localFile(links[0]);
  }
});
test('all service photographs are existing site-local sized decorative AVIFs and contextual, not client claims', () => {
  const html = section();
  const img = [...html.matchAll(/<img src="(\/img\/[^"]+\.avif)" alt="" width="\d+" height="\d+" loading="lazy" decoding="async"/g)];
  assert.equal(img.length, 6);
  assert.equal(new Set(img.map(match => match[1])).size, 6);
  for (const match of img) assert.ok(fs.existsSync(join(root, match[1])), match[1]);
  assert.match(html, /Local scenes, not client projects/);
  assert.match(html, /CC BY-SA 2\.0/);
  assert.match(html, /Sunset gulls by RJ Brideau, ShoreList/);
});
