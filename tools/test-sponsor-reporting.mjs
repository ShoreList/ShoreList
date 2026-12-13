// Offline regression coverage for sponsor-slot.js. No network, real analytics,
// sponsor activation, or browser changes. Run: node --test tools/test-sponsor-reporting.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const source = readFileSync(new URL('../sponsor-slot.js', import.meta.url), 'utf8');

function element(tag, top = 1200) {
  return {
    tagName: tag.toUpperCase(), className: '', hidden: false, isConnected: true,
    children: [], attrs: {}, listeners: {},
    get firstChild() { return this.children[0] || null; },
    appendChild(child) {
      if (child.tagName === '#FRAGMENT') this.children.push(...child.children);
      else this.children.push(child);
      return child;
    },
    removeChild(child) { this.children.splice(this.children.indexOf(child), 1); },
    setAttribute(key, value) { this.attrs[key] = String(value); },
    getAttribute(key) { return this.attrs[key] ?? null; },
    getBoundingClientRect() { return { top, bottom: top + 200 }; },
    addEventListener(type, fn) { this.listeners[type] = fn; }
  };
}

async function fixture({ search = '', sponsor = {}, otherSponsors = [], hostname = 'shorelist.net', protocol = 'https:', slot = 'events', top = 1200, analytics = true, observation = true, visibility = 'visible' } = {}) {
  const events = [], observers = [], visibilityListeners = new Set();
  const box = element('aside', top);
  box.setAttribute('data-sl-slot', slot);
  box.appendChild(element('span'));
  box.children[0].textContent = 'Sponsored spot available';
  const head = element('head');
  const document = {
    head, documentElement: { clientHeight: 800 }, visibilityState: visibility,
    addEventListener: (type, fn) => { if (type === 'visibilitychange') visibilityListeners.add(fn); },
    removeEventListener: (type, fn) => { if (type === 'visibilitychange') visibilityListeners.delete(fn); },
    createElement: element,
    createDocumentFragment: () => element('#fragment'),
    getElementById: id => head.children.find(n => n.id === id),
    querySelectorAll: () => [box]
  };
  const window = { innerHeight: 800, addEventListener() {}, removeEventListener() {} };
  if (observation) window.IntersectionObserver = class {
    constructor(callback, options) {
      if (observation === 'throws') throw Error('observation unavailable');
      this.callback = callback; this.options = options; this.target = null; this.samples = 0;
      observers.push(this);
    }
    observe(target) { this.target = target; this.samples++; }
    unobserve(target) { if (this.target === target) this.target = null; }
    disconnect() { this.target = null; }
    takeRecords() { return []; }
    emit(ratio, { width = 200, height = 100, intersecting = ratio > 0 } = {}) {
      if (this.target) this.callback([{ target: this.target, isIntersecting: intersecting,
        intersectionRatio: ratio, boundingClientRect: { width, height } }]);
    }
  };
  if (analytics) window.gtag = (kind, name, payload) => events.push({ kind, name, payload });
  const location = { hostname, protocol, pathname: '/events', search };
  class FixedDate extends Date {
    constructor(...args) { super(...(args.length ? args : ['2026-12-09T17:00:00Z'])); }
    static now() { return Date.parse('2026-12-09T17:00:00Z'); }
  }
  const entry = {
    id: 'test-sponsor', name: 'Test sponsor', url: 'https://example.com/landing?existing=1',
    slots: ['events'], start: '2026-12-09', end: '2026-12-09', ...sponsor
  };
  const fetch = async () => ({ ok: true, json: async () => ({ sponsors: [...otherSponsors, entry] }) });
  new Function('document', 'window', 'location', 'fetch', 'Date', 'URL', source)(
    document, window, location, fetch, FixedDate, URL
  );
  // The loader uses a short promise chain; drain it without timers or network.
  for (let i = 0; i < 12; i++) await Promise.resolve();
  const link = box.children.find(n => n.tagName === 'A');
  function setVisibility(value) {
    document.visibilityState = value;
    for (const fn of [...visibilityListeners]) fn();
  }
  function redraw(nextSlot = slot) {
    const replacement = element('aside');
    replacement.setAttribute('data-sl-slot', nextSlot);
    window.slSponsorFill(replacement);
    return replacement;
  }
  return { box, link, events, observers, setVisibility, redraw, visibilityListeners };
}

