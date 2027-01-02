'use strict';
// Executes the production handler and capture listener. All transport is mocked.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '..', 'shore-plus.js'), 'utf8');
const start = source.indexOf('  function wireLead(s) {');
const end = source.indexOf('  function leadBar() {', start);
assert.ok(start > 0 && end > start, 'Production newsletter handler must be present');
const handler = source.slice(start, end);
const capture = source.match(/document\.addEventListener\('submit',[\s\S]*?\}, true\);/)[0];
const tracking = source.match(/  function track\(name, params\) \{[\s\S]*?\n  \}/)[0];
const flush = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };

function fixture(options = {}) {
  let focused = null, deadline, captureListener, observed, visibility;
  const calls = [], events = [];
  class Element {
    constructor(tag, attrs = {}) {
      this.tagName = tag.toUpperCase(); this.attrs = { ...attrs }; this.children = [];
      this.value = ''; this.checked = false; this.disabled = false; this.readOnly = false;
      this.textContent = ''; this.listeners = []; this.validity = { valid: true };
    }
    get id() { return this.attrs.id || ''; } set id(v) { this.attrs.id = v; }
    get type() { return this.attrs.type || ''; } set type(v) { this.attrs.type = v; }
    get name() { return this.attrs.name || ''; } set name(v) { this.attrs.name = v; }
    get className() { return this.attrs.class || ''; } set className(v) { this.attrs.class = v; }
    get action() { return this.attrs.action || ''; }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getAttribute(k) { return this.attrs[k] ?? null; }
    removeAttribute(k) { delete this.attrs[k]; }
    appendChild(child) { child.parentElement = this; this.children.push(child); return child; }
    insertBefore(child, reference) { child.parentElement = this; this.children.splice(this.children.indexOf(reference), 0, child); return child; }
    focus() { focused = this; }
    addEventListener(type, callback) { if (type === 'submit') this.listeners.push(callback); }
    set innerHTML(value) {
      this.content = value;
      if (value.includes('type="checkbox"')) {
        const input = new Element('input', { type: 'checkbox', name: 'consent' });
        input.value = 'locals-list-v1'; input.required = true; this.appendChild(input);
      }
    }
    querySelector(selector) {
      const name = selector.match(/^input\[name="([^"]+)"\]$/);
      const visit = children => {
        for (const item of children) {
          if ((selector === 'form' && item.tagName === 'FORM') ||
              (selector === 'input' && item.tagName === 'INPUT') ||
              (selector === 'input[type="email"]' && item.type === 'email') ||
              (selector === 'button[type="submit"]' && item.tagName === 'BUTTON' && item.type === 'submit') ||
              (selector[0] === '.' && item.className.split(' ').includes(selector.slice(1))) ||
              (name && item.tagName === 'INPUT' && item.name === name[1])) return item;
          const nested = visit(item.children); if (nested) return nested;
        }
        return null;
      };
      return visit(this.children);
    }
    reset() {
      const clear = children => children.forEach(child => {
        if (child.type === 'email') child.value = '';
        if (child.type === 'checkbox') child.checked = false;
        clear(child.children);
      });
      clear(this.children);
    }
  }
  const slot = new Element('section', { id: 'locals-list' });
  const form = slot.appendChild(new Element('form', { id: 'slLead' }));
  const email = form.appendChild(new Element('input', { type: 'email', name: 'email', id: 'slLeadEmail' }));
  email.value = 'reader@example.invalid';
  const button = form.appendChild(new Element('button', { type: 'submit' })); button.textContent = 'Request updates';
  const message = form.appendChild(new Element('p', { class: 'msg' }));
  if (options.metadata) Object.entries(options.metadata).forEach(([name, value]) => {
    const input = form.appendChild(new Element('input', { type: 'hidden', name })); input.value = value;
  });
  const context = {
    document: { body: { classList: { toggle(name, value) { visibility = { name, value }; } } }, createElement: tag => new Element(tag), addEventListener(type, callback, captured) {
      assert.equal(type, 'submit'); assert.equal(captured, true); captureListener = callback;
    } },
    location: { origin: options.origin || 'https://shorelist.net', pathname: '/why-shorelist', search: '?email=must-not-leak', hash: '#private' },
    window: { gtag: (...args) => { events.push(args); if (options.analyticsThrows) throw Error('analytics unavailable'); } },
    AbortController: options.noAbort ? undefined : AbortController,
    IntersectionObserver: options.observer ? class { constructor(callback) { this.callback = callback; options.observer.callback = callback; } observe(element) { observed = element; } } : undefined,
    setTimeout: (callback, duration) => { assert.equal(duration, 15000); deadline = callback; return 7; },
    clearTimeout: () => {},
    fetch: options.noFetch ? undefined : (...args) => {
      calls.push(args); return options.fetcher ? options.fetcher(...args) : Promise.resolve({ ok: true, status: 200, json: async () => ({ ok: true, subscribed: true }) });
    }
  };
  vm.runInNewContext(tracking + '\n' + capture + '\n' + handler, context);
  context.wireLead(slot);
  const consent = form.querySelector('input[name="consent"]');
  return {
    slot, form, email, consent, button, message, calls, events,
    focus: () => focused, timeout: () => deadline(), rewire: () => context.wireLead(slot), observed: () => observed, visibility: () => visibility,
    field: name => form.querySelector('input[name="' + name + '"]'),
    submit() { captureListener({ target: form }); for (const listener of form.listeners) listener({ preventDefault() {} }); },
    otherSubmit(managed) { captureListener({ target: { tagName: 'FORM', id: 'otherForm', getAttribute: () => managed || null } }); }
  };
}

