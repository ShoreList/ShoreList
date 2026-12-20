// Offline upgrade of PR617's enquiry tests. No dependencies or network calls.
// Run from the repo root: node --test tools/test-business-inquiry.cjs
'use strict';
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { setImmediate: tick } = require('node:timers/promises');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');
const root = join(__dirname, '..');
const endpoint = 'https://formspree.io/f/xeevzzqd';
const script = readFileSync(join(root, 'business.js'), 'utf8');
const shared = readFileSync(join(root, 'shore-plus.js'), 'utf8');
// Exercise the real capture handler, not an imitation registered in the bubbling phase.
const sharedSubmit = shared.match(/document\.addEventListener\('submit', function \(e\) \{[\s\S]*?\n  \}, true\);/)[0];
function formMarkup(page) {
  const html = readFileSync(join(root, page + '.html'), 'utf8');
  const forms = [...html.matchAll(/<form\b[^>]*data-bz-form\b[^>]*>[\s\S]*?<\/form>/g)].map(match => match[0]);
  const enquiry = forms.find(form => /\bid="enquire"/.test(form));
  if (!enquiry) throw new Error(page + ' is missing #enquire');
  return enquiry;
}
function attribute(tag, name) { const m = tag.match(new RegExp('(?:^|\\s)' + name + '="([^"]*)"')); return m ? m[1] : null; }
function init(page = 'business', settings = {}) {
  const markup = formMarkup(page), tag = markup.slice(0, markup.indexOf('>') + 1), listeners = [], formListeners = {};
  const requests = [], events = [], timers = new Map(); let focused = '', nextTimer = 0, prevents = 0;
  const elements = {};
  function field(name, value = '', type = 'text', required = false) {
    const attributes = {};
    return { name, value, defaultValue: value, type, required, tagName: type === 'textarea' ? 'TEXTAREA' : type === 'select' ? 'SELECT' : 'INPUT', readOnly: false, disabled: false, validity: { typeMismatch: false },
      focus() { focused = name; }, setAttribute(k, v) { attributes[k] = v; }, getAttribute(k) { return attributes[k] || null; }, removeAttribute(k) { delete attributes[k]; } };
  }
  for (const match of markup.matchAll(/<input\b[^>]*>/g)) {
    const node = match[0], name = attribute(node, 'name'); if (!name) continue;
    elements[name] = field(name, attribute(node, 'value') || '', attribute(node, 'type') || 'text', /\srequired(?:\s|\/?>)/.test(node));
  }
  elements.message = field('message', '', 'textarea');
  const select = markup.match(/<select\b[^>]*name="service"[^>]*>([\s\S]*?)<\/select>/);
  if (select) {
    const options = [...select[1].matchAll(/<option\b([^>]*)>/g)].map(m => ({ value: attribute(m[1], 'value'), selected: /\bselected\b/.test(m[1]) }));
    elements.service = field('service', (options.find(o => o.selected) || options[0]).value, 'select');
    elements.service.options = options;
  }
  const button = { textContent: (markup.match(/<button\b[^>]*type="submit"[^>]*>([^<]+)<\/button>/) || [null, 'Send enquiry'])[1], disabled: false };
  const message = { textContent: '', setAttribute() {}, focus() { focused = 'status'; } };
  const attrs = { method: attribute(tag, 'method'), action: attribute(tag, 'action'), 'data-sl-lead-managed': attribute(tag, 'data-sl-lead-managed') };
  const form = {
    elements, id: attribute(tag, 'id') || '', tagName: 'FORM', noValidate: /\snovalidate(?:\s|>)/.test(tag),
    querySelector(q) { return q === '.bz-msg' ? message : q === 'input[name="name"]' ? elements.name : q === 'button[type="submit"]' ? button : null; },
    querySelectorAll() { return Object.values(elements).filter(e => e.type !== 'hidden'); },
    addEventListener(n, cb) { formListeners[n] = cb; },
    setAttribute(k, v) { attrs[k] = v; }, getAttribute(k) { return attrs[k] || null; }, removeAttribute(k) { delete attrs[k]; },
    reset() { for (const e of Object.values(elements)) e.value = e.defaultValue; }
  };
  const document = { body: { classList: { contains() { return false; } } },
    addEventListener(n, callback, capture) { listeners.push({ n, callback, capture }); },
    querySelectorAll(q) { return q === '[data-bz-form]' ? [form] : []; }, querySelector() { return form; } };
  const context = { document, location: { origin: settings.origin || 'https://shorelist.net', pathname: '/' + page },
    gtag(...args) { events.push(args); if (settings.analyticsThrows) throw new Error('Synthetic analytics error'); },
    track(name, params) { events.push(['event', name, params]); },
    AbortController: settings.noAbort ? undefined : AbortController,
    setTimeout(callback, delay) { timers.set(++nextTimer, { callback, delay }); return nextTimer; }, clearTimeout(id) { timers.delete(id); },
    fetch: settings.noFetch ? undefined : (url, options) => { requests.push({ url, ...options }); return settings.fetcher ? settings.fetcher(url, options) : Promise.resolve({ ok: true, status: 200 }); }
  };
  runInNewContext(sharedSubmit, context);
  runInNewContext(script, context);
  return { elements, form, button, message, requests, events, attrs, focus: () => focused, formListener: n => formListeners[n],
    fill() { elements.name.value = 'Synthetic QA'; elements.email.value = 'fixture@example.invalid'; },
    submit() { const event = { target: form, preventDefault() { prevents++; } }; for (const l of listeners) if (l.n === 'submit' && l.capture === true) l.callback(event); if (formListeners.submit) formListeners.submit(event); return prevents; },
    pick(value) { for (const l of listeners) if (l.n === 'click') l.callback({ target: { closest() { return { getAttribute() { return value; } }; } } }); },
    expire() { const deadline = [...timers.values()].find(t => t.delay === 15000); assert.ok(deadline, 'request timeout is armed'); deadline.callback(); },
    captureUnmanaged() { for (const l of listeners) if (l.n === 'submit' && l.capture === true) l.callback({ target: { id: 'unmanaged-fixture', tagName: 'FORM', getAttribute() { return null; } } }); }
  };
}
for (const page of ['business', 'advertise']) {
  test(page + ': native POST, required fields, valid service selection and no marketing opt-in', () => {
    const html = readFileSync(join(root, page + '.html'), 'utf8'), form = formMarkup(page), tag = form.slice(0, form.indexOf('>') + 1);
    assert.equal(attribute(tag, 'method'), 'post'); assert.equal(attribute(tag, 'action'), endpoint); assert.doesNotMatch(tag, /\bnovalidate\b/);
    const required = [...form.matchAll(/<input\b[^>]*>/g)].filter(m => /\srequired(?:\s|\/?>)/.test(m[0])).map(m => attribute(m[0], 'name'));
    assert.deepEqual(required, ['name', 'email']);
    if (page === 'business') {
      assert.match(form, /<select\b[^>]*name="service"/);
      assert.match(form, /<option value="Spotlight founding pilot" selected>/);
      assert.match(form, /Local Search and Maps Foundation/);
      assert.match(form, /Local Search and Recommendation Growth/);
      assert.match(form, /Wilmington Market Leader/);
      assert.doesNotMatch(form, /type="hidden" name="service"/);
    }
    else { assert.match(form, /<select\b[^>]*name="service"/); assert.match(form, /value="Help choosing a service" selected/); assert.doesNotMatch(form, /type="hidden" name="service"/); }
    assert.match(form, new RegExp('name="source" value="/' + page + '"'));
    assert.match(form, /name="list" value="Business inquiry"/); assert.match(form, /data-sl-lead-managed="true"/); assert.match(form, /aria-atomic="true"/);
    assert.doesNotMatch(form, /\bchecked\b|name="(?:consent|newsletter)"/); assert.match(form, /mailto:rj@shorelist\.net/);
    const picks = [...html.matchAll(/data-bz-pick="([^"]+)"/g)].map(m => m[1]); assert.ok(picks.length);
    if (page === 'business') assert.deepEqual([...new Set(picks)].sort(), ['Local Search and Maps Foundation', 'Local Search and Recommendation Growth', 'New Year Local Search Foundation', 'New Year Spotlight Pilot', 'New Year video placement', 'Spotlight founding pilot', 'Spotlight test placement', 'Wilmington Market Leader']);
    else { const options = init(page).elements.service.options.map(o => o.value); assert.ok(picks.every(value => options.includes(value))); }
    assert.doesNotMatch(html, /\$229|guaranteed views|auto-renew/i);
  });
  test(page + ': name/email-only acceptance is private and says enquiry, not booking or inbox receipt', async () => {
    const h = init(page); h.fill(); h.submit(); await tick();
    assert.equal(h.requests.length, 1); const request = h.requests[0], payload = JSON.parse(request.body);
    assert.equal(request.url, endpoint); assert.equal(request.method, 'POST'); assert.equal(request.redirect, 'error'); assert.equal(payload.source, '/' + page);
    const expectedService = page === 'business' ? 'Spotlight founding pilot' : 'Help choosing a service';
    assert.equal(payload.service, expectedService); assert.equal(payload.business, ''); assert.equal(payload.message, ''); assert.equal(payload.list, 'Business inquiry');
    assert.equal(payload.email, 'fixture@example.invalid'); assert.equal(payload._subject, 'ShoreList business inquiry: ' + expectedService);
    assert.match(h.message.textContent, /reached our form service/); assert.match(h.message.textContent, /No order, reservation, payment or subscription was created/); assert.doesNotMatch(h.message.textContent, /inbox|booked|reserved|two business days|We got it/);
    assert.equal(h.focus(), 'status'); assert.equal(h.button.disabled, true); assert.equal(h.elements.email.value, ''); assert.equal(h.elements.email.readOnly, false);
    assert.deepEqual(h.events.map(e => e[1]), ['business_enquiry_request_accepted']);
    assert.ok(!JSON.stringify(h.events).includes('fixture@example.invalid')); assert.ok(!JSON.stringify(h.events).includes('Synthetic QA'));
  });
  test(page + ': absent fetch or AbortController leaves native validation and POST available', () => {
    for (const setting of [{ noFetch: true }, { noAbort: true }]) { const h = init(page, setting); assert.equal(h.submit(), 0); assert.equal(h.form.noValidate, false); assert.equal(h.attrs.method, 'post'); assert.equal(h.attrs.action, endpoint); assert.equal(h.button.disabled, false); }
  });
}
test('Advertise exposes sixteen distinct enquiries with native options and matching card actions', () => {
  const html = readFileSync(join(root, 'advertise.html'), 'utf8');
  const offers = [...html.matchAll(/data-marketing-offer="([^"]+)"/g)].map(m => m[1]);
  assert.equal(offers.length, 22); assert.equal(new Set(offers).size, 22);
  const options = init('advertise').elements.service.options.map(o => o.value);
  assert.equal(new Set(options).size, 24);
  assert.match(html, /<optgroup label="One-time packages">/);
  for (const service of ['Local Information Check', 'Mobile Enquiry Audit', 'Event Promotion Copy Kit']) {
    assert.ok(offers.includes(service), service + ' keeps a distinct card');
  }
  assert.match(html, /href="\/business#test-placement"/);
  for (const service of offers) {
    assert.ok(options.includes(service), service + ' is available without JavaScript');
    if (service === 'Spotlight founding pilot') {
      assert.match(html, /<a[^>]*href="\/business#start"[^>]*>Enquire about the pilot<\/a>/);
      const business = readFileSync(join(root, 'business.html'), 'utf8');
      assert.match(business, /id="enquire"[\s\S]*<option value="Spotlight founding pilot" selected>/);
    } else {
      assert.ok(html.includes('data-bz-pick="' + service + '"'), service + ' has a selecting action');
    }
  }
  assert.match(html, /Send enquiry<\/button>/); assert.doesNotMatch(html, /Send pilot enquiry<\/button>/);
  assert.match(html, /ShoreList advertising and business enquiry/);
  assert.match(html, /No automatic renewal/); assert.match(html, /Written quote/);
});
test('every Advertise service action reaches the selected-service POST without a payment or PII event', async () => {
  const services = init('advertise').elements.service.options.map(o => o.value);
  for (const service of services) {
    const h = init('advertise'); h.pick(service); assert.equal(h.elements.service.value, service); h.fill(); h.submit(); await tick();
    assert.equal(h.requests.length, 1); const data = JSON.parse(h.requests[0].body);
    assert.equal(data.service, service); assert.equal(data._subject, 'ShoreList business inquiry: ' + service);
    assert.equal(data.source, '/advertise'); assert.equal(h.requests[0].method, 'POST');
    assert.equal(h.requests[0].url, endpoint); assert.equal(h.button.textContent, 'Enquiry submitted');
    assert.deepEqual(h.events.map(e => e[1]), ['business_offer_select', 'business_enquiry_request_accepted']);
    assert.doesNotMatch(JSON.stringify(h.events), /fixture@example\.invalid|Synthetic QA/);
  }
});
test('Advertise rejects an unknown service and ignores selection changes while a request is pending', async () => {
  let resolve; const h = init('advertise', { fetcher: () => new Promise(r => { resolve = r; }) }); h.fill();
  h.elements.service.value = 'Unlisted service'; h.submit(); assert.equal(h.requests.length, 0); assert.match(h.message.textContent, /check the requested service/);
  h.pick('Instagram Story placement'); h.submit(); assert.equal(h.requests.length, 1); assert.equal(h.elements.service.disabled, true);
  h.pick('Website improvement'); assert.equal(h.elements.service.value, 'Instagram Story placement'); assert.equal(JSON.parse(h.requests[0].body).service, 'Instagram Story placement');
  resolve({ ok: false, status: 500 }); await tick(); assert.equal(h.elements.service.disabled, false); assert.equal(h.elements.service.value, 'Instagram Story placement');
  assert.equal(h.button.textContent, 'Send enquiry'); assert.equal(h.events.filter(e => e[1] === 'business_enquiry_request_accepted').length, 0);
});
test('Advertise preserves selected-service, privacy and deliberate retry through timeout and late response', async () => {
  const replies = []; const h = init('advertise', { fetcher: () => new Promise(resolve => replies.push(resolve)) });
  h.fill(); h.pick('Website or landing page'); h.submit(); h.submit(); assert.equal(h.requests.length, 1); h.expire();
  assert.equal(h.elements.service.value, 'Website or landing page'); assert.equal(h.elements.email.value, 'fixture@example.invalid'); assert.equal(h.elements.service.disabled, false);
  h.pick('Content and social graphics'); h.submit(); assert.equal(h.requests.length, 2); assert.equal(JSON.parse(h.requests[1].body).service, 'Content and social graphics');
  replies[0]({ ok: true, status: 200 }); await tick(); assert.equal(h.button.disabled, true); assert.equal(h.events.filter(e => e[1] === 'business_enquiry_request_accepted').length, 0);
  replies[1]({ ok: true, status: 200 }); await tick(); assert.equal(h.events.filter(e => e[1] === 'business_enquiry_request_accepted').length, 1);
});
test('invalid name/email, native validity and field length focus the error and never send', () => {
  const h = init(); h.submit(); assert.equal(h.focus(), 'name'); h.elements.name.value = 'Synthetic QA';
  for (const email of ['invalid', 'wrong @example.invalid', 'a@b', 'a'.repeat(250) + '@example.invalid']) { h.elements.email.value = email; h.submit(); assert.equal(h.focus(), 'email'); assert.equal(h.elements.email.getAttribute('aria-invalid'), 'true'); }
  h.fill(); h.elements.email.validity.typeMismatch = true; h.submit(); assert.equal(h.focus(), 'email'); h.elements.email.validity.typeMismatch = false;
  h.elements.name.value = 'a'.repeat(101); h.submit(); assert.equal(h.focus(), 'name'); h.fill(); h.elements.business.value = 'b'.repeat(151); h.submit(); assert.equal(h.focus(), 'business'); h.elements.business.value = '';
  h.elements.message.value = 'c'.repeat(2001); h.submit(); assert.equal(h.focus(), 'message'); assert.equal(h.requests.length, 0); assert.equal(h.events.length, 0);
});
test('honeypot and changed fixed pilot offer cannot generate a request or conversion', () => {
  const h = init(); h.fill(); h.elements._gotcha.value = 'synthetic-bot'; h.submit(); assert.match(h.message.textContent, /not submitted/); h.elements._gotcha.value = '';
  h.elements.service.value = h.elements.service.defaultValue = 'Unsupported service'; h.submit(); assert.match(h.message.textContent, /check the requested service/); assert.equal(h.requests.length, 0); assert.equal(h.events.length, 0);
});
test('duplicate submission is blocked while pending and after acceptance', async () => {
  let resolve; const h = init('business', { fetcher: () => new Promise(r => { resolve = r; }) }); h.fill(); h.submit(); h.submit();
  assert.equal(h.requests.length, 1); assert.equal(h.button.disabled, true); assert.equal(h.attrs['aria-busy'], 'true'); assert.equal(h.elements.email.readOnly, true);
  resolve({ ok: true, status: 200 }); await tick(); h.fill(); h.submit(); assert.equal(h.requests.length, 1); assert.equal(h.events.length, 1);
});
for (const status of [429, 500]) test('HTTP ' + status + ' retains every input and never records a lead', async () => {
  const h = init('business', { fetcher: () => Promise.resolve({ ok: false, status }) }); h.fill(); h.elements.business.value = 'Fixture business'; h.elements.message.value = 'Synthetic details'; h.submit(); await tick();
  assert.equal(h.elements.name.value, 'Synthetic QA'); assert.equal(h.elements.email.value, 'fixture@example.invalid'); assert.equal(h.elements.business.value, 'Fixture business'); assert.equal(h.elements.message.value, 'Synthetic details');
  assert.equal(h.button.disabled, false); assert.equal(h.elements.email.readOnly, false); assert.equal(h.attrs['aria-busy'], undefined); assert.equal(h.focus(), 'status'); assert.equal(h.events.length, 0);
  assert.match(h.message.textContent, status === 429 ? /temporarily limited/ : /may have arrived/);
});
test('offline rejection retains inputs, explains uncertainty and can be explicitly retried', async () => {
  let offline = true; const h = init('business', { fetcher: () => offline ? Promise.reject(new Error('offline fixture')) : Promise.resolve({ ok: true, status: 200 }) }); h.fill(); h.submit(); await tick();
  assert.match(h.message.textContent, /Check your connection/); assert.match(h.message.textContent, /may have arrived/); assert.equal(h.elements.email.value, 'fixture@example.invalid'); assert.equal(h.events.length, 0);
  offline = false; h.submit(); await tick(); assert.equal(h.requests.length, 2); assert.equal(h.events.length, 1);
});
test('timeout aborts and a late success cannot replace the uncertain result', async () => {
  let resolve; const h = init('business', { fetcher: () => new Promise(r => { resolve = r; }) }); h.fill(); h.submit(); h.expire();
  assert.equal(h.requests[0].signal.aborted, true); assert.equal(h.elements.email.value, 'fixture@example.invalid'); assert.match(h.message.textContent, /in time/); const before = h.message.textContent;
  resolve({ ok: true, status: 200 }); await tick(); assert.equal(h.message.textContent, before); assert.equal(h.events.length, 0); assert.equal(h.button.disabled, false);
});
test('an old late response cannot finish a newer retry', async () => {
  const replies = []; const h = init('business', { fetcher: () => new Promise(resolve => replies.push(resolve)) }); h.fill(); h.submit(); h.expire(); h.submit();
  replies[0]({ ok: true, status: 200 }); await tick(); assert.equal(h.button.disabled, true); assert.equal(h.events.length, 0); assert.match(h.message.textContent, /Sending/);
  replies[1]({ ok: true, status: 200 }); await tick(); assert.equal(h.events.length, 1); assert.match(h.message.textContent, /reached our form service/);
});
test('synchronous transport and analytics errors leave truthful usable status', async () => {
  const bad = init('business', { fetcher() { throw new Error('Synthetic transport error'); } }); bad.fill(); bad.submit(); assert.equal(bad.button.disabled, false); assert.equal(bad.elements.email.value, 'fixture@example.invalid'); assert.equal(bad.events.length, 0);
  const analytics = init('business', { analyticsThrows: true }); analytics.fill(); analytics.submit(); await tick(); assert.match(analytics.message.textContent, /reached our form service/); assert.equal(analytics.button.disabled, true);
});
test('preview origins emit no receipt event and the actual shared guard preserves unrelated forms', async () => {
  const preview = init('business', { origin: 'http://localhost:3000' }); preview.fill(); preview.submit(); await tick(); assert.equal(preview.events.length, 0);
  const h = init(); h.fill(); h.submit(); await tick(); assert.equal(h.events.filter(e => e[1] === 'generate_lead').length, 0); h.captureUnmanaged(); assert.equal(h.events.filter(e => e[1] === 'generate_lead').length, 1);
});
for (const [page, service] of [
  ['wilmington-nc-web-design', 'Website project enquiry'],
  ['wilmington-nc-logo-design', 'Logo project enquiry']
]) {
  test(page + ': native POST, fixed service, consent separation and truthful scope', () => {
    const html = readFileSync(join(root, page + '.html'), 'utf8'), form = formMarkup(page), tag = form.slice(0, form.indexOf('>') + 1);
    assert.equal(attribute(tag, 'method'), 'post'); assert.equal(attribute(tag, 'action'), endpoint); assert.doesNotMatch(tag, /\bnovalidate\b/);
    const required = [...form.matchAll(/<input\b[^>]*>/g)].filter(m => /\srequired(?:\s|\/?>)/.test(m[0])).map(m => attribute(m[0], 'name'));
    assert.deepEqual(required, ['name', 'email']);
    assert.match(form, new RegExp('name="service" value="' + service + '"')); assert.match(form, new RegExp('name="source" value="/' + page + '"'));
    assert.match(form, /name="list" value="Business inquiry"/); assert.match(form, /data-sl-lead-managed="true"/); assert.match(form, /aria-atomic="true"/);
    assert.doesNotMatch(form, /\bchecked\b|name="(?:consent|newsletter)"|<select\b/);
    assert.doesNotMatch(html, /\$\d|hasOfferCatalog|Founding Client Program|data-bz-std|Creator Reel|Spotlight Story/);
    assert.match(html, /Existing written agreements remain unchanged/);
    assert.match(html, /href="\/business"/);
  });
  test(page + ': exact source/service, receipt-only success, no PII in URL or analytics', async () => {
    const h = init(page); h.fill(); h.submit(); await tick();
    assert.equal(h.requests.length, 1); const request = h.requests[0], payload = JSON.parse(request.body);
    assert.equal(request.url, endpoint); assert.equal(request.method, 'POST'); assert.equal(request.redirect, 'error');
    assert.equal(payload.source, '/' + page); assert.equal(payload.service, service); assert.equal(payload._subject, 'ShoreList business inquiry: ' + service);
    assert.equal(payload.list, 'Business inquiry'); assert.equal(payload.email, 'fixture@example.invalid'); assert.equal(payload.message, '');
    assert.match(h.message.textContent, /reached our form service/); assert.match(h.message.textContent, /No order, reservation, payment or subscription was created/);
    assert.equal(h.button.disabled, true); assert.equal(h.elements.email.value, ''); assert.equal(h.focus(), 'status');
    assert.deepEqual(h.events.map(e => e[1]), ['business_enquiry_request_accepted']);
    assert.doesNotMatch(JSON.stringify(h.events), /fixture@example\.invalid|Synthetic QA/);
    h.fill(); h.submit(); assert.equal(h.requests.length, 1);
  });
  test(page + ': invalid input, honeypot and fixed-service tampering never send', () => {
    const h = init(page); h.submit(); assert.equal(h.focus(), 'name'); h.fill(); h.elements.email.value = 'invalid'; h.submit(); assert.equal(h.focus(), 'email');
    h.fill(); h.elements._gotcha.value = 'bot'; h.submit(); assert.match(h.message.textContent, /not submitted/); h.elements._gotcha.value = '';
    h.elements.service.value = h.elements.service.defaultValue = 'Unsupported service'; h.submit(); assert.match(h.message.textContent, /check the requested service/);
    assert.equal(h.requests.length, 0); assert.equal(h.events.length, 0);
  });
  test(page + ': duplicate pending and timeout/late reply keep the uncertain state private', async () => {
    const replies = []; const h = init(page, { fetcher: () => new Promise(resolve => replies.push(resolve)) }); h.fill(); h.submit(); h.submit();
    assert.equal(h.requests.length, 1); assert.equal(h.elements.email.readOnly, true); assert.equal(h.attrs['aria-busy'], 'true'); h.expire();
    assert.equal(h.requests[0].signal.aborted, true); assert.equal(h.elements.email.value, 'fixture@example.invalid'); assert.match(h.message.textContent, /in time/);
    h.submit(); assert.equal(h.requests.length, 2); replies[0]({ ok: true, status: 200 }); await tick(); assert.equal(h.events.length, 0); assert.match(h.message.textContent, /Sending/);
    replies[1]({ ok: true, status: 200 }); await tick(); assert.equal(h.events.length, 1); assert.match(h.message.textContent, /reached our form service/);
  });
  test(page + ': HTTP and offline rejection retain inputs with no lead event', async () => {
    for (const fetcher of [() => Promise.resolve({ok:false,status:429}), () => Promise.resolve({ok:false,status:500}), () => Promise.reject(new Error('offline fixture'))]) {
      const h = init(page, { fetcher }); h.fill(); h.elements.message.value = 'Synthetic details'; h.submit(); await tick();
      assert.equal(h.elements.email.value, 'fixture@example.invalid'); assert.equal(h.elements.message.value, 'Synthetic details'); assert.equal(h.button.disabled, false);
      assert.equal(h.elements.email.readOnly, false); assert.equal(h.events.length, 0); assert.equal(h.focus(), 'status');
    }
  });
  test(page + ': missing enhancement leaves native POST and required validation', () => {
    for (const setting of [{ noFetch: true }, { noAbort: true }]) {
      const h = init(page, setting); assert.equal(h.submit(), 0); assert.equal(h.form.noValidate, false); assert.equal(h.attrs.method, 'post'); assert.equal(h.attrs.action, endpoint); assert.equal(h.button.disabled, false);
    }
  });
  test(page + ': preview receipt never enters production analytics', async () => {
    const h = init(page, { origin: 'https://deploy-preview-999--example.netlify.app' }); h.fill(); h.submit(); await tick();
    assert.equal(h.requests.length, 1); assert.equal(h.events.length, 0); assert.match(h.message.textContent, /reached our form service/);
  });
}

