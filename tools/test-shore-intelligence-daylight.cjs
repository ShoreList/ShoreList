'use strict';

const assert = require('node:assert/strict');
const { setImmediate: tick } = require('node:timers/promises');
const { test } = require('node:test');
const { decode, expiry, mount, readResponse } = require('../shore-intelligence-daylight.js');

const now = Date.parse('2026-12-13T17:04:00Z');
const beach = 'wrightsville-beach';
const localPath = '/.netlify/functions/app-today?market=wilmington-nc&town=';
function payload(town = beach) {
  return {
    schema: 1, date: '2026-12-13', generatedAt: '2026-12-13T17:00:00Z',
    market: { id: 'wilmington-nc', timeZone: 'America/New_York' },
    sun: { town, sunrise: '2026-12-13T12:08:00Z', sunset: '2026-12-13T22:03:00Z' }
  };
}
function response(data = payload(), opts = {}) {
  return {
    ok: opts.ok ?? true,
    headers: { get: key => key === 'content-type' ? opts.type ?? 'application/json; charset=utf-8' : opts.size ?? null },
    text: () => Promise.resolve(opts.text ?? JSON.stringify(data))
  };
}

test('validates a versioned daylight result against exact market, town, calendar date and UTC times', () => {
  assert.deepEqual(decode(payload(), beach, now), {
    town: beach, date: '2026-12-13', generated: Date.parse('2026-12-13T17:00:00Z'),
    sunrise: Date.parse('2026-12-13T12:08:00Z'), sunset: Date.parse('2026-12-13T22:03:00Z')
  });
  assert.equal(decode(payload('kure-beach'), 'kure-beach', now).town, 'kure-beach');
  assert.equal(decode(payload('carolina-beach'), 'carolina-beach', now).town, 'carolina-beach');
});
test('rejects stale cache and calendar rollover, future values, malformed UTC dates and wrong service/location', () => {
  const cases = [
    [payload(), beach, '2026-12-13T17:15:00Z', 'stale'],
    [{ ...payload(), generatedAt: '2026-12-14T04:59:59Z' }, beach, '2026-12-14T05:00:00Z', 'stale'],
    [{ ...payload(), generatedAt: '2026-12-13T17:06:01Z' }, beach, '2026-12-13T17:04:00Z', 'invalid'],
    [{ ...payload(), generatedAt: '2026-12-13T24:00:00Z' }, beach, '2026-12-13T17:04:00Z', 'invalid'],
    [{ ...payload(), schema: '1' }, beach, '2026-12-13T17:04:00Z', 'invalid'],
    [{ ...payload(), market: { id: 'elsewhere', timeZone: 'America/New_York' } }, beach, '2026-12-13T17:04:00Z', 'invalid'],
    [{ ...payload(), market: { id: 'wilmington-nc', timeZone: 'UTC' } }, beach, '2026-12-13T17:04:00Z', 'invalid'],
    [{ ...payload(), sun: { ...payload().sun, sunset: '2026-12-13T08:00:00Z' } }, beach, '2026-12-13T17:04:00Z', 'invalid'],
    [{ ...payload(), sun: null }, beach, '2026-12-13T17:04:00Z', 'invalid'],
    [payload(), 'carolina-beach', '2026-12-13T17:04:00Z', 'invalid'],
    [payload(), '__proto__', '2026-12-13T17:04:00Z', 'invalid']
  ];
  for (const [p, town, date, code] of cases) assert.throws(() => decode(p, town, Date.parse(date)), { code });
});
test('result expires at fifteen minutes or local midnight, whichever comes first', () => {
  const data = decode(payload(), beach, now);
  assert.equal(expiry(data, now), Date.parse('2026-12-13T17:15:00Z'));
  const near = Date.parse('2026-12-14T04:57:00Z');
  const late = decode({ ...payload(), generatedAt: '2026-12-14T04:55:00Z' }, beach, near);
  const end = Date.parse('2026-12-14T05:00:00Z');
  assert.ok(expiry(late, near) >= end && expiry(late, near) < end + 1000);
});
test('does not consume HTML, HTTP errors, broken JSON, or oversized bodies', async () => {
  assert.throws(() => readResponse(response({}, { type: 'text/html' })), { code: 'invalid' });
  assert.throws(() => readResponse(response({}, { ok: false })), { code: 'invalid' });
  assert.throws(() => readResponse(response({}, { size: '100000' })), { code: 'invalid' });
  await assert.rejects(() => readResponse(response({}, { text: 'x'.repeat(64001) })), { code: 'invalid' });
  await assert.rejects(() => readResponse(response({}, { text: '<html>' })), SyntaxError);
});
function node(initial = {}) {
  const attrs = new Map(), events = new Map();
  return {
    ...initial, textContent: '',
    hasAttribute: name => attrs.has(name), getAttribute: name => attrs.get(name) ?? null,
    setAttribute: (name, value) => attrs.set(name, value), removeAttribute: name => attrs.delete(name),
    addEventListener: (name, listener) => events.set(name, listener), emit: name => events.get(name)?.()
  };
}
function fixture(fetcher, clock = now) {
  const fields = {
    controls: node({ hidden: true }), town: node({ value: beach }), load: node(), status: node(), result: node({ hidden: true }),
    sunrise: node(), sunset: node(), generated: node(), date: node()
  };
  const root = node(), timers = new Map(), requests = []; let id = 0;
  root.querySelector = selector => fields[selector.replace(/^\[data-si-daylight-|\]$/g, '')] || null;
  const env = { AbortController, Date: { now: () => clock },
    setTimeout(fn, delay) { timers.set(++id, { fn, delay }); return id; },
    clearTimeout: id => timers.delete(id),
    fetch(url, init) { requests.push([url, init]); return fetcher(url, init); }
  };
  return {
    root, fields, timers, requests, env,
    mount: () => mount(root, env),
    state: () => root.getAttribute('data-si-daylight-state'),
    fire: delay => [...timers.values()].find(x => x.delay === delay)?.fn()
  };
}
test('explicit click only, same-origin uncredentialed GET, context, date and local values', async () => {
  const f = fixture(async () => response());
  f.mount(); f.mount();
  assert.equal(f.state(), 'idle'); assert.equal(f.fields.controls.hidden, false); assert.equal(f.requests.length, 0);
  f.fields.load.emit('click'); f.fields.load.emit('click');
  assert.equal(f.state(), 'loading'); assert.equal(f.fields.load.getAttribute('aria-disabled'), 'true');
  await tick();
  assert.equal(f.requests.length, 1);
  const [url, req] = f.requests[0];
  assert.equal(url, localPath + beach); assert.equal(req.method, 'GET'); assert.equal(req.credentials, 'omit');
  assert.equal(req.redirect, 'error'); assert.equal(req.cache, 'no-store');
  assert.equal(f.state(), 'ready'); assert.equal(f.fields.result.hidden, false);
  assert.match(f.fields.status.textContent, /Wrightsville Beach/);
  assert.equal(f.fields.sunrise.getAttribute('datetime'), '2026-12-13T12:08:00.000Z');
  assert.equal(f.fields.sunrise.textContent, '7:08 AM EST');
  assert.equal(f.fields.sunset.textContent, '5:03 PM EST');
  assert.equal(f.fields.date.getAttribute('datetime'), '2026-12-13');
  assert.equal(f.fields.load.getAttribute('aria-disabled'), null);
  const deadline = expiry(decode(payload(), beach, now), now) - now;
  f.fire(deadline);
  assert.equal(f.state(), 'stale'); assert.equal(f.fields.result.hidden, true);
  assert.equal(f.fields.sunrise.textContent, ''); assert.equal(f.fields.sunrise.getAttribute('datetime'), null);
});
test('selecting another town clears the prior reading without fetching; a late response cannot repaint', async () => {
  let firstDone;
  const f = fixture(url => url.endsWith('kure-beach') ? Promise.resolve(response(payload('kure-beach'))) :
    new Promise(resolve => { firstDone = resolve; }));
  f.mount(); f.fields.load.emit('click'); await tick();
  f.fields.town.value = 'kure-beach'; f.fields.town.emit('change');
  assert.equal(f.requests.length, 1); assert.equal(f.requests[0][1].signal.aborted, true);
  assert.equal(f.state(), 'idle'); assert.equal(f.fields.result.hidden, true);
  f.fields.load.emit('click'); await tick();
  firstDone(response()); await tick();
  assert.equal(f.requests.length, 2); assert.equal(f.state(), 'ready');
  assert.match(f.fields.status.textContent, /Kure Beach/);
});
test('timeout aborts, late success is ignored, and a later request can recover', async () => {
  let firstDone;
  let count = 0;
  const f = fixture(() => ++count === 1 ? new Promise(resolve => { firstDone = resolve; }) : Promise.resolve(response()));
  f.mount(); f.fields.load.emit('click'); await tick(); f.fire(5000);
  assert.equal(f.requests[0][1].signal.aborted, true); assert.equal(f.state(), 'error');
  assert.match(f.fields.status.textContent, /did not load in time/);
  firstDone(response()); await tick();
  assert.equal(f.state(), 'error'); assert.equal(f.fields.result.hidden, true);
  f.fields.load.emit('click'); await tick();
  assert.equal(f.state(), 'ready');
});
test('fail closed on stale, network errors and unsupported town values', async () => {
  let scenario = 'stale';
  const f = fixture(() => scenario === 'stale' ? Promise.resolve(response({ ...payload(), generatedAt: '2026-12-13T16:40:00Z' })) :
    Promise.reject(new Error('offline')));
  f.mount(); f.fields.load.emit('click'); await tick();
  assert.equal(f.state(), 'stale'); assert.equal(f.fields.result.hidden, true);
  scenario = 'error'; f.fields.load.emit('click'); await tick();
  assert.equal(f.state(), 'error'); assert.equal(f.fields.result.hidden, true);
  f.fields.town.value = '../otherwise'; f.fields.load.emit('click'); await tick();
  assert.equal(f.requests.length, 2); assert.equal(f.state(), 'error');
});
test('without AbortController or fetch the controls stay dead-link-free and hidden', () => {
  for (const api of ['AbortController', 'fetch']) {
    const f = fixture(() => response());
    delete f.env[api];
    f.mount();
    assert.equal(f.fields.controls.hidden, true);
    assert.equal(f.requests.length, 0);
  }
});
