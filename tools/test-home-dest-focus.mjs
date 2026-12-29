// Homepage destination rail stays off until each location is finished.
// Run: node tools/test-home-dest-focus.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';

const html = fs.readFileSync('index.html', 'utf8');
assert.doesNotMatch(html, /id="homeDestinations"/);
assert.doesNotMatch(html, /href="\/destinations"/);
assert.match(html, /id="launchpad"/);
assert.match(html, /id="home-search-open"/);
console.log('ok: homepage keeps the destinations rail off and the launchpad on');
