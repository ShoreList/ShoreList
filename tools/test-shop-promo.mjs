import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const script = readFileSync(new URL('../shop-promo.js', import.meta.url), 'utf8');
const home = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const shop = readFileSync(new URL('../shop.html', import.meta.url), 'utf8');
const holidayDelivery = 'Need a gift with no shipping wait? Give the ShoreList Gift Card. It is delivered instantly by email, ready to forward or print.';

function render(instant) {
  let now = instant;
  let scheduled;
  let hidden = false;
  const documentEvents = new Map();
  const windowEvents = new Map();
  const root = {
    attrs: {},
    setAttribute(name, value) { this.attrs[name] = value; },
    getAttribute(name) { return this.attrs[name]; },
  };
  runInNewContext(script, {
    Date: { UTC: Date.UTC, now: () => now },
    setTimeout(callback, delay) { scheduled = { callback, delay }; return 1; },
    clearTimeout() { scheduled = undefined; },
    window: { addEventListener: (event, callback) => windowEvents.set(event, callback) },
    document: {
      documentElement: root,
      get hidden() { return hidden; },
      addEventListener: (event, callback) => documentEvents.set(event, callback),
    },
  });
  return {
    get code() { return root.attrs['data-sale']; },
    get delay() { return scheduled?.delay; },
    tick(instant) { now = instant; scheduled.callback(); },
    visibility(instant, value) { now = instant; hidden = value; documentEvents.get('visibilitychange')(); },
    restore(instant) { now = instant; windowEvents.get('pageshow')(); },
  };
}

const windows = [
  ['SHORE15', '2026-11-25T04:00:00Z', '2026-11-27T04:59:00Z'],
  ['SHOREFRIDAY15', '2026-11-27T05:00:00Z', '2026-11-28T04:59:00Z'],
  ['SHORECYBER15', '2026-11-30T05:00:00Z', '2026-12-01T04:59:00Z'],
];

for (const [code, opens, closes] of windows) {
  test(code + ' is the active code exactly inside its UTC window', () => {
    const start = Date.parse(opens);
    const end = Date.parse(closes);
    assert.notEqual(render(start - 1).code, code);
    assert.notEqual(render(end).code, code);
    for (const instant of [start, end - 1]) assert.equal(render(instant).code, code);
  });
}

test('the script does not build a banner after load', () => {
  assert.doesNotMatch(script, /createElement|insertBefore|innerHTML/);
});

test('an open tab rolls from one code to the next without stacking', () => {
  const end = Date.parse(windows[0][2]);
  const friday = Date.parse(windows[1][1]);
  const fridayEnd = Date.parse(windows[1][2]);
  const monday = Date.parse(windows[2][1]);
  const mondayEnd = Date.parse(windows[2][2]);
  const page = render(end - 100);
  assert.equal(page.code, 'SHORE15');
  assert.equal(page.delay, 100);
  page.tick(end);
  assert.equal(page.code, 'off');
  assert.equal(page.delay, friday - end);
  page.tick(friday);
  assert.equal(page.code, 'SHOREFRIDAY15');
  page.tick(fridayEnd);
  assert.equal(page.code, 'off');
  page.tick(monday);
  assert.equal(page.code, 'SHORECYBER15');
  page.tick(mondayEnd);
  assert.equal(page.code, 'xmas');
});

test('a suspended or restored tab catches up', () => {
  const friday = Date.parse(windows[1][1]);
  const monday = Date.parse(windows[2][1]);
  const page = render(friday - 1000);
  page.visibility(friday, true);
  assert.equal(page.code, 'off');
  page.visibility(friday + 1, false);
  assert.equal(page.code, 'SHOREFRIDAY15');
  page.restore(monday);
  assert.equal(page.code, 'SHORECYBER15');
});

const xmasStart = Date.parse('2026-12-01T04:59:00Z');
const xmasEnd = Date.parse('2026-12-08T05:00:00Z');

test('the Christmas note is the code only after Cyber Monday and through Dec 7', () => {
  assert.equal(xmasStart, Date.parse(windows[2][2]));
  assert.equal(render(xmasStart).code, 'xmas');
  assert.equal(render(Date.parse('2026-12-07T23:59:59-05:00')).code, 'xmas');
  assert.equal(render(xmasEnd).code, 'off');
  assert.equal(render(Date.parse('2026-11-28T17:00:00Z')).code, 'off');
  assert.equal(render(Date.parse('2026-11-29T17:00:00Z')).code, 'off');
});

test('the expired Black Friday and Cyber Monday banners are gone from the HTML', () => {
  assert.doesNotMatch(home, /Black Friday: 15% off|Cyber Monday: 15% off/);
  assert.doesNotMatch(shop, /Black Friday: 15% off|Cyber Monday: 15% off/);
  assert.ok(!shop.includes('ordering by December 8'));
  assert.ok(!shop.includes('order by December 8'));
  assert.ok(shop.includes('ShoreList Gift Card'));
  assert.ok(shop.includes('no shipping wait'));
  assert.ok(!shop.includes('Order by Dec 8 for Christmas delivery (US standard shipping).'));
  assert.match(shop, /data-orderby/);
  assert.match(shop, /Date\.UTC\(2026,11,9,5,0,0\)/);
  assert.match(shop, /min-height:44px/);
  assert.ok(!home.includes('class="sl-sale"'));
  assert.doesNotMatch(shop.match(/class="sl-sale"[\s\S]{0,900}/)[0], /\u2014|\u2013/);
});

test('regenerating the gift guide preserves the gift card line and its share photo', (t) => {
  const fixture = mkdtempSync(join(tmpdir(), 'shorelist-gift-guide-'));
  t.after(() => rmSync(fixture, { recursive: true, force: true }));
  for (const file of ['tools/build-store-pages.mjs', 'tools/shop-categories.mjs', 'tools/aggregate-offer.mjs', 'shop-catalog.json', 'shop-variants.json', 'data/market.json']) {
    const target = join(fixture, file);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(new URL('../' + file, import.meta.url), target);
  }
  execFileSync(process.execPath, [join(fixture, 'tools/build-store-pages.mjs')]);
  const giftGuide = readFileSync(join(fixture, 'gift-guide.html'), 'utf8');
  assert.ok(giftGuide.includes(`<p class="order-by">${holidayDelivery}</p>`));
  const faq = [...giftGuide.matchAll(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/g)]
    .map((match) => JSON.parse(match[1])).find((data) => data['@type'] === 'FAQPage');
  const delivery = faq.mainEntity.find((item) => item.name === 'Is there a gift that arrives by email?');
  assert.ok(delivery.acceptedAnswer.text.startsWith(holidayDelivery));
  assert.match(giftGuide, /property="og:image" content="https:\/\/shorelist\.net\/img\/hero\/wb-banks-1920\.webp"/);
});
