/* Actual homepage loader and controller, with controlled asset events and time.
   No real network or provider writes. Real browser review remains a separate gate. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const core = fs.readFileSync(path.join(root, 'hero-deck.js'), 'utf8');
const moduleSource = fs.readFileSync(path.join(root, 'home-discovery.js'), 'utf8');
const knowledge = require(path.join(root, 'coastal-knowledge.js'));
const checks = [];
async function test(name, fn) {
  try { await fn(); checks.push({ name, pass: true }); }
  catch (error) { checks.push({ name, pass: false, error: error.stack }); }
}
const flush = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };
function fixture() {
  let doc, realm;
  const assets = [], requests = [], timers = new Map();
  let timerId = 0;
  class Element {
    constructor(tag = 'div') {
      this.tagName = tag; this.children = []; this.attributes = {}; this.listeners = {};
      this.hidden = false; this.value = ''; this._text = '';
      const classes = new Set();
      this.classList = { add: x => classes.add(x), remove: x => classes.delete(x), contains: x => classes.has(x), toggle(x, on) { if (on) classes.add(x); else classes.delete(x); } };
    }
    set textContent(value) { this._text = String(value); this.children = []; }
    get textContent() { return this._text + this.children.map(x => x.textContent).join(' '); }
    appendChild(child) { this.children.push(child); child.parentNode = this; if (this === doc.head) assets.push(child); return child; }
    removeChild(child) { this.children = this.children.filter(x => x !== child); child.parentNode = null; }
    setAttribute(key, value) { this.attributes[key] = String(value); }
    getAttribute(key) { return this.attributes[key] ?? null; }
    addEventListener(name, fn) { (this.listeners[name] ||= []).push(fn); }
    emit(name, event = {}) { for (const fn of this.listeners[name] || []) fn(event); }
    querySelector(selector) { return this.id === 'deck-ask' && selector === 'button[type="submit"]' ? elements.submit : null; }
    querySelectorAll() { return []; }
    focus() { doc.activeElement = this; this.emit('focus'); }
    scrollIntoView() {}
  }
  const elements = {};
  for (const id of ['hero','deck-ask','deck-q','deck-results','deck-answers','deck-back','deck-answer-title','deck-reply','deck-note','deck-status','submit']) {
    elements[id] = new Element(); elements[id].id = id;
  }
  elements['deck-answers'].hidden = true; elements['deck-status'].classList.add('sr');
  const events = {};
  doc = { body: new Element('body'), head: new Element('head'), activeElement: null,
    getElementById: id => elements[id] || null, querySelector: () => null, querySelectorAll: () => [],
    createElement: tag => new Element(tag), createTextNode: text => ({ textContent: text }),
    addEventListener(name, fn) { (events[name] ||= []).push(fn); }
  };
  const win = { document: doc, CoastalKnowledge: knowledge, matchMedia: () => ({ matches: true }) };
  realm = vm.createContext({ window: win, document: doc, matchMedia: win.matchMedia, Date, Intl, console,
    setTimeout(fn, ms) { const id = ++timerId; timers.set(id, { fn, ms }); return id; },
    clearTimeout(id) { timers.delete(id); },
    fetch(url) { requests.push(url); return Promise.resolve({ ok: true, json: () => Promise.resolve({ events: [] }) }); }
  });
  vm.runInContext(core, realm, { filename: 'hero-deck.js' });
  function asset(type) { return [...assets].reverse().find(x => x.parentNode && (type === 'css' ? x.href : x.src) === '/home-discovery.' + (type === 'css' ? 'css' : 'js')); }
  function settle(type, action = 'load', options = {}) {
    const el = asset(type); assert.ok(el, 'missing ' + type + ' asset');
    const callback = action === 'load' ? el.onload : el.onerror;
    if (type === 'js' && action === 'load' && !options.noModule) vm.runInContext(moduleSource, realm, { filename: 'home-discovery.js' });
    if (callback) callback();
  }
  function submit(q) { elements['deck-q'].value = q; elements['deck-ask'].emit('submit', { preventDefault() {} }); }
  function escape() { elements['deck-q'].emit('keydown', { key: 'Escape', preventDefault() {}, stopPropagation() {} }); }
  function links() { return elements['deck-results'].children.flatMap(c => c.children.filter(x => x.tagName === 'a').map(x => x.href)); }
  function timeout() { for (const [id, value] of [...timers]) if (value.ms === 8000) { timers.delete(id); value.fn(); } }
  function click(query) { const target = { closest: () => ({ getAttribute: () => query }) }; for (const fn of events.click || []) fn({ target, preventDefault() {} }); }
  return { elements, doc, win, assets, requests, timers, asset, settle, submit, escape, links, timeout, click, focus: () => elements['deck-q'].focus() };
}
(async () => {
  await test('Initial navigation does not request the deferred code or stylesheet', () => {
    const f = fixture(); assert.equal(f.assets.length, 0); assert.deepEqual(f.requests, ['/events-data.json']);
  });
  await test('Focus warms exactly two same-origin assets without opening or announcing results', () => {
    const f = fixture(); f.focus(); f.focus(); assert.equal(f.assets.length, 2);
    assert.equal(f.asset('css').href, '/home-discovery.css'); assert.equal(f.asset('js').src, '/home-discovery.js');
    assert.equal(f.elements['deck-answers'].hidden, true); assert.equal(f.elements['deck-status'].textContent, '');
  });
  await test('First submit waits for CSS then code, with visible loading and retained input', async () => {
    const f = fixture(); f.submit('Promote my business');
    assert.equal(f.elements['deck-ask'].getAttribute('aria-busy'), 'true'); assert.equal(f.elements['deck-status'].classList.contains('sr'), false);
    assert.equal(f.elements.submit.textContent, 'Finding…'); assert.equal(f.elements['deck-q'].value, 'Promote my business');
    f.settle('css'); await flush(); assert.equal(f.elements['deck-answers'].hidden, true);
    f.settle('js'); await flush(); assert.ok(f.links().includes('/business'));
    assert.equal(f.elements['deck-ask'].getAttribute('aria-busy'), 'false'); assert.equal(f.elements.submit.textContent, 'Find');
    assert.equal(f.doc.activeElement.id, 'deck-answer-title'); assert.equal(f.elements['deck-status'].classList.contains('sr'), true);
  });
  await test('Code-first response cannot reveal an unstyled result panel', async () => {
    const f = fixture(); f.submit('Beach parking'); f.settle('js'); await flush();
    assert.equal(f.elements['deck-answers'].hidden, true); assert.equal(f.links().length, 0);
    f.settle('css'); await flush(); assert.ok(f.links().includes('/wilmington-nc-parking'));
  });
  await test('Focus preload followed by immediate submit shares the same requests', async () => {
    const f = fixture(); f.focus(); f.submit('Book a river cruise'); assert.equal(f.assets.length, 2);
    f.settle('js'); f.settle('css'); await flush(); assert.ok(f.links().includes('/things-to-do/river-cruises'));
  });
  await test('Rapid questions display only the latest submitted query', async () => {
    const f = fixture(); f.submit('Beach parking'); f.submit('Promote my business');
    f.settle('css'); f.settle('js'); await flush(); assert.ok(f.links().includes('/business')); assert.ok(!f.links().includes('/wilmington-nc-parking'));
    assert.equal(f.elements['deck-q'].value, 'Promote my business');
  });
  await test('Escape cancels pending display and later asset completion cannot reopen it', async () => {
    const f = fixture(); f.submit('Beach parking'); f.escape();
    assert.match(f.elements['deck-status'].textContent, /cancelled/); assert.equal(f.elements['deck-ask'].getAttribute('aria-busy'), 'false');
    f.settle('js'); f.settle('css'); await flush(); assert.equal(f.elements['deck-answers'].hidden, true);
    f.submit('Promote my business'); assert.ok(f.links().includes('/business')); assert.equal(f.assets.length, 2);
  });
  await test('Blank replacement cancels a pending question without later stale results', async () => {
    const f = fixture(); f.submit('Beach parking'); f.submit('   '); f.settle('js'); f.settle('css'); await flush();
    assert.equal(f.elements['deck-answers'].hidden, true); assert.match(f.elements['deck-status'].textContent, /Enter a place/);
  });
  for (const failedAsset of ['css', 'js']) {
    await test(failedAsset + ' failure offers visible recovery, removes broken assets and retries successfully', async () => {
      const f = fixture(); f.submit('Indoor activities for families'); f.settle(failedAsset, 'error'); await flush();
      assert.equal(f.elements['deck-answers'].hidden, true); assert.match(f.elements['deck-status'].textContent, /Try Find again/);
      assert.equal(f.elements['deck-status'].classList.contains('sr'), false); assert.equal(f.elements['deck-ask'].getAttribute('aria-busy'), 'false');
      assert.equal(f.elements['deck-status'].children[0].href, '/guide'); assert.equal(f.elements['deck-q'].value, 'Indoor activities for families');
      assert.equal(f.doc.head.children.length, 0); f.submit(f.elements['deck-q'].value);
      f.settle('css'); f.settle('js'); await flush(); assert.ok(f.links().includes('/guide/kids-families'));
    });
  }
  await test('CSS retry reuses an already loaded controller without duplicate event binding', async () => {
    const f = fixture(); f.submit('Beach parking'); f.settle('js'); f.settle('css', 'error'); await flush();
    const bindings = f.elements['deck-back'].listeners.click.length; f.submit('my business'); assert.equal(f.asset('js'), undefined);
    f.settle('css'); await flush(); assert.ok(f.links().includes('/business')); assert.equal(f.elements['deck-back'].listeners.click.length, bindings);
  });
  await test('A successful script response without its API is an error, not an endless spinner', async () => {
    const f = fixture(); f.submit('Beach parking'); f.settle('css'); f.settle('js', 'load', { noModule: true }); await flush();
    assert.match(f.elements['deck-status'].textContent, /could not load/); assert.equal(f.elements.submit.textContent, 'Find');
  });
  await test('Stalled assets time out at the bounded timer and preserve a working retry', async () => {
    const f = fixture(); f.submit('Coastal gifts under $50'); assert.ok([...f.timers.values()].some(x => x.ms === 8000));
    f.timeout(); await flush(); assert.match(f.elements['deck-status'].textContent, /could not load/);
    f.submit('Coastal gifts under $50'); f.settle('js'); f.settle('css'); await flush(); assert.ok(f.links().includes('/gift-guide'));
  });
  await test('Late callbacks from a timed-out attempt cannot reopen or fail the new attempt', async () => {
    const f = fixture(); f.submit('Beach parking'); const oldCss = f.asset('css').onload, oldJs = f.asset('js').onerror;
    f.timeout(); await flush(); f.submit('my business'); oldCss(); oldJs(); await flush();
    assert.equal(f.elements['deck-answers'].hidden, true); assert.equal(f.elements['deck-ask'].getAttribute('aria-busy'), 'true');
    f.settle('js'); f.settle('css'); await flush(); assert.ok(f.links().includes('/business'));
  });
  await test('Preload failure is silent and explicit submission can retry', async () => {
    const f = fixture(); f.focus(); f.settle('js', 'error'); await flush(); assert.equal(f.elements['deck-status'].textContent, '');
    f.submit('Beach parking'); f.settle('css'); f.settle('js'); await flush(); assert.ok(f.links().includes('/wilmington-nc-parking'));
  });
  await test('Suggestion interaction uses the same deferred path and keeps its text', async () => {
    const f = fixture(); f.click('Weather and tides'); f.settle('js'); f.settle('css'); await flush();
    assert.equal(f.elements['deck-q'].value, 'Weather and tides'); assert.ok(f.links().includes('/wilmington-weather'));
  });
  await test('Once ready, further questions render synchronously without additional asset requests', async () => {
    const f = fixture(); f.submit('Beach parking'); f.settle('css'); f.settle('js'); await flush();
    const count = f.assets.length; f.submit('Ghost tours this weekend'); assert.ok(f.links().includes('/things-to-do/ghost-tours')); assert.equal(f.assets.length, count);
  });
  await test('Queries stay local even through loading, error and recovery', async () => {
    const f = fixture(); f.submit('a private question'); f.settle('css', 'error'); await flush(); f.submit('my business');
    f.settle('js'); f.settle('css'); await flush(); assert.deepEqual(f.requests, ['/events-data.json']);
    assert.ok(f.assets.every(x => (x.href || x.src) === '/home-discovery.css' || (x.href || x.src) === '/home-discovery.js'));
  });
  await test('Successful loading clears its timeout, so later timer events cannot invalidate results', async () => {
    const f = fixture(); f.submit('Beach parking'); f.settle('css'); f.settle('js'); await flush();
    assert.ok(![...f.timers.values()].some(x => x.ms === 8000)); f.timeout(); await flush(); assert.ok(f.links().includes('/wilmington-nc-parking'));
  });
  const failed = checks.filter(x => !x.pass);
  console.log(JSON.stringify({ suite: 'home-discovery-loader', method: 'actual loader and module in controlled DOM model; browser integration separate', passed: checks.length - failed.length, failed: failed.length, checks }, null, 2));
  process.exitCode = failed.length ? 1 : 0;
})();