test('generated markup declares native POST, managed metrics and a real email field', () => {
  const form = source.match(/<form id="slLead"[\s\S]*?<\/form>/)[0];
  assert.match(form, /action="https:\/\/formspree\.io\/f\/xeevzzqd"/);
  assert.match(form, /method="post"/); assert.match(form, /data-sl-lead-managed="true"/);
  assert.match(form, /type="email" name="email"/); assert.match(form, /maxlength="254"/);
  assert.doesNotMatch(form, /novalidate|disabled/);
  assert.doesNotMatch(source.slice(start, source.indexOf('  /* Contrast fixer:', start)), /You’re on the list|Adding you to the list|form_submit_attempt/);
});

test('native fallback is normalized with unchecked opt-in, fixed metadata and accessible status', () => {
  for (const options of [{ noFetch: true }, { noAbort: true }]) {
    const x = fixture(options);
    assert.equal(x.form.action, 'https://formspree.io/f/xeevzzqd'); assert.equal(x.form.getAttribute('method'), 'post');
    assert.equal(x.form.noValidate, false); assert.equal(x.form.listeners.length, 0); assert.equal(x.button.disabled, false);
    assert.equal(x.email.required, true); assert.equal(x.consent.required, true); assert.equal(x.consent.checked, false);
    assert.equal(x.consent.value, 'locals-list-v1');
    assert.equal(x.field('list').value, 'Locals list'); assert.equal(x.field('source').value, '/why-shorelist');
    assert.equal(x.field('_subject').value, 'ShoreList locals list signup request');
    assert.equal(x.message.getAttribute('role'), 'status'); assert.equal(x.message.getAttribute('aria-live'), 'polite');
    assert.equal(x.message.getAttribute('aria-atomic'), 'true'); assert.equal(x.message.getAttribute('tabindex'), '-1');
    assert.equal(x.email.getAttribute('aria-describedby'), 'slLeadNote slLeadMsg');
    assert.equal(x.consent.getAttribute('aria-describedby'), 'slLeadNote slLeadMsg');
    x.submit(); assert.equal(x.events.length, 0); assert.equal(x.calls.length, 0);
  }
});

test('actual shared initializer still creates the native form when search fetch is unavailable', () => {
  const init = source.match(/  function init\(\) \{[^\n]+\}/)[0];
  for (const available of [false, true]) {
    const called = [];
    const context = { fetch: available ? () => {} : undefined };
    for (const name of ['build', 'load', 'leadBar', 'signupPopups', 'ambient', 'scheduleFix']) context[name] = () => called.push(name);
    vm.runInNewContext(init + '\ninit();', context);
    assert.deepEqual(called, available ? ['build', 'load', 'leadBar', 'signupPopups', 'ambient', 'scheduleFix'] : ['build', 'leadBar', 'signupPopups', 'ambient', 'scheduleFix']);
  }
});

test('mobile widget-clearance state follows only this form and restores after it leaves view', () => {
  const observer = {}; const x = fixture({ observer });
  assert.equal(x.observed(), x.form);
  observer.callback([{ isIntersecting: true }]);
  assert.deepEqual(x.visibility(), { name: 'sl-lead-in-view', value: true });
  observer.callback([{ isIntersecting: false }]);
  assert.deepEqual(x.visibility(), { name: 'sl-lead-in-view', value: false });
});

test('rewiring an existing owned form cannot duplicate listeners or opt-in controls', () => {
  const x = fixture(); const count = x.form.children.length; x.rewire();
  assert.equal(x.form.listeners.length, 1); assert.equal(x.form.children.length, count);
  assert.equal(x.form.getAttribute('data-sl-lead-managed'), 'true');
});