test('active sponsor is labeled and outbound links preserve existing query plus attribution', async () => {
  const { box, link } = await fixture();
  assert.ok(link);
  assert.equal(box.getAttribute('aria-label'), 'Sponsored: Test sponsor');
  assert.ok(link.rel.split(' ').includes('sponsored'));
  const url = new URL(link.href);
  assert.equal(url.searchParams.get('existing'), '1');
  assert.equal(url.searchParams.get('utm_source'), 'shorelist.net');
  assert.equal(url.searchParams.get('utm_medium'), 'sponsored');
  assert.equal(url.searchParams.get('utm_campaign'), 'test-sponsor');
  assert.equal(url.searchParams.get('utm_content'), 'events');
});

test('expired, future, preview-only, wrong-slot and insecure entries do not render publicly', async () => {
  for (const opts of [
    { sponsor: { start: '2026-12-01', end: '2026-12-08' } },
    { sponsor: { start: '2026-12-10', end: '2026-12-12' } },
    { sponsor: { preview: true } }, { slot: 'other' },
    { sponsor: { url: 'http://example.com/landing' } }
  ]) {
    const { link, events, box } = await fixture(opts);
    assert.equal(link, undefined);
    assert.equal(events.length, 0);
    assert.equal(box.children[0].textContent, 'Sponsored spot available');
  }
});

test('authorized preview renders without a sponsor_view event', async () => {
  const { link, events } = await fixture({
    search: '?sl-sponsor-preview=test-sponsor', sponsor: { preview: true }
  });
  assert.ok(link);
  assert.equal(events.some(e => e.name === 'sponsor_view'), false);
});

test('normal sponsor click includes sponsor and slot identifiers', async () => {
  const { link, events } = await fixture();
  link.listeners.click();
  const clicks = events.filter(e => e.name === 'sponsor_click');
  assert.equal(clicks.length, 1);
  assert.equal(clicks[0].payload.sponsor, 'test-sponsor');
  assert.equal(clicks[0].payload.slot, 'events');
});

test('rendering and click handler remain usable without analytics', async () => {
  const { link } = await fixture({ analytics: false });
  assert.ok(link);
  assert.doesNotThrow(() => link.listeners.click());
});

// Regression checks: preview traffic and offscreen insertion must not count.
test('preview clicks must not enter advertiser reporting', async () => {
  const { link, events } = await fixture({
    search: '?sl-sponsor-preview=test-sponsor', sponsor: { preview: true }
  });
  link.listeners.click();
  assert.equal(events.filter(e => e.name === 'sponsor_click').length, 0);
  assert.equal(new URL(link.href).searchParams.has('utm_campaign'), false);
  assert.equal(new URL(link.href).searchParams.get('existing'), '1');
});

test('an offscreen insertion must not count as a viewed sponsor', async () => {
  const { link, events } = await fixture({ top: 1200 });
  assert.ok(link);
  assert.equal(events.filter(e => e.name === 'sponsor_view').length, 0);
});


test('a non-preview sponsor on a preview URL is excluded from reporting too', async () => {
  const { link, events, observers } = await fixture({ search: '?sl-sponsor-preview=test-sponsor' });
  assert.ok(link);
  link.listeners.click();
  assert.equal(events.length, 0);
  assert.equal(observers.length, 0);
  assert.equal(new URL(link.href).searchParams.has('utm_campaign'), false);
});

