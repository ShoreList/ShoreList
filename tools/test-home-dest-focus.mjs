// Keyboard focus must survive homepage destination-rail hydration.
// Run: node tools/test-home-dest-focus.mjs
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
  if (u.endsWith('/')) u = '/index.html';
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
    let sawRegistry = false;
    await page.setRequestInterception(true);
    page.on('request', async (req) => {
      if (req.url().includes('/destinations.json')) {
        sawRegistry = true;
        await held;
      }
      req.continue();
    });
    await page.goto(origin + '/index.html', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForSelector('#homeDestinations a[href="/destinations/nantucket"]', { timeout: 15000 });
    const started = Date.now();
    while (!sawRegistry && Date.now() - started < 15000) {
      await new Promise((r) => setTimeout(r, 50));
    }
    assert.ok(sawRegistry, width + ': destinations.js requested the registry');
    await page.focus('#homeDestinations a[href="/destinations/nantucket"]');
    const before = await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('href'));
    assert.equal(before, '/destinations/nantucket', width + ': static Nantucket link can take focus');
    release();
    await page.waitForSelector('#homeDestinations a[href="/destinations/nantucket"][data-status]', { timeout: 8000 });
    const after = await page.evaluate(() => ({
      href: document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute('href'),
      tag: document.activeElement && document.activeElement.tagName,
      hydrated: !!document.querySelector('#homeDestinations a[href="/destinations/nantucket"][data-status]')
    }));
    assert.equal(after.hydrated, true, width + ': rail hydrated');
    assert.equal(after.href, '/destinations/nantucket', width + ': focus stayed on the Nantucket card, got ' + after.tag);
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 15000 }),
      page.keyboard.press('Enter')
    ]);
    assert.match(page.url(), /\/destinations\/nantucket/, width + ': Enter still opens Nantucket');
    await page.close();
  }

  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 900, deviceScaleFactor: 1 });
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  let sawRegistry = false;
  await page.setRequestInterception(true);
  page.on('request', async (req) => {
    if (req.url().includes('/destinations.json')) {
      sawRegistry = true;
      await held;
    }
    req.continue();
  });
  await page.goto(origin + '/index.html', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForSelector('#home-search-open', { timeout: 15000 });
  const started = Date.now();
  while (!sawRegistry && Date.now() - started < 15000) {
    await new Promise((r) => setTimeout(r, 50));
  }
  assert.ok(sawRegistry, 'search case requested the registry');
  await page.focus('#home-search-open');
  release();
  await page.waitForSelector('#homeDestinations a[href="/destinations/nantucket"][data-status]', { timeout: 8000 });
  const kept = await page.evaluate(() => document.activeElement && document.activeElement.id);
  assert.equal(kept, 'home-search-open', 'hydration does not steal focus from the search button');
  await page.close();

  console.log('ok: homepage destination rail keeps keyboard focus through hydration');
} finally {
  if (browser) await browser.close();
  server.close();
}
