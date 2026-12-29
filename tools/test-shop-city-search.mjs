// Unfinished city shopping stays off the shop until each location is finished.
// Run: node tools/test-shop-city-search.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';

const html = fs.readFileSync('shop.html', 'utf8');
assert.doesNotMatch(html, /id="shopCityPick"/);
assert.doesNotMatch(html, /Shop by destination/);
assert.doesNotMatch(html, /destinations\.js/);
assert.match(html, /Coastal apparel and gifts/);
console.log('ok: shop has no unfinished city picker');
