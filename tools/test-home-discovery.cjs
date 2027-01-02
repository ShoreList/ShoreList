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

test('Paid guides stay on the homepage with their original covers and the $14 offer', () => {
  assert.match(html, /href="\/guides#guide-beach-day-field-guide"[\s\S]{0,280}src="\/img\/guides\/beach-day-field-guide\.webp"/);
  assert.match(html, /The Beach Day Field Guide/);
  assert.match(html, /\$14 each, or any 3 for \$35/);
  assert.doesNotMatch(html, /lisbon-stripe|cross-hatch|ripples-of-nourishment|kallpa|camilo|white-resin-coral-tree|five-stripe-rope|white-cotton-rope|conch-republic|waffle-soft-turkish-towel-sand|kayak-fish-cooler|surfboard-travel-bag|striped-two-person-hammock|water-hyacinth|mango-wood-serving|seagrass-lidded|blue-stripe-reclining|blue-low-beach-chair|rainbow-stripe-aluminum/);
});

test('Homepage shop spread uses only sharp 1600px catalog leads', () => {
  const spread = html.slice(html.indexOf('id="shop-showcase"'), html.indexOf('class="image-break'));
  assert.match(spread, /airlie-oak-framed-art-print-wrightsville-beach-and-wilmington/);
  assert.match(spread, /the-sloop-embroidered-crewneck-wrightsville-beach/);
  assert.match(spread, /wrightsville-beach-sailfish-framed-art-print/);
  assert.match(spread, /kure-beach-sea-turtle-framed-art-print/);
  assert.match(spread, /18372799870615515575_2048\.jpg/);
  assert.match(spread, /180126218099143496_2048\.jpg/);
  assert.match(spread, /11774690371034893721_2048\.jpg/);
  assert.match(spread, /865118314705992598_2048\.jpg/);
  assert.doesNotMatch(spread, /shorelist-gift-card-960|shorelist-photo-shore-1133/);
  assert.doesNotMatch(html, /lisbon-stripe|cross-hatch|ripples-of-nourishment|kallpa|camilo|white-resin-coral-tree|five-stripe-rope|white-cotton-rope|conch-republic|waffle-soft-turkish-towel-sand|kayak-fish-cooler|surfboard-travel-bag|striped-two-person-hammock|water-hyacinth|mango-wood-serving|seagrass-lidded|blue-stripe-reclining|blue-low-beach-chair|rainbow-stripe-aluminum/);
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
  assert.match(html, /class="btn-plan(?: sr)?" href="#book"/);
  assert.match(html, /href="\/shop#gift-card"/);
  assert.match(html, /href="\/wilmington-weather" data-deck=/);
  assert.ok(!html.includes('Ask Wilmington anything'));
});
test('Existing product imagery and shared knowledge engine remain external to the repair', () => {
  assert.match(html, /src="\/coastal-knowledge\.js"|'\/coastal-knowledge\.js'/);
  assert.match(html, /\/img\/hero\/rj-beach\/dune-path-1170\.webp/);
});
test('Homepage shop photos ask Shopify for sized copies, not 2048px originals', () => {
  const cards = [...html.matchAll(/<a class="feature-(?:hero|card)"[^>]*>\s*<img [^>]*>/g)].map((m) => m[0]);
  assert.equal(cards.length, 4, 'feature spread cards found');
  for (const tag of cards) {
    assert.match(tag, /cdn\.shopify\.com/);
    assert.match(tag, /[?&](?:amp;)?width=(?:640|960)/, tag);
    assert.doesNotMatch(tag, /width=2048/);
  }
  assert.match(html, /href="\/shop#gift-card"/);
});

test('Homepage hero is RJ Brideau dune-path photography with a preloaded image', () => {
  assert.ok(!html.includes('hero-coastal'), 'old prepared scene is gone');
  assert.ok(!/prepared for ShoreList/i.test(html), 'no generic scene credit');
  assert.match(html, /class="hero-photo"[^>]*src="\/img\/hero\/rj-beach\/dune-path-1170\.webp"/);
  assert.match(html, /media="\(min-width:800px\)"[^>]*dune-path-desktop-1600\.avif/);
  assert.match(html, /rel="preload" as="image" type="image\/avif"[^>]*dune-path-1170\.avif/);
  assert.match(html, /class="hero-photo"[^>]*fetchpriority="high"/);
  assert.doesNotMatch(html, /atlantic-surf/);
  assert.doesNotMatch(html, /<video class="hero-video"/);
  assert.doesNotMatch(html, /document\.write/);
  assert.match(html, /rel="preload" as="image"[^>]*dune-path-1170\.avif/);
  assert.match(html, /Three framed prints and a crewneck\. Prices match the shop\./);
  assert.doesNotMatch(html, /A framed print, a crewneck, and a gift card/);
  assert.match(html, /lux-hero::after\{[^}]*height:46%/);
  assert.match(html, /linear-gradient\(to top,rgba\(244,241,234,\.78\)/);
  assert.doesNotMatch(html, /lux-hero::before/);
  assert.match(html, /dune-path-desktop-2400/);
  assert.match(html, /Photo: RJ Brideau \/ ShoreList/);
  assert.doesNotMatch(html, /atlantic-aerial/);
  assert.doesNotMatch(html, /Outer Banks|beach cottages/);
  assert.match(html, /prefers-reduced-motion/);
  assert.doesNotMatch(html, /atlantic-surf-portrait|atlantic-surf-1080/);
  assert.match(html, /<h1>Wilmington on the Atlantic<\/h1>/);
  assert.match(html, /The Wilmington Issue/);
  assert.ok(!/Wrightsville Beach<\/p>/.test(html.slice(html.indexOf('lux-eye'), html.indexOf('lux-eye') + 80)), 'hero eyebrow does not name a place the aerial does not show');
  assert.ok(!html.includes('lux-credit'), 'hero credit stays off the first screen');
  assert.match(html, /og:image" content="https:\/\/shorelist\.net\/img\/hero\/rj-beach\/dune-path-og-1200\.jpg"/);
  assert.match(html, /class="hero-hud[^"]*" href="\/wilmington-weather"/);
  assert.match(html, /data-hud="tide"/);
  assert.doesNotMatch(html, /data-hud="(?:air|water|surf|tide)">--</);
  assert.doesNotMatch(html, /data-hud="water">~/);
  assert.match(html, /hud-fallback\.json/);
  const fs = require('fs'), path = require('path');
  const homeSrc = fs.readFileSync(path.join(__dirname, '..', 'home.js'), 'utf8');
  assert.doesNotMatch(source, /est \? '~'/);
  assert.doesNotMatch(homeSrc, /est \? '~'/);
  const fallback = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'hud-fallback.json'), 'utf8'));
  assert.equal(typeof fallback.waterF, 'number');
  assert.ok(Array.isArray(fallback.hilo) && fallback.hilo.length >= 8);
  assert.ok(fallback.hilo.every((p) => p && p.t && (p.type === 'H' || p.type === 'L')));
  for (const f of ['img/hero/rj-beach/dune-path-1170.webp','img/hero/rj-beach/dune-path-2400.webp','img/hero/rj-beach/dune-path-desktop-2400.webp','img/hero/rj-beach/dune-path-og-1200.jpg','img/hero/rj-beach/fog-pier-2400.webp','img/hero/rj-beach/pier-surf-2400.webp','img/hero/rj-beach/pelicans-2400.webp','img/hero/rj-beach/water-tower-2400.webp','img/hero/rj-beach/lifeguard-wide-2400.webp','img/hero/rj-beach/lifeguard-tall-2320.webp']) {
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
