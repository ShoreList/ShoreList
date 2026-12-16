/* Tests the header Search loader on product pages (built by tools/build-product-pages.mjs).
   Run: node tools/test-product-search-loader.cjs */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const root = path.join(__dirname, '..');
const dir = path.join(root, 'shop', 'products');
const pages = fs.readdirSync(dir).filter((f) => f.endsWith('.html'));
const MARK = "var b=document.querySelector('.shop-mini .sl-srch')";
function loaderOf(html) {
  const at = html.indexOf(MARK);
  if (at < 0) return null;
  const s = html.lastIndexOf('<script>', at), e = html.indexOf('</script>', at);
  return html.slice(s + 8, e);
}
const src = loaderOf(fs.readFileSync(path.join(dir, pages[0]), 'utf8'));

let pass = 0, fail = 0;
function test(name, fn) { try { fn(); pass++; console.log('ok  ' + name); } catch (e) { fail++; console.log('FAIL ' + name + '\n  ' + e.message); } }

function el(tag) {
  return { tag, attrs: {}, listeners: {}, style: {}, textContent: '', parentNode: null,
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    removeAttribute(k) { delete this.attrs[k]; },
    addEventListener(ev, fn) { const l = (this.listeners[ev] = this.listeners[ev] || []); if (!l.includes(fn)) l.push(fn); },
    removeEventListener(ev, fn) { const l = this.listeners[ev] || []; const i = l.indexOf(fn); if (i > -1) l.splice(i, 1); },
    contains(n) { return n === this; } };
}
function harness() {
  const timers = new Map(); let seq = 0;
  const add = (fn, kind) => { const id = ++seq; timers.set(id, { fn, kind }); return id; };
  const clear = (id) => { timers.delete(id); };
  const made = [], listeners = [], found = {}, opened = [], winL = {};
  const right = el('div'); right.children = [];
  right.insertBefore = (n, ref) => { n.parentNode = right; const i = right.children.indexOf(ref); right.children.splice(i < 0 ? right.children.length : i, 0, n); };
  const btn = el('button'); btn.parentNode = right; right.children.push(btn);
  const body = el('body'); body.appendChild = (n) => { n.parentNode = body; };
  const doc = {
    body, documentElement: el('html'), activeElement: null,
    querySelector: (sel) => (sel === '.shop-mini .sl-srch' ? btn : (sel in found ? found[sel] : null)),
    createElement: (t) => { const n = el(t); made.push(n); return n; },
    addEventListener: (ev, fn, cap) => listeners.push({ ev, fn, cap }),
    removeEventListener: (ev, fn, cap) => { const i = listeners.findIndex((l) => l.ev === ev && l.fn === fn && l.cap === cap); if (i > -1) listeners.splice(i, 1); },
  };
  const win = { location: { href: '' }, addEventListener: (ev, fn) => { (winL[ev] = winL[ev] || []).push(fn); } };
  const ctx = { window: win, document: doc, location: win.location, setInterval: (fn) => add(fn, 'interval'), clearInterval: clear, setTimeout: (fn) => add(fn, 'timeout'), clearTimeout: clear };
  vm.runInNewContext(src, ctx);
  const live = right.children.find((n) => n.attrs.role === 'status');
  return { win, doc, btn, live, right, made, listeners, found, opened, timers, winL,
    tap: () => (btn.listeners.click || []).forEach((fn) => fn({})),
    scripts: () => made.filter((n) => n.tag === 'script').map((n) => n.attrs['data-sl-src']),
    tick: (kind) => [...timers.values()].filter((t) => t.kind === kind).forEach((t) => t.fn()),
    fire: (ev, e) => listeners.filter((l) => l.ev === ev).slice().forEach((l) => l.fn({ type: ev, ...e })),
    ready: () => { win.ShorePlus = { open: (s) => opened.push(s) }; } };
}