test('legacy metadata is corrected to current request purpose without URL query or fragment', () => {
  const x = fixture({ metadata: { list: 'old', source: '/old?email=personal', _subject: 'old' } });
  assert.equal(x.field('list').value, 'Locals list'); assert.equal(x.field('source').value, '/why-shorelist');
  assert.equal(x.field('_subject').value, 'ShoreList locals list signup request');
});

test('invalid and overlong email values focus the field without a request or generic lead', async () => {
  const x = fixture(); x.consent.checked = true;
  for (const value of ['', 'missing-at', 'bad @example.invalid', 'a@b', 'a'.repeat(250) + '@example.invalid']) {
    x.email.value = value; x.submit(); await flush();
    assert.equal(x.focus(), x.email); assert.equal(x.email.getAttribute('aria-invalid'), 'true');
  }
  x.email.value = 'reader@example.invalid'; x.email.validity.valid = false; x.submit();
  assert.equal(x.calls.length, 0); assert.equal(x.events.length, 0);
});

test('unchecked consent focuses its visible checkbox without a request or generic lead', () => {
  const x = fixture(); x.submit();
  assert.equal(x.focus(), x.consent); assert.equal(x.consent.getAttribute('aria-invalid'), 'true');
  assert.equal(x.calls.length, 0); assert.equal(x.events.length, 0);
});

test('provider receipt is accurate, clears fields, and sends one fixed non-PII accepted-request event', async () => {
  const x = fixture(); x.email.value = '  reader@example.invalid  '; x.consent.checked = true;
  x.submit(); await flush();
  assert.match(x.message.textContent, /Check your email to confirm The Shore Report/);
  assert.equal(x.focus(), x.message); assert.equal(x.email.value, ''); assert.equal(x.consent.checked, false);
  assert.equal(x.form.getAttribute('aria-busy'), null); assert.equal(x.button.disabled, false);
  assert.equal(x.email.readOnly, false); assert.equal(x.consent.disabled, false);
  assert.equal(x.calls.length, 1); assert.equal(x.calls[0][0], '/.netlify/functions/subscribe-substack');
  const request = x.calls[0][1];
  assert.equal(request.method, 'POST'); assert.equal(request.redirect, 'error');
  assert.deepEqual(JSON.parse(request.body), { email: 'reader@example.invalid', consent: 'locals-list-v1', list: 'Locals list', source: '/why-shorelist', _subject: 'ShoreList locals list signup request' });
  assert.equal(x.events.length, 1); assert.equal(x.events[0][0], 'event'); assert.equal(x.events[0][1], 'locals_signup_request_accepted');
  assert.deepEqual(JSON.parse(JSON.stringify(x.events[0][2])), { form: 'locals_list_request' });
  assert.doesNotMatch(JSON.stringify(x.events), /@|reader|generate_lead|must-not-leak|private|subscription_confirmed/);
});

test('pending double submit and accepted duplicate differing only in email case are suppressed', async () => {
  let resolve; const x = fixture({ fetcher: () => new Promise(r => { resolve = r; }) }); x.consent.checked = true;
  x.submit(); x.submit(); assert.equal(x.calls.length, 1); assert.equal(x.events.length, 0);
  assert.equal(x.button.disabled, true); assert.equal(x.email.readOnly, true); assert.equal(x.consent.disabled, true);
  assert.equal(x.form.getAttribute('aria-busy'), 'true');
  resolve({ ok: true, status: 200, json: async () => ({ ok: true, subscribed: true }) }); await flush();
  x.email.value = 'READER@example.invalid'; x.consent.checked = true; x.submit(); await flush();
  assert.equal(x.calls.length, 1); assert.equal(x.events.length, 1); assert.match(x.message.textContent, /already received/);
});

for (const status of [400, 429, 500, 503]) {
  test('HTTP ' + status + ' retains entries, restores controls and permits an explicit retry', async () => {
    let count = 0;
    const x = fixture({ fetcher: () => Promise.resolve(++count === 1 ? { ok: false, status } : { ok: true, status: 200, json: async () => ({ ok: true, subscribed: true }) }) });
    x.consent.checked = true; x.submit(); await flush();
    assert.equal(x.email.value, 'reader@example.invalid'); assert.equal(x.consent.checked, true);
    assert.equal(x.button.disabled, false); assert.equal(x.email.readOnly, false); assert.equal(x.consent.disabled, false);
    assert.equal(x.focus(), x.message); assert.equal(x.events.length, 0); assert.equal(x.calls.length, 1);
    assert.match(x.message.textContent, status === 429 ? /temporarily limited/ : /could not confirm receipt/);
    x.submit(); await flush(); assert.equal(x.calls.length, 2); assert.equal(x.events.length, 1);
  });
}

