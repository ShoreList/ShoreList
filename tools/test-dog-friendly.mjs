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
  assert.equal((html.match(/class="spot"/g) || []).length, 42);
  assert.equal(/Seawitch/i.test(html), false);
  assert.match(html, /206 K Avenue, Kure Beach, NC/);
  assert.match(html, /303 N Front St, Cotton Exchange, Wilmington, NC/);
  assert.match(html, /7 Harper Ave, Unit 1, Carolina Beach, NC/);
  assert.match(html, /Closed for the season, reopens spring 2027/);
  assert.match(html, /https:\/\/www\.carolinabeach\.gov\/293\/Pet-Rules/);
  assert.match(html, /https:\/\/www\.carolinabeach\.gov\/296\/Freeman-Park/);
  assert.match(html, /https:\/\/www\.townofkurebeach\.org\/dogs-beach/);
  assert.match(html, /Staybridge Suites Wilmington - East/);
  assert.equal(/grassy relief area and treats/.test(html), false);
  assert.match(html, /Dogs 30 lb and under\. Pet fee \$100 plus tax/);
  assert.match(html, /history-architecture-walking-tour/);
  assert.match(html, /History and Architecture Walking Tour/);
  assert.match(html, /Midtown &amp; Greater Wilmington/);
  assert.match(html, /id="flytrap"[^>]*data-access="outdoor"/);
  assert.match(html, /id="goat"[^>]*data-access="outdoor"/);
  assert.match(html, /id="satellite"[^>]*data-access="indoor"/);
  assert.match(html, /id="outer"[^>]*data-access="indoor"/);
  assert.match(html, /id="wbc"[^>]*data-area="greater"/);
  assert.match(html, /id="broomtail"[^>]*data-area="greater"/);
  assert.match(html, /id="staybridge"[^>]*data-area="greater"/);
  assert.match(html, /id="koa"[^>]*data-area="greater"/);
  assert.match(html, /6 feet or shorter/);
});

test('dog-friendly phone hero is a bright still with a normal photo credit', () => {
  assert.match(html, /dune-path-1600\.webp/);
  assert.equal(/Phone view:|dawn beach loop|dog-hero-poster|NCSU16|lifeguard-tall/.test(html), false);
  assert.match(html, /Photo: RJ Brideau \/ ShoreList/);
  assert.match(html, /\.crumbs\{[^}]*color:#F4F1EA/);
  assert.match(html, /\.hero::after\{[^}]*rgba\(14,31,51,0\) 60%/);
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
  assert.equal(list.numberOfItems, 42);
  assert.equal(list.itemListElement.length, 42);
  assert.equal(crumbs.itemListElement.at(-1).item, 'https://shorelist.net/dog-friendly-wilmington');
  const decode = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
  const visible = [...html.matchAll(/<details><summary>([\s\S]*?)<\/summary><p>([\s\S]*?)<\/p><\/details>/g)];
  assert.equal(visible.length, faq.mainEntity.length);
  visible.forEach((row, i) => {
    assert.equal(decode(row[1]), faq.mainEntity[i].name);
    assert.equal(decode(row[2]), faq.mainEntity[i].acceptedAnswer.text);
  });
});
