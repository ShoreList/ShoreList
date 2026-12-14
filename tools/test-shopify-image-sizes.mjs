// Shop and gift pages ask Shopify's CDN for sized photos, not full-size originals.
// Fix a failure with: node tools/size-shopify-images.mjs <page>
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { sizeUrl, sizeHtml } from './size-shopify-images.mjs';

const base = 'https://cdn.shopify.com/s/files/1/0686/5213/8580/files/';

test('sizeUrl adds width=800 only to unsized Shopify originals', () => {
  assert.equal(sizeUrl(base + 'a_2048.jpg'), base + 'a_2048.jpg?width=800');
  assert.equal(sizeUrl(base + 'a_2048.jpg?v=12'), base + 'a_2048.jpg?v=12&amp;width=800');
  assert.equal(sizeUrl(base + 'a_640x.webp'), base + 'a_640x.webp');
  assert.equal(sizeUrl(base + 'a_2048_1200x.jpg?v=1'), base + 'a_2048_1200x.jpg?v=1');
  assert.equal(sizeUrl(base + 'a.jpg?v=1&amp;width=640'), base + 'a.jpg?v=1&amp;width=640');
  assert.equal(sizeUrl('/img/coast/a.webp'), '/img/coast/a.webp');
});

test('img tags that already carry a srcset are left alone', () => {
  assert.equal(sizeHtml(`<img src="${base}a.jpg" srcset="${base}a.jpg?width=400 400w">`).count, 0);
});

test('key shop and gift pages link no full-size Shopify photos', () => {
  for (const f of ['shop/collections/gifts-under-50.html', 'gift-guide.html', 'holiday-gift-guide.html', 'shop/summer.html', 'shop/winter-gear.html', 'shop/wrightsville-beach.html', 'shop/carolina-beach.html', 'shop/kure-beach.html', 'shop/wilmington.html', 'shop/coastal-home-decor.html']) {
    assert.equal(sizeHtml(fs.readFileSync(f, 'utf8')).count, 0, f);
  }
});
