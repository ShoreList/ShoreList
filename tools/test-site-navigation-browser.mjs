/** Real Chromium navigation regression checks on repository HTML and CSS.
 * Playwright is a test-only runner, not a production site dependency.
 * Run: node tools/test-site-navigation-browser.mjs --output artifacts/site-navigation
 * CHROME_BIN can select an existing Chromium. External requests are intercepted;
 * no form, checkout, inbox, production deployment or conversion claim is made.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { createHash } from 'node:crypto';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outputArg = process.argv.indexOf('--output');
const output = path.resolve(outputArg < 0 ? path.join(root, 'artifacts/site-navigation') : process.argv[outputArg + 1]);
const beforeArg = process.argv.indexOf('--home-before');
const homeBefore = beforeArg < 0 ? null : await fs.readFile(path.resolve(process.argv[beforeArg + 1]), 'utf8');
await fs.mkdir(output, { recursive: true });
const headers = await fs.readFile(path.join(root, '_headers'), 'utf8');
const csp = headers.match(/^\s*Content-Security-Policy:\s*(.+)$/m)?.[1];
assert.ok(csp, 'repository CSP must be applied to the actual pages');
const report = {
  startedAt: new Date().toISOString(), node: process.version,
  scope: 'Local repository HTML, CSS and scripts in Chromium, with repository CSP. All non-local requests are intercepted and blocked; local function endpoints return fixtures. No live submissions or production verification.',
  widths: [320, 360, 375, 390, 402, 430, 768, 1024, 1440, 1920],
  checks: [], screenshots: [], pageErrors: [], externalRequestsBlocked: 0, localFunctionFixtures: 0,
  files: {}, homepageBefore: homeBefore ? { sourceSha256: createHash('sha256').update(homeBefore).digest('hex') } : { status: 'No baseline HTML supplied; pass --home-before to capture before screenshots.' }
};
for (const name of ['index.html', 'home.css', 'site-header.js', 'guide/guide.js', 'guide/guide.css', 'shore-plus.js', 'front-door.js', 'search-index.json']) {
  report.files[name] = createHash('sha256').update(await fs.readFile(path.join(root, name))).digest('hex');
}
const contentTypes = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon' };
async function localFile(pathname) {
  let decoded;
  try { decoded = decodeURIComponent(pathname); } catch { return null; }
  const candidate = path.resolve(root, '.' + decoded);
  if (candidate !== root && !candidate.startsWith(root + path.sep)) return null;
  for (const name of [candidate, candidate + '.html', path.join(candidate, 'index.html')]) {
    try { if ((await fs.stat(name)).isFile()) return name; } catch {}
  }
  return null;
}
const server = http.createServer(async (request, response) => {
  if (!['GET', 'HEAD'].includes(request.method)) { response.writeHead(405); response.end('No writes in navigation tests'); return; }
  const pathname = new URL(request.url, 'http://localhost').pathname;
  if (pathname === '/__home-before' && homeBefore) {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': csp, 'Cache-Control': 'no-store' });
    response.end(homeBefore); return;
  }
  const file = await localFile(pathname);
  if (!file) { response.writeHead(404); response.end('Not found'); return; }
  response.writeHead(200, { 'Content-Type': contentTypes[path.extname(file)] || 'application/octet-stream', 'Content-Security-Policy': csp, 'Cache-Control': 'no-store' });
  response.end(request.method === 'HEAD' ? undefined : await fs.readFile(file));
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
let browser;

async function check(name, work) {
  try { const evidence = await work(); report.checks.push({ name, status: 'PASS', ...(evidence ? { evidence } : {}) }); console.log('PASS ' + name); }
  catch (error) { report.checks.push({ name, status: 'FAIL', error: error.message }); console.error('FAIL ' + name + ': ' + error.message); }
}
async function screenshot(page, filename, fullPage = false) {
  await page.screenshot({ path: path.join(output, filename), fullPage }); report.screenshots.push(filename);
}
async function contextFor(options = {}) {
  const ctx = await browser.newContext({ viewport: { width: options.width || 390, height: options.height || 900 }, serviceWorkers: 'block', reducedMotion: options.reducedMotion || 'no-preference', javaScriptEnabled: options.javaScriptEnabled !== false });
  const state = { blockSearch: !!options.blockSearch, slowSearch: !!options.slowSearch, blockHeader: !!options.blockHeader, blockGuide: !!options.blockGuide, blockHomeBoot: !!options.blockHomeBoot, searchScripts: [], frontReadyBeforePalette: [] };
  await ctx.route('**/*', async route => {
    const request = route.request(); const url = new URL(request.url());
    if (url.origin !== origin) { report.externalRequestsBlocked++; await route.abort('blockedbyclient'); return; }
    if (url.pathname.startsWith('/.netlify/functions/')) {
      report.localFunctionFixtures++;
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: false, available: false, items: [], slots: [], events: [], message: 'Local test fixture' }) }); return;
    }
    if (!['GET', 'HEAD'].includes(request.method())) { await route.fulfill({ status: 405, body: 'Writes are disabled in navigation tests' }); return; }
    if (state.blockHeader && url.pathname === '/site-header.js') { await route.abort('failed'); return; }
    if (state.blockGuide && url.pathname === '/guide/guide.js') { await route.abort('failed'); return; }
    if (state.blockHomeBoot && url.pathname === '/guide-boot.js') { await route.abort('failed'); return; }
    if (['/front-door.js', '/shore-plus.js'].includes(url.pathname)) {
      state.searchScripts.push(url.pathname);
      if (url.pathname === '/shore-plus.js') state.frontReadyBeforePalette.push(await request.frame().evaluate(() => !!window.ShoreFront).catch(() => false));
      if (state.blockSearch) { await route.abort('failed'); return; }
      if (state.slowSearch) await delay(450);
    }
    await route.continue();
  });
  ctx.on('page', page => {
    page.setDefaultTimeout(6000);
    page.on('pageerror', error => report.pageErrors.push({ page: new URL(page.url()).pathname, message: error.message, stack: error.stack?.split('\n').slice(0, 3).join('\n') }));
  });
  return { ctx, state };
}
async function visit(page, route, header = '.sl-hdr-v2') {
  const response = await page.goto(origin + route, { waitUntil: 'domcontentloaded' });
  assert.equal(response.status(), 200, route + ' resolves');
  if (header) await page.locator(header).waitFor({ state: 'attached' });
}
async function focusIs(page, selector) { return page.evaluate(sel => document.activeElement === document.querySelector(sel), selector); }
async function visibleCards(page) { return page.locator('#guide-grid > [data-guide-card]:visible').count(); }
async function geometry(page, selector) {
  return page.evaluate(sel => {
    const element = document.querySelector(sel), box = element.getBoundingClientRect();
    return { left: box.left, right: box.right, top: box.top, bottom: box.bottom, width: box.width, height: box.height, clientWidth: document.documentElement.clientWidth, scrollWidth: document.documentElement.scrollWidth };
  }, selector);
}
async function colorContrast(page, selector, backgroundSelector, property = 'color') {
  return page.evaluate(({ selector, backgroundSelector, property }) => {
    const color = getComputedStyle(document.querySelector(selector)).getPropertyValue(property);
    const background = getComputedStyle(document.querySelector(backgroundSelector)).backgroundColor;
    function luminance(value) {
      const channels = value.match(/[\d.]+/g).slice(0, 3).map(Number).map(channel => { const c = channel / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
      return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
    }
    const foregroundLuminance = luminance(color), backgroundLuminance = luminance(background);
    return { property, color, background, ratio: (Math.max(foregroundLuminance, backgroundLuminance) + 0.05) / (Math.min(foregroundLuminance, backgroundLuminance) + 0.05) };
  }, { selector, backgroundSelector, property });
}

try {
  const configured = process.env.CHROME_BIN || process.env.PUPPETEER_EXECUTABLE_PATH;
  let executablePath = configured;
  if (!executablePath) {
    for (const candidate of [chromium.executablePath(), '/usr/lib/chromium/chromium', '/usr/bin/chromium-browser']) {
      try { await fs.access(candidate); executablePath = candidate; break; } catch {}
    }
  }
  browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  report.browser = browser.version();

  for (const width of [340, 390, 1280]) {
    await check(`Homepage first-fold routes and custom navigation at ${width}px`, async () => {
      if (homeBefore) {
        const { ctx } = await contextFor({ width, blockHomeBoot: true, reducedMotion: 'reduce' }); const page = await ctx.newPage();
        try { await visit(page, '/__home-before', '#nav'); await screenshot(page, `home-before-${width}.png`); }
        finally { await ctx.close(); }
      }
      const { ctx } = await contextFor({ width, blockHomeBoot: true, reducedMotion: 'reduce' }); const page = await ctx.newPage();
      try {
        await visit(page, '/', '#nav');
        assert.equal(await page.locator('.sl-hdr-v2').count(), 0);
        assert.deepEqual(await page.locator('.home-intents a').allTextContents(), ['Eat & drink', 'Events', 'Local businesses', 'For business']);
        assert.deepEqual(await page.locator('.home-intents a').evaluateAll(links => links.map(link => link.getAttribute('href'))), ['/shore-picks', '/events', '/guide/businesses', '/business']);
        assert.equal(await page.locator('.hero-actions .btn-shop').getAttribute('href'), '/shop');
        assert.equal(await page.locator('.hero-actions .btn-plan').getAttribute('href'), '#plan-visit');
        assert.equal(await page.locator('#nav .nav-cta').getAttribute('href'), '/things-to-do');
        const layout = await geometry(page, '#nav'); assert.ok(layout.scrollWidth <= layout.clientWidth + 1);
        const targets = await page.locator('#hero .hero-actions a, #hero .ask-bar, #hero .home-intents a').evaluateAll(elements => elements.map(el => { const r = el.getBoundingClientRect(); return { label: el.textContent.trim(), width: r.width, height: r.height, left: r.left, right: r.right }; }));
        assert.ok(targets.every(target => target.height >= 43.5 && target.width >= 43.5 && target.left >= 0 && target.right <= width), JSON.stringify(targets));
        const image = await page.locator('.hero-picture').innerHTML();
        if (homeBefore) {
          const beforeImage = homeBefore.match(/<picture class="hero-picture">([\s\S]*?)<\/picture>/)?.[1];
          const normalize = html => html.replace(/\s+/g, ' ').replace(/\s*\/?>/g, '>').trim();
          assert.equal(normalize(image), normalize(beforeImage), 'approved hero source markup remains unchanged');
        }
        await screenshot(page, `home-after-${width}.png`);
        if (width <= 1024) {
          assert.equal(await page.locator('#mob-drawer').evaluate(el => el.inert), true);
          await page.locator('#nav-mob').focus(); await page.keyboard.press('Enter');
          assert.equal(await page.locator('#mob-drawer').evaluate(el => el.inert), false);
          assert.equal(await page.locator('.mob-business-paths a[href="/guide/businesses"]').isVisible(), true);
          assert.equal(await page.locator('.mob-business-paths a[href="/business"]').isVisible(), true);
          const choices = await page.locator('.mob-business-paths a').evaluateAll(links => links.map(link => { const r = link.getBoundingClientRect(); return { width: r.width, height: r.height, top: r.top, bottom: r.bottom }; }));
          assert.ok(choices.every(choice => choice.height >= 44 && choice.width >= 44 && choice.bottom <= 900));
          await screenshot(page, `home-menu-after-${width}.png`);
          await page.keyboard.press('Tab'); assert.equal(await focusIs(page, '.mob-search'), true);
          await page.keyboard.press('Shift+Tab'); assert.equal(await focusIs(page, '#nav-mob'), true);
          await page.keyboard.press('Shift+Tab'); assert.equal(await page.evaluate(() => !!document.activeElement.closest('#mob-drawer')), true);
          await page.keyboard.press('Tab'); assert.equal(await focusIs(page, '#nav-mob'), true);
          await page.keyboard.press('Escape'); assert.equal(await page.locator('#nav-mob').getAttribute('aria-expanded'), 'false');
          assert.equal(await page.locator('#mob-drawer').evaluate(el => el.inert), true); assert.equal(await focusIs(page, '#nav-mob'), true);
          await page.keyboard.press('Tab'); assert.equal(await page.evaluate(() => !!document.activeElement.closest('#mob-drawer')), false);
        } else {
          for (const href of ['/shore-picks', '/business']) assert.equal(await page.locator(`#nav .nav-links > a[href="${href}"]`).isVisible(), true);
          const links = await page.locator('#nav .nav-links > a:visible, #nav .nav-drop > a:visible, #nav .logo').evaluateAll(elements => elements.map(el => { const r = el.getBoundingClientRect(); return { width: r.width, height: r.height, left: r.left, right: r.right }; }));
          assert.ok(links.every(link => link.height >= 43.5 && link.width >= 43.5 && link.left >= 0 && link.right <= width));
          await page.locator('#nav .nav-drop > a').focus(); assert.equal(await page.locator('#nav .nav-panel').isVisible(), true);
          await page.keyboard.press('Tab'); assert.equal(await page.evaluate(() => !!document.activeElement.closest('.nav-panel')), true);
        }
        return { documentOverflow: Math.max(0, layout.scrollWidth - layout.clientWidth), heroTargets: targets.length, directory: '/guide/businesses', businessServices: '/business' };
      } finally { await ctx.close(); }
    });
  }

  await check('Homepage first search activation loads in order and finds the local directory', async () => {
    const { ctx, state } = await contextFor({ width: 390, blockHomeBoot: true, reducedMotion: 'reduce' }); const page = await ctx.newPage();
    try {
      await visit(page, '/', '#nav'); assert.equal(await page.evaluate(() => !!window.ShorePlus), false);
      await page.locator('[data-home-search]').click(); await page.locator('.sp-ov.sp-open').waitFor();
      assert.equal(page.url(), origin + '/'); assert.deepEqual(state.searchScripts, ['/front-door.js', '/shore-plus.js']);
      assert.deepEqual(state.frontReadyBeforePalette, [true]);
      await page.locator('#sp-input').fill('local businesses');
      const directory = page.locator('#sp-list a[href="/guide/businesses"]'); await directory.waitFor({ state: 'visible' });
      await directory.click(); await page.waitForURL(origin + '/guide/businesses');
      return { beforeDeferredBoot: true, scriptOrder: state.searchScripts, resultDestination: '/guide/businesses' };
    } finally { await ctx.close(); }
  });

  await check('Homepage mobile search failure keeps the current page and useful fallback, then retries', async () => {
    const { ctx, state } = await contextFor({ width: 340, blockHomeBoot: true, blockSearch: true, reducedMotion: 'reduce' }); const page = await ctx.newPage();
    try {
      await visit(page, '/', '#nav'); await page.locator('#nav-mob').click(); await page.locator('.mob-search').click();
      await page.locator('#menu-search-help a').waitFor({ state: 'visible', timeout: 12000 });
      assert.equal(page.url(), origin + '/'); assert.equal(await page.locator('#menu-search-help a').getAttribute('href'), '/guide');
      assert.equal(await page.locator('#nav-mob').getAttribute('aria-expanded'), 'true');
      await page.locator('#menu-search-help a').hover();
      const hoverContrast = await colorContrast(page, '#menu-search-help a', '#menu-search-help');
      assert.ok(hoverContrast.ratio >= 4.5, 'failure link hover contrast: ' + JSON.stringify(hoverContrast));
      await page.mouse.move(0, 0); await page.locator('.mob-search').focus(); await page.keyboard.press('Tab');
      assert.equal(await focusIs(page, '#menu-search-help a'), true);
      const focusContrast = await colorContrast(page, '#menu-search-help a', '#menu-search-help');
      assert.ok(focusContrast.ratio >= 4.5, 'failure link keyboard-focus contrast: ' + JSON.stringify(focusContrast));
      const focusRing = await page.locator('#menu-search-help a').evaluate(el => ({ visible: el.matches(':focus-visible'), style: getComputedStyle(el).outlineStyle, width: parseFloat(getComputedStyle(el).outlineWidth) }));
      assert.equal(focusRing.visible, true); assert.equal(focusRing.style, 'solid'); assert.ok(focusRing.width >= 2);
      const outlineContrast = await colorContrast(page, '#menu-search-help a', '#menu-search-help', 'outline-color');
      assert.ok(outlineContrast.ratio >= 3, 'failure link focus-ring contrast: ' + JSON.stringify(outlineContrast));
      await screenshot(page, 'home-search-failure-340.png');
      state.blockSearch = false; await page.locator('.mob-search').click(); await page.locator('.sp-ov.sp-open').waitFor({ timeout: 12000 });
      assert.equal(page.url(), origin + '/'); assert.equal(await page.locator('#nav-mob').getAttribute('aria-expanded'), 'false');
      await page.keyboard.press('Escape'); assert.equal(await focusIs(page, '#nav-mob'), true);
      return { fallback: '/guide', noRedirect: true, retry: true, focusRestored: true, hoverContrast, focusContrast, focusRing, outlineContrast };
    } finally { await ctx.close(); }
  });

  const sharedRoutes = [
    ['/business', 'For business', 'page', '/business-brief.html'],
    ['/wilmington-nc-web-design', 'For business', 'location', '/business-brief.html'],
    ['/events', 'Events', 'page', '/things-to-do'],
    ['/things-to-do/ghost-tours', 'Explore', 'location', '/things-to-do'],
    ['/shore-picks-2026/wrightsville-beach-restaurants', 'Eat & drink', 'location', '/things-to-do']
  ];
  for (const width of report.widths) {
    await check(`Shared navigation at ${width}px on five real page families`, async () => {
      const { ctx } = await contextFor({ width }); const page = await ctx.newPage(); const pages = [];
      try {
        for (const [route, current, aria, action] of sharedRoutes) {
          await visit(page, route);
          const hdr = page.locator('.sl-hdr-v2');
          assert.equal(await hdr.getAttribute('aria-label'), 'Primary');
          assert.deepEqual(await hdr.locator('.sl-links > a:not(.sl-cta)').allTextContents(), ['Explore', 'Eat & drink', 'Events', 'Shop', 'For business']);
          assert.equal(await hdr.locator('.sl-links > a[aria-current]').count(), 1);
          assert.equal(await hdr.locator('.sl-links > a[aria-current]').textContent(), current);
          assert.equal(await hdr.locator('.sl-links > a[aria-current]').getAttribute('aria-current'), aria);
          assert.equal(await hdr.locator('.sl-cta').getAttribute('href'), action);
          assert.equal(await hdr.locator('.sl-search').isVisible(), true);
          const box = await geometry(page, '.sl-hdr-v2');
          assert.ok(box.left >= -1 && box.right <= width + 1, route + ' header stays in viewport');
          const targets = ['.sl-search', '.sl-logo'];
          if (width <= 1100) {
            assert.equal(await hdr.locator('.sl-links').isVisible(), false);
            await hdr.locator('.sl-burger').click();
            assert.equal(await hdr.locator('.sl-links').isVisible(), true);
            assert.equal(await hdr.locator('.sl-burger').getAttribute('aria-expanded'), 'true');
            targets.push('.sl-burger');
          }
          const allTargets = await hdr.locator('a:visible, button:visible').evaluateAll(elements => elements.map(el => { const r = el.getBoundingClientRect(); return { text: el.textContent.trim(), width: r.width, height: r.height, left: r.left, right: r.right }; }));
          assert.ok(allTargets.every(t => t.height >= 43.5 && t.width >= 43.5), route + ' touch targets: ' + JSON.stringify(allTargets));
          assert.ok(allTargets.every(t => t.left >= -1 && t.right <= width + 1), route + ' visible navigation targets fit');
          if (width <= 1100) {
            await hdr.locator('.sl-links > a').first().focus(); await page.keyboard.press('Escape');
            assert.equal(await hdr.locator('.sl-links').isVisible(), false); assert.equal(await focusIs(page, '.sl-burger'), true);
            assert.equal(await hdr.locator('.sl-burger').getAttribute('aria-label'), 'Open menu');
            await page.keyboard.press('Tab');
            assert.equal(await page.evaluate(() => !!document.activeElement.closest('.sl-links')), false, 'closed links are not in tab sequence');
          }
          pages.push({ route, documentOverflow: Math.max(0, box.scrollWidth - box.clientWidth) });
          if (route === '/business' && [390, 1440].includes(width)) await screenshot(page, `business-header-${width}.png`);
        }
        return { pages };
      } finally { await ctx.close(); }
    });
  }

  for (const width of report.widths) {
    await check(`Guide hub and filtered directory at ${width}px`, async () => {
      const { ctx } = await contextFor({ width }); const page = await ctx.newPage();
      try {
        await visit(page, '/guide', '.gnav');
        assert.equal(await page.locator('#guide-grid').count(), 0, 'hub proves no-grid startup path');
        if (width <= 760) {
          const toggle = page.locator('#gnav-toggle'); await toggle.click();
          assert.equal(await page.locator('#gnav-links').isVisible(), true); assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
          await page.locator('#gnav-links a').first().focus(); await page.keyboard.press('Escape');
          assert.equal(await page.locator('#gnav-links').isVisible(), false); assert.equal(await focusIs(page, '#gnav-toggle'), true);
        }
        await visit(page, '/guide/businesses', '.gnav');
        assert.equal(await visibleCards(page), 17);
        const input = page.locator('#guide-search'); await input.fill('plumber');
        assert.equal(await page.locator('#guide-count').textContent(), '0 listings'); assert.equal(await visibleCards(page), 0);
        assert.equal(await page.locator('#guide-none').isVisible(), true); assert.equal(await focusIs(page, '#guide-search'), true);
        if (width === 390) await screenshot(page, 'guide-zero-results-390.png');
        await input.fill(''); assert.equal(await visibleCards(page), 17); assert.equal(await focusIs(page, '#guide-search'), true);
        const cat = page.locator('[data-filter="cat"][data-value="Visitor center"]'); await cat.click();
        assert.equal(await visibleCards(page), 3); assert.equal(await focusIs(page, '[data-filter="cat"][data-value="Visitor center"]'), true);
        const area = page.locator('[data-filter="area"][data-value="Wrightsville Beach"]'); await area.click();
        assert.equal(await visibleCards(page), 1); assert.equal(await page.locator('#guide-count').textContent(), '1 listing'); assert.equal(await focusIs(page, '[data-filter="area"][data-value="Wrightsville Beach"]'), true);
        await page.locator('[data-filter="cat"][data-value="all"]').click(); await page.locator('[data-filter="area"][data-value="all"]').click();
        assert.equal(await visibleCards(page), 17); assert.equal(await page.locator('#guide-count').textContent(), '17 listings');
        const layout = await geometry(page, '.gnav'); assert.ok(layout.scrollWidth <= layout.clientWidth + 1, 'guide does not create horizontal overflow');
        return { restored: 17, combinedFilter: 1, noMatches: 0, documentOverflow: Math.max(0, layout.scrollWidth - layout.clientWidth) };
      } finally { await ctx.close(); }
    });
  }

  await check('Search opens from keyboard, traps focus, and restores the visible trigger', async () => {
    const { ctx } = await contextFor(); const page = await ctx.newPage();
    try {
      await visit(page, '/business'); await page.locator('.sl-search').focus(); await page.keyboard.press('Enter');
      await page.locator('.sp-ov.sp-open').waitFor(); await page.locator('#sp-input').waitFor();
      await page.waitForFunction(() => document.activeElement.id === 'sp-input');
      for (let i = 0; i < 15; i++) { await page.keyboard.press('Tab'); assert.equal(await page.evaluate(() => !!document.activeElement.closest('.sp-ov')), true); }
      await page.keyboard.press('Escape'); assert.equal(await page.locator('.sp-ov').evaluate(el => el.classList.contains('sp-open')), false);
      assert.equal(await focusIs(page, '.sl-search'), true);
      return { keyboardTabsInsideDialog: 15, focusRestored: true };
    } finally { await ctx.close(); }
  });

  await check('Slow search loading deduplicates scripts and opens the existing palette', async () => {
    const { ctx } = await contextFor({ slowSearch: true }); const page = await ctx.newPage();
    try {
      await visit(page, '/business'); await page.locator('.sl-search').click();
      await page.locator('.sl-search').click();
      assert.equal(await page.locator('.sl-search').getAttribute('aria-busy'), 'true');
      assert.equal(await page.locator('.sl-search-help a').isVisible(), false);
      await page.locator('.sp-ov.sp-open').waitFor();
      for (const src of ['/front-door.js', '/shore-plus.js']) assert.equal(await page.locator(`script[src="${src}"]`).count(), 1);
      await page.keyboard.press('Escape'); assert.equal(await focusIs(page, '.sl-search'), true);
      return { scriptCopies: 1, loadingStatus: true };
    } finally { await ctx.close(); }
  });

  await check('Failed search keeps guide fallback and can retry without a reload', async () => {
    const { ctx, state } = await contextFor({ blockSearch: true }); const page = await ctx.newPage();
    try {
      await visit(page, '/business'); await page.locator('.sl-search').click();
      await page.locator('.sl-search-help a').waitFor({ state: 'visible', timeout: 12000 });
      assert.equal(await page.locator('.sl-search-help a').getAttribute('href'), '/guide');
      assert.match(await page.locator('.sl-search-help').textContent(), /Search could not load/);
      assert.equal(await page.locator('.sl-search').getAttribute('aria-busy'), null);
      await screenshot(page, 'search-script-failure-390.png');
      state.blockSearch = false; await page.locator('.sl-search').click();
      await page.locator('.sp-ov.sp-open').waitFor({ timeout: 12000 }); await page.keyboard.press('Escape');
      assert.equal(await focusIs(page, '.sl-search'), true);
      return { fallback: '/guide', retried: true };
    } finally { await ctx.close(); }
  });

  await check('Short viewport menu scrolls; outside click and breakpoint changes close it accessibly', async () => {
    const { ctx } = await contextFor({ width: 390, height: 360 }); const page = await ctx.newPage();
    try {
      await visit(page, '/business'); await page.locator('.sl-burger').click();
      const menu = await page.locator('.sl-links').evaluate(el => ({ client: el.clientHeight, scroll: el.scrollHeight, bottom: el.getBoundingClientRect().bottom, viewport: innerHeight }));
      assert.ok(menu.scroll > menu.client); assert.ok(menu.bottom <= menu.viewport + 1);
      await page.locator('.sl-cta').focus(); assert.equal(await page.locator('.sl-cta').isVisible(), true);
      await page.keyboard.press('Escape'); assert.equal(await focusIs(page, '.sl-burger'), true);
      await page.setViewportSize({ width: 390, height: 900 }); await page.locator('.sl-burger').click();
      await page.locator('.sl-links a').first().focus(); await page.mouse.click(8, 700);
      assert.equal(await page.locator('.sl-links').isVisible(), false); assert.equal(await focusIs(page, '.sl-burger'), true);
      await page.setViewportSize({ width: 1440, height: 900 }); await page.locator('.sl-links a').first().focus();
      await page.setViewportSize({ width: 390, height: 900 });
      assert.equal(await page.locator('.sl-links').isVisible(), false); assert.equal(await focusIs(page, '.sl-burger'), true);
      return menu;
    } finally { await ctx.close(); }
  });

  await check('Homepage and shop retain their original header and Bag nodes', async () => {
    const { ctx } = await contextFor(); const page = await ctx.newPage();
    try {
      for (const route of ['/', '/shop']) {
        await visit(page, route, null); await page.locator('nav[aria-label="Primary"]').first().waitFor();
        const preserved = await page.evaluate(async () => {
          const nav = document.querySelector('nav[aria-label="Primary"]'); const children = Array.from(nav.children);
          const bag = document.querySelector('.sl-bag,[data-bag],#bag-btn,.bag-btn');
          const script = document.createElement('script'); script.src = '/site-header.js';
          await new Promise((resolve, reject) => { script.onload = resolve; script.onerror = reject; document.head.appendChild(script); });
          return { same: children.every((child, i) => nav.children[i] === child), enhanced: !!document.querySelector('.sl-hdr-v2'), bag: !!bag, bagConnected: !bag || bag.isConnected };
        });
        assert.equal(preserved.same, true, route); assert.equal(preserved.enhanced, false, route); assert.equal(preserved.bagConnected, true, route);
        if (route === '/shop') assert.equal(preserved.bag, true, 'native commerce control exists');
      }
    } finally { await ctx.close(); }
  });

  await check('Header script failure and disabled JavaScript leave original navigation links usable', async () => {
    for (const mode of [{ blockHeader: true }, { javaScriptEnabled: false }]) {
      const { ctx } = await contextFor(mode); const page = await ctx.newPage();
      try {
        await visit(page, '/business', null);
        if (mode.blockHeader) await page.waitForFunction(() => document.documentElement.classList.contains('sl-nohdr'));
        assert.equal(await page.locator('.sl-hdr-v2').count(), 0);
        assert.equal(await page.locator('nav[aria-label="Primary"] a[href="/business"]').isVisible(), true);
      } finally { await ctx.close(); }
    }
  });

  await check('Guide mobile navigation survives disabled JavaScript or a blocked guide script', async () => {
    for (const mode of [{ blockGuide: true }, { javaScriptEnabled: false }]) {
      const { ctx } = await contextFor({ ...mode, width: 390 }); const page = await ctx.newPage();
      try {
        for (const route of ['/guide', '/guide/businesses']) {
          await visit(page, route, '.gnav');
          assert.equal(await page.locator('#gnav-links').isVisible(), true); assert.equal(await page.locator('#gnav-toggle').isVisible(), false);
          assert.equal(await page.locator('#gnav-links a[href="/guide/businesses"]').isVisible(), true);
          await page.locator('#gnav-links a[href="/guide/businesses"]').focus();
          assert.equal(await focusIs(page, '#gnav-links a[href="/guide/businesses"]'), true);
        }
      } finally { await ctx.close(); }
    }
  });

  await check('Guide menu remains within a 390 by 360px viewport and scrolls', async () => {
    const { ctx } = await contextFor({ width: 390, height: 360 }); const page = await ctx.newPage();
    try {
      await visit(page, '/guide', '.gnav'); await page.locator('#gnav-toggle').click();
      const menu = await page.locator('#gnav-links').evaluate(el => ({ bottom: el.getBoundingClientRect().bottom, viewport: innerHeight, client: el.clientHeight, scroll: el.scrollHeight }));
      assert.ok(menu.bottom <= menu.viewport + 1); assert.ok(menu.scroll > menu.client);
      await page.locator('#gnav-links a').last().focus(); await page.keyboard.press('Escape'); assert.equal(await focusIs(page, '#gnav-toggle'), true);
      return menu;
    } finally { await ctx.close(); }
  });

  await check('Reduced motion retains menu operation and Back returns to the right navigation state', async () => {
    const { ctx } = await contextFor({ reducedMotion: 'reduce' }); const page = await ctx.newPage();
    try {
      await visit(page, '/business'); await page.locator('.sl-burger').click();
      assert.equal(await page.locator('.sl-links').isVisible(), true);
      assert.equal(await page.locator('.sl-links a').first().evaluate(el => getComputedStyle(el).transitionDuration), '0s');
      await page.locator('.sl-links a[href="/events"]').click(); await page.waitForURL(origin + '/events'); await page.locator('.sl-hdr-v2').waitFor();
      await page.goBack({ waitUntil: 'domcontentloaded' }); await page.locator('.sl-hdr-v2').waitFor();
      assert.equal(await page.locator('.sl-links a[aria-current]').textContent(), 'For business');
      assert.equal(await page.locator('.sl-burger').getAttribute('aria-expanded'), 'false');
    } finally { await ctx.close(); }
  });
  await check('Navigation and search scripts produce no uncaught page errors', async () => {
    const errors = report.pageErrors.filter(error => /(?:site-header|shore-plus|front-door)\.js|\/guide\/guide\.js/.test(error.stack || ''));
    assert.deepEqual(errors, []);
    return { navigationErrors: 0, otherPageErrorsRecorded: report.pageErrors.length };
  });
} catch (error) {
  report.checks.push({ name: 'Browser harness execution', status: 'FAIL', error: error.message });
  console.error(error.message);
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
  report.finishedAt = new Date().toISOString();
  report.passed = report.checks.filter(check => check.status === 'PASS').length;
  report.failed = report.checks.filter(check => check.status === 'FAIL').length;
  await fs.writeFile(path.join(output, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ passed: report.passed, failed: report.failed, report: path.join(output, 'report.json') }));
}
if (report.failed) process.exitCode = 1;