test('viewport signal is counted once at 50 percent, not below it or on zero-sized elements', async () => {
  const { events, observers, visibilityListeners } = await fixture();
  const observer = observers[0];
  assert.equal(observer.options.threshold, 0.5);
  observer.emit(0); observer.emit(0.49); observer.emit(1, { width: 0 });
  observer.emit(1, { intersecting: false });
  assert.equal(events.length, 0);
  observer.emit(0.5); observer.emit(1);
  assert.equal(events.length, 1);
  assert.equal(events[0].name, 'sponsor_view');
  assert.deepEqual(events[0].payload, { sponsor: 'test-sponsor', slot: 'events', view_definition: 'viewport_50_v1' });
  assert.equal(visibilityListeners.size, 0);
});

test('hidden tab is not a view; visible tab gets a fresh observation', async () => {
  const { events, observers, setVisibility } = await fixture({ visibility: 'hidden' });
  observers[0].emit(1);
  assert.equal(events.length, 0);
  setVisibility('visible');
  assert.equal(observers[0].samples, 2);
  observers[0].emit(1);
  assert.equal(events.length, 1);
});

test('redrawn sponsor in the same slot is not counted twice; another slot is distinct', async () => {
  const { events, observers, redraw } = await fixture({ sponsor: { slots: ['events', 'weekly'] } });
  observers[0].emit(1);
  redraw();
  assert.equal(observers.length, 1);
  redraw('weekly');
  observers[1].emit(1);
  assert.deepEqual(events.map(e => e.payload.slot), ['events', 'weekly']);
});

test('two instances observed before either is visible still count once', async () => {
  const { events, observers, redraw } = await fixture();
  redraw();
  observers[0].emit(1); observers[1].emit(1);
  assert.equal(events.length, 1);
});

test('a detached sponsor cannot generate a view', async () => {
  const { box, events, observers, visibilityListeners } = await fixture();
  box.isConnected = false;
  observers[0].emit(1);
  assert.equal(events.length, 0);
  assert.equal(visibilityListeners.size, 0);
});

test('unsupported or failing observation preserves rendering and clicks without inventing views', async () => {
  for (const observation of [false, 'throws']) {
    const { link, events, visibilityListeners } = await fixture({ observation });
    assert.ok(link);
    link.listeners.click();
    assert.deepEqual(events.map(e => e.name), ['sponsor_click']);
    assert.equal(visibilityListeners.size, 0);
  }
});

const otherLive = { id: 'other-live', name: 'Other live', url: 'https://example.org/event',
  slots: ['events'], start: '2026-12-09', end: '2026-12-09' };

test('requested house preview wins over an earlier active sponsor in the same slot', async () => {
  const {link, box, events, observers} = await fixture({
    search:'?sl-sponsor-preview=test-sponsor', otherSponsors:[otherLive], sponsor:{preview:true}
  });
  assert.equal(box.getAttribute('aria-label'), 'Sponsored: Test sponsor');
  assert.equal(new URL(link.href).searchParams.get('utm_campaign'), null);
  link.listeners.click?.();
  assert.equal(events.length,0);
  assert.equal(observers.length,0);
});

test('invalid, duplicate, missing and wrong-slot preview never falls back to active sponsor', async () => {
  for(const opts of [
    {search:'?sl-sponsor-preview=test-sponsor%21'},
    {search:'?sl-sponsor-preview=test-sponsor&sl-sponsor-preview=test-sponsor'},
    {search:'?sl-sponsor-preview='},
    {search:'?sl-sponsor-preview=unknown'},
    {search:'?sl-sponsor-preview=test-sponsor',sponsor:{slots:['weekly']}}
  ]) {
    const {link, events, observers}=await fixture({...opts,otherSponsors:[otherLive]});
    assert.equal(link,undefined);assert.equal(events.length,0);assert.equal(observers.length,0);
  }
});

test('non-production renders a fixture without production metrics or tracked links', async () => {
  for (const origin of [{hostname:'deploy-preview-555.example.net'},{protocol:'http:'}]) {
    const {link, events, observers}=await fixture(origin);
    assert.ok(link);assert.equal(new URL(link.href).searchParams.get('utm_campaign'),null);
    link.listeners.click?.();assert.equal(events.length,0);assert.equal(observers.length,0);
  }
});