test('offline failure is uncertain receipt, retains entries, and does not retry automatically', async () => {
  const x = fixture({ fetcher: () => Promise.reject(new TypeError('offline')) }); x.consent.checked = true;
  x.submit(); await flush();
  assert.match(x.message.textContent, /Check your connection/); assert.match(x.message.textContent, /may have arrived/);
  assert.equal(x.email.value, 'reader@example.invalid'); assert.equal(x.consent.checked, true);
  assert.equal(x.button.disabled, false); assert.equal(x.calls.length, 1); assert.equal(x.events.length, 0);
});

test('timeout restores the form and ignores a late response even when transport ignores abort', async () => {
  let resolve; const x = fixture({ fetcher: () => new Promise(r => { resolve = r; }) }); x.consent.checked = true;
  x.submit(); x.timeout();
  assert.equal(x.calls[0][1].signal.aborted, true); assert.equal(x.button.disabled, false);
  assert.equal(x.email.value, 'reader@example.invalid'); assert.equal(x.consent.checked, true);
  assert.match(x.message.textContent, /could not confirm receipt in time/); assert.match(x.message.textContent, /may have arrived/);
  resolve({ ok: true, status: 200, json: async () => ({ ok: true, subscribed: true }) }); await flush();
  assert.equal(x.events.length, 0); assert.match(x.message.textContent, /could not confirm receipt in time/);
});

test('old late success or rejection cannot settle a newer retry', async () => {
  for (const rejectFirst of [false, true]) {
    const responses = [];
    const x = fixture({ fetcher: () => new Promise((resolve, reject) => responses.push({ resolve, reject })) });
    x.consent.checked = true; x.submit(); x.timeout(); x.submit();
    if (rejectFirst) responses[0].reject(new Error('old request failed'));
    else responses[0].resolve({ ok: true, status: 200, json: async () => ({ ok: true, subscribed: true }) });
    await flush(); assert.equal(x.button.disabled, true); assert.equal(x.events.length, 0);
    responses[1].resolve({ ok: true, status: 200, json: async () => ({ ok: true, subscribed: true }) }); await flush();
    assert.equal(x.button.disabled, false); assert.equal(x.events.length, 1); assert.match(x.message.textContent, /Check your email to confirm The Shore Report/);
  }
});

test('synchronous transport failure recovers controls and retains the address', () => {
  const x = fixture({ fetcher: () => { throw new Error('unavailable'); } }); x.consent.checked = true; x.submit();
  assert.equal(x.button.disabled, false); assert.equal(x.events.length, 0); assert.equal(x.email.value, 'reader@example.invalid');
  assert.match(x.message.textContent, /could not send/);
});

test('analytics failure cannot turn an accepted request into a delivery error', async () => {
  const x = fixture({ analyticsThrows: true }); x.consent.checked = true; x.submit(); await flush();
  assert.match(x.message.textContent, /Check your email to confirm The Shore Report/); assert.equal(x.button.disabled, false);
});

test('preview and local requests never enter production lead or accepted-request metrics', async () => {
  for (const origin of ['https://deploy-preview.example.invalid', 'http://localhost:8080']) {
    const x = fixture({ origin }); x.consent.checked = true; x.submit(); await flush();
    assert.match(x.message.textContent, /Check your email to confirm The Shore Report/); assert.equal(x.events.length, 0);
  }
});

test('the real shared capture listener preserves unrelated forms while excluding managed forms', () => {
  const x = fixture(); x.otherSubmit('true'); assert.equal(x.events.length, 0);
  x.otherSubmit(); assert.equal(x.events.length, 1); assert.equal(x.events[0][1], 'generate_lead');
  assert.equal(x.events[0][2].form_id, 'otherForm');
});

test('injection still excludes utility pages and respects genuine existing email forms', () => {
  const block = source.slice(end, source.indexOf('  /* Contrast fixer:', end));
  for (const pathname of ['/legal', '/dashboard', '/success', '/lookbook-kit', '/offline', '/404', '/join', '/waitlist']) {
    vm.runInNewContext(block + '\nleadBar();', { location: { pathname }, document: new Proxy({}, { get() { throw Error('excluded page must not be changed'); } }) });
  }
  let calls = 0;
  vm.runInNewContext(block + '\nleadBar();', {
    location: { pathname: '/weekly', hash: '' },
    document: { getElementById: () => null, querySelector(selector) { assert.equal(selector, 'input[type=email]'); calls++; return { type: 'email' }; } }
  });
  assert.equal(calls, 1);
});
