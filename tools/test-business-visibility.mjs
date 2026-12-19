// Planning math and destination config for /business and /advertise. No network.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const api = require('../business-visibility.js');
const market = JSON.parse(fs.readFileSync('destinations/wilmington-nc.json', 'utf8'));
const schema = JSON.parse(fs.readFileSync('destinations/schema.json', 'utf8'));
const index = JSON.parse(fs.readFileSync('destinations/index.json', 'utf8'));

test('Wilmington config matches the locked four prices and the schema', () => {
  const tiers = market.advertisingTiers;
  assert.equal(tiers.pilotPrice, 199);
  assert.equal(tiers.foundationPrice, 399);
  assert.equal(tiers.growthMonthlyPrice, 499);
  assert.equal(tiers.marketLeaderMonthlyPrice, 899);
  assert.equal(tiers.marketLeaderTitle, 'Wilmington Market Leader');
  assert.equal(market.destinationSlug, 'wilmington-nc');
  assert.equal(market.displayName, 'Wilmington & the Beaches');
  assert.deepEqual(index.live, ['wilmington-nc']);
  for (const key of schema.required) assert.ok(market[key], key);
  const notice = market.beachesAndNeighborhoods.find(place => place.slug === 'wrightsville-beach').activeNotice;
  assert.match(notice, /closed for construction/);
  assert.match(notice, /Do not recommend walking/);
  const raw = JSON.stringify(market);
  assert.doesNotMatch(raw, /[–—]/);
  assert.doesNotMatch(raw, /Cape Fear|Johnnie Mercer|Johnny Mercer/i);
});

test('illustrative plan uses the category ratio and steps the package up with value', () => {
  const restaurant = api.plan({ category: 'restaurant', ticket: 65, goal: 40 });
  assert.equal(restaurant.reach, 1143);
  assert.equal(restaurant.visits, 40);
  assert.equal(restaurant.value, 2600);
  assert.equal(restaurant.tier, 'growth');
  const quiet = api.plan({ category: 'charter', ticket: 40, goal: 10 });
  assert.equal(quiet.tier, 'foundation');
  assert.equal(quiet.value, 400);
  const stay = api.plan({ category: 'stay', ticket: 400, goal: 30 });
  assert.equal(stay.tier, 'market_leader');
  assert.equal(stay.value, 12000);
  assert.equal(api.plan({ category: 'restaurant', ticket: 0, goal: 10 }), null);
});

test('five-question score returns three wins and a package', () => {
  const low = api.scorecard({ profile: 0, reviews: 0, site: 10, season: 10, placement: 0 });
  assert.equal(low.score, 20);
  assert.equal(low.tier, 'foundation');
  assert.equal(low.wins.length, 3);
  assert.equal(low.wins[0].id, 'profile');
  const strong = api.scorecard({ profile: 20, reviews: 20, site: 20, season: 20, placement: 0 });
  assert.equal(strong.score, 80);
  assert.equal(strong.tier, 'pilot');
  assert.equal(strong.wins.length, 1);
  const full = api.scorecard({ profile: 20, reviews: 20, site: 20, season: 20, placement: 20 });
  assert.equal(full.score, 100);
  assert.equal(full.tier, 'market_leader');
  assert.equal(full.wins.length, 0);
  assert.equal(api.scorecard({ profile: 15, reviews: 0, site: 0, season: 0, placement: 0 }), null);
});

test('both public pages publish the locked prices and load the shared tools', () => {
  for (const page of ['business.html', 'advertise.html']) {
    const html = fs.readFileSync(page, 'utf8');
    assert.match(html, /data-destination="wilmington-nc"/);
    assert.match(html, /data-sl-calc/);
    assert.match(html, /data-sl-score/);
    assert.match(html, /data-sl-matcher/);
    assert.match(html, /id="snapshot"/);
    assert.match(html, /\$199/);
    assert.match(html, /\$399/);
    assert.match(html, /\$499/);
    assert.match(html, /\$899/);
    assert.match(html, /name="service" value="Free Local Visibility Snapshot"/);
    assert.doesNotMatch(html, /[–—]/);
    assert.doesNotMatch(html, /Cape Fear|Johnnie Mercer|Johnny Mercer/i);
  }
});