test('every product page carries the same Search loader', () => {
  assert.ok(src, 'loader found');
  for (const f of pages) assert.strictEqual(loaderOf(fs.readFileSync(path.join(dir, f), 'utf8')), src, f);
});
test('first tap before the module loads opens Search once, with a polite status line', () => {
  const h = harness();
  assert.ok(h.live, 'status line sits next to the button');
  assert.strictEqual(h.right.children[1], h.live);
  assert.strictEqual(h.live.attrs['aria-live'], 'polite');
  h.tap();
  assert.strictEqual(h.btn.attrs['aria-busy'], 'true');
  assert.strictEqual(h.live.textContent, 'Loading search');
  assert.deepStrictEqual(h.scripts(), ['/front-door.js', '/shore-plus.js']);
  assert.strictEqual(h.listeners.length, 3, 'focusin, keydown and click are watched');
  assert.ok(h.listeners.every((l) => l.cap === true), 'watched in the capture phase, so a page handler cannot hide them');
  h.tap();
  assert.deepStrictEqual(h.scripts(), ['/front-door.js', '/shore-plus.js'], 'second tap asks for nothing more');
  const icon = { tag: 'svg' }; h.btn.contains = (n) => n === icon || n === h.btn;
  h.fire('click', { target: icon }); h.fire('focusin', { target: h.btn }); h.fire('keydown', { key: 'Enter', target: h.btn });
  h.ready(); h.tick('interval'); h.tick('interval');
  assert.deepStrictEqual(h.opened, ['shop']);
  assert.strictEqual(h.btn.getAttribute('aria-busy'), null);
  assert.strictEqual(h.live.textContent, '');
  assert.strictEqual(h.timers.size, 0, 'no timers left');
  assert.strictEqual(h.listeners.length, 0, 'no listeners left');
  assert.strictEqual(h.win.location.href, '');
  h.tap();
  assert.deepStrictEqual(h.opened, ['shop', 'shop'], 'later taps open at once');
});
test('a loading Search is dropped when the shopper moves on', () => {
  for (const move of ['dialog', 'focus', 'escape', 'tap']) {
    const h = harness();
    h.tap();
    if (move === 'dialog') h.found['dialog[open]'] = { tag: 'dialog' };
    if (move === 'focus') { const o = { tag: 'input' }; h.doc.activeElement = o; h.fire('focusin', { target: o }); }
    if (move === 'escape') h.fire('keydown', { key: 'Escape', target: h.btn });
    if (move === 'tap') h.fire('click', { target: { tag: 'button' } });
    h.ready(); h.tick('interval'); h.tick('timeout');
    assert.deepStrictEqual(h.opened, [], move + ': does not open over them');
    assert.strictEqual(h.win.location.href, '', move + ': not sent away');
    assert.strictEqual(h.btn.getAttribute('aria-busy'), null, move + ': busy clears');
  }
  const late = harness();
  late.tap();
  late.found['dialog[open]'] = { tag: 'dialog' };
  late.tick('timeout');
  assert.strictEqual(late.win.location.href, '', 'no redirect under a dialog that opened later');
});
test('load error falls back to the shop and the next tap retries fresh', () => {
  const h = harness();
  h.tap();
  const sp = h.made.find((n) => n.attrs['data-sl-src'] === '/shore-plus.js');
  sp.parentNode = { removeChild(n) { n.parentNode = null; } };
  (sp.listeners.error || []).forEach((fn) => fn({}));
  assert.strictEqual(h.win.location.href, '/shop');
  assert.strictEqual(sp.attrs['data-sl-failed'], '1');
  assert.strictEqual(h.timers.size, 0);
  h.win.location.href = '';
  h.found['script[data-sl-src="/shore-plus.js"],script[src="/shore-plus.js"]'] = sp;
  h.win.ShoreFront = {};
  h.tap();
  assert.strictEqual(h.scripts().filter((s) => s === '/shore-plus.js').length, 2, 'a fresh copy is added');
  assert.strictEqual(sp.parentNode, null, 'the failed copy is removed');
  assert.ok(!(sp.listeners.error || []).length || !sp.listeners.error.some((fn) => fn.name === 'fail'), 'the old copy cannot end the new wait');
});
test('a module that never arrives: timeout marks the tag failed, then falls back', () => {
  const h = harness();
  const dead = el('script'); dead.parentNode = { removeChild(n) { n.parentNode = null; } };
  h.found['script[data-sl-src="/shore-plus.js"],script[src="/shore-plus.js"]'] = dead;
  h.win.ShoreFront = {};
  h.tap();
  assert.deepStrictEqual(h.scripts(), [], 'reuses the existing tag');
  h.tick('timeout');
  assert.strictEqual(dead.attrs['data-sl-failed'], '1');
  assert.strictEqual(h.win.location.href, '/shop');
  h.win.location.href = '';
  h.tap();
  assert.deepStrictEqual(h.scripts(), ['/shore-plus.js'], 'next tap retries fresh');
});
test('a failed front-door.js does not stop Search when shore-plus.js loads', () => {
  const h = harness();
  h.tap();
  const fd = h.made.find((n) => n.attrs['data-sl-src'] === '/front-door.js');
  (fd.listeners.error || []).forEach((fn) => fn({}));
  assert.strictEqual(fd.attrs['data-sl-failed'], '1', 'the failed helper is marked for a retry');
  assert.strictEqual(h.win.location.href, '', 'no fallback just for the helper');
  h.ready(); h.tick('interval');
  assert.deepStrictEqual(h.opened, ['shop']);
});
test('back from bfcache clears a pending Search', () => {
  const h = harness();
  h.tap();
  h.winL.pageshow.forEach((fn) => fn({ persisted: true }));
  assert.strictEqual(h.timers.size, 0);
  assert.strictEqual(h.listeners.length, 0);
  assert.strictEqual(h.btn.getAttribute('aria-busy'), null);
});
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
