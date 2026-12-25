import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CATEGORIES, KINDS, MIN, allPieces, kindOf, liveCategories } from './shop-categories.mjs';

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

test('candles and small décor have a section, and unclassified pieces have a fallback', () => {
  assert.equal(kindOf('Conch Republic Escape Travel Tin Candle'), 'candle');
  assert.equal(kindOf('White Wood Sailboat Bookends, Pair'), 'accent');
  assert.equal(kindOf('White Resin Coral Sculpture'), 'accent');
  assert.equal(kindOf('Ceramic Display Weight'), 'other');
  assert.ok(KINDS.some(([id]) => id === 'other'));
});

test('Gifts and Coastal Home Décor show each piece advertised in their structured lists', () => {
  for (const slug of ['gifts', 'coastal-home-decor']) {
    const html = readFileSync(new URL(`../shop/${slug}.html`, import.meta.url), 'utf8');
    const cardUrls = [...html.matchAll(/href="([^"]+)" data-item-id=/g)].map(match => new URL(match[1], 'https://shorelist.net').href);
    const metadata = [...html.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)]
      .map(match => JSON.parse(match[1]))
      .find(value => value['@type'] === 'CollectionPage').mainEntity;
    const advertisedUrls = metadata.itemListElement.map(item => item.url);
    assert.equal(cardUrls.length, metadata.numberOfItems, slug);
    assert.deepEqual(cardUrls, advertisedUrls, slug);
  }
});
