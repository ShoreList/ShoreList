// Wilmington Holidays 2026 leads the guide grid through Jan 1, 2027 Eastern, then returns to source order.
// Run: node tools/test-guide-holiday.mjs
import fs from 'node:fs';
import assert from 'node:assert';

const guides = fs.readFileSync(new URL('../guides.html', import.meta.url), 'utf8');
const cutoff = 'Date.UTC(2027,0,2,5,0,0)';
const line = 'For visitors here between Dec 19 and Jan 1.';
assert.strictEqual(guides.split(cutoff).length - 1, 1);
assert.strictEqual(guides.split(line).length - 1, 1);
assert.strictEqual(guides.split('id="guide-wilmington-holidays-2026"').length - 1, 1);
assert.ok(guides.includes('#guide-wilmington-holidays-2026{order:-1}'));
assert.ok(guides.includes('html[data-holiday="off"] #guide-wilmington-holidays-2026{order:0}'));
assert.ok(guides.includes('html[data-holiday="off"] .gd-season{display:none}'));
assert.ok(!/[\u2013\u2014]/.test(line));
const card = guides.slice(guides.indexOf('id="guide-wilmington-holidays-2026"'), guides.indexOf('</article>', guides.indexOf('id="guide-wilmington-holidays-2026"')));
assert.ok(card.indexOf(line) < card.indexOf('class="gd-price"'));

const end = Date.UTC(2027, 0, 2, 5, 0, 0);
const show = (ms) => ms < end;
assert.strictEqual(show(Date.UTC(2026, 11, 13, 13, 0, 0)), true);
assert.strictEqual(show(Date.UTC(2027, 0, 2, 4, 59, 0)), true);
assert.strictEqual(show(end), false);
assert.strictEqual(show(Date.UTC(2027, 0, 3, 5, 0, 0)), false);
console.log('holiday gate ok');
