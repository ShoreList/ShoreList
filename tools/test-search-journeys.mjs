import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const context = { window: {}, sessionStorage: { getItem: () => null, setItem() {} }, Date, console };
vm.runInNewContext(fs.readFileSync(path.join(root, 'front-door.js'), 'utf8'), context);
const engine = context.window.ShoreFront;
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'search-index.json'), 'utf8')).items;
const urls = query => Array.from(engine.search(catalog, query, 8), item => item.url);

test('finding local businesses and buying business services lead to distinct destinations', () => {
  for (const query of ['local businesses', 'find local businesses', 'business directory']) {
    assert.equal(urls(query)[0], '/guide/businesses', query);
  }
  for (const query of ['website design', 'marketing for my business', 'logo design']) {
    assert.ok(urls(query).slice(0, 3).some(url => /^\/(business|wilmington-nc-(web|logo)-design)/.test(url)), query);
    assert.notEqual(urls(query)[0], '/guide/businesses', query);
  }
});

test('project planning is discoverable without confusing it with a day itinerary', () => {
  assert.equal(urls('project planner')[0], '/business-brief');
  assert.ok(urls('plan my day').includes('/planner'));
});

test('food, weekend events, parking and published tours are reachable in the top results', () => {
  assert.ok(urls('restaurants').slice(0, 3).some(url => url.startsWith('/shore-picks')));
  assert.ok(urls('events this weekend').slice(0, 3).includes('/events/this-weekend'));
  assert.ok(urls('parking Wrightsville Beach').slice(0, 3).includes('/wilmington-nc-parking'));
  assert.ok(urls('walking tours').slice(0, 5).includes('/things-to-do/walking-tours'));
});

test('a gift budget does not return a priced product above the requested amount', () => {
  const found = engine.search(catalog, 'gifts under $25', 8);
  const products = found.filter(item => item.t === 'shop');
  assert.ok(products.length >= 1);
  for (const item of products) assert.ok(Number(item.price) <= 25, `${item.title}: ${item.price}`);
});

test('a downtown dinner search excludes unrelated and explicitly other-area guides', () => {
  const found = urls('dinner downtown');
  assert.equal(found[0], '/shore-picks');
  assert.ok(!found.includes('/shore-picks-2026/wrightsville-beach-restaurants'));
  assert.ok(!found.includes('/shore-picks-2026/family-activities-wilmington'));
  assert.ok(!found.includes('/shore-picks-2026/breakfast-coffee-wilmington'));
  assert.ok(urls('restaurants Wrightsville Beach').includes('/shore-picks-2026/wrightsville-beach-restaurants'));
  assert.ok(urls('coffee in Wilmington').includes('/shore-picks-2026/breakfast-coffee-wilmington'));
  assert.ok(urls('family activities').includes('/shore-picks-2026/family-activities-wilmington'));
});

test('missing trade coverage stays empty rather than inventing a local provider', () => {
  assert.deepEqual(urls('plumber'), []);
});

test('new destination entries resolve to real source pages and contain no invented listing facts', () => {
  for (const url of ['/guide/businesses', '/business-brief']) {
    const item = catalog.find(item => item.url === url);
    assert.ok(item && item.t === 'page');
    const relative = url.slice(1) + (url.endsWith('.html') ? '' : '.html');
    assert.ok(fs.existsSync(path.join(root, relative)));
    assert.equal(item.price, undefined);
    assert.equal(item.verified, undefined);
  }
});
