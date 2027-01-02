// Browser regression: in the shop quick view, a slow photo from an earlier
// colour choice must never replace the photo of the colour picked last, and a
// slow photo must never land after the quick view is closed and reopened.
// Run: node tools/test-shop-qv-photo-race.mjs (uses Puppeteer installed by the check workflow)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const root = process.cwd();
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.avif': 'image/avif', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const png = fs.readFileSync(path.join(root, 'apple-touch-icon.png'));
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]);
  if (u === '/__slow.png' || u === '/__fast.png') {
    const send = () => { res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'no-store' }); res.end(png); };
    if (u === '/__slow.png') setTimeout(send, 900); else send();
    return;
  }
  if (u.endsWith('/')) u += 'index.html';
  if (u === '/shop' || /^\/shop\/products\/[a-z0-9-]+$/.test(u)) u += '.html';
  const p = path.resolve(root, '.' + u);
  if (!p.startsWith(root + path.sep) || !fs.existsSync(p) || !fs.statSync(p).isFile()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
  res.end(fs.readFileSync(p));
}).listen(0);
await new Promise(ok => server.once('listening', ok));
const base = 'http://127.0.0.1:' + server.address().port;
const ID = 'the-sloop-embroidered-crewneck-wrightsville-beach';
let browser;
try {
  const puppeteer = (await import('puppeteer')).default;
  browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
  await page.goto(base + '/shop.html', { waitUntil: 'domcontentloaded', timeout: 60000 });
  const open = async (target = page) => {
    await target.waitForFunction(() => !!window.__slCatalog, { timeout: 15000 });
    await target.waitForSelector(`[data-qv="${ID}"]`, { timeout: 15000 });
    await target.evaluate(id => document.querySelector(`[data-qv="${id}"]`).click(), ID);
    await target.waitForFunction(() => { const d = document.getElementById('qv'); return d && (d.open || d.hasAttribute('open')); }, { timeout: 10000 });
  };
  const fire = (src, price) => page.evaluate((src, price) => {
    document.getElementById('qvcta').dispatchEvent(new CustomEvent('slbagvariant', { bubbles: true, detail: { image: location.origin + src, price, from: false, chosen: true } }));
  }, src, price);
  const shown = () => page.evaluate(() => { const im = document.getElementById('qvi'); return im ? im.getAttribute('src') : ''; });

  // 1. Rapid colour switch: the slow photo of the first colour arrives last.
  await open();
  await fire('/__slow.png', 73);
  await fire('/__fast.png', 74);
  await new Promise(r => setTimeout(r, 1600));
  assert.match(await shown(), /\/__fast\.png$/, 'latest colour photo stays after a slow earlier photo loads');
  assert.match(await page.$eval('#qvp', e => e.textContent), /74/, 'price follows the latest colour');

  // 2. Close and reopen before the slow photo arrives.
  await fire('/__slow.png', 73);
  await page.evaluate(() => { const d = document.getElementById('qv'); if (d.close) d.close(); else d.removeAttribute('open'); });
  await open();
  await new Promise(r => setTimeout(r, 1600));
  assert.doesNotMatch(await shown(), /__slow\.png$/, 'a photo from before the reopen never lands');

  // 3. A thumbnail tap after a colour change wins over the slow colour photo.
  await fire('/__slow.png', 73);
  const tapped = await page.evaluate(() => { const b = document.querySelector('#qvth button[data-src]'); if (!b) return null; b.click(); return b.getAttribute('data-src'); });
  await new Promise(r => setTimeout(r, 1600));
  if (tapped) assert.doesNotMatch(await shown(), /__slow\.png$/, 'a thumbnail tap is not overwritten by a slow colour photo');

  const productPath = '/shop/products/' + ID;
  const productLink = '#qv a[href="' + productPath + '"]';
  await page.waitForSelector('#qvcta .slbag-inl button[data-add]');
  const links = await page.$$(productLink);
  assert.equal(links.length, 1, 'one full product link remains after the picker mounts');
  const link = links[0];
  assert.equal(await link.evaluate(el => el.textContent), 'View full product details');
  assert.ok(await link.evaluate(el => el.getBoundingClientRect().height >= 44), 'product link has a 44 px touch target');
  await link.focus();
  const navigation = page.waitForNavigation();
  await page.keyboard.press('Enter');
  assert.equal((await navigation).status(), 200);
  assert.equal(new URL(page.url()).pathname, productPath, 'keyboard opens the native product URL');

  // Keep the link in view if variant data arrives while someone is using it.
  const delayed = await browser.newPage();
  await delayed.setViewport({ width: 320, height: 568, deviceScaleFactor: 1 });
  await delayed.setRequestInterception(true);
  const variantsRequested = new Promise(resolve => {
    delayed.on('request', request => {
      const url = new URL(request.url());
      if (url.origin !== base) return request.abort();
      if (url.pathname === '/shop-variants.json') { resolve(request); return; }
      return request.continue();
    });
  });
  await delayed.goto(base + '/shop.html', { waitUntil: 'domcontentloaded' });
  await open(delayed);
  await delayed.evaluate(() => document.fonts.ready);
  const pendingVariants = await variantsRequested;
  await delayed.$eval(productLink, el => {
    el.focus();
    el.scrollIntoView({ block: 'center' });
  });
  const before = await delayed.$eval(productLink, el => el.getBoundingClientRect().top);
  await pendingVariants.continue();
  await delayed.waitForSelector('#qvcta .slbag-inl button[data-add]');
  const after = await delayed.$eval(productLink, el => {
    const rect = el.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
    return { top: rect.top, focused: el === document.activeElement, hittable: el.contains(hit) };
  });
  assert.ok(Math.abs(after.top - before) <= 2, 'loading the picker keeps the product link in place');
  assert.ok(after.focused && after.hittable, 'focused product link stays visible and tappable after the picker loads');
  await delayed.close();

  const fallback = await browser.newPage();
  await fallback.setViewport({ width: 320, height: 568, deviceScaleFactor: 1 });
  await fallback.setRequestInterception(true);
  fallback.on('request', request => {
    const url = new URL(request.url());
    if (url.origin !== base || url.pathname === '/shop-variants.json' || url.pathname.endsWith('/shop-product')) {
      return request.abort();
    }
    return request.continue();
  });
  await fallback.goto(base + '/shop.html', { waitUntil: 'domcontentloaded' });
  await open(fallback);
  assert.equal((await fallback.$$(productLink)).length, 1, 'the product link survives unavailable variant data');
  assert.equal(await fallback.$eval(productLink, el => el.closest('[data-slbag-pick]')), null, 'the link stays outside the replaceable picker');
  await fallback.close();
  console.log("ok: native product link survives picker success and failure");

  console.log('ok: shop quick view keeps the latest photo (rapid switch, close/reopen' + (tapped ? ', thumbnail' : '') + ')');
} finally {
  if (browser) await browser.close();
  server.close();
}
