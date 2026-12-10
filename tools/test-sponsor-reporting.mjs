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

async function fixture({ search = '', sponsor = {}, slot = 'events', top = 1200, analytics = true } = {}) {
  const events = [];
  const box = element('aside', top);
  box.setAttribute('data-sl-slot', slot);
  box.appendChild(element('span'));
  box.children[0].textContent = 'Sponsored spot available';
  const head = element('head');
  const document = {
    head, documentElement: { clientHeight: 800 },
    createElement: element,
    createDocumentFragment: () => element('#fragment'),
    getElementById: id => head.children.find(n => n.id === id),
    querySelectorAll: () => [box]
  };
  const window = { innerHeight: 800, addEventListener() {}, removeEventListener() {} };
  if (analytics) window.gtag = (kind, name, payload) => events.push({ kind, name, payload });
  const location = { hostname: 'shorelist.net', pathname: '/events', search };
  class FixedDate extends Date {
    constructor(...args) { super(...(args.length ? args : ['2026-12-09T17:00:00Z'])); }
    static now() { return Date.parse('2026-12-09T17:00:00Z'); }
  }
  const entry = {
    id: 'test-sponsor', name: 'Test sponsor', url: 'https://example.com/landing?existing=1',
    slots: ['events'], start: '2026-12-09', end: '2026-12-09', ...sponsor
  };
  const fetch = async () => ({ ok: true, json: async () => ({ sponsors: [entry] }) });
  new Function('document', 'window', 'location', 'fetch', 'Date', 'URL', source)(
    document, window, location, fetch, FixedDate, URL
  );
  // The loader uses a short promise chain; drain it without timers or network.
  for (let i = 0; i < 12; i++) await Promise.resolve();
  const link = box.children.find(n => n.tagName === 'A');
  return { box, link, events };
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

// Known defects in the baseline. TODO status is intentional: these tests
// demonstrate the gaps without making an unrelated release fail. Remove TODO
// only when an independently reviewed runtime fix satisfies the assertions.
test('preview clicks must not enter advertiser reporting', { todo: 'baseline counts preview clicks' }, async () => {
  const { link, events } = await fixture({
    search: '?sl-sponsor-preview=test-sponsor', sponsor: { preview: true }
  });
  link.listeners.click();
  assert.equal(events.filter(e => e.name === 'sponsor_click').length, 0);
});

test('an offscreen insertion must not count as a viewed sponsor', { todo: 'baseline counts insertion as view' }, async () => {
  const { link, events } = await fixture({ top: 1200 });
  assert.ok(link);
  assert.equal(events.filter(e => e.name === 'sponsor_view').length, 0);
});
