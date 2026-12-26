/* Scoped homepage discovery contracts. No network, browser install or provider write.
   Real Chromium layout, contrast and interaction evidence is a separate gate. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const knowledge = require(path.join(root, 'coastal-knowledge.js'));
const source = fs.readFileSync(path.join(root, 'hero-deck.js'), 'utf8');
const discoverySource = fs.readFileSync(path.join(root, 'home-discovery.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const checks = [];
function test(name, fn) {
  try { fn(); checks.push({ name, pass: true }); }
  catch (error) { checks.push({ name, pass: false, error: error.message }); }
}
function fixture(options = {}) {
  let doc;
  const classes = () => {
    const values = new Set();
    return { add: x => values.add(x), remove: x => values.delete(x), contains: x => values.has(x), toggle(x, on) { if (on) values.add(x); else values.delete(x); } };
  };
  class Element {
    constructor(tag = 'div') { this.tagName = tag; this.children = []; this.attributes = {}; this.listeners = {}; this.classList = classes(); this.style = {}; this.hidden = false; this.value = ''; this._text = ''; }
    set textContent(value) { this._text = String(value); this.children = []; }
    get textContent() { return this._text + this.children.map(x => x.textContent).join(' '); }
    appendChild(child) { this.children.push(child); child.parentNode = this; return child; }
    setAttribute(k, v) { this.attributes[k] = String(v); }
    getAttribute(k) { return this.attributes[k] ?? null; }
    addEventListener(name, fn) { this.listeners[name] = fn; }
    querySelector(selector) { return this === elements['deck-ask'] && selector === 'button[type="submit"]' ? elements.submit : null; }
    querySelectorAll() { return []; }
    focus() { doc.activeElement = this; }
    scrollIntoView(settings) { this.scrollSettings = settings; }
    animate() { motion.calls++; if (options.animationThrows) throw new Error('fixture animation failure'); return { cancel() { motion.cancelled++; } }; }
  }
  const motion = { calls: 0, cancelled: 0 };
  const elements = {};
  ['hero', 'deck-ask', 'deck-q', 'deck-results', 'deck-answers', 'deck-back', 'deck-answer-title', 'deck-reply', 'deck-note', 'deck-status', 'submit'].forEach(id => { elements[id] = new Element(); elements[id].id = id; });
  elements['deck-answers'].hidden = true;
  elements.submit.setAttribute('aria-expanded', 'false');
  const requests = [];
  let intersectionCallback;
  doc = { body: new Element('body'), activeElement: null, listeners: {}, getElementById: id => elements[id] || null, querySelector: () => null, querySelectorAll: () => [], createElement: tag => new Element(tag), createTextNode: text => ({ textContent: text }), addEventListener(name, fn) { this.listeners[name] = fn; } };
  const win = { document: doc, CoastalKnowledge: options.knowledge || knowledge, matchMedia: () => ({ matches: !!options.reduce }) };
  if (options.observer) win.IntersectionObserver = class { constructor(callback) { intersectionCallback = callback; } observe() {} };
  const context = { window: win, document: doc, matchMedia: win.matchMedia, Date, Intl, console, setTimeout() {}, clearTimeout() {}, fetch(url) { requests.push(url); return Promise.resolve({ ok: true, json: () => Promise.resolve({ events: [] }) }); } };
  const realm = vm.createContext(context);
  doc.head = new Element('head');
  doc.head.appendChild = function (child) {
    this.children.push(child); child.parentNode = this;
    if (child.src === '/home-discovery.js') vm.runInContext(discoverySource, realm, { filename: 'home-discovery.js' });
    if (child.onload) child.onload();
    return child;
  };
  vm.runInContext(source, realm, { filename: 'hero-deck.js' });
  // Route contracts exercise the actual module after simulated first-party
  // asset loads. The separate loader suite covers timing and failure paths.
  elements['deck-q'].listeners.focus();
  function submit(q) { elements['deck-q'].value = q; elements['deck-ask'].listeners.submit({ preventDefault() {} }); }
  function cards() { return elements['deck-results'].children; }
  function links() { return cards().flatMap(x => x.children.filter(y => y.tagName === 'a').map(y => y.href)); }
  return { elements, document: doc, window: win, requests, motion, submit, cards, links, intersect: entries => intersectionCallback(entries) };
}

test('Homepage keeps a clean header, destination gateway and live hub', () => {
  assert.match(html, /id="home-search-open"/);
  assert.match(html, /id="home-search"/);
  assert.match(html, /aria-modal="true"/);
  assert.match(html, /Listing images, live catalog prices/);
  assert.match(html, /Listing image of the Wrightsville Beach Crewneck, Sloop Embroidery/);
  assert.doesNotMatch(html, /Studio photographs|Studio photo of|Instant email/);
  assert.match(html, /Delivered by email/);
  assert.match(html, /Free US shipping on orders of \$75 or more when the shipping rate is \$25 or less/);
  assert.match(html, /Cancellation terms depend on the experience you book. Review the selected experience's cancellation terms before you book./);
  assert.doesNotMatch(html, /Cancel at least 24 hours before your experience/);
  assert.doesNotMatch(html, /no questions asked/);
  assert.match(html, /id="homeDestinations"/);
  assert.match(html, /Live Flagship/);
  assert.match(html, /href="\/destinations\/nantucket"/);
  assert.match(html, /href="\/destinations\/charleston"/);
  assert.match(html, /id="wilmington-live"/);
  assert.match(html, /data-live-stamp/);
  assert.doesNotMatch(html, /class="lux-dock"/);
  assert.doesNotMatch(html, /Best beach now/);
  assert.doesNotMatch(html, /Shop gifts/);
});

const routes = [
  ['Promote my Wilmington business', '/business'],
  ['How do I advertise on ShoreList?', '/advertise'],
  ['I want to list a tour', '/join'],
  ['Tour operator information', '/join'],
  ['Coastal gifts under $50', '/gift-guide'],
  ['Book a river cruise', '/things-to-do/river-cruises'],
  ['Ghost tours this weekend', '/things-to-do/ghost-tours'],
  ['Kayak tours in Wilmington', '/things-to-do/kayak-tours'],
  ['Surf lessons for a beginner', '/things-to-do/surf-lessons'],
  ['Walking tours downtown', '/things-to-do/walking-tours'],
  ['Beach parking', '/wilmington-nc-parking'],
  ['Water temperature and tides', '/wilmington-weather'],
  ['Indoor things on a rainy day', '/things-to-do/museums'],
  ['Rainy day ideas for kids', '/things-to-do/museums'],
  ['Indoor activities for families', '/guide/kids-families'],
  ['Kids activities', '/guide/kids-families'],
  ['Where can I shop?', '/shop']
];
routes.forEach(([query, destination]) => test('Relevant destination: ' + query, () => {
  const f = fixture(); f.submit(query);
  assert.ok(f.links().includes(destination), f.links().join(', '));
  assert.equal(f.document.activeElement.id, 'deck-answer-title');
  assert.equal(f.elements.submit.getAttribute('aria-expanded'), 'true');
  assert.equal(f.elements['deck-answers'].hidden, false);
  assert.ok(f.elements['deck-reply'].textContent.length > 20);
  assert.ok(f.elements['deck-note'].textContent.includes('ShoreList pages'));
}));
test('Budget question never recommends the snapshot $72 product as a budget match', () => {
  const f = fixture(); f.submit('Gifts for under $50');
  assert.ok(f.links().every(x => !x.startsWith('/shop/products/')));
  assert.ok(f.elements['deck-reply'].textContent.includes('budget'));
  assert.ok(!f.elements['deck-results'].textContent.includes('$72'));
});
test('Weather result omits unrelated product upsell', () => {
  const f = fixture(); f.submit('Weather and surf'); assert.ok(f.links().every(x => !x.startsWith('/shop')));
});
test('Rainy-day family choices avoid recommending an outdoor walk', () => {
  const f = fixture(); f.submit('What can we do with kids on a rainy day?');
  assert.deepEqual(f.links(), ['/things-to-do/museums', '/guide/kids-families']);
  assert.ok(!f.links().some(x => /nature-walks|ghost-tours/.test(x)));
});
test('Product results link to the merchant without promising a stale snapshot price', () => {
  const f = fixture(); f.submit('Shop for a crewneck');
  assert.ok(f.links().some(x => x.startsWith('/shop/products/')));
  assert.ok(!/\$\d/.test(f.elements['deck-results'].textContent));
});
test('Close restores the exact query and its keyboard focus', () => {
  const f = fixture(); f.submit('parking at the beach'); f.elements['deck-back'].listeners.click();
  assert.equal(f.elements['deck-q'].value, 'parking at the beach');
  assert.equal(f.document.activeElement.id, 'deck-q');
  assert.equal(f.elements['deck-answers'].hidden, true);
  assert.equal(f.elements.submit.getAttribute('aria-expanded'), 'false');
  assert.equal(f.document.body.classList.contains('home-answers-open'), false);
});
test('Escape closes results and restores input without navigation', () => {
  const f = fixture(); f.submit('kids'); let prevented = false;
  f.elements['deck-answers'].listeners.keydown({ key: 'Escape', preventDefault() { prevented = true; }, stopPropagation() {} });
  assert.ok(prevented); assert.equal(f.document.activeElement.id, 'deck-q'); assert.equal(f.elements['deck-answers'].hidden, true);
});
test('Blank input provides a useful status without opening results', () => {
  const f = fixture(); f.submit('   '); assert.equal(f.elements['deck-answers'].hidden, true); assert.equal(f.document.activeElement.id, 'deck-q'); assert.match(f.elements['deck-status'].textContent, /Enter a place/);
});
test('Engine failure retains useful direct navigation', () => {
  const f = fixture({ knowledge: { answer() { throw new Error('fixture engine failure'); } } });
  f.submit('something unknown'); assert.deepEqual(f.links(), ['/guide', '/planner', '/shop']);
});
test('Unsafe or empty engine cards cannot produce script links', () => {
  const f = fixture({ knowledge: { answer() { return { intent: 'general', cards: [{ title: 'Bad', url: 'javascript:alert(1)' }, { title: 'Bad host', url: '//example.invalid' }] }; } } });
  f.submit('a question'); assert.deepEqual(f.links(), ['/guide', '/planner', '/shop']);
});
test('Search text is bounded before passing to the engine', () => {
  let received = '';
  const f = fixture({ knowledge: { answer(q) { received = q; return { intent: 'general', cards: [] }; } } });
  f.submit('a'.repeat(500)); assert.equal(received.length, 300);
});
test('Results announce count and name every destination action', () => {
  const f = fixture(); f.submit('parking'); assert.match(f.elements['deck-status'].textContent, /^\d starting points found/);
  for (const card of f.cards()) for (const a of card.children.filter(x => x.tagName === 'a')) {
    assert.notEqual(a.textContent, 'Open'); assert.ok(a.getAttribute('aria-label').includes(': '));
  }
});
test('Reduced motion prevents result animation', () => {
  const f = fixture({ reduce: true }); f.submit('parking'); assert.equal(f.motion.calls, 0);
});
test('Optional animation failure does not hide or block the results', () => {
  const f = fixture({ animationThrows: true }); f.submit('parking'); assert.equal(f.elements['deck-answers'].hidden, false); assert.equal(f.document.activeElement.id, 'deck-answer-title');
});
test('Repeated queries replace old results and cancel prior animation', () => {
  const f = fixture(); f.submit('parking'); f.submit('my business');
  assert.equal(f.cards().length, 3); assert.ok(!f.links().includes('/wilmington-nc-parking')); assert.equal(f.motion.cancelled, 1);
});
test('Loaded search sends no query to a network or tracking route', () => {
  const f = fixture(); const before = [...f.requests]; f.submit('How do I advertise?'); assert.deepEqual(f.requests, before);
});
test('No-observer fallback leaves reading content free of the closed launcher', () => {
  const f = fixture(); assert.equal(f.document.body.classList.contains('home-reading'), true);
});
test('Zero-area viewport contact does not hide the guide; actual reading visibility does', () => {
  const f = fixture({ observer: true }); const target = {};
  f.intersect([{ target, isIntersecting: true, intersectionRatio: 0 }]);
  assert.equal(f.document.body.classList.contains('home-reading'), false);
  f.intersect([{ target, isIntersecting: true, intersectionRatio: 0.02 }]);
  assert.equal(f.document.body.classList.contains('home-reading'), true);
  f.intersect([{ target, isIntersecting: true, intersectionRatio: 0 }]);
  assert.equal(f.document.body.classList.contains('home-reading'), false);
});
test('Requested results move into reading position without animated scrolling', () => {
  const f = fixture({ reduce: true }); f.submit('parking');
  assert.equal(f.elements['deck-answers'].scrollSettings.block, 'start');
  assert.equal(f.elements['deck-answers'].scrollSettings.behavior, 'instant');
});
test('Native fallback, real suggestion links and revenue CTAs remain', () => {
  assert.match(html, /id="deck-ask" action="\/planner" method="get"/);
  assert.match(html, /class="btn-shop" href="\/shop"/);
  assert.match(html, /class="btn-plan" href="#homeDestinations"/);
  assert.match(html, /href="\/shop#gift-card"/);
  assert.match(html, /href="\/shop\/books"/);
  assert.ok(!html.includes('Ask Wilmington anything'));
});
test('Existing product imagery and shared knowledge engine remain external to the repair', () => {
  assert.match(html, /src="\/coastal-knowledge\.js"|'\/coastal-knowledge\.js'/);
  assert.match(html, /\/img\/hero\/wb-banks-1600\.avif/);
});
test('Homepage shop photos ask Shopify for sized copies, not 2048px originals', () => {
  const merch = (html.match(/<article class="merch">[\s\S]*?<\/article>/g) || []).join('\n');
  const imgs = merch.match(/<img [^>]*>/g) || [];
  assert.ok(imgs.length >= 3, 'merch cards found');
  for (const tag of imgs) {
    if (!tag.includes('cdn.shopify.com')) continue;
    assert.match(tag, /src="https:\/\/cdn\.shopify\.com\/[^"]*[?&](amp;)?width=640"/, tag);
    assert.match(tag, /srcset="[^"]*width=400 400w, [^"]*width=640 640w, [^"]*width=960 960w"/, tag);
    assert.match(tag, /sizes="\(min-width: 1025px\) 33vw/, tag);
  }
});

test('Homepage hero is a real, credited Wrightsville Beach photo', () => {
  assert.ok(!html.includes('hero-coastal'), 'old prepared scene is gone');
  assert.ok(!/prepared for ShoreList/i.test(html), 'no generic scene credit');
  assert.match(html, /class="hero-photo"[^>]*srcset="\/img\/hero-mobile\/wb-banks\.webp 960w/);
  assert.match(html, /rel="preload" as="image" type="image\/avif"[^>]*wb-banks-1600\.avif/);
  assert.match(html, /class="hero-photo"[^>]*alt="Banks Channel and the pier at Wrightsville Beach under a blue sky"/);
  assert.match(html, /class="lux-credit">Photo: <a href="https:\/\/commons\.wikimedia\.org\/wiki\/File:Banks_Channel_\(24123830773\)\.jpg"/);
  assert.match(html, /Gerry Dincher/);
  assert.match(html, /creativecommons\.org\/licenses\/by-sa\/2\.0\//);
  assert.match(html, /Andre Carrotflower/);
  assert.match(html, /Melizabethi123/);
  assert.match(html, /Greyfiveys/);
  assert.match(html, /4300streetcar/);
  assert.match(html, /boston-2024-960\.webp/);
  assert.match(html, /boston-2024-960\.webp"[^>]*width="960" height="640"/);
  assert.match(html, /charleston-960\.webp"[^>]*width="960" height="846"/);
  assert.match(html, /virginia-beach-960\.webp"[^>]*width="960" height="540"/);
  assert.match(html, /florida-960\.webp"[^>]*width="960" height="258"/);
  assert.doesNotMatch(html, /boston-960\.webp/);
  assert.doesNotMatch(html, /May 30, 1980|Peter H\. Dreyer/);
  assert.match(html, /TampaThings\.com/);
  assert.match(html, /Preview listing, no photograph yet/);
  assert.match(html, /og:image" content="https:\/\/shorelist\.net\/img\/hero\/wb-banks-1920\.webp"/);
  const fs = require('fs'), path = require('path');
  const destJs = fs.readFileSync(path.join(__dirname, '..', 'destinations.js'), 'utf8');
  assert.doesNotMatch(destJs, /width="960" height="720"/);
  assert.match(destJs, /d\.heroWidth/);
  assert.match(destJs, /d\.heroHeight/);
  assert.match(destJs, /homeOrder/);
  const flagshipJs = fs.readFileSync(path.join(__dirname, '..', 'home-flagship.js'), 'utf8');
  assert.match(flagshipJs, /trapSearchFocus/);
  assert.match(flagshipJs, /setPageInert/);
  assert.match(flagshipJs, /Listing image of /);
  assert.match(flagshipJs, /Studio \(\?:photo\|mockup\) of /);
  const staticOrder = [...html.matchAll(/id="homeDestinations"[\s\S]*?<div class="dest-rail[\s\S]*?<\/div>/g)][0][0]
    .match(/href="\/destinations\/([a-z0-9-]+)"/g)
    .map(x => x.replace('href="/destinations/', '').replace('"', ''));
  assert.deepEqual(staticOrder, ['wilmington', 'nantucket', 'charleston', 'marthas-vineyard', 'jersey-shore', 'myrtle-beach', 'virginia-beach', 'maine', 'boston', 'maryland', 'florida']);
  const registry = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'destinations.json'), 'utf8'));
  const expectedHero = {
    nantucket: [960, 720],
    charleston: [960, 846],
    'virginia-beach': [960, 540],
    boston: [960, 640],
    florida: [960, 258]
  };
  for (const d of registry.destinations) {
    if (!expectedHero[d.slug]) continue;
    assert.deepEqual([d.heroWidth, d.heroHeight], expectedHero[d.slug], d.slug);
  }
  for (const f of ['img/hero-mobile/wb-banks.avif','img/hero-mobile/wb-banks.webp','img/hero/wb-banks-1600.avif','img/hero/wb-banks-1280.webp','img/hero/wb-banks-1920.webp']) {
    assert.ok(fs.existsSync(path.join(__dirname, '..', f)), f);
  }
  assert.match(html, /id="deck-status" role="status" aria-live="polite" aria-atomic="true"/);
});
test('Tonight card drops events that have ended and falls back to tomorrow', () => {
  const m = /\/\* tonight-pick:start \*\/([^]*?)\/\* tonight-pick:end \*\//.exec(source);
  assert.ok(m, 'pickTonight block present');
  const clockSrc = /function clock\(t\)[^\n]*/.exec(source)[0];
  const pickTonight = new Function(clockSrc + '\n' + m[1] + '\nreturn pickTonight;')();
  const ev = [
    { title: 'Morning walk', start: '2026-12-14', end: '2026-12-14', time: '10:30 AM' },
    { title: 'Lights show', start: '2026-12-11', end: '2026-12-20', time: '6:30 PM' },
    { title: 'Late play', start: '2026-12-11', end: '2026-12-20', time: '7:30 PM' },
    { title: 'Exhibit', start: '2026-06-19', end: '2027-01-24' },
    { title: 'Breakfast', start: '2026-12-15', end: '2026-12-15', time: '9:00 AM' },
  ];
  const at = (h, mm) => h * 60 + mm;
  assert.equal(pickTonight(ev, '2026-12-14', '2026-12-15', at(9, 0)).e.title, 'Morning walk');
  assert.equal(pickTonight(ev, '2026-12-14', '2026-12-15', at(13, 0)).e.title, 'Lights show');
  assert.equal(pickTonight(ev, '2026-12-14', '2026-12-15', at(19, 20)).e.title, 'Late play');
  const late = pickTonight(ev, '2026-12-14', '2026-12-15', at(21, 30));
  assert.equal(late.when, 'tomorrow');
  assert.equal(late.e.title, 'Breakfast');
  const noneTimed = ev.filter(e => e.title === 'Exhibit');
  assert.equal(pickTonight(noneTimed, '2026-12-14', '2026-12-15', at(15, 0)).e.title, 'Exhibit');
  assert.equal(pickTonight([{ title: 'Over', start: '2026-12-13', end: '2026-12-13', time: '7:00 PM' }], '2026-12-14', '2026-12-15', at(12, 0)), null);
});
const failed = checks.filter(x => !x.pass);
console.log(JSON.stringify({ suite: 'home-discovery', method: 'actual runtime in isolated DOM-model fixture; full browser review separate', network: 'mocked existing event-feed read; search module and CSS simulated locally, no query requests', passed: checks.length - failed.length, failed: failed.length, checks }, null, 2));
process.exitCode = failed.length ? 1 : 0;
