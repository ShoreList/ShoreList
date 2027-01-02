'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '..', 'weekly-signup.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '..', 'weekly.html'), 'utf8');
const tick = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };

function fixture(options = {}) {
  let listener, focus, deadline;
  const calls = [], events = [], formAttrs = {}, emailAttrs = {}, consentAttrs = {};
  const email = { value: 'reader@example.invalid', readOnly: false, validity: { valid: true }, setAttribute(k, v) { emailAttrs[k] = v; }, removeAttribute(k) { delete emailAttrs[k]; }, focus() { focus = 'email'; } };
  const consent = { checked: true, disabled: false, value: 'shore-report-v1', setAttribute(k, v) { consentAttrs[k] = v; }, removeAttribute(k) { delete consentAttrs[k]; }, focus() { focus = 'consent'; } };
  const button = { textContent: 'Get the Shore Report free', disabled: false };
  const message = { textContent: '', focus() { focus = 'message'; } };
  const form = {
    action: 'https://formspree.io/f/xeevzzqd', noValidate: false,
    querySelector(selector) { return selector === '[name="email"]' ? email : selector === '[name="consent"]' ? consent : button; },
    addEventListener(name, fn) { if (name === 'submit') listener = fn; },
    setAttribute(k, v) { formAttrs[k] = v; }, removeAttribute(k) { delete formAttrs[k]; },
    reset() { email.value = ''; consent.checked = false; }
  };
  const context = {
    document: { getElementById(id) { return id === 'join' ? form : message; } },
    location: { origin: options.origin || 'https://shorelist.net' },
    gtag: (...args) => { events.push(args); if (options.analyticsThrows) throw Error('analytics unavailable'); },
    AbortController: options.noAbort ? undefined : AbortController,
    setTimeout: fn => { deadline = fn; return 1; }, clearTimeout: () => {},
    fetch: options.noFetch ? undefined : (...args) => { calls.push(args); return options.fetcher ? options.fetcher(...args) : Promise.resolve({ ok: true, status: 200, json: async () => ({ ok: true, subscribed: true }) }); }
  };
  vm.runInNewContext(source, context);
  return { form, email, consent, button, message, calls, events, formAttrs, emailAttrs, consentAttrs, focus: () => focus, hasHandler: () => !!listener, timeout: () => deadline(), submit() { if (!listener) return false; listener({ preventDefault() {}, stopPropagation() {} }); return true; } };
}

test('native POST remains enabled and carries fixed request metadata without JavaScript', () => {
  const form = html.match(/<form\b[^>]*id="join"[^>]*>[\s\S]*?<\/form>/)[0];
  assert.match(form, /method="post"/);
  assert.match(form, /action="https:\/\/formspree\.io\/f\/xeevzzqd"/);
  assert.match(form, /data-sl-lead-managed="true"/);
  assert.doesNotMatch(form, /novalidate|<button[^>]*disabled/);
  for (const name of ['list', 'source', '_subject']) assert.match(form, new RegExp('type="hidden" name="' + name + '"'));
  assert.match(form, /name="consent"[^>]*required/);
  assert.match(form, /name="email"[^>]*required/);
  assert.match(html, /aria-atomic="true" tabindex="-1" id="msg"/);
  assert.doesNotMatch(html, /You are in\. Watch your inbox/);
});

test('unsupported fetch or AbortController keeps native constraint validation', () => {
  for (const options of [{ noFetch: true }, { noAbort: true }]) {
    const x = fixture(options);
    assert.equal(x.hasHandler(), false);
    assert.equal(x.form.noValidate, false);
    assert.equal(x.button.disabled, false);
  }
});

test('invalid address, overlong value and native validity failure send nothing', async () => {
  const x = fixture();
  for (const value of ['', 'missing-at', 'bad @example.invalid', 'a@b', 'a'.repeat(250) + '@example.invalid']) {
    x.email.value = value; x.submit(); await tick();
    assert.equal(x.focus(), 'email'); assert.equal(x.emailAttrs['aria-invalid'], 'true');
  }
  x.email.value = 'reader@example.invalid'; x.email.validity.valid = false; x.submit();
  assert.equal(x.calls.length, 0);
});

test('unchecked consent focuses the checkbox without sending', () => {
  const x = fixture(); x.consent.checked = false; x.submit();
  assert.equal(x.calls.length, 0); assert.equal(x.focus(), 'consent');
  assert.equal(x.consentAttrs['aria-invalid'], 'true');
});

test('provider acceptance says request received, not subscription confirmed', async () => {
  const x = fixture(); x.email.value = '  reader@example.invalid  '; x.submit(); await tick();
  assert.match(x.message.textContent, /Check your email to confirm The Shore Report/);
  assert.equal(x.focus(), 'message'); assert.equal(x.email.value, ''); assert.equal(x.consent.checked, false);
  assert.equal(x.button.disabled, false); assert.equal(x.email.readOnly, false); assert.equal(x.consent.disabled, false);
  assert.equal(x.formAttrs['aria-busy'], undefined);
  assert.equal(x.calls[0][0], '/.netlify/functions/subscribe-substack');
  const request = x.calls[0][1];
  assert.equal(request.method, 'POST'); assert.equal(request.redirect, 'error');
  assert.equal(JSON.parse(request.body).email, 'reader@example.invalid');
  assert.equal(JSON.parse(request.body).consent, 'shore-report-v1');
  assert.equal(JSON.parse(request.body).source, '/weekly');
  assert.equal(x.events.length, 1);
  assert.equal(x.events[0][1], 'weekly_signup_request_accepted');
  assert.doesNotMatch(JSON.stringify(x.events), /@|reader|subscription_confirmed/);
});