// Run the actual page analytics blocks: no substituted production-loader implementation.
function analyticsFixture(page, origin, options = {}) {
  const html = readFileSync(join(root, page + '.html'), 'utf8');
  const blocks = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)]
    .map(match => match[1]).filter(source => source.includes('googletagmanager.com/gtag/js') || source.includes("gtag('config'"));
  assert.equal(blocks.length, 2, 'execute both actual inline analytics blocks');
  const windowEvents = [], documentEvents = [], timers = [], idle = [], tags = [];
  if (options.existingTag) tags.push({ attributes: { 'data-sl-ga': '1' }, src: 'existing-tag-fixture' });
  const document = {
    querySelector(selector) { assert.equal(selector, 'script[data-sl-ga]'); return tags.find(tag => tag.attributes['data-sl-ga']) || null; },
    createElement(name) { assert.equal(name, 'script'); return { attributes: {}, setAttribute(key, value) { this.attributes[key] = value; } }; },
    head: { appendChild(tag) { tags.push(tag); } },
    addEventListener(name, callback, eventOptions) { documentEvents.push({ name, callback, eventOptions }); }
  };
  const context = { document, location: { origin },
    addEventListener(name, callback) { windowEvents.push({ name, callback }); },
    setTimeout(callback, delay) { timers.push({ callback, delay }); }
  };
  context.window = context;
  if (!options.noIdle) context.requestIdleCallback = callback => idle.push(callback);
  for (const source of blocks) runInNewContext(source, context);
  return { context, windowEvents, documentEvents, timers, idle, tags,
    load() { for (const event of windowEvents) if (event.name === 'load') event.callback(); },
    pointer() { for (const event of documentEvents) if (event.name === 'pointerdown') event.callback(); },
    timer() { for (const event of timers) event.callback(); },
    flushIdle() { for (const callback of idle) callback(); }
  };
}
for (const page of ['business', 'advertise', 'wilmington-nc-web-design', 'wilmington-nc-logo-design']) {
  test(page + ': actual inline analytics stay inactive on preview, localhost and other noncanonical origins', () => {
    for (const origin of ['https://deploy-preview-999--example.netlify.app', 'http://localhost:3000', 'http://127.0.0.1:8080', 'http://shorelist.net', 'https://shorelist.net.example.invalid']) {
      const h = analyticsFixture(page, origin); h.load(); h.pointer(); h.timer(); h.flushIdle();
      assert.equal(h.context.gtag, undefined, origin); assert.equal(h.context.dataLayer, undefined, origin);
      assert.equal(h.windowEvents.length, 0, origin + ': no load listener registered'); assert.equal(h.documentEvents.length, 0, origin + ': no pointer listener registered');
      assert.equal(h.timers.length, 0, origin); assert.equal(h.idle.length, 0, origin); assert.equal(h.tags.length, 0, origin);
    }
  });
  test(page + ': canonical analytics configure once and pointer/timer/idle loading is deduplicated', () => {
    const h = analyticsFixture(page, 'https://shorelist.net');
    assert.equal(h.context.dataLayer.filter(args => args[0] === 'js').length, 1);
    const configs = h.context.dataLayer.filter(args => args[0] === 'config'); assert.equal(configs.length, 1); assert.equal(configs[0][1], 'G-EN91RH3PZV');
    assert.equal(h.tags.length, 0, 'loading is deferred'); h.load();
    assert.equal(h.timers.length, 1); assert.equal(h.timers[0].delay, 5000);
    assert.equal(h.documentEvents.length, 1); assert.equal(h.documentEvents[0].name, 'pointerdown'); assert.equal(h.documentEvents[0].eventOptions.once, true); assert.equal(h.documentEvents[0].eventOptions.passive, true);
    h.pointer(); h.pointer(); h.timer(); h.flushIdle();
    assert.equal(h.tags.length, 1); assert.equal(h.tags[0].src, 'https://www.googletagmanager.com/gtag/js?id=G-EN91RH3PZV'); assert.equal(h.tags[0].async, true); assert.equal(h.tags[0].attributes['data-sl-ga'], '1');
    assert.equal(h.context.dataLayer.filter(args => args[0] === 'config').length, 1);
  });
  test(page + ': canonical idle fallback and an existing analytics tag preserve single loading', () => {
    const idleFirst = analyticsFixture(page, 'https://shorelist.net'); idleFirst.load(); idleFirst.timer(); assert.equal(idleFirst.tags.length, 0); idleFirst.flushIdle(); idleFirst.pointer(); assert.equal(idleFirst.tags.length, 1);
    const noIdle = analyticsFixture(page, 'https://shorelist.net', { noIdle: true }); noIdle.load(); noIdle.timer(); noIdle.pointer(); assert.equal(noIdle.tags.length, 1);
    const existing = analyticsFixture(page, 'https://shorelist.net', { existingTag: true }); existing.load(); existing.pointer(); existing.timer(); existing.flushIdle(); assert.equal(existing.tags.length, 1); assert.equal(existing.tags[0].src, 'existing-tag-fixture');
  });
}
test('first edit of each form counts once as an enquiry start, with no field values', async () => {
  const h = init('advertise'); h.pick('Mobile Enquiry Audit');
  assert.equal(typeof h.formListener('input'), 'function');
  h.elements.name.value = 'Synthetic QA'; h.formListener('input')(); h.formListener('input')();
  const starts = h.events.filter(e => e[1] === 'business_enquiry_start');
  assert.equal(starts.length, 1); assert.equal(starts[0][2].service, 'Mobile Enquiry Audit'); assert.equal(starts[0][2].page, '/advertise'); assert.equal(starts[0][2].form_id, 'enquire');
  h.fill(); h.submit(); await tick(); h.formListener('input')();
  assert.equal(h.events.filter(e => e[1] === 'business_enquiry_start').length, 1);
  assert.doesNotMatch(JSON.stringify(h.events), /fixture@example\.invalid|Synthetic QA/);
  const offSite = init('business', { origin: 'https://deploy-preview.example' }); offSite.formListener('input')();
  assert.equal(offSite.events.length, 0);
});
test('an offer link selects the form its own anchor points to', () => {
  const script = readFileSync(join(root, 'business.js'), 'utf8');
  function fakeForm(id, service) {
    const svc = { name: 'service', type: 'hidden', value: service, defaultValue: service };
    return { id, elements: { service: svc, name: { focus() { focusedId = id; } }, email: {} }, getAttribute() { return null; }, hasAttribute(a) { return a === 'data-bz-form'; },
      querySelector(q) { return q === 'input[name="name"]' ? this.elements.name : null; }, querySelectorAll() { return []; }, addEventListener() {}, setAttribute() {} };
  }
  let focusedId = ''; const events = [], clicks = [];
  const pilot = fakeForm('enquire', 'Spotlight founding pilot'), single = fakeForm('test-placement-enquire', 'Spotlight test placement');
  const section = { hasAttribute() { return false; }, querySelector(q) { return q === '[data-bz-form]' ? single : null; } };
  const document = { body: { classList: { contains() { return false; } } }, addEventListener(n, cb) { if (n === 'click') clicks.push(cb); },
    getElementById(id) { return id === 'test-placement' ? section : id === 'enquire' ? pilot : null; }, querySelector() { return pilot; }, querySelectorAll() { return []; } };
  runInNewContext(script, { document, location: { origin: 'https://shorelist.net', pathname: '/business' }, gtag(...a) { events.push(a); }, setTimeout(cb) { cb(); } });
  const link = (href, value) => ({ target: { closest() { return { getAttribute(a) { return a === 'href' ? href : value; } }; } } });
  clicks[0](link('#test-placement', 'Spotlight test placement'));
  assert.equal(focusedId, 'test-placement-enquire'); assert.deepEqual(events.map(e => e[2].service), ['Spotlight test placement']);
  clicks[0](link('#enquire', 'Spotlight founding pilot'));
  assert.equal(focusedId, 'enquire'); assert.equal(events.length, 2);
});
