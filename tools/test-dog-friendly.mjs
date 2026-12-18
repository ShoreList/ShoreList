import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync('dog-friendly-wilmington.html', 'utf8');

test('dog-friendly guide keeps the brand and copy rules', () => {
  assert.equal(/[\u2013\u2014]|&mdash;|&ndash;|&#8211;|&#8212;|&#x2013;|&#x2014;/i.test(html), false);
  assert.equal(/Cape Fear/i.test(html), false);
  assert.equal(/\bAI\b/.test(html), false);
  assert.equal(/the Loop/i.test(html), false);
  assert.match(html, /rel="canonical" href="https:\/\/shorelist\.net\/dog-friendly-wilmington"/);
  assert.equal((html.match(/class="spot"/g) || []).length, 43);
});

test('dog-friendly guide is in the sitemap and search index', () => {
  assert.match(fs.readFileSync('sitemap.xml', 'utf8'), /<loc>https:\/\/shorelist\.net\/dog-friendly-wilmington<\/loc>/);
  const index = JSON.parse(fs.readFileSync('search-index.json', 'utf8'));
  assert.equal(index.items.filter((item) => item.url === '/dog-friendly-wilmington').length, 1);
});

test('dog-friendly JSON-LD lists every spot and matches the visible questions', () => {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const list = blocks.find((b) => b['@type'] === 'ItemList');
  const faq = blocks.find((b) => b['@type'] === 'FAQPage');
  const crumbs = blocks.find((b) => b['@type'] === 'BreadcrumbList');
  assert.equal(list.numberOfItems, 43);
  assert.equal(list.itemListElement.length, 43);
  assert.equal(crumbs.itemListElement.at(-1).item, 'https://shorelist.net/dog-friendly-wilmington');
  const decode = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
  const visible = [...html.matchAll(/<details><summary>([\s\S]*?)<\/summary><p>([\s\S]*?)<\/p><\/details>/g)];
  assert.equal(visible.length, faq.mainEntity.length);
  visible.forEach((row, i) => {
    assert.equal(decode(row[1]), faq.mainEntity[i].name);
    assert.equal(decode(row[2]), faq.mainEntity[i].acceptedAnswer.text);
  });
});
