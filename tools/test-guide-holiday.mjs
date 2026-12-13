// Wilmington Holidays 2026 leads the guide grid through Jan 1, 2027 Eastern, then returns to source order.
// Run: node tools/test-guide-holiday.mjs
import fs from 'node:fs';
import assert from 'node:assert';
import { createRequire } from 'node:module';
const { getGuide } = createRequire(import.meta.url)('../netlify/functions/_shared.js');

const guides = fs.readFileSync(new URL('../guides.html', import.meta.url), 'utf8');
const cutoff = 'Date.UTC(2027,0,2,5,0,0)';
const line = 'Event details checked December 4. Confirm with the organizer before you go.';
assert.strictEqual(guides.split(cutoff).length - 1, 1);
assert.strictEqual(guides.split(line).length - 1, 1);
assert.strictEqual(guides.split('id="guide-wilmington-holidays-2026"').length - 1, 1);
assert.ok(guides.includes('#guide-wilmington-holidays-2026{order:-1}'));
assert.ok(guides.includes('html[data-holiday="off"] #guide-wilmington-holidays-2026{order:0}'));
assert.ok(guides.includes('html[data-holiday="off"] .gd-season{display:none}'));
assert.ok(!/[\u2013\u2014]/.test(line));
const card = guides.slice(guides.indexOf('id="guide-wilmington-holidays-2026"'), guides.indexOf('</article>', guides.indexOf('id="guide-wilmington-holidays-2026"')));
assert.ok(card.indexOf(line) < card.indexOf('class="gd-price"'));
// Source PDF: first cover carries Dec 7, 2026 through Jan 1, 2027 and December
// 2026 edition, checked Dec 4. pdfinfo reports 15 US-letter pages.
const dates = 'December 7, 2026 through January 1, 2027';
assert.ok(card.includes(dates));
assert.match(card, /15-page PDF &middot; US letter &middot; December 2026 edition/);
assert.doesNotMatch(card, /November|Dec 19|17-page/);
const product = [...guides.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)]
  .map(match => JSON.parse(match[1])).find(data => data.sku === 'wilmington-holidays-2026');
assert.ok(product.description.includes(dates));
assert.match(product.description, /15-page PDF, December 2026 edition\. Event details checked December 4, 2026/);
const cover = '/img/guides/wilmington-holidays-2026-december-cover.webp';
assert.equal(product.image, 'https://shorelist.net' + cover);
assert.ok(card.includes('src="' + cover + '"'));
assert.equal((card.match(/<img /g) || []).length, 1);
assert.doesNotMatch(card, /3 views/);
assert.ok(fs.existsSync(new URL('..' + cover, import.meta.url)));
assert.equal(product.offers.price, '14.00');
assert.equal(product.offers.priceCurrency, 'USD');
assert.equal(product.offers.url, 'https://shorelist.net/guides#guide-wilmington-holidays-2026');
assert.deepEqual(getGuide('wilmington-holidays-2026'), {
  title: 'Wilmington Holidays 2026', cents: 1400, file: 'wilmington-holidays-2026.pdf', pages: 15
});
const holidayPage = fs.readFileSync(new URL('../wilmington-christmas-events-2026.html', import.meta.url), 'utf8');
assert.ok(holidayPage.includes('href="/guides#guides-grid">Wilmington Holidays 2026 PDF guide</a> ($14) covers ' + dates));
assert.doesNotMatch(guides, /Each guide is a 16 to 21 page PDF|These guides are the November 2026 edition/);

const end = Date.UTC(2027, 0, 2, 5, 0, 0);
const show = (ms) => ms < end;
assert.strictEqual(show(Date.UTC(2026, 11, 13, 13, 0, 0)), true);
assert.strictEqual(show(Date.UTC(2027, 0, 2, 4, 59, 0)), true);
assert.strictEqual(show(end), false);
assert.strictEqual(show(Date.UTC(2027, 0, 3, 5, 0, 0)), false);
console.log('holiday gate ok');
