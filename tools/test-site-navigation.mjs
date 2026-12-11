/** Behavioral navigation tests with a deliberately small DOM test double.
 * The companion Chromium test proves real CSS visibility, focus and layouts.
 * Run: node --test tools/test-site-navigation.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const headerSource = fs.readFileSync(path.join(root, 'site-header.js'), 'utf8');
const guideSource = fs.readFileSync(path.join(root, 'guide/guide.js'), 'utf8');
const homeSource = fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(/\/\* home-search:start \*\/([\s\S]*?)\/\* home-search:end \*\//)?.[1];
assert.ok(homeSource, 'homepage has an immediate search controller');

class Element {
  constructor(tag, doc) {
    this.tagName = tag.toUpperCase(); this.doc = doc; this.children = [];
    this.attributes = {}; this.listeners = {}; this.className = ''; this.hidden = false;
    this.classList = {
      contains: value => this.className.split(/\s+/).includes(value),
      add: (...values) => values.forEach(value => this.classList.toggle(value, true)),
      toggle: (value, force) => {
        const classes = new Set(this.className.split(/\s+/).filter(Boolean));
        const next = force === undefined ? !classes.has(value) : force;
        if (next) classes.add(value); else classes.delete(value);
        this.className = [...classes].join(' '); return next;
      }
    };
  }
  set id(value) { this.setAttribute('id', value); }
  get id() { return this.getAttribute('id'); }
  set innerHTML(value) { this.children.forEach(child => child.parentNode = null); this.children = []; this.html = value; }
  get innerHTML() { return this.html || ''; }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return this.attributes[name] ?? null; }
  removeAttribute(name) { delete this.attributes[name]; }
  appendChild(child) { child.parentNode = this; this.children.push(child); return child; }
  insertBefore(child, before) { child.parentNode?.removeChild(child); child.parentNode = this; this.children.splice(Math.max(0, this.children.indexOf(before)), 0, child); }
  removeChild(child) { this.children = this.children.filter(item => item !== child); child.parentNode = null; }
  contains(child) { return child === this || this.children.some(item => item.contains(child)); }
  getBoundingClientRect() { return { width: 1440 }; }
  addEventListener(name, fn) { (this.listeners[name] ||= []).push(fn); }
  removeEventListener(name, fn) { this.listeners[name] = (this.listeners[name] || []).filter(item => item !== fn); }
  emit(name, extra = {}) { const event = { target: this, preventDefault() {}, ...extra }; (this.listeners[name] || []).forEach(fn => fn(event)); }
  focus() { this.doc.activeElement = this; }
  matches(selector) {
    return selector.split(',').some(part => {
      const match = part.trim().match(/^([\w-]+)?(?:\.([\w-]+))?(?:\[([\w-]+)(?:="([^"]*)")?\])?$/);
      if (!match) return false;
      const [, tag, cls, attr, value] = match;
      return (!tag || this.tagName.toLowerCase() === tag) && (!cls || this.classList.contains(cls)) && (!attr || this.getAttribute(attr) !== null && (value === undefined || this.getAttribute(attr) === value));
    });
  }
  closest(selector) { return this.matches(selector) ? this : this.parentNode?.closest(selector) || null; }
  querySelectorAll(selector) { return this.children.flatMap(child => [...(child.matches(selector) ? [child] : []), ...child.querySelectorAll(selector)]); }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
}

function fixture(route = '/business', width = 1440) {
  const doc = { readyState: 'complete', listeners: {}, activeElement: null };
  doc.documentElement = new Element('html', doc); doc.documentElement.clientWidth = width;
  doc.head = doc.documentElement.appendChild(new Element('head', doc));
  doc.body = doc.documentElement.appendChild(new Element('body', doc));
  doc.createElement = tag => new Element(tag, doc);
  doc.querySelectorAll = selector => doc.documentElement.querySelectorAll(selector);
  doc.querySelector = selector => doc.documentElement.querySelector(selector);
  doc.getElementById = id => doc.querySelectorAll('[id]').find(el => el.id === id) || null;
  doc.addEventListener = (name, fn) => { (doc.listeners[name] ||= []).push(fn); };
  doc.emit = (name, extra = {}) => (doc.listeners[name] || []).forEach(fn => fn({ target: doc.body, preventDefault() {}, ...extra }));
  const media = [];
  const win = { matchMedia: query => {
    const item = { matches: width <= Number(query.match(/\d+/)[0]), listeners: [], addEventListener(name, fn) { this.listeners.push(fn); } };
    media.push(item); return item;
  } };
  const context = vm.createContext({ document: doc, window: win, location: { pathname: route, href: 'https://shorelist.net' + route, origin: 'https://shorelist.net' }, URL, Promise, setTimeout, clearTimeout });
  return { doc, win, media, context, run: source => vm.runInContext(source, context), el: (tag, attrs = {}) => {
    const el = doc.createElement(tag); for (const [name, value] of Object.entries(attrs)) { if (name === 'class') el.className = value; else el.setAttribute(name, value); } return el;
  } };
}

test('shared header gives business and visitor routes the appropriate task', () => {
  const cases = [
    ['/business', 'For business', 'page', true], ['/business.html', 'For business', 'page', true],
    ['/business-brief.html', 'For business', 'location', true], ['/advertise', 'For business', 'location', true],
    ['/wilmington-nc-web-design', 'For business', 'location', true], ['/wilmington-nc-logo-design', 'For business', 'location', true],
    ['/studio-showroom', 'For business', 'location', true], ['/things-to-do/ghost-tours', 'Explore', 'location', false],
    ['/shore-picks-2026/wrightsville-beach-restaurants', 'Eat & drink', 'location', false],
    ['/events', 'Events', 'page', false], ['/events/this-weekend/', 'Events', 'location', false],
    ['/gift-guide', 'Shop', 'location', false]
  ];
  for (const [route, label, current, business] of cases) {
    const f = fixture(route); f.doc.body.appendChild(f.el('nav', { 'aria-label': 'Primary' })); f.run(headerSource);
    const links = f.doc.getElementById('sl-primary-links').children;
    assert.deepEqual(links.slice(0, 5).map(el => el.textContent), ['Explore', 'Eat & drink', 'Events', 'Shop', 'For business'], route);
    assert.equal(links.filter(el => el.getAttribute('aria-current')).length, 1, route);
    assert.equal(links.find(el => el.textContent === label).getAttribute('aria-current'), current, route);
    assert.equal(links[5].getAttribute('href'), business ? '/business-brief' : '/things-to-do', route);
    assert.equal(links[5].textContent, business ? 'Plan a project' : 'Explore experiences', route);
  }
});

test('homepage, commerce and guide navigation nodes retain identity and content', () => {
  for (const route of ['/', '/index.html', '/shop', '/shop/wrightsville-beach', '/dashboard', '/success', '/offline', '/404']) {
    const f = fixture(route); const nav = f.doc.body.appendChild(f.el('nav')); const original = nav.appendChild(f.el('button'));
    original.textContent = 'Existing control'; f.run(headerSource);
    assert.equal(nav.children[0], original, route); assert.equal(f.doc.querySelector('style'), null, route);
  }
  const f = fixture('/guide'); const shell = f.doc.body.appendChild(f.el('header', { class: 'gnav' })); const nav = shell.appendChild(f.el('nav', { class: 'gnav-links' }));
  const original = nav.appendChild(f.el('a')); f.run(headerSource); assert.equal(nav.children[0], original);
});

test('footer-only pages are not turned into a primary header; repeated startup is idempotent', () => {
  const f = fixture('/privacy'); const footer = f.doc.body.appendChild(f.el('footer')); const nav = footer.appendChild(f.el('nav')); f.run(headerSource);
  assert.equal(nav.children.length, 0); assert.equal(f.doc.querySelector('style'), null);
  const primary = f.doc.body.appendChild(f.el('nav')); f.run(headerSource); const logo = primary.children[0]; f.run(headerSource);
  assert.equal(primary.children[0], logo); assert.equal(f.doc.querySelectorAll('style').length, 1);
});

test('mobile menu updates hidden state and labels, then restores focus with Escape', () => {
  const f = fixture('/business', 390); const nav = f.doc.body.appendChild(f.el('nav')); f.run(headerSource);
  const links = f.doc.getElementById('sl-primary-links'); const toggle = nav.querySelector('button.sl-burger');
  assert.equal(links.hidden, true); toggle.emit('click');
  assert.equal(links.hidden, false); assert.equal(toggle.getAttribute('aria-expanded'), 'true'); assert.equal(toggle.getAttribute('aria-label'), 'Close menu');
  links.children[0].focus(); f.doc.emit('keydown', { key: 'Escape' });
  assert.equal(links.hidden, true); assert.equal(toggle.getAttribute('aria-label'), 'Open menu'); assert.equal(f.doc.activeElement, toggle);
  toggle.emit('click'); links.children[0].focus(); f.doc.emit('click');
  assert.equal(links.hidden, true); assert.equal(f.doc.activeElement, toggle);
  f.media[0].matches = false; f.media[0].listeners[0](); assert.equal(links.hidden, false);
});

test('Search uses the existing public palette with a restorable trigger', () => {
  const f = fixture('/events', 390); const nav = f.doc.body.appendChild(f.el('nav')); const calls = [];
  f.win.ShorePlus = { open: source => calls.push(source) }; f.run(headerSource);
  const button = nav.querySelector('button.sl-search'); button.emit('click');
  assert.deepEqual(calls, ['header']); assert.equal(f.doc.activeElement, button);
  assert.equal(button.getAttribute('aria-haspopup'), 'dialog'); assert.equal(nav.querySelector('.sl-search-help').hidden, true);
});

test('failed search script exposes a guide fallback and a later click retries successfully', async () => {
  const f = fixture('/business', 390); const nav = f.doc.body.appendChild(f.el('nav')); const opened = [];
  f.run(headerSource); const search = nav.querySelector('.sl-search'); search.emit('click');
  const first = f.doc.querySelector('script'); first.emit('error');
  await new Promise(resolve => setImmediate(resolve));
  const help = nav.querySelector('.sl-search-help');
  assert.equal(help.hidden, false); assert.equal(help.querySelector('a').hidden, false);
  assert.equal(help.querySelector('a').getAttribute('href'), '/guide'); assert.equal(search.getAttribute('aria-busy'), null);
  search.emit('click'); const retry = f.doc.querySelector('script'); assert.notEqual(retry, first);
  f.win.ShoreFront = {}; retry.emit('load'); await new Promise(resolve => setImmediate(resolve));
  const palette = f.doc.querySelectorAll('script').find(script => script.src === '/shore-plus.js');
  f.win.ShorePlus = { open: source => opened.push(source) }; palette.emit('load'); await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(opened, ['header']); assert.equal(help.hidden, true); assert.equal(f.doc.activeElement, search);
});

test('repeated loading clicks deduplicate and Escape cancels a later palette open', async () => {
  const f = fixture('/business', 390); const nav = f.doc.body.appendChild(f.el('nav')); const opened = [];
  f.run(headerSource); const search = nav.querySelector('.sl-search'); search.emit('click'); search.emit('click');
  assert.equal(f.doc.querySelectorAll('script').length, 1); assert.equal(search.getAttribute('aria-busy'), 'true');
  f.doc.emit('keydown', { key: 'Escape' }); assert.equal(f.doc.activeElement, search); assert.equal(search.getAttribute('aria-busy'), null);
  f.win.ShoreFront = {}; f.doc.querySelector('script').emit('load'); await new Promise(resolve => setImmediate(resolve));
  f.win.ShorePlus = { open: source => opened.push(source) };
  f.doc.querySelectorAll('script').find(script => script.src === '/shore-plus.js').emit('load'); await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(opened, []); assert.equal(nav.querySelector('.sl-search-help').hidden, true);
});

test('one retry replaces both search files when idle boot requested and failed them together', async () => {
  const f = fixture('/business', 390); const nav = f.doc.body.appendChild(f.el('nav')); f.run(headerSource);
  const oldFront = f.doc.head.appendChild(f.el('script', { 'data-sl-src': '/front-door.js' })); oldFront.src = '/front-door.js';
  const oldPalette = f.doc.head.appendChild(f.el('script', { 'data-sl-src': '/shore-plus.js' })); oldPalette.src = '/shore-plus.js';
  const trigger = nav.querySelector('.sl-search'); trigger.emit('click');
  for (const script of [oldFront, oldPalette]) { f.doc.emit('error', { target: script }); script.emit('error'); }
  await new Promise(resolve => setImmediate(resolve)); trigger.emit('click');
  const newFront = f.doc.querySelectorAll('script').find(script => script.src === '/front-door.js'); assert.notEqual(newFront, oldFront);
  f.win.ShoreFront = {}; newFront.emit('load'); await new Promise(resolve => setImmediate(resolve));
  const newPalette = f.doc.querySelectorAll('script').find(script => script.src === '/shore-plus.js'); assert.notEqual(newPalette, oldPalette);
  const opened = []; f.win.ShorePlus = { open: source => opened.push(source) }; newPalette.emit('load'); await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(opened, ['header']);
});

function guideFixture(withGrid = false) {
  const f = fixture('/guide', 390); const shell = f.doc.body.appendChild(f.el('header'));
  shell.appendChild(f.el('a', { class: 'gnav-logo', href: '/' }));
  const menu = shell.appendChild(f.el('details', { id: 'gnav-menu' })); menu.open = false;
  const toggle = menu.appendChild(f.el('summary', { id: 'gnav-toggle' }));
  const links = menu.appendChild(f.el('nav', { id: 'gnav-links' })); links.appendChild(f.el('a', { href: '/guide' }));
  const desktop = shell.appendChild(f.el('nav', { id: 'gnav-desktop' })); desktop.appendChild(f.el('a', { href: '/guide' }));
  if (withGrid) {
    const grid = f.doc.body.appendChild(f.el('ul', { id: 'guide-grid' }));
    for (const attrs of [
      { 'data-cats': 'Boat tours', 'data-area': 'Downtown Wilmington', 'data-find': 'River cruise boats' },
      { 'data-cats': 'Restaurant', 'data-area': 'Wrightsville Beach', 'data-find': 'Beach cafe' },
      { 'data-cats': 'Boat tours', 'data-area': 'Wrightsville Beach', 'data-find': 'Island boats' }
    ]) grid.appendChild(f.el('li', { 'data-guide-card': '', ...attrs }));
    f.doc.body.appendChild(f.el('input', { id: 'guide-search' })); f.doc.body.appendChild(f.el('p', { id: 'guide-count' })); f.doc.body.appendChild(f.el('p', { id: 'guide-none' }));
    for (const [kind, values] of [['cat', ['all', 'Boat tours', 'Restaurant']], ['area', ['all', 'Downtown Wilmington', 'Wrightsville Beach']]]) {
      for (const value of values) f.doc.body.appendChild(f.el('button', { 'data-filter': kind, 'data-value': value }));
    }
  }
  f.run(guideSource); return { ...f, menu, toggle, links, desktop };
}

test('guide hub without a grid adds Escape to the native menu without replacing its semantics', () => {
  const f = guideFixture(); f.menu.open = true;
  f.links.children[0].focus(); f.doc.emit('keydown', { key: 'Escape' });
  assert.equal(f.menu.open, false); assert.equal(f.doc.activeElement, f.toggle);
  assert.equal(f.toggle.getAttribute('aria-expanded'), null);
  f.menu.open = true; f.links.children[0].focus(); f.media[0].matches = false; f.media[0].listeners[0]();
  assert.equal(f.doc.activeElement, f.desktop.children[0]); assert.equal(f.menu.open, false);
  f.media[0].matches = true; f.media[0].listeners[0](); assert.equal(f.doc.activeElement, f.toggle);
});

test('guide category, area and text filters combine; count, hidden cards and reset agree', () => {
  const f = guideFixture(true); const doc = f.doc; const cards = doc.getElementById('guide-grid').children;
  const button = (kind, value) => doc.querySelectorAll('[data-filter]').find(el => el.getAttribute('data-filter') === kind && el.getAttribute('data-value') === value);
  const shown = () => cards.filter(card => !card.hidden).length;
  button('cat', 'Boat tours').emit('click'); assert.equal(shown(), 2); assert.equal(doc.getElementById('guide-count').textContent, '2 listings');
  button('area', 'Wrightsville Beach').emit('click'); assert.equal(shown(), 1); assert.equal(doc.getElementById('guide-count').textContent, '1 listing');
  const search = doc.getElementById('guide-search'); search.focus(); search.value = 'plumber'; search.emit('input');
  assert.equal(shown(), 0); assert.equal(doc.getElementById('guide-none').hidden, false); assert.equal(doc.activeElement, search);
  search.value = ''; search.emit('input'); button('cat', 'all').emit('click'); button('area', 'all').emit('click');
  assert.equal(shown(), 3); assert.equal(doc.getElementById('guide-count').textContent, '3 listings'); assert.equal(doc.getElementById('guide-none').hidden, true);
  assert.equal(button('area', 'Wrightsville Beach').getAttribute('aria-pressed'), 'false');
});

function homeFixture() {
  const f = fixture('/', 390);
  const form = f.doc.body.appendChild(f.el('form', { id: 'home-search-form', action: '/guide' }));
  const input = form.appendChild(f.el('input', { id: 'home-search-query', type: 'search' })); input.value = '';
  const trigger = form.appendChild(f.el('button', { type: 'submit', class: 'home-search-submit' }));
  const menuButton = f.doc.body.appendChild(f.el('button', { id: 'nav-mob' }));
  const menuSearch = f.doc.body.appendChild(f.el('button', { class: 'mob-search' }));
  for (const id of ['hero-search-help', 'menu-search-help']) {
    const help = f.doc.body.appendChild(f.el('div', { id, class: 'home-search-help' })); help.hidden = true;
    help.appendChild(f.el('p')); const fallback = help.appendChild(f.el('a', { href: '/guide' })); fallback.hidden = true;
  }
  const query = f.doc.querySelector;
  f.doc.querySelector = selector => selector === '#mob-drawer .mob-search' ? menuSearch : query(selector);
  const closes = []; f.context.closeNav = () => closes.push('close'); f.run(homeSource);
  return { ...f, form, input, trigger, menuButton, menuSearch, closes };
}

test('first homepage search activation loads ShoreFront before ShorePlus without changing route', async () => {
  const f = homeFixture(); const opened = []; f.input.value = 'dinner downtown'; f.form.emit('submit');
  assert.equal(f.trigger.getAttribute('aria-busy'), 'true'); assert.equal(f.doc.querySelectorAll('script').length, 1);
  assert.equal(f.doc.querySelector('script').src, '/front-door.js');
  f.win.ShoreFront = {}; f.doc.querySelector('script').emit('load'); await new Promise(resolve => setImmediate(resolve));
  const palette = f.doc.querySelectorAll('script').find(script => script.src === '/shore-plus.js'); assert.ok(palette);
  f.win.ShorePlus = { open: (source, query) => opened.push({ source, query }) }; palette.emit('load'); await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(opened, [{ source: 'home-search', query: 'dinner downtown' }]); assert.equal(f.context.location.href, 'https://shorelist.net/'); assert.equal(f.doc.activeElement, f.input);
  assert.equal(f.doc.getElementById('hero-search-help').hidden, true); assert.equal(f.input.value, 'dinner downtown');
});

test('homepage menu search failure retains useful links and a retry restores the menu trigger', async () => {
  const f = homeFixture(); const opened = []; f.context.menuSearch(); f.doc.querySelector('script').emit('error');
  await new Promise(resolve => setImmediate(resolve));
  const help = f.doc.getElementById('menu-search-help'); assert.equal(help.hidden, false); assert.equal(help.querySelector('a').hidden, false);
  assert.equal(help.querySelector('a').getAttribute('href'), '/guide'); assert.equal(f.context.location.href, 'https://shorelist.net/'); assert.equal(f.closes.length, 0);
  f.context.menuSearch(); f.win.ShoreFront = {}; f.doc.querySelector('script').emit('load'); await new Promise(resolve => setImmediate(resolve));
  f.win.ShorePlus = { open: source => opened.push(source) };
  f.doc.querySelectorAll('script').find(script => script.src === '/shore-plus.js').emit('load'); await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(opened, ['menu']); assert.equal(f.closes.length, 1); assert.equal(f.doc.activeElement, f.menuButton);
});

test('Escape cancels a pending homepage search and a late script cannot open it', async () => {
  const f = homeFixture(); const opened = []; f.input.value = 'dinner downtown'; f.form.emit('submit'); f.form.emit('submit');
  assert.equal(f.doc.querySelectorAll('script').length, 1); f.doc.emit('keydown', { key: 'Escape' });
  f.win.ShoreFront = {}; f.doc.querySelector('script').emit('load'); await new Promise(resolve => setImmediate(resolve));
  f.win.ShorePlus = { open: source => opened.push(source) };
  f.doc.querySelectorAll('script').find(script => script.src === '/shore-plus.js').emit('load'); await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(opened, []); assert.equal(f.doc.activeElement, f.input); assert.equal(f.trigger.getAttribute('aria-busy'), null); assert.equal(f.input.value, 'dinner downtown');
});

test('homepage natural-language query survives a failed load and is submitted on retry', async () => {
  const f = homeFixture(); const opened = []; f.input.value = 'website for my business'; f.form.emit('submit');
  f.doc.querySelector('script').emit('error'); await new Promise(resolve => setImmediate(resolve));
  assert.equal(f.input.value, 'website for my business'); assert.equal(f.doc.getElementById('hero-search-help').hidden, false);
  assert.equal(f.context.location.href, 'https://shorelist.net/');
  f.win.ShoreFront = {}; f.win.ShorePlus = { open: (source, query) => opened.push({ source, query }) }; f.form.emit('submit');
  assert.deepEqual(opened, [{ source: 'home-search', query: 'website for my business' }]); assert.equal(f.doc.activeElement, f.input);
});

test('editing a pending homepage phrase cancels the old request without losing the new text', async () => {
  const f = homeFixture(); const opened = []; f.input.value = 'dinner downtown'; f.form.emit('submit');
  f.input.value = 'website for my business'; f.input.emit('input');
  assert.equal(f.trigger.getAttribute('aria-busy'), null);
  f.win.ShoreFront = {}; f.doc.querySelector('script').emit('load'); await new Promise(resolve => setImmediate(resolve));
  f.win.ShorePlus = { open: (source, query) => opened.push({ source, query }) };
  f.doc.querySelectorAll('script').find(script => script.src === '/shore-plus.js').emit('load'); await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(opened, []); assert.equal(f.input.value, 'website for my business');
  f.form.emit('submit'); assert.deepEqual(opened, [{ source: 'home-search', query: 'website for my business' }]);
});

test('homepage section measurement emits one same-origin pathname event without query or text', () => {
  const f = fixture('/'); const directory = f.doc.body.appendChild(f.el('section', { id: 'home-directory' }));
  const section = directory.appendChild(f.el('article', { 'data-home-section': 'for-business' }));
  const link = section.appendChild(f.el('a', { href: '/business?private=fixture-only#scope' })); const child = link.appendChild(f.el('span'));
  const events = []; f.win.gtag = (...args) => events.push(JSON.parse(JSON.stringify(args)));
  const source = fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(/\/\* home-section-tracking:start \*\/([\s\S]*?)\/\* home-section-tracking:end \*\//)?.[1];
  assert.ok(source); f.run(source); f.doc.emit('click', { target: child });
  assert.deepEqual(events, [['event', 'home_section_select', { section_id: 'for-business', destination_path: '/business' }]]);
  link.setAttribute('href', 'https://example.invalid/business?private=fixture-only'); f.doc.emit('click', { target: link }); assert.equal(events.length, 1);
});
