import fs from 'node:fs';
import assert from 'node:assert/strict';

const reg = JSON.parse(fs.readFileSync('destinations.json', 'utf8'));
assert.equal(reg.flagship, 'wilmington');
assert.equal(reg.destinations[0].slug, 'wilmington');
assert.equal(reg.destinations[0].status, 'live');
const expected = ['wilmington', 'nantucket', 'marthas-vineyard', 'maine', 'boston', 'jersey-shore', 'maryland', 'virginia-beach', 'myrtle-beach', 'charleston', 'florida'];
assert.deepEqual(reg.destinations.map((d) => d.slug), expected);
for (const d of reg.destinations) {
  const data = JSON.parse(fs.readFileSync(`destination-data/${d.slug}.json`, 'utf8'));
  assert.equal(data.slug, d.slug);
  assert.ok(data.lastUpdated);
  assert.equal(data.refreshCadence, 'twice-daily');
  const html = fs.readFileSync(`destinations/${d.slug}.html`, 'utf8');
  assert.match(html, new RegExp(d.name.replace(/&/g, '&amp;').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.doesNotMatch(html, /Cape Fear coast/i);
  assert.doesNotMatch(html, /\u2013|\u2014/);
  assert.doesNotMatch(html, /\bAI\b/);
  if (d.status !== 'live') {
    assert.match(html, /Get first access/);
    assert.doesNotMatch(html, /fake|placeholder listing/i);
  }
}
const hub = fs.readFileSync('destinations.html', 'utf8');
assert.match(hub, /Choose a coast/);
assert.ok(fs.existsSync('destinations/index.html'));
console.log('ok: destination registry, data files and pages');
