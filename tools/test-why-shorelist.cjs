/* Run with: node tools/test-why-shorelist.cjs
 * Node built-ins only. No network requests, customer submissions or private fixtures.
 * These source/VM checks supplement rendered keyboard, contrast and anchor-geometry
 * review; they do not establish live analytics ingestion or commercial outcomes.
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const test = require('node:test');

const html = fs.readFileSync(path.join(__dirname, '..', 'why-shorelist.html'), 'utf8');
const main = (html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/) || [])[1] || '';
const ids = Array.from(html.matchAll(/\bid="([^"]+)"/g), match => match[1]);
const sourceUrls = [
  'https://www.carolinamarketingcompany.com/socials/',
  'https://shorelinesocialsolutions.com/services',
  'https://www.cumminsadvertising.com/social-media',
  'https://advertise.6amcity.com/products/instagram-reel',
  'https://business.nextdoor.com/en-us/nam/getting-started'
];

test('Primary navigation retains native local-guide and business routes', () => {
  const nav = (html.match(/<nav\b[^>]*aria-label="Primary"[^>]*>[\s\S]*?<\/nav>/) || [])[0];
  assert.ok(nav);
  for (const href of ['/', '/events', '/things-to-do', '/business']) {
    assert.ok(nav.includes('href="' + href + '"'), href);
  }
});

test('Responsive local hero retains useful alt text and dimensions', () => {
  const image = (html.match(/<img\b[^>]*class="ev-hero-img"[^>]*>/) || [])[0];
  assert.ok(image);
  for (const expected of ['sl-wb-aerial2-1080.webp 1080w', 'sl-wb-aerial2-1920.webp 1920w', 'width="1920"', 'height="1079"']) {
    assert.ok(image.includes(expected), expected);
  }
  assert.match(image, /alt="[^"]*Wrightsville Beach[^"]*Banks Channel[^"]*"/);
});

test('Photo attribution and license remain attached to the existing hero', () => {
  assert.ok(main.includes('File:Island_Life_in_Wrightsville_Beach.jpg'));
  assert.ok(main.includes('creativecommons.org/licenses/by-sa/4.0/'));
  assert.ok(main.includes('FOCIIS Photography'));
  assert.ok(main.includes('Cropped and resized.'));
});

test('Retired ShoreList offer prices and undated audience total do not return', () => {
  assert.doesNotMatch(main, /217,474|\$1,250\b|\$1,450\b|\$75\b|\$95\b|\$495\b|\$129\b|\$229\b|data-bz-std/);
});

test('Retired scorecard and all-prices destinations are absent', () => {
  assert.ok(!html.includes('/business#scorecard'));
  assert.ok(!html.includes('/business#prices'));
});

test('The pilot explicitly excludes production and paid ad buying', () => {
  assert.match(main, /filming, footage editing, caption burning, reformatting or paid ad buying, those services are outside this pilot/i);
  assert.doesNotMatch(main, /Creator Reel|Growth bundle|Local studio or/);
});

test('Pilot amount, count, duration and cross-posting definition remain explicit', () => {
  assert.ok(main.includes('$199'));
  assert.ok(main.includes('USD for five total placements'));
  assert.ok(main.includes('up to 30 seconds'));
  assert.ok(main.includes('same video on both channels uses two of the five placements'));
  assert.ok(main.includes('Instagram OR TikTok'));
});

test('Enquiry and renewal language does not imply an automatic charge', () => {
  assert.ok(main.includes('There is no automatic renewal.'));
  assert.ok(main.includes('No order, reservation or charge is created by an enquiry.'));
  assert.ok(main.includes('new written quote, your approval and a separate invoice'));
});

test('Existing signed agreements retain their scope, price and terms', () => {
  assert.ok(main.includes('Existing signed agreements keep their agreed scope, price and terms.'));
});

test('This comparison source adds no checkout, customer field or form', () => {
  assert.doesNotMatch(main, /<form\b|<input\b|<iframe\b/);
});

test('No aggregate-rating schema or invented live proof counter is introduced', () => {
  assert.doesNotMatch(html, /AggregateRating|ratingValue|reviewCount|live.{0,10}counter/i);
});

test('The comparison does not claim unproved superiority', () => {
  assert.doesNotMatch(main, /twice as|best local|outperform|more effective|guaranteed sales/i);
  assert.ok(main.includes('has not independently tested these providers'));
});

test('Visible copy remains free of em and en dashes', () => {
  assert.doesNotMatch(html, /[\u2013\u2014]/);
});

test('Element IDs are unique', () => {
  assert.equal(new Set(ids).size, ids.length);
});

test('Every in-page link has a target', () => {
  for (const match of html.matchAll(/href="#([^"]+)"/g)) {
    assert.ok(ids.includes(match[1]), match[1]);
  }
});

test('Structured data and source-check dates remain coherent', () => {
  const schemas = Array.from(html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g), match => JSON.parse(match[1]));
  const page = schemas.find(item => item['@type'] === 'WebPage');
  assert.ok(page);
  assert.ok(schemas.some(item => item['@type'] === 'BreadcrumbList'));
  assert.equal(page.url, 'https://shorelist.net/why-shorelist');
  assert.match(page.dateModified, /^\d{4}-\d{2}-\d{2}$/);
  const checkedDates = Array.from(html.matchAll(/<time datetime="([^"]+)"/g), match => match[1]);
  assert.ok(checkedDates.length >= 2);
  assert.ok(checkedDates.every(value => value === page.dateModified));
});

test('Canonical and indexability are retained', () => {
  assert.ok(html.includes('rel="canonical" href="https://shorelist.net/why-shorelist"'));
  assert.ok(html.includes('name="robots" content="index,follow"'));
});

test('All five provider citations link to their public primary pages', () => {
  for (let index = 0; index < sourceUrls.length; index++) {
    const item = (html.match(new RegExp('<li id="source-' + (index + 1) + '">([\\s\\S]*?)<\\/li>')) || [])[1];
    assert.ok(item, 'source-' + (index + 1));
    assert.ok(item.includes('href="' + sourceUrls[index] + '"'), sourceUrls[index]);
  }
});

test('Provider citations retain the fixed-header scroll offset', () => {
  const css = Array.from(html.matchAll(/<style>([\s\S]*?)<\/style>/g), match => match[1]).join('\n');
  const rules = Array.from(css.matchAll(/([^{}]+)\{([^{}]+)\}/g));
  const rule = rules.find(match => match[1].includes('.why-page .why-sources li[id]'));
  assert.ok(rule, 'Citation targets need the same sticky-header offset as section targets');
  const margin = (rule[2].match(/scroll-margin-top\s*:\s*(\d+(?:\.\d+)?)px/) || [])[1];
  assert.ok(Number(margin) >= 100, 'Rendered geometry is checked separately; source must retain the reviewed offset');
});

test('Primary enquiry actions use the current pilot destination', () => {
  assert.equal(Array.from(main.matchAll(/href="\/business#enquire"/g)).length, 2);
  assert.equal(Array.from(main.matchAll(/class="why-provider"/g)).length, 5);
  assert.equal(Array.from(main.matchAll(/<details>/g)).length, 5);
});

// Execute only the page's two inline GA blocks in a minimal browser-like VM.
// Fake timers and appendChild prevent any request; production behavior is still
// exercised through the real inline source rather than a duplicate implementation.
const gaScripts = Array.from(html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g))
  .filter(match => !match[1].includes('application/ld+json') && match[2].includes('G-EN91RH3PZV'))
  .map(match => match[2]);

function analytics(url, idleAvailable) {
  const listeners = {}, documentListeners = {}, timers = [], idleCalls = [], tags = [];
  const document = {
    querySelector: () => tags.find(tag => tag.attributes['data-sl-ga']) || null,
    createElement: () => ({ attributes: {}, setAttribute(key, value) { this.attributes[key] = value; } }),
    head: { appendChild(tag) { tags.push(tag); } },
    addEventListener: (name, callback, options) => { documentListeners[name] = { callback, options }; }
  };
  const window = { location: new URL(url), addEventListener: (name, callback) => { listeners[name] = callback; } };
  if (idleAvailable !== false) window.requestIdleCallback = callback => { idleCalls.push(callback); };
  const sandbox = { window, document, Date, setTimeout: callback => timers.push(callback) };
  if (idleAvailable !== false) sandbox.requestIdleCallback = callback => { idleCalls.push(callback); };
  Object.defineProperty(sandbox, 'gtag', { get() { return window.gtag; } });
  vm.createContext(sandbox);
  assert.equal(gaScripts.length, 2, 'Expected the guarded loader and guarded configuration');
  for (const code of gaScripts) vm.runInContext(code, sandbox, { timeout: 1000 });
  return { window, listeners, documentListeners, timers, idleCalls, tags };
}

for (const url of [
  'https://deploy-preview-1--example.netlify.app/why-shorelist',
  'https://preview.shorelist.net/why-shorelist',
  'http://localhost/why-shorelist',
  'http://shorelist.net/why-shorelist',
  'https://shorelist.net.evil.invalid/why-shorelist',
  'https://shorelist.net:8443/why-shorelist'
]) {
  test('Analytics are suppressed outside the canonical origin: ' + new URL(url).origin, () => {
    const run = analytics(url);
    assert.equal(Object.keys(run.listeners).length, 0);
    assert.equal(run.window.dataLayer, undefined);
    assert.equal(run.window.gtag, undefined);
    assert.equal(run.tags.length, 0);
  });
}

test('Canonical production enqueues one GA configuration', () => {
  const run = analytics('https://shorelist.net/why-shorelist');
  assert.equal(run.window.dataLayer.length, 2);
  assert.equal(run.window.dataLayer[0][0], 'js');
  assert.equal(run.window.dataLayer[1][0], 'config');
  assert.equal(run.window.dataLayer[1][1], 'G-EN91RH3PZV');
});

test('Production script remains lazy before window load', () => {
  const run = analytics('https://shorelist.net/why-shorelist');
  assert.equal(run.tags.length, 0);
  assert.equal(typeof run.listeners.load, 'function');
  assert.equal(run.timers.length, 0);
});

test('Production load installs pointer and timer paths without immediate loading', () => {
  const run = analytics('https://shorelist.net/why-shorelist');
  run.listeners.load();
  assert.equal(typeof run.documentListeners.pointerdown.callback, 'function');
  assert.equal(run.documentListeners.pointerdown.options.once, true);
  assert.equal(run.documentListeners.pointerdown.options.passive, true);
  assert.equal(run.timers.length, 1);
  assert.equal(run.tags.length, 0);
});

test('Pointer, idle timer and repeated triggers append exactly one GA script', () => {
  const run = analytics('https://shorelist.net/why-shorelist');
  run.listeners.load();
  run.documentListeners.pointerdown.callback();
  run.timers[0]();
  run.idleCalls[0]();
  run.documentListeners.pointerdown.callback();
  assert.equal(run.tags.length, 1);
  assert.equal(run.tags[0].src, 'https://www.googletagmanager.com/gtag/js?id=G-EN91RH3PZV');
  assert.equal(run.tags[0].async, true);
});

test('Production timer also loads once when requestIdleCallback is unavailable', () => {
  const run = analytics('https://shorelist.net/why-shorelist', false);
  run.listeners.load();
  run.timers[0]();
  run.timers[0]();
  assert.equal(run.tags.length, 1);
});
