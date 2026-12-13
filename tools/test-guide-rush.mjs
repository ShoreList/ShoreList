// The last-minute gift line stays up through Dec 24, 2026 Eastern, then hides.
// Run: node tools/test-guide-rush.mjs
import fs from 'node:fs';
import assert from 'node:assert';

const guides = fs.readFileSync(new URL('../guides.html', import.meta.url), 'utf8');
const printables = fs.readFileSync(new URL('../printables/index.html', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../guide/guide.css', import.meta.url), 'utf8');
const cutoff = 'Date.UTC(2026,11,25,5,0,0)';
for (const [name, html] of [['guides', guides], ['printables', printables]]) {
  assert.strictEqual(html.split(cutoff).length - 1, 1, name + ' cutoff');
  assert.strictEqual(html.split('Last-minute gift?').length - 1, 1, name + ' line');
  assert.ok(!/[\u2013\u2014]/.test(html.slice(html.indexOf('Last-minute gift?'), html.indexOf('Last-minute gift?') + 220)), name + ' dash');
}
assert.ok(guides.includes('html[data-rush="off"] .gd-rush{display:none}'));
assert.ok(css.includes('html[data-rush="off"] .gh-rush{display:none}'));
assert.ok(guides.includes('href="#pick3-h"'));
assert.ok(printables.includes('href="/guides#pick3-h"'));

const end = Date.UTC(2026, 11, 25, 5, 0, 0);
const show = (ms) => ms < end;
assert.strictEqual(show(Date.UTC(2026, 11, 13, 13, 0, 0)), true);
assert.strictEqual(show(Date.UTC(2026, 11, 25, 4, 59, 0)), true);
assert.strictEqual(show(end), false);
assert.strictEqual(show(Date.UTC(2026, 11, 26, 5, 0, 0)), false);
console.log('rush gate ok');
