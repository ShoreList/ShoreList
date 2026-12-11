import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'business-brief.html'), 'utf8');
const source = fs.readFileSync(path.join(root, 'business.html'), 'utf8');

function script(id) {
  const found = html.match(new RegExp('<script\\b[^>]*id="' + id + '"[^>]*>([\\s\\S]*?)<\\/script>'));
  assert.ok(found, `script ${id} exists`);
  return found[1];
}

const catalogText = script('brief-catalog');
const catalog = JSON.parse(catalogText);
const foundingNow = Date.UTC(2026, 11, 10, 12);
const foundingEnd = Date.UTC(2027, 1, 1, 5);
class FoundingDate extends Date { static now() { return foundingNow; } }
const context = vm.createContext({
  Date: FoundingDate,
  window: {},
  document: { getElementById(id) { assert.equal(id, 'brief-catalog'); return { textContent: catalogText }; } }
});
vm.runInContext(script('brief-core'), context, { filename: 'business-brief.html:brief-core', timeout: 1000 });
const model = context.window.ShoreListBrief;
const plain = value => JSON.parse(JSON.stringify(value));

test('dated snapshot names, currencies and prices match the existing service catalog', () => {
  const structured = [...source.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map(match => JSON.parse(match[1]));
  const service = structured.find(item => item['@type'] === 'Service');
  assert.ok(service?.hasOfferCatalog?.itemListElement);
  assert.equal(catalog.snapshotDate, '2026-12-10');
  assert.equal(catalog.sourceUrl, 'https://shorelist.net/business#prices');
  assert.match(catalog.sourceRevision, /^[a-f0-9]{40}$/);
  assert.equal(catalog.currency, 'USD');
  assert.equal(catalog.services.length, 3);
  for (const item of catalog.services) {
    const published = service.hasOfferCatalog.itemListElement.find(offer => offer.name === item.name);
    assert.ok(published, `${item.name} is a published service`);
    assert.equal(item.amountCents, Number(published.price) * 100, `${item.name} price parity`);
    assert.equal(catalog.currency, published.priceCurrency);
    if (item.standardAmountCents) assert.equal(published.priceValidUntil, '2027-01-31');
  }
  assert.equal(catalog.services.find(item => item.id === 'website').billing, 'one-time');
  assert.equal(catalog.services.find(item => item.id === 'brand').billing, 'one-time');
  assert.equal(catalog.services.find(item => item.id === 'care').billing, 'monthly');
});

test('every goal combination keeps exact one-time and monthly costs separate', () => {
  const ids = ['website', 'brand', 'care'];
  for (let bits = 0; bits < 8; bits += 1) {
    const goals = ids.filter((id, index) => (bits & (1 << index)) !== 0);
    for (const includeMonthly of [false, true]) {
      const result = model.calculate({ goals, includeMonthly });
      assert.equal(result.oneTimeCents, (goals.includes('website') ? 125000 : 0) + (goals.includes('brand') ? 37500 : 0));
      assert.equal(result.monthlyCents, goals.includes('care') && includeMonthly ? 12900 : 0);
      assert.equal(result.services.length, goals.length - (goals.includes('care') && !includeMonthly ? 1 : 0));
      assert.equal(result.excludedMonthly.length, goals.includes('care') && !includeMonthly ? 1 : 0);
    }
  }
});

test('monthly opt-in alone adds nothing, and values other than true cannot include recurring services', () => {
  assert.equal(model.calculate({ goals: [], includeMonthly: true }).monthlyCents, 0);
  for (const includeMonthly of [undefined, null, false, 'true', 1, {}, []]) {
    const result = model.calculate({ goals: ['care'], includeMonthly });
    assert.equal(result.monthlyCents, 0);
    assert.equal(result.services.length, 0);
  }
});

test('duplicate or unknown goals cannot create duplicate charges or substitute arbitrary services', () => {
  const result = model.calculate({ goals: ['website', 'website', 'care', 'care', '__proto__', '<script>'], includeMonthly: true });
  assert.equal(result.oneTimeCents, 125000);
  assert.equal(result.monthlyCents, 12900);
  assert.equal(result.services.length, 2);
  assert.deepEqual(plain(result.services.map(item => item.id)), ['website', 'care']);
  assert.equal(model.calculate({ goals: 'website', includeMonthly: false }).oneTimeCents, 0);
});

test('reset state is fresh, empty and opted out without changing earlier state', () => {
  const state = model.initialState();
  state.goals.push('care');
  state.includeMonthly = true;
  const reset = model.initialState();
  assert.deepEqual(plain(reset), { goals: [], includeMonthly: false });
  assert.equal(model.calculate(reset).monthlyCents, 0);
  assert.equal(model.calculate(state).monthlyCents, 12900);
  assert.equal(model.calculate().services.length, 0);
});

test('export includes the real selected scope, explicit opt-in, totals, source, date and open questions', () => {
  const text = model.buildText({ goals: ['website', 'brand', 'care'], includeMonthly: true });
  assert.match(text, /Starter Website: \$1,250 one time/);
  assert.match(text, /Logo Refresh: \$375 one time/);
  assert.match(text, /Site Care: \$129 per month/);
  assert.match(text, /One-time total: \$1,625\nMonthly total: \$129 per month/);
  assert.match(text, /Monthly services opted in for this brief: yes/);
  assert.match(text, /Catalog snapshot: 2026-12-10/);
  assert.ok(text.includes(catalog.sourceUrl));
  assert.ok(!text.includes(catalog.sourceRevision), 'internal commit stays out of customer copy');
  assert.match(text, /QUESTIONS BEFORE A QUOTE/);
  assert.match(text, /up to one hour of edits/i);
  assert.match(text, /Preparing, copying or downloading this brief does not send an enquiry/);
  assert.match(text, /Not a quote, order, enrollment or automated site audit/);
  assert.match(text, /Taxes, domain costs, paid software/);
  assert.equal((text.match(/^- Starter Website:/gm) || []).length, 1);
});

test('founding prices expire at the exact Eastern cutoff in calculations, exports and enquiry payloads', () => {
  assert.equal(Date.parse(catalog.foundingEndsAt), foundingEnd);
  const state = { goals: ['website', 'brand', 'care'], includeMonthly: true };
  const fields = { name: 'Test Customer', business: 'Test Business', email: 'test@example.com' };
  for (const [timestamp, foundingActive, oneTimeCents, websitePrice, logoPrice] of [
    [foundingEnd - 1, true, 162500, '$1,250', '$375'],
    [foundingEnd, false, 190000, '$1,450', '$450'],
    [foundingEnd + 1, false, 190000, '$1,450', '$450']
  ]) {
    const result = model.calculate(state, timestamp);
    assert.equal(result.pricing.foundingActive, foundingActive);
    assert.equal(result.oneTimeCents, oneTimeCents);
    assert.equal(result.monthlyCents, 12900);
    const text = model.buildText(state, timestamp);
    assert.ok(text.includes('Starter Website: ' + websitePrice + ' one time'));
    assert.ok(text.includes('Logo Refresh: ' + logoPrice + ' one time'));
    assert.ok(text.includes('One-time total: ' + model.money(oneTimeCents)));
    assert.ok(text.includes('Rate basis: ' + (foundingActive ? 'Founding rates' : 'Standard rates')));
    assert.match(text, /Preparing or sending an enquiry does not reserve a rate/);
    const inquiry = model.buildInquiry(state, fields, timestamp);
    assert.equal(inquiry.valid, true);
    assert.equal(inquiry.brief, text);
    assert.equal(inquiry.payload.message, text);
    assert.equal(model.calculate({ goals: state.goals, includeMonthly: false }, timestamp).monthlyCents, 0);
  }
  for (const invalid of [NaN, Infinity, -Infinity]) {
    assert.equal(model.pricingAt(invalid).foundingActive, false, 'an invalid clock never grants the founding rate');
    assert.equal(model.calculate(state, invalid).oneTimeCents, 190000);
  }
});

test('the actual shared business helper uses the same exclusive cutoff without losing the final second', () => {
  const runtime = fs.readFileSync(path.join(root, 'business-tools.js'), 'utf8');
  function runAt(timestamp) {
    const day = { textContent: '' };
    const line = { textContent: 'Founding rates' };
    const price = { textContent: '$1,250', getAttribute: () => '$1,450' };
    const priceHtml = { innerHTML: '$375', getAttribute: () => '$450' };
    const documentElement = { className: '' };
    const groups = { '[data-bz-days]': [day], '[data-bz-founding-line]': [line], '[data-bz-std]': [price], '[data-bz-std-html]': [priceHtml] };
    vm.runInNewContext(runtime, {
      Date: class extends Date { static now() { return timestamp; } },
      document: { documentElement, querySelectorAll: selector => groups[selector] || [], querySelector: () => null }
    }, { filename: 'business-tools.js', timeout: 1000 });
    return { day, line, price, priceHtml, documentElement };
  }
  const before = runAt(foundingEnd - 1);
  assert.equal(before.day.textContent, ' Final day.');
  assert.equal(before.price.textContent, '$1,250');
  assert.equal(before.priceHtml.innerHTML, '$375');
  assert.doesNotMatch(before.documentElement.className, /bz-ended/);
  const after = runAt(foundingEnd);
  assert.match(after.documentElement.className, /bz-ended/);
  assert.match(after.line.textContent, /Standard published rates apply/);
  assert.equal(after.price.textContent, '$1,450');
  assert.equal(after.priceHtml.innerHTML, '$450');
});

test('a deferred monthly goal exports as excluded and carries no recurring cost', () => {
  const text = model.buildText({ goals: ['care'], includeMonthly: false });
  assert.match(text, /No services included/);
  assert.match(text, /EXCLUDED MONTHLY OPTIONS/);
  assert.match(text, /Site Care is excluded because monthly services were not opted in/);
  assert.match(text, /Monthly total: \$0 per month/);
  assert.doesNotMatch(text, /Site Care: \$129/);
});

test('static and interactive pricing is truthful, with no-JavaScript fallback and customer metadata', () => {
  assert.match(html, /name="robots" content="index,follow"/);
  assert.match(html, /<title>Plan Your Business Project \| ShoreList<\/title>/);
  assert.doesNotMatch(html, /Working prototype|Business Lab/);
  assert.match(html, /rel="canonical" href="https:\/\/shorelist.net\/business-brief"/);
  assert.match(html, /id="brief-workspace"[^>]*hidden/);
  assert.match(html, /id="static-guide"/);
  assert.match(html, /<noscript>[\s\S]*JavaScript is off/);
  assert.match(html, /<noscript>[\s\S]*href="mailto:rj@shorelist.net"/);
  assert.match(html, /id="enquiry-step"[^>]*hidden/);
  assert.match(html, /type="button" id="download-enquiry-brief"/);
  assert.match(html, /type="button" id="copy-enquiry-brief"/);
  assert.match(html, /id="project-enquiry" action="https:\/\/formspree.io\/f\/xeevzzqd" method="POST"/);
  assert.match(html, /id="include-monthly"(?![^>]*checked)/);
  assert.match(html, /id="download-brief" disabled/);
  assert.match(html, /role="status" aria-live="polite"/);
  for (const item of catalog.services) {
    const fallbackPrice = html.match(new RegExp('data-price-for="' + item.id + '">([^<]+)'));
    assert.ok(fallbackPrice);
    assert.ok(fallbackPrice[1].includes(model.money(item.amountCents)));
    if (item.standardAmountCents) assert.ok(fallbackPrice[1].includes(model.money(item.standardAmountCents)), 'no-JavaScript copy includes the later standard rate');
    assert.ok(html.includes('id="' + item.id + '-price">' + fallbackPrice[1]));
  }
  assert.ok(fs.existsSync(path.join(root, 'og-home.jpg')));
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(ids.length, new Set(ids).size, 'unique IDs');
});

test('runtime is self-contained, parses, fits the static-page budget, and does not persist selections', () => {
  const runtime = script('brief-core') + '\n' + script('brief-ui');
  new vm.Script(runtime);
  assert.doesNotMatch(html, /<script\b[^>]*\bsrc=/i);
  assert.doesNotMatch(runtime, /\b(XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|indexedDB)\b/);
  assert.doesNotMatch(script('brief-core'), /\bfetch\b/);
  assert.match(script('brief-ui'), /addEventListener\('submit'/);
  assert.match(script('brief-ui'), /controller.abort\(\); \}, 15000\)/);
  const formRuntime = fs.readFileSync(path.join(root, 'business.js'), 'utf8');
  const existingEndpoint = formRuntime.match(/fetch\('(https:\/\/formspree.io\/f\/[a-z]+)'/)[1];
  assert.ok(script('brief-ui').includes("fetch('" + existingEndpoint + "'"));
  assert.doesNotMatch(runtime, /\.innerHTML\s*=/);
  assert.doesNotMatch(html, /[\u2013\u2014]/);
  assert.ok(gzipSync(Buffer.from(html)).length < 15000, 'whole standalone page under 15 KB gzip');
});

test('enquiry requires a goal and bounded valid contact details; it never fabricates missing information', () => {
  const validFields = { name: 'Test Customer', business: 'Test Business', email: 'test@example.com', notes: 'A test brief only.' };
  assert.equal(model.buildInquiry({ goals: [], includeMonthly: false }, validFields).valid, false);
  for (const fields of [
    {},
    { ...validFields, name: '   ' },
    { ...validFields, business: '' },
    { ...validFields, email: 'invalid' },
    { ...validFields, email: 'a@b.invalid\nother@example.com' },
    { ...validFields, name: 'a'.repeat(101) },
    { ...validFields, business: 'a'.repeat(161) },
    { ...validFields, notes: 'a'.repeat(1201) },
    { ...validFields, _gotcha: 'bot' }
  ]) {
    const result = model.buildInquiry({ goals: ['website'], includeMonthly: false }, fields);
    assert.equal(result.valid, false);
    assert.equal(result.payload, null);
    assert.ok(result.errors.length > 0);
  }
});

test('enquiry payload contains the exact reviewed brief and preserves the existing endpoint schema', () => {
  const state = { goals: ['website', 'brand', 'care'], includeMonthly: false };
  const result = model.buildInquiry(state, { name: ' Test Customer ', business: ' Test Business ', email: ' test@example.com ', notes: ' A supplied test note. ' });
  assert.equal(result.valid, true);
  assert.equal(result.brief, model.buildText(state));
  assert.equal(result.payload.message, result.brief + '\nADDITIONAL NOTES\nA supplied test note.\n');
  assert.equal(result.payload.name, 'Test Customer');
  assert.equal(result.payload.business, 'Test Business');
  assert.equal(result.payload.email, 'test@example.com');
  assert.equal(result.payload.service, 'Starter Website, Logo Refresh');
  assert.equal(result.payload.list, 'Business inquiry');
  assert.equal(result.payload.source, '/business-brief');
  assert.deepEqual(Object.keys(result.payload).sort(), ['_subject', 'budget', 'business', 'email', 'list', 'message', 'name', 'phone', 'service', 'source'].sort());
  assert.match(result.payload.message, /Monthly total: \$0 per month/);
  assert.match(result.payload.message, /Site Care is excluded/);
});

test('enquiry text retains the complete brief even when it is longer than the other page message field', () => {
  const state = { goals: ['website', 'brand', 'care'], includeMonthly: true };
  const result = model.buildInquiry(state, { name: 'Test Customer', business: 'Test Business', email: 'test@example.com', notes: 'x'.repeat(1200) });
  assert.equal(result.valid, true);
  assert.ok(result.payload.message.length > 2000);
  assert.ok(result.payload.message.startsWith(model.buildText(state)));
  assert.ok(result.payload.message.endsWith('x'.repeat(1200) + '\n'));
});