test('concurrent submit and accepted duplicate cannot create another request', async () => {
  let resolve;
  const x = fixture({ fetcher: () => new Promise(r => { resolve = r; }) });
  x.submit(); x.submit();
  assert.equal(x.calls.length, 1); assert.equal(x.formAttrs['aria-busy'], 'true');
  assert.equal(x.button.disabled, true); assert.equal(x.email.readOnly, true); assert.equal(x.consent.disabled, true);
  resolve({ ok: true, status: 200, json: async () => ({ ok: true, subscribed: true }) }); await tick();
  x.email.value = 'reader@example.invalid'; x.consent.checked = true; x.submit();
  assert.equal(x.calls.length, 1); assert.equal(x.events.length, 1); assert.match(x.message.textContent, /already received/);
});

for (const status of [400, 429, 500, 503]) {
  test('HTTP ' + status + ' retains input and consent, recovers the button and allows retry', async () => {
    let n = 0;
    const x = fixture({ fetcher: () => Promise.resolve(++n === 1 ? { ok: false, status } : { ok: true, status: 200, json: async () => ({ ok: true, subscribed: true }) }) });
    x.submit(); await tick();
    assert.equal(x.email.value, 'reader@example.invalid'); assert.equal(x.consent.checked, true);
    assert.equal(x.button.disabled, false); assert.equal(x.events.length, 0);
    assert.match(x.message.textContent, status === 429 ? /temporarily limited/ : /could not confirm receipt/);
    x.submit(); await tick(); assert.equal(x.calls.length, 2); assert.equal(x.events.length, 1);
  });
}

test('offline rejection retains entries and does not emit an accepted-request event', async () => {
  const x = fixture({ fetcher: () => Promise.reject(new TypeError('network unavailable')) });
  x.submit(); await tick();
  assert.match(x.message.textContent, /Check your connection/);
  assert.equal(x.email.value, 'reader@example.invalid'); assert.equal(x.consent.checked, true);
  assert.equal(x.button.disabled, false); assert.equal(x.events.length, 0);
});

test('timeout recovers even if transport ignores abort, with no late accepted event', async () => {
  let resolve;
  const x = fixture({ fetcher: () => new Promise(r => { resolve = r; }) });
  x.submit(); x.timeout();
  assert.match(x.message.textContent, /could not confirm receipt in time/);
  assert.equal(x.calls[0][1].signal.aborted, true); assert.equal(x.button.disabled, false);
  assert.equal(x.email.value, 'reader@example.invalid'); assert.equal(x.consent.checked, true);
  resolve({ ok: true, status: 200, json: async () => ({ ok: true, subscribed: true }) }); await tick();
  assert.equal(x.events.length, 0); assert.match(x.message.textContent, /could not confirm receipt in time/);
});

test('an old late response cannot settle a new retry', async () => {
  const pending = [];
  const x = fixture({ fetcher: () => new Promise(r => pending.push(r)) });
  x.submit(); x.timeout(); x.submit();
  pending[0]({ ok: true, status: 200, json: async () => ({ ok: true, subscribed: true }) }); await tick();
  assert.equal(x.button.disabled, true); assert.equal(x.events.length, 0);
  pending[1]({ ok: true, status: 200, json: async () => ({ ok: true, subscribed: true }) }); await tick();
  assert.equal(x.button.disabled, false); assert.equal(x.events.length, 1);
});

test('a synchronous transport failure still restores the form', () => {
  const x = fixture({ fetcher: () => { throw Error('transport unavailable'); } });
  x.submit(); assert.equal(x.button.disabled, false); assert.equal(x.events.length, 0);
  assert.equal(x.email.value, 'reader@example.invalid'); assert.match(x.message.textContent, /could not send/);
});

test('preview requests do not enter production analytics', async () => {
  const x = fixture({ origin: 'https://deploy-preview.example.invalid' }); x.submit(); await tick();
  assert.match(x.message.textContent, /Check your email to confirm The Shore Report/); assert.equal(x.events.length, 0);
});

test('unavailable analytics cannot turn acceptance into an error', async () => {
  const x = fixture({ analyticsThrows: true }); x.submit(); await tick();
  assert.match(x.message.textContent, /Check your email to confirm The Shore Report/); assert.equal(x.button.disabled, false);
});

test('actual shared capture handler excludes this managed form and preserves other forms', () => {
  const shared = fs.readFileSync(path.join(__dirname, '..', 'shore-plus.js'), 'utf8');
  const listenerSource = shared.match(/document\.addEventListener\('submit',[\s\S]*?\}, true\);/);
  assert.ok(listenerSource, 'The actual shared capture listener must remain testable');
  let listener, captured;
  const events = [];
  vm.runInNewContext(listenerSource[0], {
    document: { addEventListener(name, fn, capture) { assert.equal(name, 'submit'); listener = fn; captured = capture; } },
    location: { pathname: '/weekly' }, track: (...args) => events.push(args)
  });
  assert.equal(captured, true);
  const form = (id, managed) => ({ tagName: 'FORM', id, getAttribute(name) { return name === 'data-sl-lead-managed' ? managed : null; } });
  listener({ target: form('join', 'true') });
  listener({ target: form('dropForm', null) });
  assert.equal(events.length, 0);
  listener({ target: form('other-inquiry', null) });
  assert.equal(events.length, 1);
  assert.equal(events[0][0], 'generate_lead');
  assert.equal(events[0][1].form_id, 'other-inquiry');
});
