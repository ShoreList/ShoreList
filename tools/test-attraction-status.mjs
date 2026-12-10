/**
 * Regression checks for the hand-maintained things-to-do recommendation.
 * The Fort Fisher closure and Discovery Bay alternative were checked against
 * the NC Aquariums' official pages on 2026-12-09. No live requests are made.
 * Run: node --test tools/test-attraction-status.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'things-to-do/index.html'), 'utf8');
const structured = [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)]
  .map(match => JSON.parse(match[1]));
const list = structured.find(item => item['@type'] === 'ItemList' && item.numberOfItems === 15);
const cards = [...html.matchAll(/<li\b[^>]*class="t15-i"[^>]*id="top-(\d+)"[^>]*>([\s\S]*?)<\/li>/g)]
  .map(match => ({ position: Number(match[1]), html: match[2] }));
const card = cards.find(item => item.position === 9);
const attraction = list?.itemListElement.find(item => item.position === 9)?.item;
const text = value => String(value).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const firstParagraph = card?.html.match(/<p>([\s\S]*?)<\/p>/)?.[1];
const officialAlternative = 'https://www.ncaquariums.com/discovery-bay';
const officialClosure = 'https://www.ncaquariums.com/faqs-ncaff-renovation-expansion';

test('the activity recommendation states the closure and identifies the open alternative at its own location', () => {
  assert.ok(card, 'numbered item 9 exists');
  assert.match(text(firstParagraph), /Aquarium at Fort Fisher is closed for renovation/);
  assert.match(text(firstParagraph), /Discovery Bay mini aquarium is open at Independence Mall in Wilmington/);
  assert.match(text(firstParagraph), /current hours before visiting/);
  assert.doesNotMatch(text(card.html), /Meet the sharks|Book timed tickets|a short drive south of Kure Beach/);
  assert.doesNotMatch(text(card.html), /reopens? (?:on|in)|reopening (?:on|in)/i, 'no reopening date is invented');
});

test('the matching structured attraction has the same identity, description and official destination', () => {
  assert.ok(attraction, 'the recommendation has an ItemList counterpart');
  assert.equal(attraction['@type'], 'TouristAttraction');
  assert.equal(attraction.name, 'Discovery Bay at Independence Mall');
  assert.ok(text(card.html.match(/<h3>([\s\S]*?)<\/h3>/)?.[1]).includes(attraction.name));
  assert.equal(attraction.description, text(firstParagraph));
  assert.equal(attraction.sameAs, officialAlternative);
  assert.equal(attraction.address.addressLocality, 'Wilmington');
  assert.equal(attraction.address.addressRegion, 'NC');
  assert.equal(attraction.address.addressCountry, 'US');
});

test('the recommendation links both official sources and dates this check without erasing the earlier closure record', () => {
  assert.ok(card.html.includes('href="' + officialAlternative + '"'));
  assert.ok(card.html.includes('href="' + officialClosure + '"'));
  assert.match(card.html, /<time datetime="2026-12-09">December 9, 2026<\/time>/);
  const collection = structured.find(item => item['@type'] === 'CollectionPage');
  assert.ok(collection.dateModified >= '2026-12-09', 'page modification metadata includes this correction');
  const records = JSON.parse(fs.readFileSync(path.join(root, 'data/guide/things-to-do.json'), 'utf8'));
  const aquarium = records.find(item => item.name === 'North Carolina Aquarium at Fort Fisher');
  assert.match(aquarium.hours, /Closed for a multi-year renovation/);
  assert.match(aquarium.hours, /May 26, 2026/);
  assert.equal(aquarium.source_url, officialClosure);
  assert.ok(html.includes(aquarium.hours), 'the checked-places closure record remains visible');
});

test('all fifteen recommendations retain one numbered card and one matching structured anchor', () => {
  assert.equal(cards.length, 15);
  assert.deepEqual(cards.map(item => item.position), Array.from({ length: 15 }, (_, index) => index + 1));
  assert.equal(list.itemListElement.length, 15);
  assert.deepEqual(list.itemListElement.map(item => item.position), cards.map(item => item.position));
  for (const item of list.itemListElement) {
    assert.equal(item.url, 'https://shorelist.net/things-to-do#top-' + item.position);
    assert.ok(item.item.name && item.item.description, 'each attraction retains its identity and description');
  }
  assert.match(html, /rel="canonical" href="https:\/\/shorelist.net\/things-to-do"/);
});
