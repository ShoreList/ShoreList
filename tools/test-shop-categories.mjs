import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CATEGORIES, MIN, allPieces, kindOf, liveCategories } from './shop-categories.mjs';

const live = liveCategories();

test('every shown category has enough pieces and no repeats', () => {
  assert.ok(live.length > 0);
  for (const c of live) {
    assert.ok(c.items.length >= MIN, c.id + ' has too few pieces to show');
    const ids = c.items.map(i => i.store + ':' + i.id);
    assert.equal(new Set(ids).size, ids.length, c.id + ' lists a piece twice');
  }
});

test('hand-picked ids all exist, so a renamed piece cannot drop out quietly', () => {
  const known = new Set(allPieces().map(i => i.id));
  for (const c of CATEGORIES) for (const id of c.ids || []) assert.ok(known.has(id), c.id + ' names a missing piece: ' + id);
});

test('every card links to our product page or the ShoreList Shopify store', () => {
  for (const c of live) for (const i of c.items) {
    assert.match(i.href, /^(\/shop\/products\/[a-z0-9-]+|https:\/\/shorelist\.myshopify\.com\/products\/[a-z0-9-]+)$/, c.id + ': ' + i.id);
  }
});

test('category ids are unique and the page copy is filled in', () => {
  assert.equal(new Set(CATEGORIES.map(c => c.id)).size, CATEGORIES.length);
  for (const c of CATEGORIES) for (const k of ['name', 'title', 'desc', 'h1', 'lede']) assert.ok(c[k] && c[k].trim(), c.id + ' is missing ' + k);
});

test('seasonal sorting keeps cold-weather caps out of Summer', () => {
  const summer = live.find(c => c.id === 'summer'), winter = live.find(c => c.id === 'winter-gear');
  for (const i of summer.items) assert.doesNotMatch(i.name + ' ' + i.id, /beanie|corduroy|crewneck/i, i.id);
  assert.ok(winter.items.some(i => /corduroy/i.test(i.name + ' ' + i.id)));
});

test('a tea towel sorts as kitchen, not as a beach towel', () => {
  assert.equal(kindOf('Airlie Oak Tea Towel'), 'kitchen');
});
