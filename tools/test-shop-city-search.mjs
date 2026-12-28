// Shop city search must filter before and after the destination registry returns.
// Run: node tools/test-shop-city-search.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = process.cwd();
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2'
};

const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]);
  if (u === '/shop' || u === '/shop/') u = '/shop.html';
  if (u.endsWith('/')) u += 'index.html';
  const p = path.resolve(root, '.' + u);
  if (!p.startsWith(root + path.sep) || !fs.existsSync(p) || !fs.statSync(p).isFile()) {
    res.writeHead(404);
    res.end('not found');
    return;
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
  res.end(fs.readFileSync(p));
}).listen(0);
await new Promise((ok) => server.once('listening', ok));

function visibleLinks(page) {
  return page.evaluate(() => Array.from(document.querySelectorAll('#shopCityPick [data-city-row] a'))
    .filter((a) => !a.hidden && getComputedStyle(a).display !== 'none')
    .map((a) => a.textContent.trim()));
}

let browser;
try {
  const puppeteer = (await import('puppeteer')).default;
  browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage']
  });
  const origin = 'http://127.0.0.1:' + server.address().port;

  for (const width of [320, 390, 1280]) {
    const page = await browser.newPage();
    await page.setViewport({ width, height: 900, deviceScaleFactor: 1 });
    let release;
    const held = new Promise((resolve) => { release = resolve; });
    let registryRequests = 0;
    await page.setRequestInterception(true);
    page.on('request', async (req) => {
      if (req.url().includes('/destinations.json')) {
        registryRequests += 1;
        await held;
      }
      req.continue();
    });
    await page.goto(origin + '/shop.html', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForSelector('#shopCityPick a[href="/shop?destination=wilmington"]', { timeout: 15000 });
    const started = Date.now();
    while (!registryRequests && Date.now() - started < 15000) {
      await new Promise((r) => setTimeout(r, 40));
    }
    assert.equal(registryRequests, 1, width + ': one registry request');
    await page.focus('#shopCityQ');
    await page.type('#shopCityQ', 'nantucket');
    assert.deepEqual(await visibleLinks(page), [], width + ': early links hide when the query matches none of them');
    assert.equal(await page.$eval('[data-city-status]', (el) => el.hidden ? '' : el.textContent), 'Loading more cities.', width + ': pending search explains the empty row');
    release();
    await page.waitForSelector('#shopCityPick a[href="/shop?destination=nantucket"]', { timeout: 8000 });
    assert.equal(await page.$eval('#shopCityQ', (el) => el.value), 'nantucket', width + ': typed query stays');
    assert.deepEqual(await visibleLinks(page), ['Nantucket'], width + ': hydrated list keeps the typed filter');
    assert.equal(await page.$eval('[data-city-status]', (el) => el.hidden), true, width + ': status hides once a city matches');
    assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.id), 'shopCityQ', width + ': search focus stays on the input');
    await page.click('#shopCityQ', { clickCount: 3 });
    await page.keyboard.press('Backspace');
    const cleared = await visibleLinks(page);
    assert.ok(cleared.includes('Wilmington & the Beaches') && cleared.includes('Nantucket'), width + ': clearing the query restores the city links');
    await page.focus('#shopCityPick a[href="/shop?destination=nantucket"]');
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 15000 }),
      page.keyboard.press('Enter')
    ]);
    assert.match(page.url(), /destination=nantucket/, width + ': Enter opens the Nantucket shop view');
    await page.close();
  }

  const failed = await browser.newPage();
  await failed.setViewport({ width: 390, height: 900, deviceScaleFactor: 1 });
  await failed.setRequestInterception(true);
  failed.on('request', (req) => {
    if (req.url().includes('/destinations.json')) req.respond({ status: 500, body: 'no' });
    else req.continue();
  });
  await failed.goto(origin + '/shop.html', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await failed.waitForSelector('#shopCityPick a[href="/shop?destination=wilmington"]', { timeout: 15000 });
  await failed.type('#shopCityQ', 'wilmington');
  assert.deepEqual(await visibleLinks(failed), ['Wilmington & the Beaches'], 'failed registry still filters the fallback links');
  await failed.click('#shopCityQ', { clickCount: 3 });
  await failed.type('#shopCityQ', 'nantucket');
  assert.deepEqual(await visibleLinks(failed), [], 'failed registry hides unmatched fallback links');
  assert.equal(await failed.$eval('[data-city-status]', (el) => el.textContent), 'The city list did not load. Wilmington, All essentials, and Books are still available.');
  await failed.close();

  const malformed = await browser.newPage();
  await malformed.setViewport({ width: 390, height: 900, deviceScaleFactor: 1 });
  await malformed.setRequestInterception(true);
  malformed.on('request', (req) => {
    if (req.url().includes('/destinations.json')) req.respond({ status: 200, contentType: 'application/json', body: '{' });
    else req.continue();
  });
  await malformed.goto(origin + '/shop.html', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await malformed.waitForSelector('#shopCityPick a[href="/shop?destination=wilmington"]', { timeout: 15000 });
  await malformed.type('#shopCityQ', 'nantucket');
  await malformed.waitForFunction(() => {
    const status = document.querySelector('[data-city-status]');
    return status && !status.hidden && /did not load/.test(status.textContent);
  }, { timeout: 8000 });
  assert.equal(await malformed.evaluate(() => document.activeElement && document.activeElement.id), 'shopCityQ', 'malformed registry keeps search focus');
  await malformed.close();

  const plain = await browser.newPage();
  await plain.setJavaScriptEnabled(false);
  await plain.goto(origin + '/shop.html', { waitUntil: 'domcontentloaded', timeout: 60000 });
  const noJs = await plain.evaluate(() => ({
    search: !!document.querySelector('#shopCityQ'),
    links: document.querySelectorAll('#shopCityPick [data-city-row] a').length
  }));
  assert.equal(noJs.search, true, 'city search field is present without JavaScript');
  assert.equal(noJs.links, 0, 'without JavaScript the city row stays empty until destinations.js runs');
  await plain.close();

  console.log('ok: shop city search filters before and after registry hydration');
} finally {
  if (browser) await browser.close();
  server.close();
}
