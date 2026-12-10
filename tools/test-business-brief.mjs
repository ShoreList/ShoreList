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
const context = vm.createContext({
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
  assert.equal(catalog.snapshotDate, '2026-12-09');
  assert.equal(catalog.sourceUrl, 'https://shorelist.net/business#prices');
  assert.match(catalog.sourceRevision, /^[a-f0-9]{40}$/);
  assert.equal(catalog.currency, 'USD');
  assert.equal(catalog.services.length, 3);
  for (const item of catalog.services) {
    const published = service.hasOfferCatalog.itemListElement.find(offer => offer.name === item.name);
    assert.ok(published, `${item.name} is a published service`);
    assert.equal(item.amountCents, Number(published.price) * 100, `${item.name} price parity`);
    assert.equal(catalog.currency, published.priceCurrency);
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
      assert.equal(result.oneTimeCents, (goals.includes('website') ? 145000 : 0) + (goals.includes('brand') ? 45000 : 0));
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
  assert.equal(result.oneTimeCents, 145000);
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
  assert.match(text, /Starter Website: \$1,450 one time/);
  assert.match(text, /Logo Refresh: \$450 one time/);
  assert.match(text, /Site Care: \$129 per month/);
  assert.match(text, /One-time total: \$1,900\nMonthly total: \$129 per month/);
  assert.match(text, /Monthly services opted in for this brief: yes/);
  assert.match(text, /Catalog snapshot: 2026-12-09/);
  assert.ok(text.includes(catalog.sourceUrl));
  assert.ok(text.includes(catalog.sourceRevision));
  assert.match(text, /QUESTIONS BEFORE A QUOTE/);
  assert.match(text, /up to one hour of edits/i);
  assert.match(text, /No information has been sent to ShoreList/);
  assert.match(text, /Not a quote, order, enrollment or automated site audit/);
  assert.match(text, /Taxes, domain costs, paid software/);
  assert.equal((text.match(/^- Starter Website:/gm) || []).length, 1);
});

test('a deferred monthly goal exports as excluded and carries no recurring cost', () => {
  const text = model.buildText({ goals: ['care'], includeMonthly: false });
  assert.match(text, /No services included/);
  assert.match(text, /EXCLUDED MONTHLY OPTIONS/);
  assert.match(text, /Site Care is excluded because monthly services were not opted in/);
  assert.match(text, /Monthly total: \$0 per month/);
  assert.doesNotMatch(text, /Site Care: \$129/);
});

test('static and interactive pricing is truthful, with no-JavaScript fallback and preview metadata', () => {
  assert.match(html, /name="robots" content="noindex,nofollow"/);
  assert.match(html, /rel="canonical" href="https:\/\/shorelist.net\/business-brief.html"/);
  assert.match(html, /id="brief-workspace"[^>]*hidden/);
  assert.match(html, /id="static-guide"/);
  assert.match(html, /<noscript>[\s\S]*JavaScript is off/);
  assert.match(html, /id="include-monthly"(?![^>]*checked)/);
  assert.match(html, /id="download-brief" disabled/);
  assert.match(html, /role="status" aria-live="polite"/);
  for (const item of catalog.services) {
    const fallbackPrice = html.match(new RegExp('data-price-for="' + item.id + '">([^<]+)'));
    assert.ok(fallbackPrice);
    assert.ok(fallbackPrice[1].includes(model.money(item.amountCents)));
    assert.ok(html.includes('id="' + item.id + '-price">' + fallbackPrice[1]));
  }
  assert.ok(fs.existsSync(path.join(root, 'og-home.jpg')));
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(ids.length, new Set(ids).size, 'unique IDs');
});

test('runtime is self-contained, parses, fits the static-page budget, and does not send or persist selections', () => {
  const runtime = script('brief-core') + '\n' + script('brief-ui');
  new vm.Script(runtime);
  assert.doesNotMatch(html, /<script\b[^>]*\bsrc=/i);
  assert.doesNotMatch(runtime, /\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|indexedDB)\b/);
  assert.doesNotMatch(html, /<form\b/i);
  assert.doesNotMatch(runtime, /\.innerHTML\s*=/);
  assert.doesNotMatch(html, /[\u2013\u2014]/);
  assert.ok(gzipSync(Buffer.from(html)).length < 15000, 'whole standalone page under 15 KB gzip');
});
