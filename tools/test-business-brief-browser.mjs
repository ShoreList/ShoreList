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
const report = { startedAt: new Date().toISOString(), scope: 'Standalone Growth Brief preview, local Chromium fixture; not production or field performance.', checks: [], screenshots: [], errors: [] };
const headers = await fs.readFile(path.join(root, '_headers'), 'utf8');
const csp = headers.match(/^\s*Content-Security-Policy:\s*(.+)$/m)?.[1];
assert.ok(csp, 'test applies the repository CSP');
const routes = new Map([
  ['/business-brief.html', ['business-brief.html', 'text/html; charset=utf-8']],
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
const url = origin + '/business-brief.html';
let browser;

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

try {
  browser = await puppeteer.launch({
    headless: true,
    executablePath: process.env.CHROME_BIN || process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  report.browser = await browser.version();
  const page = await browser.newPage();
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
    assert.deepEqual(await totals(page), { oneTime: '$1,450', monthly: '$0', items: ['website'] });
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'goal-website');
    return focusStyle;
  });

  await check('Care goal cannot add recurring cost until explicit monthly opt-in', async () => {
    await page.click('#goal-care');
    assert.deepEqual(await totals(page), { oneTime: '$1,450', monthly: '$0', items: ['website'] });
    assert.equal(await page.$eval('#monthly-pending', element => element.hidden), false);
    await page.click('#include-monthly');
    assert.deepEqual(await totals(page), { oneTime: '$1,450', monthly: '$129', items: ['website', 'care'] });
    await page.click('#goal-brand');
    assert.deepEqual(await totals(page), { oneTime: '$1,900', monthly: '$129', items: ['website', 'brand', 'care'] });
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
    assert.match(content, /One-time total: \$1,900\nMonthly total: \$129 per month/);
    assert.match(content, /https:\/\/shorelist.net\/business#prices/);
    assert.match(content, /2026-12-09/);
    assert.match(content, /No information has been sent to ShoreList/);
    assert.match(content, /QUESTIONS BEFORE A QUOTE/);
    assert.equal(content, await page.$eval('#brief-text', element => element.value));
    return { file: 'downloads/shorelist-growth-brief.txt', bytes: Buffer.byteLength(content) };
  });

  await check('Unavailable download API leaves the complete selectable text visible', async () => {
    await page.evaluate(() => { window.originalCreateObjectURL = URL.createObjectURL; URL.createObjectURL = () => { throw new Error('Test unavailable download'); }; });
    await page.click('#download-brief');
    assert.equal(await page.$eval('#copy-brief', element => element.open && !element.hidden), true);
    assert.match(await page.$eval('#brief-status', element => element.textContent), /download could not start/);
    assert.match(await page.$eval('#brief-text', element => element.value), /One-time total: \$1,900/);
    await page.evaluate(() => { URL.createObjectURL = window.originalCreateObjectURL; delete window.originalCreateObjectURL; });
  });

  await check('Opting out removes monthly scope from screen and export', async () => {
    await page.click('#include-monthly');
    assert.deepEqual(await totals(page), { oneTime: '$1,900', monthly: '$0', items: ['website', 'brand'] });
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
    assert.deepEqual(await totals(page), { oneTime: '$450', monthly: '$0', items: ['brand'] });
    assert.match(await page.$eval('#brief-text', element => element.value), /Logo Refresh: \$450 one time/);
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
    assert.equal((await totals(page)).oneTime, '$1,450');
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
    assert.match(await noJs.$eval('#static-guide', element => element.innerText), /\$1,450/);
    assert.equal(await noJs.$eval('#static-guide a', element => element.getAttribute('href')), '/business#start');
    await screenshot(noJs, '390-no-javascript.png');
    await noJs.close();
  });

  await check('Runtime makes no external requests or mutations and has no page or CSP errors', async () => {
    assert.deepEqual(externalRequests, []);
    assert.ok(requests.every(request => request.method === 'GET'), 'all observed requests are GET');
    assert.deepEqual(report.errors, []);
    return { externalRequests: externalRequests.length, requests: requests.length, mutations: 0 };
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
