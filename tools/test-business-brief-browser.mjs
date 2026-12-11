/**
 * Genuine Chromium interaction evidence for the standalone preview.
 * Run with Puppeteer 23.11.1 installed ephemerally by CI, not as a site dependency.
 * Usage: node tools/test-business-brief-browser.mjs --output /tmp/brief-proof
 * Optional: CHROME_BIN or PUPPETEER_EXECUTABLE_PATH for an existing browser.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import puppeteer from 'puppeteer';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outputIndex = process.argv.indexOf('--output');
const output = path.resolve(outputIndex === -1 ? path.join(root, 'artifacts/business-brief') : process.argv[outputIndex + 1]);
await fs.mkdir(output, { recursive: true });
// A fresh directory prevents a previous run's file from making a failed download pass.
const downloadDirectory = await fs.mkdtemp(path.join(output, 'downloads-'));
const report = { startedAt: new Date().toISOString(), scope: 'Project planner in local Chromium. Enquiry endpoint is intercepted: no live submissions, inbox delivery, production or field-performance claim.', checks: [], screenshots: [], errors: [] };
const headers = await fs.readFile(path.join(root, '_headers'), 'utf8');
const csp = headers.match(/^\s*Content-Security-Policy:\s*(.+)$/m)?.[1];
assert.ok(csp, 'test applies the repository CSP');
const routes = new Map([
  ['/business-brief', ['business-brief.html', 'text/html; charset=utf-8']],
  ['/business', ['business.html', 'text/html; charset=utf-8']],
  ['/favicon.ico', ['favicon.ico', 'image/x-icon']]
]);
const server = http.createServer(async (request, response) => {
  const route = routes.get(new URL(request.url, 'http://localhost').pathname);
  if (!route || !['GET', 'HEAD'].includes(request.method)) { response.writeHead(404); response.end('Not found'); return; }
  try {
    const data = await fs.readFile(path.join(root, route[0]));
    response.writeHead(200, { 'Content-Type': route[1], 'Content-Security-Policy': csp, 'Cache-Control': 'no-store' });
    response.end(request.method === 'HEAD' ? undefined : data);
  } catch { response.writeHead(404); response.end('Not found'); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const url = origin + '/business-brief';
let browser;
const foundingNow = Date.UTC(2026, 11, 10, 12);
const foundingEnd = Date.UTC(2027, 1, 1, 5);

async function installPricingClock(page) {
  // Freeze only the page's pricing clock. Browser timers and Node timings stay real.
  await page.evaluateOnNewDocument(timestamp => {
    window.__briefTestNow = timestamp;
    Date.now = () => window.__briefTestNow;
  }, foundingNow);
}

async function check(name, work) {
  try {
    const evidence = await work();
    report.checks.push({ name, status: 'PASS', ...(evidence ? { evidence } : {}) });
  } catch (error) {
    report.checks.push({ name, status: 'FAIL', error: error.message });
  }
}

async function screenshot(page, name) {
  await page.screenshot({ path: path.join(output, name), fullPage: true });
  report.screenshots.push(name);
}

async function totals(page) {
  return page.evaluate(() => ({
    oneTime: document.querySelector('#one-time-total').textContent,
    monthly: document.querySelector('#monthly-total').textContent,
    items: [...document.querySelectorAll('#service-list li')].map(item => item.dataset.service)
  }));
}

async function downloadedText(page, selector) {
  // Each action gets a fresh folder, so an earlier export cannot satisfy this check.
  const directory = await fs.mkdtemp(path.join(downloadDirectory, 'export-'));
  const session = await page.createCDPSession();
  try {
    await session.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: directory });
    await page.click(selector);
    const file = path.join(directory, 'shorelist-growth-brief.txt');
    for (let attempt = 0; attempt < 50; attempt += 1) {
      try { return { text: await fs.readFile(file, 'utf8'), file: path.relative(output, file) }; }
      catch { await delay(100); }
    }
    assert.fail('The requested browser export did not produce a new file');
  } finally { await session.detach(); }
}

async function nativeCopy(page, buttonSelector, statusSelector) {
  // overridePermissions denies omitted permissions. Plain-text writes use the
  // distinct sanitized-write permission; read/write alone does not grant it.
  await browser.defaultBrowserContext().overridePermissions(origin, ['clipboard-read', 'clipboard-write', 'clipboard-sanitized-write']);
  await page.bringToFront();
  const environment = await page.evaluate(async () => ({
    secure: isSecureContext,
    focused: document.hasFocus(),
    clipboardAvailable: typeof navigator.clipboard?.writeText === 'function',
    readPermission: (await navigator.permissions.query({ name: 'clipboard-read' })).state,
    writePermission: (await navigator.permissions.query({ name: 'clipboard-write' })).state
  }));
  assert.equal(environment.clipboardAvailable, true, 'native clipboard API is available');
  assert.equal(environment.readPermission, 'granted', 'native clipboard read permission is granted');
  assert.equal(environment.writePermission, 'granted', 'native text-write permission is granted');
  assert.equal(environment.focused, true, 'native clipboard check uses the foreground page');
  await page.$eval(statusSelector, element => { element.textContent = ''; });
  await page.click(buttonSelector);
  await page.waitForFunction(selector => {
    const text = document.querySelector(selector).textContent;
    return text.includes('Project brief copied') || text.includes('Use your device copy command');
  }, {}, statusSelector);
  const outcome = await page.$eval(statusSelector, element => element.textContent);
  assert.match(outcome, /Project brief copied/, `Native copy used a fallback: ${JSON.stringify({ ...environment, outcome })}`);
  return page.evaluate(() => navigator.clipboard.readText());
}

async function copiedEnquiryText(page) {
  return nativeCopy(page, '#copy-enquiry-brief', '#enquiry-export-status');
}

// Every enquiry request is intercepted. This harness must never contact the live inbox.
async function formFixture() {
  const page = await browser.newPage();
  await installPricingClock(page);
  page.setDefaultTimeout(25000);
  await page.setViewport({ width: 390, height: 844 });
  const fixture = { page, mode: 'success', posts: [], pending: [], unexpected: [], errors: [] };
  page.on('pageerror', error => fixture.errors.push(error.message));
  await page.evaluateOnNewDocument(() => {
    window.__cspViolations = [];
    document.addEventListener('securitypolicyviolation', event => window.__cspViolations.push(event.violatedDirective));
  });
  const cors = { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type, accept' };
  fixture.respond = request => request.respond({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ ok: true }) });
  await page.setRequestInterception(true);
  page.on('request', request => {
    if (request.url().startsWith(origin) || request.url().startsWith('blob:')) { request.continue(); return; }
    if (request.url() !== 'https://formspree.io/f/xeevzzqd') {
      fixture.unexpected.push(request.url());
      request.abort();
      return;
    }
    if (request.method() === 'OPTIONS') {
      request.respond({ status: 204, headers: cors });
      return;
    }
    if (request.method() !== 'POST') { fixture.unexpected.push(request.method()); request.abort(); return; }
    fixture.posts.push(JSON.parse(request.postData()));
    if (fixture.mode === 'hold') { fixture.pending.push(request); return; }
    if (fixture.mode === 'network') { request.abort('failed'); return; }
    const status = typeof fixture.mode === 'number' ? fixture.mode : 200;
    request.respond({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(status === 200 ? { ok: true } : { errors: [{ message: 'Mock provider failure' }] }) });
  });
  await page.goto(url, { waitUntil: 'networkidle0' });
  await page.click('#goal-website');
  await page.click('#goal-brand');
  await page.click('#goal-care');
  await page.click('#include-monthly');
  assert.equal(fixture.posts.length, 0);
  await page.click('#continue-enquiry');
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'enquiry-heading');
  assert.equal(await page.$eval('#brief-workspace', element => element.hidden), true);
  assert.equal(await page.$eval('#enquiry-step', element => element.hidden), false);
  fixture.brief = await page.$eval('#enquiry-brief', element => element.value);
  fixture.fill = async () => {
    await page.type('#contact-name', 'Test Customer');
    await page.type('#contact-business', 'Test Business');
    await page.type('#contact-email', 'test@example.com');
    await page.type('#contact-notes', 'Test note, never sent to the live endpoint.');
  };
  fixture.verifyIsolation = async () => {
    assert.deepEqual(fixture.unexpected, []);
    assert.deepEqual(fixture.errors, []);
    assert.deepEqual(await page.evaluate(() => window.__cspViolations), []);
  };
  return fixture;
}

try {
  browser = await puppeteer.launch({
    headless: true,
    executablePath: process.env.CHROME_BIN || process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  report.browser = await browser.version();
  const page = await browser.newPage();
  await installPricingClock(page);
  page.setDefaultTimeout(10000);
  const requests = [];
  const externalRequests = [];
  page.on('pageerror', error => report.errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') report.errors.push(message.text()); });
  await page.setRequestInterception(true);
  page.on('request', request => {
    requests.push({ url: request.url(), method: request.method() });
    if (!request.url().startsWith(origin) && !request.url().startsWith('blob:')) {
      externalRequests.push(request.url());
      request.abort();
    } else request.continue();
  });
  await page.goto(url, { waitUntil: 'networkidle0' });
  await page.waitForSelector('#brief-workspace:not([hidden])');

  await check('All required widths have no horizontal overflow or clipped control labels', async () => {
    const results = [];
    for (const width of [320, 360, 375, 390, 402, 430, 768, 1024, 1440, 1920]) {
      await page.setViewport({ width, height: 844, deviceScaleFactor: 1 });
      const dimensions = await page.evaluate(() => ({
        viewport: innerWidth,
        document: document.documentElement.scrollWidth,
        clipped: [...document.querySelectorAll('.goal-title, .button')].filter(element => element.scrollWidth > element.clientWidth + 1).map(element => element.textContent.trim())
      }));
      assert.ok(dimensions.document <= width, JSON.stringify(dimensions));
      assert.deepEqual(dimensions.clipped, []);
      results.push(dimensions);
      await screenshot(page, `${width}-initial.png`);
    }
    return results;
  });

  await check('Every visible pointer target is at least 44 by 44 CSS pixels', async () => {
    await page.setViewport({ width: 390, height: 844 });
    const violations = await page.evaluate(() => {
      return [...document.querySelectorAll('a, button, input, summary')].filter(element => {
        if (!element.getClientRects().length || element.closest('[hidden]') || element.classList.contains('skip-link')) return false;
        if (element.tagName === 'SUMMARY' && element.closest('[hidden]')) return false;
        return true;
      }).map(element => {
        const target = element.type === 'checkbox' ? document.querySelector(`label[for="${element.id}"]`) : element;
        const box = target.getBoundingClientRect();
        return { id: element.id || element.textContent.trim(), width: box.width, height: box.height };
      }).filter(box => box.width < 44 || box.height < 44);
    });
    assert.deepEqual(violations, []);
  });

  await check('Keyboard navigation selects a goal, retains focus and shows a focus indicator', async () => {
    await page.reload({ waitUntil: 'networkidle0' });
    for (let count = 0; count < 25; count += 1) {
      await page.keyboard.press('Tab');
      if (await page.evaluate(() => document.activeElement?.id === 'goal-website')) break;
    }
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'goal-website');
    const focusStyle = await page.$eval('#goal-website', element => ({ style: getComputedStyle(element).outlineStyle, width: getComputedStyle(element).outlineWidth }));
    assert.equal(focusStyle.style, 'solid');
    assert.ok(parseFloat(focusStyle.width) >= 2);
    await page.keyboard.press('Space');
    assert.deepEqual(await totals(page), { oneTime: '$1,250', monthly: '$0', items: ['website'] });
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'goal-website');
    return focusStyle;
  });

  await check('Care goal cannot add recurring cost until explicit monthly opt-in', async () => {
    await page.click('#goal-care');
    assert.deepEqual(await totals(page), { oneTime: '$1,250', monthly: '$0', items: ['website'] });
    assert.equal(await page.$eval('#monthly-pending', element => element.hidden), false);
    await page.click('#include-monthly');
    assert.deepEqual(await totals(page), { oneTime: '$1,250', monthly: '$129', items: ['website', 'care'] });
    await page.click('#goal-brand');
    assert.deepEqual(await totals(page), { oneTime: '$1,625', monthly: '$129', items: ['website', 'brand', 'care'] });
    await screenshot(page, '390-selected.png');
    await page.setViewport({ width: 1280, height: 800 });
    await screenshot(page, '1280-selected.png');
  });

  await check('Native download contains exact selected scope, separate totals and source', async () => {
    const session = await page.createCDPSession();
    await session.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloadDirectory });
    await page.click('#download-brief');
    const downloaded = path.join(downloadDirectory, 'shorelist-growth-brief.txt');
    let content;
    for (let attempt = 0; attempt < 50; attempt += 1) {
      try { content = await fs.readFile(downloaded, 'utf8'); break; } catch { await delay(100); }
    }
    assert.ok(content, 'browser downloaded the text file');
    assert.match(content, /One-time total: \$1,625\nMonthly total: \$129 per month/);
    assert.match(content, /https:\/\/shorelist.net\/business#prices/);
    assert.match(content, /2026-12-10/);
    assert.match(content, /Preparing, copying or downloading this brief does not send an enquiry/);
    assert.match(content, /QUESTIONS BEFORE A QUOTE/);
    assert.equal(content, await page.$eval('#brief-text', element => element.value));
    return { file: path.relative(output, downloaded), bytes: Buffer.byteLength(content) };
  });

  await check('Unavailable download API leaves the complete selectable text visible', async () => {
    await page.evaluate(() => { window.originalCreateObjectURL = URL.createObjectURL; URL.createObjectURL = () => { throw new Error('Test unavailable download'); }; });
    await page.click('#download-brief');
    assert.equal(await page.$eval('#copy-brief', element => element.open && !element.hidden), true);
    assert.match(await page.$eval('#brief-status', element => element.textContent), /download could not start/);
    assert.match(await page.$eval('#brief-text', element => element.value), /One-time total: \$1,625/);
    await page.evaluate(() => { URL.createObjectURL = window.originalCreateObjectURL; delete window.originalCreateObjectURL; });
  });

  await check('Copy writes the full brief to the browser clipboard and denial selects a manual fallback', async () => {
    const clipboard = await nativeCopy(page, '#copy-brief-button', '#brief-status');
    assert.equal(clipboard, await page.$eval('#brief-text', element => element.value));
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.reject(new Error('Test clipboard denial')) } });
    });
    try {
      await page.click('#copy-brief-button');
      await page.waitForFunction(() => document.querySelector('#brief-status').textContent.includes('Use your device copy command'));
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'brief-text');
      assert.equal(await page.$eval('#brief-text', element => element.selectionEnd - element.selectionStart), clipboard.length);
    } finally { await page.evaluate(() => { delete navigator.clipboard; }); }
    return { clipboardCharacters: clipboard.length };
  });

  await check('Opting out removes monthly scope from screen and export', async () => {
    await page.click('#include-monthly');
    assert.deepEqual(await totals(page), { oneTime: '$1,625', monthly: '$0', items: ['website', 'brand'] });
    const text = await page.$eval('#brief-text', element => element.value);
    assert.match(text, /Site Care is excluded/);
    assert.doesNotMatch(text, /Site Care: \$129/);
  });

  await check('Clear resets every selection, disables export and removes old brief text', async () => {
    await page.click('#clear-brief');
    assert.deepEqual(await totals(page), { oneTime: '$0', monthly: '$0', items: [] });
    assert.equal(await page.$$eval('input:checked', elements => elements.length), 0);
    assert.equal(await page.$eval('#download-brief', element => element.disabled), true);
    assert.equal(await page.$eval('#brief-text', element => element.value), '');
    assert.equal(await page.$eval('#copy-brief', element => element.hidden && !element.open), true);
  });

  await check('Monthly opt-in without its goal adds no service', async () => {
    await page.click('#include-monthly');
    assert.deepEqual(await totals(page), { oneTime: '$0', monthly: '$0', items: [] });
    assert.equal(await page.$eval('#download-brief', element => element.disabled), true);
    await page.click('#clear-brief');
  });

  await check('After loading, selections and export text work offline without storage', async () => {
    await page.setOfflineMode(true);
    await page.click('#goal-brand');
    assert.deepEqual(await totals(page), { oneTime: '$375', monthly: '$0', items: ['brand'] });
    assert.match(await page.$eval('#brief-text', element => element.value), /Logo Refresh: \$375 one time/);
    await page.setOfflineMode(false);
  });

  await check('Back and forward within the page keep the explicit current selection', async () => {
    const before = await totals(page);
    await page.evaluate(() => { location.hash = 'brief-workspace'; });
    await page.goBack();
    await page.goForward();
    assert.deepEqual(await totals(page), before);
  });

  await check('Reduced motion and slow network leave the selector usable', async () => {
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    const session = await page.createCDPSession();
    await session.send('Network.enable');
    await session.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 200 * 1024, uploadThroughput: 75 * 1024 });
    const started = Date.now();
    await page.goto(url, { waitUntil: 'networkidle0' });
    await page.click('#goal-website');
    assert.equal((await totals(page)).oneTime, '$1,250');
    assert.equal(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), true);
    return { completionMs: Date.now() - started, meaning: 'Interaction timing in a throttled lab fixture, not Core Web Vitals.' };
  });

  await check('No JavaScript shows a usable static catalog without inert selector controls', async () => {
    const noJs = await browser.newPage();
    await noJs.setViewport({ width: 390, height: 844 });
    await noJs.setJavaScriptEnabled(false);
    await noJs.goto(url, { waitUntil: 'networkidle0' });
    assert.equal(await noJs.$eval('#static-guide', element => element.hidden), false);
    assert.equal(await noJs.$eval('#brief-workspace', element => element.hidden), true);
    assert.match(await noJs.$eval('body', element => element.innerText), /JavaScript is off/);
    assert.match(await noJs.$eval('#static-guide', element => element.innerText), /\$1,250/);
    assert.match(await noJs.$eval('#static-guide', element => element.innerText), /standard \$1,450/);
    assert.match(await noJs.$eval('#pricing-note', element => element.innerText), /January 31, 2027 at 11:59 PM Eastern/);
    assert.equal(await noJs.$eval('noscript a', element => element.getAttribute('href')), 'mailto:rj@shorelist.net');
    assert.equal(await noJs.$eval('#enquiry-step', element => element.hidden), true);
    await screenshot(noJs, '390-no-javascript.png');
    await noJs.close();
  });

  await check('Runtime makes no external requests or mutations and has no page or CSP errors', async () => {
    assert.deepEqual(externalRequests, []);
    assert.ok(requests.every(request => request.method === 'GET'), 'all observed requests are GET');
    assert.deepEqual(report.errors, []);
    return { externalRequests: externalRequests.length, requests: requests.length, mutations: 0 };
  });

  await check('Enquiry is progressively revealed with an editable return path and fits every required width', async () => {
    const fixture = await formFixture();
    try {
      const measurements = [];
      for (const width of [320, 360, 375, 390, 402, 430, 768, 1024, 1440, 1920]) {
        await fixture.page.setViewport({ width, height: 844 });
        const extent = await fixture.page.evaluate(() => document.documentElement.scrollWidth);
        assert.ok(extent <= width, `${width}px enquiry overflow: ${extent}`);
        measurements.push({ width, document: extent });
      }
      await fixture.page.setViewport({ width: 390, height: 844 });
      await screenshot(fixture.page, '390-enquiry.png');
      await fixture.page.setViewport({ width: 1280, height: 800 });
      await screenshot(fixture.page, '1280-enquiry.png');
      for (const selector of ['#download-enquiry-brief', '#copy-enquiry-brief']) {
        const bounds = await fixture.page.$eval(selector, element => {
          const rect = element.getBoundingClientRect();
          return { width: rect.width, height: rect.height, type: element.type, disabled: element.disabled };
        });
        assert.ok(bounds.width >= 44 && bounds.height >= 44, `${selector} meets the target size`);
        assert.equal(bounds.type, 'button');
        assert.equal(bounds.disabled, false);
      }
      assert.equal(await copiedEnquiryText(fixture.page), fixture.brief);
      const draftDownload = await downloadedText(fixture.page, '#download-enquiry-brief');
      assert.equal(draftDownload.text, fixture.brief);
      await fixture.page.click('#edit-selections');
      assert.equal(await fixture.page.evaluate(() => document.activeElement?.id), 'project-goals-heading');
      assert.equal(await fixture.page.$eval('#enquiry-step', element => element.hidden), true);
      assert.deepEqual(await totals(fixture.page), { oneTime: '$1,625', monthly: '$129', items: ['website', 'brand', 'care'] });
      assert.equal(fixture.posts.length, 0);
      await fixture.verifyIsolation();
      return measurements;
    } finally { await fixture.page.close(); }
  });

  await check('Invalid enquiry focuses the missing field and makes no POST; typing and reviewing do not send', async () => {
    const fixture = await formFixture();
    try {
      await fixture.page.click('#send-enquiry');
      assert.equal(await fixture.page.evaluate(() => document.activeElement?.id), 'contact-name');
      assert.equal(await fixture.page.$eval('#contact-name', element => element.getAttribute('aria-invalid')), 'true');
      assert.equal(fixture.posts.length, 0);
      await fixture.fill();
      await fixture.page.$eval('#contact-email', element => { element.value = 'invalid'; });
      await fixture.page.click('#send-enquiry');
      assert.equal(await fixture.page.evaluate(() => document.activeElement?.id), 'contact-email');
      assert.equal(fixture.posts.length, 0);
      await fixture.verifyIsolation();
    } finally { await fixture.page.close(); }
  });

  await check('Successful mocked submission sends exactly the reviewed brief with the existing payload schema', async () => {
    const fixture = await formFixture();
    try {
      await fixture.fill();
      assert.equal(fixture.posts.length, 0);
      await fixture.page.click('#send-enquiry');
      await fixture.page.waitForFunction(() => document.querySelector('#enquiry-status').textContent.includes('accepted your submission'));
      assert.equal(fixture.posts.length, 1);
      const payload = fixture.posts[0];
      assert.equal(payload.name, 'Test Customer');
      assert.equal(payload.business, 'Test Business');
      assert.equal(payload.email, 'test@example.com');
      assert.equal(payload.message, fixture.brief + '\nADDITIONAL NOTES\nTest note, never sent to the live endpoint.\n');
      assert.equal(payload.service, 'Starter Website, Logo Refresh, Site Care');
      assert.equal(payload.list, 'Business inquiry');
      assert.equal(payload.source, '/business-brief');
      assert.match(payload.message, /One-time total: \$1,625\nMonthly total: \$129 per month/);
      assert.equal(await fixture.page.$eval('#send-enquiry', element => element.disabled), true);
      assert.equal(await fixture.page.$eval('#project-enquiry', element => element.getAttribute('aria-busy')), 'false');
      assert.doesNotMatch(await fixture.page.$eval('#enquiry-status', element => element.textContent), /We got it|inbox|will reply/);
      // Accepted exports must use the submitted snapshot, never mutable DOM controls.
      await fixture.page.evaluate(() => {
        document.querySelectorAll('input[name="goal"]').forEach(element => { element.checked = false; });
        document.querySelector('#include-monthly').checked = false;
        document.querySelector('#enquiry-brief').value = 'Unreviewed DOM change after acceptance';
      });
      assert.equal(await copiedEnquiryText(fixture.page), fixture.brief);
      assert.equal(await fixture.page.$eval('#enquiry-brief', element => element.value), fixture.brief);
      const acceptedDownload = await downloadedText(fixture.page, '#download-enquiry-brief');
      assert.equal(acceptedDownload.text, fixture.brief);
      assert.equal(fixture.posts.length, 1, 'accepted exports never resubmit the enquiry');
      await fixture.page.click('#start-another');
      assert.deepEqual(await totals(fixture.page), { oneTime: '$0', monthly: '$0', items: [] });
      assert.equal(await fixture.page.$eval('#contact-email', element => element.value), '');
      await fixture.verifyIsolation();
      return { mockPosts: fixture.posts.length, messageCharacters: payload.message.length, acceptedExport: acceptedDownload.file, inboxDelivery: 'Not tested; endpoint intercepted.' };
    } finally { await fixture.page.close(); }
  });

  await check('In-flight enquiry locks edits, prevents duplicate submissions and preserves its payload snapshot', async () => {
    const fixture = await formFixture();
    try {
      await fixture.fill();
      fixture.mode = 'hold';
      await fixture.page.click('#send-enquiry');
      for (let attempt = 0; attempt < 50 && fixture.posts.length === 0; attempt += 1) await delay(20);
      assert.equal(fixture.posts.length, 1);
      assert.equal(await fixture.page.$eval('#enquiry-fields', element => element.disabled), true);
      assert.equal(await fixture.page.$eval('#goal-website', element => element.disabled), true);
      assert.equal(await fixture.page.$eval('#edit-selections', element => element.disabled), true);
      await fixture.page.evaluate(() => {
        document.querySelector('#project-enquiry').requestSubmit();
        document.querySelector('#project-enquiry').requestSubmit();
        document.querySelector('#goal-website').checked = false;
      });
      await delay(150);
      assert.equal(fixture.posts.length, 1);
      assert.ok(fixture.posts[0].message.startsWith(fixture.brief));
      assert.match(fixture.posts[0].message, /Starter Website: \$1,250 one time/);
      await fixture.respond(fixture.pending[0]);
      await fixture.page.waitForFunction(() => document.querySelector('#enquiry-status').textContent.includes('accepted your submission'));
      assert.equal(await fixture.page.$eval('#enquiry-brief', element => element.value), fixture.brief);
      await fixture.verifyIsolation();
    } finally { await fixture.page.close(); }
  });

  await check('Changed unreviewed selections require a fresh review before any POST', async () => {
    const fixture = await formFixture();
    try {
      await fixture.fill();
      await fixture.page.$eval('#goal-care', element => { element.checked = false; });
      await fixture.page.click('#send-enquiry');
      assert.equal(fixture.posts.length, 0);
      assert.match(await fixture.page.$eval('#enquiry-status', element => element.textContent), /Review the updated brief/);
      assert.equal(await fixture.page.evaluate(() => document.activeElement?.id), 'enquiry-brief');
      await fixture.verifyIsolation();
    } finally { await fixture.page.close(); }
  });

  await check('Expiry requires a fresh price review before sending the exact updated standard-rate brief', async () => {
    const fixture = await formFixture();
    try {
      await fixture.fill();
      assert.match(fixture.brief, /One-time total: \$1,625\nMonthly total: \$129 per month/);
      await fixture.page.evaluate(timestamp => { window.__briefTestNow = timestamp; }, foundingEnd);
      await fixture.page.click('#send-enquiry');
      assert.equal(fixture.posts.length, 0, 'the first submit after expiry only updates the review');
      assert.match(await fixture.page.$eval('#enquiry-status', element => element.textContent), /Catalog rates changed.*Send enquiry again/);
      assert.equal(await fixture.page.$eval('#review-details', element => element.open), true);
      assert.equal(await fixture.page.evaluate(() => document.activeElement?.id), 'enquiry-brief');
      assert.deepEqual(await totals(fixture.page), { oneTime: '$1,900', monthly: '$129', items: ['website', 'brand', 'care'] });
      assert.match(await fixture.page.$eval('#website-price', element => element.textContent), /^\$1,450 one time$/);
      assert.match(await fixture.page.$eval('#brand-price', element => element.textContent), /^\$450 one time$/);
      assert.equal(await fixture.page.$eval('#contact-name', element => element.value), 'Test Customer');
      assert.equal(await fixture.page.$eval('#contact-email', element => element.value), 'test@example.com');
      const reviewed = await fixture.page.$eval('#enquiry-brief', element => element.value);
      assert.match(reviewed, /Rate basis: Standard rates/);
      assert.match(reviewed, /One-time total: \$1,900\nMonthly total: \$129 per month/);
      assert.doesNotMatch(reviewed, /Starter Website: \$1,250|Logo Refresh: \$375/);
      assert.equal(await copiedEnquiryText(fixture.page), reviewed);
      const updatedDownload = await downloadedText(fixture.page, '#download-enquiry-brief');
      assert.equal(updatedDownload.text, reviewed);
      assert.equal(fixture.posts.length, 0, 'review exports never submit');
      await fixture.page.click('#send-enquiry');
      await fixture.page.waitForFunction(() => document.querySelector('#enquiry-status').textContent.includes('accepted your submission'));
      assert.equal(fixture.posts.length, 1);
      assert.equal(fixture.posts[0].message, reviewed + '\nADDITIONAL NOTES\nTest note, never sent to the live endpoint.\n');
      await fixture.verifyIsolation();
      return { cutoff: new Date(foundingEnd).toISOString(), before: '$1,625', after: '$1,900', monthly: '$129', mockPosts: fixture.posts.length, export: updatedDownload.file, liveRequests: 0 };
    } finally { await fixture.page.close(); }
  });

  for (const responseMode of [429, 500, 'network']) {
    await check(`Mocked ${responseMode} failure keeps the full enquiry editable without claiming acceptance`, async () => {
      const fixture = await formFixture();
      try {
        await fixture.fill();
        fixture.mode = responseMode;
        await fixture.page.click('#send-enquiry');
        await fixture.page.waitForFunction(() => document.querySelector('#project-enquiry').getAttribute('aria-busy') === 'false');
        assert.equal(fixture.posts.length, 1);
        assert.equal(await fixture.page.$eval('#contact-name', element => element.value), 'Test Customer');
        assert.equal(await fixture.page.$eval('#contact-email', element => element.value), 'test@example.com');
        assert.equal(await fixture.page.$eval('#enquiry-brief', element => element.value), fixture.brief);
        assert.equal(await fixture.page.$eval('#enquiry-fields', element => element.disabled), false);
        assert.equal(await fixture.page.$eval('#send-enquiry', element => element.disabled), false);
        assert.equal(await fixture.page.$eval('#start-another', element => element.hidden), true);
        assert.match(await fixture.page.$eval('#enquiry-status', element => element.textContent), /not accepted|could not be confirmed/);
        assert.equal(await copiedEnquiryText(fixture.page), fixture.brief);
        const failureDownload = await downloadedText(fixture.page, '#download-enquiry-brief');
        assert.equal(failureDownload.text, fixture.brief);
        assert.equal(fixture.posts.length, 1, 'exporting a retained draft does not retry submission');
        await fixture.verifyIsolation();
      } finally { await fixture.page.close(); }
    });
  }

  await check('Enquiry export fallback selects the exact reviewed text and stays keyboard accessible', async () => {
    const fixture = await formFixture();
    try {
      await fixture.page.evaluate(() => {
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.reject(new Error('Test clipboard denial')) } });
        document.querySelector('#enquiry-brief').value = 'Unreviewed DOM change';
        document.querySelector('#copy-enquiry-brief').focus();
      });
      await fixture.page.keyboard.press('Enter');
      await fixture.page.waitForFunction(() => document.querySelector('#enquiry-export-status').textContent.includes('Use your device copy command'));
      assert.equal(await fixture.page.evaluate(() => document.activeElement?.id), 'enquiry-brief');
      assert.equal(await fixture.page.$eval('#review-details', element => element.open), true);
      assert.equal(await fixture.page.$eval('#enquiry-brief', element => element.value), fixture.brief);
      assert.equal(await fixture.page.$eval('#enquiry-brief', element => element.selectionEnd - element.selectionStart), fixture.brief.length);
      await fixture.page.evaluate(() => { URL.createObjectURL = () => { throw new Error('Test unavailable download'); }; });
      await fixture.page.click('#download-enquiry-brief');
      assert.match(await fixture.page.$eval('#enquiry-export-status', element => element.textContent), /download could not start/);
      assert.equal(await fixture.page.$eval('#enquiry-brief', element => element.value), fixture.brief);
      assert.equal(fixture.posts.length, 0);
      await fixture.verifyIsolation();
    } finally { await fixture.page.close(); }
  });

  await check('The real 15-second timeout aborts a held mock request and keeps the draft', async () => {
    const fixture = await formFixture();
    try {
      await fixture.fill();
      fixture.mode = 'hold';
      const started = Date.now();
      await fixture.page.click('#send-enquiry');
      await fixture.page.waitForFunction(() => document.querySelector('#enquiry-status').textContent.includes('Receipt could not be confirmed'), { timeout: 25000 });
      const elapsed = Date.now() - started;
      assert.ok(elapsed >= 14500 && elapsed < 25000, `actual timeout took ${elapsed}ms`);
      assert.equal(fixture.posts.length, 1);
      assert.equal(await fixture.page.$eval('#enquiry-fields', element => element.disabled), false);
      assert.equal(await fixture.page.$eval('#contact-email', element => element.value), 'test@example.com');
      assert.equal(await fixture.page.$eval('#enquiry-brief', element => element.value), fixture.brief);
      await fixture.verifyIsolation();
      return { elapsedMs: elapsed, mockPosts: fixture.posts.length, liveRequests: 0 };
    } finally { await fixture.page.close(); }
  });
} catch (error) {
  report.checks.push({ name: 'Browser harness setup or execution', status: 'FAIL', error: error.message });
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
  report.finishedAt = new Date().toISOString();
  report.passed = report.checks.every(item => item.status === 'PASS');
  await fs.writeFile(path.join(output, 'browser-report.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report, null, 2));
  if (!report.passed) process.exitCode = 1;
}
