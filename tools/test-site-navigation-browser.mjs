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
// Independently reviewed compression of the same approved 864x1152 photograph.
// This exact derivative and the reviewed desktop slot hint are the only
// permitted differences from historical hero source and preload markup.
const approvedHeroDerivative = {
  from: '/img/hero/shorelist-owner-coast-82045d232118-864-b7d1cafc334f.avif',
  to: '/img/hero/shorelist-owner-coast-82045d232118-864-bd82eacf310b.avif',
  sourceSha256: 'b7d1cafc334fc3d246b227497719eb68078d20522134d0b78d5cfebd8f6306a8',
  sha256: 'bd82eacf310bf229fdc16f654efd68d7a09619e9207a3c576e4785ee8811b21a'
};
const approvedHeroSizes = {
  from: '(min-width: 1407px) 900px, (min-width: 821px) 64vw, max(100vw, 390px, min(52.5svh, 465px)), 100vw',
  to: '(min-width: 821px) min(42vw, 372px), max(100vw, 390px, min(52.5svh, 465px)), 100vw'
};
const approvedDesktopHero = {
  media: '(min-width: 821px)',
  mobileMedia: 'not all and (min-width: 821px)',
  avif: '/img/hero/shorelist-owner-coast-82045d232118-576-8f767f13c9b2.avif 1x, /img/hero/shorelist-owner-coast-82045d232118-864-bd82eacf310b.avif 2x, /img/hero/shorelist-owner-coast-82045d232118-1152-d9c7c0ae6c25.avif 3x',
  webp: '/img/hero/shorelist-owner-coast-82045d232118-576-6cedcb601dec.webp 1x, /img/hero/shorelist-owner-coast-82045d232118-864-9e7923bdbbf6.webp 2x, /img/hero/shorelist-owner-coast-82045d232118-1152-4a1e7b405116.webp 3x'
};
await fs.mkdir(output, { recursive: true });
const headers = await fs.readFile(path.join(root, '_headers'), 'utf8');
const csp = headers.match(/^\s*Content-Security-Policy:\s*(.+)$/m)?.[1];
assert.ok(csp, 'repository CSP must be applied to the actual pages');
const report = {
  startedAt: new Date().toISOString(), node: process.version,
  scope: 'Local repository HTML, CSS and scripts in Chromium, with repository CSP. All non-local requests are intercepted and blocked; local function endpoints return fixtures. No live submissions or production verification.',
  widths: [320, 340, 360, 375, 390, 402, 430, 768, 821, 1024, 1280, 1440, 1920],
  checks: [], screenshots: [], pageErrors: [], externalRequestsBlocked: 0, localFunctionFixtures: 0,
  files: {}, homepageBefore: homeBefore ? { sourceSha256: createHash('sha256').update(homeBefore).digest('hex'), scope: 'Historical index HTML served against current local assets; this is a source-baseline comparison, not a separate historical deployed build.' } : { status: 'No baseline HTML supplied; pass --home-before to capture before screenshots.' }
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
  catch (error) { report.checks.push({ name, status: 'FAIL', error: error.message, stack: error.stack }); console.error('FAIL ' + name + ': ' + error.message); }
}
async function screenshot(page, filename, fullPage = false) {
  await page.screenshot({ path: path.join(output, filename), fullPage }); report.screenshots.push(filename);
}
async function contextFor(options = {}) {
  const ctx = await browser.newContext({ viewport: { width: options.width || 390, height: options.height || 900 }, deviceScaleFactor: options.deviceScaleFactor || 1, hasTouch: !!options.hasTouch, isMobile: !!options.isMobile, serviceWorkers: 'block', reducedMotion: options.reducedMotion || 'no-preference', javaScriptEnabled: options.javaScriptEnabled !== false });
  const state = { blockSearch: !!options.blockSearch, slowSearch: !!options.slowSearch, blockHeader: !!options.blockHeader, blockGuide: !!options.blockGuide, blockHomeBoot: !!options.blockHomeBoot, searchScripts: [], frontReadyBeforePalette: [] };
  const guideGate = options.holdGuide ? new Promise(resolve => { state.releaseGuide = resolve; }) : null;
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
    if (guideGate && url.pathname === '/guide/guide.js') await guideGate;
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
function paintedFocusIndicator(style) {
  const color = value => {
    const match = /^rgba?\(([^)]+)\)$/.exec(value || '');
    if (!match) return null;
    const channels = match[1].trim().split(/[\s,/]+/).map(Number);
    if (![3, 4].includes(channels.length) || !channels.every(Number.isFinite) || channels.slice(0, 3).some(c => c < 0 || c > 255)) return null;
    const alpha = channels[3] ?? 1;
    return alpha >= 0 && alpha <= 1 ? { rgb: channels.slice(0, 3), alpha } : null;
  };
  const luminance = rgb => rgb.map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const contrast = (foreground, background) => {
    if (!foreground || !background || background.alpha !== 1) return 0;
    const a = luminance(foreground.rgb.map((c, i) => c * foreground.alpha + background.rgb[i] * (1 - foreground.alpha))), b = luminance(background.rgb);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  };
  const background = color(style.stripBackground), outlineColor = color(style.outlineColor);
  const width = style.outlineWidth, offset = style.outlineOffset;
  const paintedOutline = !['none', 'hidden'].includes(style.outlineStyle) && width > 0;
  const outline = { color: style.outlineColor, width, offset, style: style.outlineStyle, contrast: contrast(outlineColor, background) };
  outline.pass = style.opacity === '1' && style.outlineStyle === 'solid' && width >= 2 && offset >= 0 && outline.contrast >= 3;
  // Restrict this alternative to one opaque, centered, zero-blur outer ring.
  // Other shadows need their own painted-geometry proof; do not treat a glow as a focus ring.
  const match = /^(rgba?\([^)]+\))\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+(-?[\d.]+)px$/.exec(style.boxShadow || '');
  const shadow = { value: style.boxShadow, pass: false };
  if (match) {
    const foreground = color(match[1]), [x, y, blur, spread] = match.slice(2).map(Number);
    shadow.geometry = { x, y, blur, spread };
    shadow.opaque = foreground?.alpha === 1;
    shadow.stripContrast = contrast(foreground, background);
    // Outline occupies [offset, offset + width] outside the border. Use the
    // largest uninterrupted exposed shadow band, never the sum of two thin bands.
    const innerWidth = paintedOutline ? Math.min(spread, Math.max(0, offset)) : spread;
    const outerWidth = paintedOutline ? Math.max(0, spread - Math.max(0, offset + width)) : spread;
    shadow.exposedWidth = Math.max(0, innerWidth, outerWidth);
    const outlineAdjacent = paintedOutline && offset < spread && offset + width > 0;
    const adjacentOutline = outlineColor && background?.alpha === 1 ? { rgb: outlineColor.rgb.map((c, i) => c * outlineColor.alpha + background.rgb[i] * (1 - outlineColor.alpha)), alpha: 1 } : null;
    shadow.adjacentContrast = outlineAdjacent ? Math.min(shadow.stripContrast, contrast(foreground, adjacentOutline)) : shadow.stripContrast;
    shadow.pass = style.opacity === '1' && shadow.opaque && x === 0 && y === 0 && blur === 0 && spread > 0 && shadow.exposedWidth >= 2 && shadow.adjacentContrast >= 3;
  }
  return { pass: outline.pass || shadow.pass, background: style.stripBackground, outline, shadow };
}
async function heroContrastFloor(page) {
  return page.evaluate(() => {
    function channels(value) { return value.match(/[\d.]+/g).map(Number); }
    function luminance(rgb) { const c = rgb.map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
    const shade = getComputedStyle(document.querySelector('#hero .hero-shade'));
    const gradients = shade.backgroundImage.match(/linear-gradient\([\s\S]*?\)(?=,\s*linear-gradient|$)/g) || [];
    const layers = gradients.map(gradient => (gradient.match(/rgba?\([^)]+\)/g) || []).map(channels));
    if (innerWidth < 821 && (!layers.length || layers.some(colors => !colors.length || colors.some(c => c[0] !== 23 || c[1] !== 47 || c[2] !== 69)))) throw new Error('Mobile contrast proof requires the authored navy gradient colors');
    let floor = 1 - layers.reduce((remaining, colors) => remaining * (1 - Math.min(...colors.map(c => c[3] ?? 1))), 1);
    let backgroundMode = 'navy gradient over a fully white photograph';
    if (innerWidth >= 821) {
      const copy = document.querySelector('#hero .hero-copy'), style = getComputedStyle(copy), box = copy.getBoundingClientRect();
      if (style.backgroundColor !== 'rgb(23, 47, 69)' || style.backgroundImage !== 'none' || style.opacity !== '1') throw new Error('Desktop contrast proof requires an opaque navy copy surface');
      for (const element of copy.querySelectorAll('h1, .hero-sub, .hero-actions, .hero-ask, .hero-hud, .hero-credit')) {
        const r = element.getBoundingClientRect();
        if (r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1) throw new Error('Hero content escapes the proven opaque surface: ' + element.className);
      }
      floor = 1; backgroundMode = 'opaque navy copy surface, with text and controls inside its bounds';
    }
    const background = [23, 47, 69].map(c => c * floor + 255 * (1 - floor));
    const text = ['#hero .hero-sub', '#home-search-form label', '#hero .hero-credit'].map(selector => {
      const style = getComputedStyle(document.querySelector(selector)); const rgba = channels(style.color); const alpha = rgba[3] ?? 1;
      const foreground = rgba.slice(0, 3).map((c, i) => c * alpha + background[i] * (1 - alpha));
      const a = luminance(foreground), b = luminance(background);
      return { selector, color: style.color, opacity: style.opacity, ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) };
    });
    return { assumption: 'Mobile: fully white photograph and minimum authored gradient alpha. Desktop: measured opaque copy surface. Actual computed text color and alpha in both modes.', backgroundMode, overlayOpacity: shade.opacity, minimumOverlayAlpha: floor, worstCaseBackground: background, text };
  });
}
async function experienceState(page) {
  return page.evaluate(() => {
    const strip = document.querySelector('.hx-ticker'), track = strip.querySelector('.hx-tk');
    const bounds = element => { const r = element.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height }; };
    return {
      viewport: { width: innerWidth, height: innerHeight },
      documentOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      stripOverflow: strip.scrollWidth - strip.clientWidth,
      animation: getComputedStyle(track).animationName,
      infiniteAnimations: track.getAnimations({ subtree: true }).filter(animation => animation.effect.getTiming().iterations === Infinity).length,
      edgeContent: ['::before', '::after'].map(pseudo => getComputedStyle(strip, pseudo).content),
      duplicateLists: track.querySelectorAll('ul[aria-hidden]').length,
      links: [...track.querySelector('ul[aria-label]').querySelectorAll('a')].map(link => ({ label: link.textContent.trim(), href: link.getAttribute('href'), tabIndex: link.tabIndex, ...bounds(link) }))
    };
  });
}
async function experienceStaticPredicate(page) {
  await page.evaluate(async () => { await document.fonts.ready; document.querySelector('.hx-ticker').scrollIntoView({ block: 'center', behavior: 'instant' }); await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); });
  await page.mouse.move(1, 1); // The old ticker paused on hover; sample while it is neither hovered nor focused.
  const before = await experienceState(page); await delay(400); const after = await experienceState(page);
  const maximumMovement = Math.max(...after.links.map((link, index) => Math.max(Math.abs(link.left - before.links[index].left), Math.abs(link.top - before.links[index].top))));
  const fullyVisible = after.links.every(link => link.left >= 0 && link.right <= after.viewport.width && link.top >= 0 && link.bottom <= after.viewport.height);
  return { pass: after.links.length === 8 && after.duplicateLists === 0 && after.animation === 'none' && after.infiniteAnimations === 0 && maximumMovement < 0.5 && fullyVisible && after.documentOverflow <= 1 && after.stripOverflow <= 1, maximumMovement, fullyVisible, ...after };
}
function assertApprovedHeroMarkup(current, historical, label) {
  const normalize = html => html.replace(/\s+/g, ' ').replace(/\s*\/?>/g, '>').trim();
  const desktopTags = [...current.matchAll(/<(?:source|link)\b[^>]*>/gi)].map(match => match[0]).filter(tag => tag.includes(`media="${approvedDesktopHero.media}"`));
  const expectedDesktopTags = label === 'Hero picture'
    ? ['avif', 'webp'].map(type => `<source media="${approvedDesktopHero.media}" type="image/${type}" srcset="${approvedDesktopHero[type]}">`)
    : [`<link rel="preload" as="image" type="image/avif" fetchpriority="high" media="${approvedDesktopHero.media}" imagesrcset="${approvedDesktopHero.avif}">`];
  assert.deepEqual(desktopTags.map(normalize), expectedDesktopTags.map(normalize), label + ' adds only the exact reviewed desktop density selection');
  let comparable = current;
  for (const tag of desktopTags) comparable = comparable.replace(tag, '');
  if (label === 'Hero preload') {
    const media = ` media="${approvedDesktopHero.mobileMedia}"`;
    assert.equal(comparable.split(media).length - 1, 1, 'mobile preload has the exact complementary media condition');
    comparable = comparable.replace(media, '');
  }
  assert.equal(comparable.split(approvedHeroDerivative.to).length - 1, 1, label + ' fallback references the exact approved derivative once');
  assert.equal(historical.split(approvedHeroDerivative.from).length - 1, 1, label + ' baseline references the preserved source once');
  const hints = [...comparable.matchAll(/\b(?:imagesizes|sizes)="([^"]+)"/g)];
  assert.equal(hints.length, label === 'Hero picture' ? 2 : 1, label + ' keeps the source-size hints');
  for (const hint of hints) assert.equal(hint[1], approvedHeroSizes.to, label + ' advertises the reviewed native-size desktop slot');
  const originalHint = comparable.replaceAll(approvedHeroSizes.to, approvedHeroSizes.from);
  assert.equal(normalize(originalHint.replace(approvedHeroDerivative.to, approvedHeroDerivative.from)), normalize(historical), label + ' preserves all assets, attributes and fallbacks outside the reviewed responsive selection');
}
async function heroDotState(page) {
  return page.locator('.hero-static .hud-live i').evaluate(dot => {
    const style = getComputedStyle(dot), rectangle = dot.getBoundingClientRect(), hud = dot.closest('.hero-hud'), hudStyle = getComputedStyle(hud);
    return {
      animationName: style.animationName,
      animations: dot.getAnimations().map(animation => ({
        name: animation.animationName || null, playState: animation.playState,
        properties: [...new Set((animation.effect?.getKeyframes() || []).flatMap(frame => Object.keys(frame)))].filter(name => !['offset', 'computedOffset', 'easing', 'composite'].includes(name))
      })),
      width: rectangle.width, height: rectangle.height, cssWidth: style.width, cssHeight: style.height,
      color: style.backgroundColor, borderRadius: style.borderRadius, ariaHidden: dot.getAttribute('aria-hidden'),
      label: dot.parentElement.textContent.trim(), href: hud.getAttribute('href'),
      pendingHud: { isLive: hud.classList.contains('is-live'), opacity: hudStyle.opacity, visibility: hudStyle.visibility, dotVisibility: style.visibility }
    };
  });
}
async function heroImageState(page) {
  return page.locator('#hero .hero-photo').evaluate(async image => {
    await image.decode();
    // Capture the initial browser load before the explicit byte-decoding fetch.
    const initialRequests = performance.getEntriesByType('resource')
      .filter(entry => ['link', 'img'].includes(entry.initiatorType) && new URL(entry.name).pathname.startsWith('/img/hero/shorelist-owner-coast-'))
      .map(entry => ({ path: new URL(entry.name).pathname, initiator: entry.initiatorType }));
    // Decode the resource bytes: naturalWidth is density-corrected for srcset.
    const bitmap = await createImageBitmap(await (await fetch(image.currentSrc)).blob());
    const pixels = { width: bitmap.width, height: bitmap.height }; bitmap.close();
    const r = image.getBoundingClientRect(), style = getComputedStyle(image);
    const fit = style.objectFit === 'contain' ? Math.min : Math.max;
    const scale = fit(r.width / pixels.width, r.height / pixels.height);
    const painted = { width: pixels.width * scale, height: pixels.height * scale };
    const copy = document.querySelector('#hero .hero-copy').getBoundingClientRect();
    return { currentSrc: new URL(image.currentSrc).pathname, pixels, initialRequests, viewport: innerWidth, dpr: devicePixelRatio,
      box: { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height }, painted,
      copyRight: copy.right, objectFit: style.objectFit, animation: style.animationName, transform: style.transform,
      nativePixelsSufficient: painted.width * devicePixelRatio <= pixels.width + 1 && painted.height * devicePixelRatio <= pixels.height + 1 };
  });
}
function heroDotIsStationary(state) {
  return state.animationName === 'none' && !state.animations.some(animation => !['finished', 'idle'].includes(animation.playState));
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
  await check('Hero AVIF uses the exact approved derivative and preserves the original asset', async () => {
    for (const [url, expected] of [[approvedHeroDerivative.from, approvedHeroDerivative.sourceSha256], [approvedHeroDerivative.to, approvedHeroDerivative.sha256]]) {
      const actual = createHash('sha256').update(await fs.readFile(path.join(root, url.slice(1)))).digest('hex');
      assert.equal(actual, expected, 'approved hero asset hash: ' + url); report.files[url.slice(1)] = actual;
    }
    return approvedHeroDerivative;
  });

  const expectedSections = [
    ['explore', 'Explore Wilmington', '/things-to-do'],
    ['food-drink', 'Eat & drink', '/shore-picks'],
    ['events', 'Events & weekends', '/events'],
    ['shop', 'Shop the coast', '/shop'],
    ['stay-plan', 'Stay & plan', '/where-to-stay'],
    ['local-businesses', 'Local businesses', '/guide/businesses#guide-grid'],
    ['for-business', 'For business', '/wilmington-nc-web-design'],
    ['essentials', 'Visitor essentials', '/wilmington-weather']
  ];
  for (const width of [320, 340, 360, 375, 390, 402, 430, 768, 821, 1024, 1280, 1440, 1920]) {
    await check(`Homepage first-fold routes, eight section cards and custom navigation at ${width}px`, async () => {
      const height = width === 390 ? 844 : width === 1280 ? 800 : 900;
      if (homeBefore) {
        const { ctx } = await contextFor({ width, height, blockHomeBoot: true, reducedMotion: 'reduce' }); const page = await ctx.newPage();
        try { await visit(page, '/__home-before', '#nav'); await screenshot(page, `home-before-${width}.png`); }
        finally { await ctx.close(); }
      }
      const { ctx } = await contextFor({ width, height, blockHomeBoot: true, reducedMotion: 'reduce' }); const page = await ctx.newPage();
      try {
        await visit(page, '/', '#nav');
        assert.equal(await page.locator('.sl-hdr-v2').count(), 0, 'homepage retains the authored navigation');
        assert.deepEqual(await page.locator('.home-intents a').allTextContents(), ['Eat & drink', 'Events', 'Local businesses', 'For business']);
        const primaryRoutes = await page.locator('.hero-actions a, .home-intents a').evaluateAll(links => links.map(link => link.getAttribute('href')));
        assert.deepEqual(primaryRoutes, ['/shop', '/things-to-do', '/shore-picks', '/events', '/guide/businesses', '/business']);
        assert.equal(await page.locator('#nav .nav-cta').getAttribute('href'), '/things-to-do');
        assert.equal(await page.getByLabel('What would you like to find?', { exact: true }).getAttribute('placeholder'), 'Try dinner downtown');
        assert.equal(await page.locator('#home-search-form').getAttribute('action'), '/guide');
        const heroPaint = await page.locator('#hero h1').evaluate(el => ({ text: el.textContent, opacity: getComputedStyle(el).opacity, animation: getComputedStyle(el).animationName }));
        assert.equal(heroPaint.opacity, '1', 'hero heading is immediately readable'); assert.equal(heroPaint.animation, 'none');
        const contrast = await heroContrastFloor(page);
        assert.equal(contrast.overlayOpacity, '1', 'contrast proof requires full overlay-element opacity');
        assert.ok(contrast.minimumOverlayAlpha >= 0.8, 'hero navy overlay has a safe minimum at this breakpoint');
        assert.ok(contrast.text.every(text => text.opacity === '1' && text.ratio >= 4.5), 'hero body, label and credit worst-case contrast: ' + JSON.stringify(contrast));
        const layout = await geometry(page, '#nav'); assert.ok(layout.scrollWidth <= layout.clientWidth + 1, 'homepage has no horizontal overflow');
        const targets = await page.locator('#hero .hero-actions a, #home-search-query, #hero .home-search-submit, #hero .home-intents a').evaluateAll(elements => elements.map(el => { const r = el.getBoundingClientRect(); return { label: el.getAttribute('aria-label') || el.textContent.trim() || el.id, width: r.width, height: r.height, left: r.left, right: r.right }; }));
        assert.ok(targets.every(target => target.height >= 43.5 && target.width >= 43.5 && target.left >= 0 && target.right <= width), 'hero touch targets: ' + JSON.stringify(targets));
        const image = await page.locator('.hero-picture').innerHTML();
        if (homeBefore) {
          const beforeImage = homeBefore.match(/<picture class="hero-picture">([\s\S]*?)<\/picture>/)?.[1];
          assert.ok(beforeImage, 'historical approved hero picture exists');
          assertApprovedHeroMarkup(image, beforeImage, 'Hero picture');
          const beforePreloads = [...homeBefore.matchAll(/<link\b[^>]*>/gi)].map(match => match[0]).filter(tag => /\brel=["']preload["']/.test(tag) && /\bas=["']image["']/.test(tag) && /\btype=["']image\/avif["']/.test(tag));
          assert.equal(beforePreloads.length, 1, 'baseline has one AVIF hero preload');
          const preload = page.locator('head > link[rel="preload"][as="image"][type="image/avif"]');
          assert.equal(await preload.count(), 2, 'candidate has separate desktop and mobile AVIF preloads');
          assert.equal(await preload.evaluateAll(elements => elements.filter(element => matchMedia(element.media).matches).length), 1, 'exactly one responsive hero preload is active');
          assertApprovedHeroMarkup((await preload.evaluateAll(elements => elements.map(element => element.outerHTML))).join('\n'), beforePreloads[0], 'Hero preload');
        }
        const directory = await geometry(page, '#home-directory');
        assert.ok(directory.top < height, 'the section directory begins within the first viewport, measured top=' + directory.top + ', height=' + height);
        const cards = await page.locator('#home-directory article').evaluateAll(elements => elements.map(el => ({
          id: el.getAttribute('data-home-section'), labelId: el.getAttribute('aria-labelledby'),
          heading: el.querySelector('h3')?.textContent, benefit: el.querySelector(':scope > p')?.textContent,
          links: [...el.querySelectorAll('li a')].map(a => { const r = a.getBoundingClientRect(); return { text: a.textContent.trim(), href: a.getAttribute('href'), width: r.width, height: r.height, left: r.left, right: r.right }; }),
          nestedLinks: el.querySelectorAll('a a').length
        })));
        assert.deepEqual(cards.map(card => [card.id, card.heading, card.links[0].href]), expectedSections);
        for (const card of cards) {
          assert.equal(card.labelId, 'home-section-' + card.id, card.id + ' article has a heading label');
          assert.ok(card.benefit.length > 20 && card.benefit.length < 120, card.id + ' has a concise benefit');
          assert.ok(card.links.length >= 3 && card.links.length <= 5, card.id + ' gives direct choices');
          assert.equal(card.nestedLinks, 0);
          for (const link of card.links) {
            assert.ok(link.text.length > 3, card.id + ' link has meaningful text');
            assert.ok(link.width >= 43.5 && link.height >= 43.5 && link.left >= 0 && link.right <= width, card.id + ' link target fits: ' + JSON.stringify(link));
            assert.ok(await localFile(new URL(link.href, origin).pathname), 'section link resolves to a repository page: ' + link.href);
          }
        }
        await screenshot(page, `home-after-${width}.png`);
        if ([320, 390, 1280].includes(width)) {
          await page.locator('#home-directory').screenshot({ path: path.join(output, `home-cards-${width}.png`) }); report.screenshots.push(`home-cards-${width}.png`);
          await page.evaluate(() => scrollTo(0, 0));
        }
        if (width <= 1024) {
          assert.equal(await page.locator('#mob-drawer').evaluate(el => el.inert), true, 'closed drawer is inert');
          await page.locator('#nav-mob').focus(); assert.equal(await focusIs(page, '#nav-mob'), true, 'menu button receives keyboard focus');
          await page.keyboard.press('Enter');
          await page.waitForFunction(() => document.querySelector('#nav-mob').getAttribute('aria-expanded') === 'true');
          assert.equal(await page.locator('#mob-drawer').evaluate(el => el.inert), false, 'open drawer is interactive');
          await page.locator('.mob-business-paths a[href="/guide/businesses"]').waitFor({ state: 'visible' });
          assert.equal(await page.locator('.mob-business-paths a[href="/business"]').isVisible(), true, 'service route differs from directory route');
          const choices = await page.locator('.mob-business-paths a').evaluateAll(links => links.map(link => { const r = link.getBoundingClientRect(); return { width: r.width, height: r.height, top: r.top, bottom: r.bottom }; }));
          assert.ok(choices.every(choice => choice.height >= 44 && choice.width >= 44 && choice.bottom <= height), 'mobile business choices: ' + JSON.stringify(choices));
          await screenshot(page, `home-menu-after-${width}.png`);
          await page.locator('#nav-mob').focus(); await page.keyboard.press('Tab'); assert.equal(await focusIs(page, '.mob-search'), true, 'Tab enters menu at Search');
          await page.keyboard.press('Shift+Tab'); assert.equal(await focusIs(page, '#nav-mob'), true, 'Shift+Tab returns to Menu');
          await page.keyboard.press('Shift+Tab'); assert.equal(await page.evaluate(() => !!document.activeElement.closest('#mob-drawer')), true, 'reverse Tab wraps to last menu control');
          await page.keyboard.press('Tab'); assert.equal(await focusIs(page, '#nav-mob'), true, 'last menu control wraps to Menu');
          await page.keyboard.press('Escape'); assert.equal(await page.locator('#nav-mob').getAttribute('aria-expanded'), 'false');
          assert.equal(await page.locator('#mob-drawer').evaluate(el => el.inert), true); assert.equal(await focusIs(page, '#nav-mob'), true, 'Escape restores Menu focus');
          await page.keyboard.press('Tab'); assert.equal(await page.evaluate(() => !!document.activeElement.closest('#mob-drawer')), false, 'closed drawer has no tab stops');
        } else {
          for (const href of ['/shore-picks', '/business']) assert.equal(await page.locator(`#nav .nav-links > a[href="${href}"]`).isVisible(), true);
          const links = await page.locator('#nav .nav-links > a:visible, #nav .nav-drop > a:visible, #nav .logo').evaluateAll(elements => elements.map(el => { const r = el.getBoundingClientRect(); return { text: el.textContent.trim(), width: r.width, height: r.height, left: r.left, right: r.right }; }));
          assert.ok(links.every(link => link.height >= 43.5 && link.width >= 43.5 && link.left >= 0 && link.right <= width), 'desktop navigation targets: ' + JSON.stringify(links));
          await page.locator('#nav .nav-drop > a').focus(); assert.equal(await page.locator('#nav .nav-panel').isVisible(), true);
          await page.keyboard.press('Tab'); assert.equal(await page.evaluate(() => !!document.activeElement.closest('.nav-panel')), true);
        }
        return { viewport: { width, height }, documentOverflow: Math.max(0, layout.scrollWidth - layout.clientWidth), heroTargets: targets.length, primaryRoutes, directoryTop: directory.top, heroPaint, contrast, cards };
      } finally { await ctx.close(); }
    });
  }

  for (const width of [821, 1280, 1920]) {
    await check(`Desktop hero uses sufficient native photo pixels at ${width}px and 2x density`, async () => {
      const { ctx } = await contextFor({ width, height: width === 1280 ? 800 : 900, deviceScaleFactor: 2, blockHomeBoot: true, reducedMotion: 'reduce' }); const page = await ctx.newPage();
      try {
        await visit(page, '/', '#nav'); await page.evaluate(() => document.fonts.ready);
        const image = await heroImageState(page);
        assert.equal(image.nativePixelsSufficient, true, 'actual decoded source covers painted dimensions at 2x: ' + JSON.stringify(image));
        assert.equal(image.initialRequests.length, 1, 'preload and picture share one initial hero request: ' + JSON.stringify(image.initialRequests));
        assert.deepEqual([...new Set(image.initialRequests.map(request => request.path))], [image.currentSrc], 'preload and picture fetch only the selected hero resource');
        assert.ok(Math.abs(image.box.width / image.box.height - image.pixels.width / image.pixels.height) < 0.002, 'desktop photograph keeps its native composition without cover cropping');
        assert.equal(image.animation, 'none'); assert.equal(image.transform, 'none');
        assert.ok(image.box.left >= image.copyRight, 'natural photo and opaque text surface occupy separate columns');
        const hudBefore = await geometry(page, '#hero .hero-hud');
        const hud = await page.evaluate(() => {
          // Hidden, clearly identified local layout fixture; never exposed as live readings.
          const values = { air: '104°', water: '~100°', surf: '12.9 ft', tide: 'High 12:59 PM' };
          for (const [key, value] of Object.entries(values)) document.querySelector(`[data-hud="${key}"]`).textContent = value;
          const el = document.querySelector('#hero .hero-hud'), box = el.getBoundingClientRect();
          return { scope: 'Hidden HUD with long valid-format local layout fixtures; no live-data claim', isLive: el.classList.contains('is-live'), visibility: getComputedStyle(el).visibility, width: box.width, height: box.height, overflow: el.scrollWidth - el.clientWidth,
            cellsFit: [...el.children].every(cell => { const r = cell.getBoundingClientRect(); return r.left >= box.left - 1 && r.right <= box.right + 1 && cell.scrollWidth <= cell.clientWidth + 1; }) };
        });
        assert.equal(hud.isLive, false); assert.equal(hud.visibility, 'hidden'); assert.ok(hud.overflow <= 1 && hud.cellsFit, 'actual formatted values fit: ' + JSON.stringify(hud));
        assert.ok(Math.abs(hud.height - hudBefore.height) < 1, 'pending HUD reserves space for formatted readings');
        return { image, hud, contrast: await heroContrastFloor(page) };
      } finally { await ctx.close(); }
    });
  }
  if (homeBefore) await check('Native-photo coverage rejects the historical full-width desktop stretch', async () => {
    const { ctx } = await contextFor({ width: 1280, height: 800, blockHomeBoot: true, reducedMotion: 'reduce' }); const page = await ctx.newPage();
    try { await visit(page, '/__home-before', '#nav'); const image = await heroImageState(page); assert.equal(image.nativePixelsSufficient, false); return image; }
    finally { await ctx.close(); }
  });

  for (const mode of ['fine-pointer', 'reduced-motion', 'touch']) {
    await check(`Homepage hover cues preserve layout and respect ${mode}`, async () => {
      const { ctx } = await contextFor({ width: mode === 'touch' ? 390 : 1280, height: 900, blockHomeBoot: true, reducedMotion: mode === 'reduced-motion' ? 'reduce' : 'no-preference', hasTouch: mode === 'touch', isMobile: mode === 'touch' }); const page = await ctx.newPage();
      try {
        await visit(page, '/', '#nav'); await page.evaluate(() => document.fonts.ready);
        const selector = '.home-directory-card[data-home-section="explore"]', neighbor = '.home-directory-card[data-home-section="food-drink"]';
        await page.locator(selector).scrollIntoViewIfNeeded();
        const before = await geometry(page, selector), adjacentBefore = await geometry(page, neighbor);
        await page.locator(selector + ' a').first().hover();
        await page.locator(selector).evaluate(el => Promise.allSettled(el.getAnimations({ subtree: true }).map(animation => animation.finished)));
        const after = await geometry(page, selector), adjacentAfter = await geometry(page, neighbor);
        const cue = await page.locator(selector).evaluate(el => ({ transform: getComputedStyle(el).transform, transition: getComputedStyle(el).transitionDuration, arrow: getComputedStyle(el.querySelector('a'), '::after').transform, fine: matchMedia('(hover:hover) and (pointer:fine)').matches }));
        if (mode === 'fine-pointer') { assert.equal(cue.fine, true); assert.ok(after.width > before.width && after.top < before.top, 'hover enlarges and lifts the card'); assert.notEqual(cue.arrow, 'none'); }
        else { assert.equal(cue.transform, 'none'); assert.equal(cue.arrow, 'none'); if (mode === 'reduced-motion') assert.ok(cue.transition.split(',').every(value => parseFloat(value) === 0)); }
        assert.ok(Math.abs(adjacentAfter.left - adjacentBefore.left) < 0.5 && Math.abs(adjacentAfter.top - adjacentBefore.top) < 0.5, 'hover does not move neighboring content');
        assert.ok(after.scrollWidth <= after.clientWidth + 1 && after.right < adjacentAfter.left, 'hover stays within the card gap and viewport');
        const target = await page.locator(selector + ' a').first().evaluate(el => { const r = el.getBoundingClientRect(); return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); });
        assert.equal(target, true, 'the visible destination remains clickable');
        if (mode === 'fine-pointer') await screenshot(page, 'home-card-hover-1280.png');
        return { mode, cue, before, after, adjacentBefore, adjacentAfter };
      } finally { await ctx.close(); }
    });
  }

  for (const width of [390, 1280]) {
    for (const reducedMotion of ['no-preference', 'reduce']) {
      await check(`Decorative hero dot remains stationary at ${width}px with ${reducedMotion} motion`, async () => {
        const { ctx } = await contextFor({ width, height: width === 390 ? 844 : 800, blockHomeBoot: true, reducedMotion }); const page = await ctx.newPage();
        try {
          await visit(page, '/', '#nav');
          await page.evaluate(() => document.fonts.ready.then(() => true));
          const state = await heroDotState(page);
          assert.equal(heroDotIsStationary(state), true, 'hero dot has no CSS or active animation: ' + JSON.stringify(state));
          assert.deepEqual([state.width, state.height, state.cssWidth, state.cssHeight], [7, 7, '7px', '7px'], 'the existing decorative dot geometry is preserved');
          assert.equal(state.color, 'rgb(171, 197, 209)'); assert.equal(state.borderRadius, '50%');
          assert.equal(state.ariaHidden, 'true'); assert.equal(state.label, 'Live'); assert.equal(state.href, '/wilmington-weather');
          assert.deepEqual(state.pendingHud, { isLive: false, opacity: '0', visibility: 'hidden', dotVisibility: 'hidden' }, 'the test does not expose pending conditions or imply live-data availability');
          await screenshot(page, `home-hud-pending-${width}-${reducedMotion}.png`);
          return { reducedMotion, scope: 'Computed and layout state of the actual pending HUD with its loader blocked. The hidden HUD is not exposed; the screenshot is the unchanged page, not proof of live weather data.', state };
        } finally { await ctx.close(); }
      });
    }
  }
  if (homeBefore) {
    await check('The stationary hero-dot predicate rejects the historical box-shadow animation', async () => {
      const { ctx } = await contextFor({ width: 390, height: 844, blockHomeBoot: true, reducedMotion: 'no-preference' }); const page = await ctx.newPage();
      try {
        await visit(page, '/__home-before', '#nav');
        await page.waitForFunction(() => document.querySelector('.hero-static .hud-live i').getAnimations().some(animation => animation.animationName === 'hudping'));
        const state = await heroDotState(page);
        assert.equal(heroDotIsStationary(state), false, 'the unchanged historical animation must fail the same stationary predicate');
        assert.equal(state.animationName, 'hudping');
        assert.ok(state.animations.some(animation => animation.name === 'hudping' && animation.properties.includes('boxShadow')), 'the historical control actually animates box-shadow');
        assert.equal(state.pendingHud.isLive, false); assert.equal(state.pendingHud.visibility, 'hidden');
        return { expectedFailure: true, scope: report.homepageBefore.scope + '; pending HUD stays hidden and no live-data availability is asserted.', historicalState: state };
      } finally { await ctx.close(); }
    });
  }

  for (const width of [320, 390, 1280]) {
    await check(`Eight static experience links remain visible through native Tab navigation at ${width}px`, async () => {
      const { ctx } = await contextFor({ width, height: width === 390 ? 844 : width === 1280 ? 800 : 900, blockHomeBoot: true, reducedMotion: 'no-preference' }); const page = await ctx.newPage();
      try {
        await visit(page, '/', '#nav');
        const state = await experienceStaticPredicate(page);
        assert.equal(state.pass, true, 'all eight links are visible and stationary with motion preferences unchanged: ' + JSON.stringify(state));
        assert.deepEqual(state.edgeContent, ['none', 'none'], 'the strip has no edge mask');
        assert.deepEqual(state.links.map(link => [link.label, link.href]), [
          ['Ghost Tours', '/things-to-do/ghost-tours'], ['Fishing Charters', '/things-to-do/fishing-charters'],
          ['Kayak Adventures', '/things-to-do/kayak-tours'], ['River Cruises', '/things-to-do/river-cruises'],
          ['Surf Lessons', '/things-to-do/surf-lessons'], ['Paddleboard Tours', '/things-to-do/paddleboard'],
          ['Bike Tours', '/things-to-do/bike-tours'], ['Nature Walks', '/things-to-do/nature-walks']
        ], 'the eight original labels and destinations are preserved');
        assert.ok(state.links.every(link => link.width >= 48 && link.height >= 48 && link.tabIndex === 0), 'all eight links are native 48px targets');
        await page.locator('#home-directory article').last().locator('a').last().focus();
        const focused = [];
        for (let index = 0; index < 8; index++) {
          await page.keyboard.press('Tab');
          await page.waitForFunction(index => document.activeElement === document.querySelectorAll('.hx-tk ul[aria-label] a')[index], index);
          await page.waitForFunction(() => { const r = document.activeElement.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; });
          const link = await page.evaluate(() => {
            const element = document.activeElement, r = element.getBoundingClientRect(), style = getComputedStyle(element);
            const points = [[r.left + 4, r.top + 4], [r.right - 4, r.top + 4], [r.left + 4, r.bottom - 4], [r.right - 4, r.bottom - 4], [r.left + r.width / 2, r.top + r.height / 2]];
            return { label: element.textContent.trim(), href: element.getAttribute('href'), left: r.left, right: r.right, top: r.top, bottom: r.bottom, focusVisible: element.matches(':focus-visible'), outlineStyle: style.outlineStyle, outlineColor: style.outlineColor, outlineWidth: parseFloat(style.outlineWidth), outlineOffset: parseFloat(style.outlineOffset), boxShadow: style.boxShadow, opacity: style.opacity, stripBackground: getComputedStyle(element.closest('.hx-ticker')).backgroundColor, unobscured: points.every(([x, y]) => { const hit = document.elementFromPoint(x, y); return hit === element || element.contains(hit); }), documentOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
          });
          assert.equal(link.focusVisible, true, 'keyboard focus is visible for ' + link.label);
          link.focusIndicator = paintedFocusIndicator(link);
          assert.equal(link.focusIndicator.pass, true, 'focus has a painted >=2px indicator with >=3:1 adjacent contrast: ' + JSON.stringify(link.focusIndicator));
          assert.equal(link.unobscured, true, 'the focused link is not clipped or behind another element: ' + JSON.stringify(link));
          assert.ok(link.documentOverflow <= 1, 'Tab does not introduce horizontal overflow'); focused.push(link);
        }
        await screenshot(page, `home-experiences-${width}.png`);
        return { reducedMotion: 'no-preference', stationaryBeforeFocus: state, nativeTabOrder: focused };
      } finally { await ctx.close(); }
    });
  }
  if (homeBefore && /@keyframes\s+hxTick\b/.test(homeBefore)) {
    await check('The static experience predicate rejects the historical moving ticker', async () => {
      const { ctx } = await contextFor({ width: 390, height: 844, blockHomeBoot: true, reducedMotion: 'no-preference' }); const page = await ctx.newPage();
      try {
        await visit(page, '/__home-before', '#nav'); const state = await experienceStaticPredicate(page);
        assert.equal(state.pass, false, 'negative control must fail the same static, visible eight-link predicate');
        assert.ok(state.infiniteAnimations > 0 && state.maximumMovement > 1, 'the historical ticker really moves while neither hovered nor focused: ' + JSON.stringify(state));
        return { expectedFailure: true, scope: report.homepageBefore.scope, historicalState: state };
      } finally { await ctx.close(); }
    });
  }

  for (const [query, method, expectedDestination] of [['dinner downtown', 'Enter', '/shore-picks'], ['website for my business', 'button', '/business-brief']]) {
    await check(`Homepage phrase “${query}” reaches the existing palette through ${method}`, async () => {
      const { ctx, state } = await contextFor({ width: 390, blockHomeBoot: true, reducedMotion: 'reduce' }); const page = await ctx.newPage();
      try {
        await visit(page, '/', '#nav'); assert.equal(await page.evaluate(() => !!window.ShorePlus), false, 'first activation precedes deferred boot');
        await page.locator('#home-search-query').fill(query);
        if (method === 'Enter') await page.keyboard.press('Enter'); else await page.locator('.home-search-submit').click();
        await page.locator('.sp-ov.sp-open').waitFor();
        assert.equal(page.url(), origin + '/', 'query is not written into the URL');
        assert.deepEqual(state.searchScripts, ['/front-door.js', '/shore-plus.js']); assert.deepEqual(state.frontReadyBeforePalette, [true]);
        assert.equal(await page.locator('#sp-input').inputValue(), query, 'exact phrase reaches the palette');
        assert.equal(await page.locator('#home-search-query').inputValue(), query, 'homepage retains the phrase');
        await page.locator(`#sp-list a[href="${expectedDestination}"]`).waitFor({ state: 'visible' });
        await screenshot(page, method === 'Enter' ? 'home-search-dinner-390.png' : 'home-search-business-390.png');
        await page.keyboard.press('Escape'); await page.waitForFunction(() => document.activeElement.id === 'home-search-query');
        assert.equal(await page.locator('#home-search-query').inputValue(), query);
        return { query, method, scriptOrder: state.searchScripts, retainedExactly: true, expectedDestination, focusRestored: true };
      } finally { await ctx.close(); }
    });
  }

  await check('Homepage form failure retains the phrase, offers guide fallback, and retries the exact phrase', async () => {
    const { ctx, state } = await contextFor({ width: 390, blockSearch: true, blockHomeBoot: true }); const page = await ctx.newPage();
    try {
      await visit(page, '/', '#nav'); await page.locator('#home-search-query').fill('website for my business'); await page.keyboard.press('Enter');
      await page.locator('#hero-search-help a').waitFor({ state: 'visible', timeout: 12000 });
      assert.equal(await page.locator('#hero-search-help a').getAttribute('href'), '/guide');
      assert.equal(await page.locator('#home-search-query').inputValue(), 'website for my business'); assert.equal(page.url(), origin + '/');
      assert.equal(await page.locator('.home-search-submit').getAttribute('aria-busy'), null);
      await page.keyboard.press('Escape'); assert.equal(await focusIs(page, '#home-search-query'), true, 'dismissed failure retains input focus');
      state.blockSearch = false; await page.locator('.home-search-submit').click(); await page.locator('.sp-ov.sp-open').waitFor({ timeout: 12000 });
      assert.equal(await page.locator('#sp-input').inputValue(), 'website for my business');
      await page.keyboard.press('Escape'); await page.waitForFunction(() => document.activeElement.id === 'home-search-query');
      return { retainedQuery: true, retryPrefill: true, noRedirect: true, fallback: '/guide' };
    } finally { await ctx.close(); }
  });

  await check('Homepage Escape cancels slow opening without losing the phrase or opening late', async () => {
    const { ctx } = await contextFor({ width: 390, slowSearch: true, blockHomeBoot: true }); const page = await ctx.newPage();
    try {
      await visit(page, '/', '#nav'); await page.locator('#home-search-query').fill('dinner downtown'); await page.keyboard.press('Enter');
      await page.waitForFunction(() => document.querySelector('.home-search-submit').getAttribute('aria-busy') === 'true');
      await page.keyboard.press('Escape'); assert.equal(await focusIs(page, '#home-search-query'), true);
      await page.waitForFunction(() => !!window.ShorePlus);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.equal(await page.locator('.sp-ov.sp-open').count(), 0, 'late scripts do not open a cancelled search');
      assert.equal(await page.locator('#home-search-query').inputValue(), 'dinner downtown');
      await page.keyboard.press('Enter'); await page.locator('.sp-ov.sp-open').waitFor();
      assert.equal(await page.locator('#sp-input').inputValue(), 'dinner downtown');
      return { cancelledWithoutLateOpen: true, retainedQuery: true, subsequentSubmit: true };
    } finally { await ctx.close(); }
  });

  await check('Homepage without JavaScript retains the guide fallback and all section links', async () => {
    const { ctx } = await contextFor({ width: 390, javaScriptEnabled: false }); const page = await ctx.newPage();
    try {
      await visit(page, '/', '#nav'); assert.equal(await page.locator('#home-search-form').isVisible(), false);
      assert.equal(await page.locator('.home-search-noscript a').isVisible(), true);
      assert.equal(await page.locator('#home-directory article').count(), 8);
      await page.locator('.home-search-noscript a').click(); await page.waitForURL(origin + '/guide');
      return { fallbackDestination: '/guide', sectionLinksInHtml: true };
    } finally { await ctx.close(); }
  });

  await check('Homepage section choice emits one clean event and direct business routes work', async () => {
    const { ctx } = await contextFor({ width: 390, blockHomeBoot: true }); const page = await ctx.newPage();
    try {
      await visit(page, '/', '#nav');
      await page.evaluate(() => {
        window.__sectionEventFixture = []; window.gtag = function () { window.__sectionEventFixture.push([...arguments]); };
        const directory = document.querySelector('#home-directory');
        directory.addEventListener('click', event => event.preventDefault(), { once: true });
        directory.querySelector('[data-home-section="for-business"] a').setAttribute('href', '/wilmington-nc-web-design?fixture=not-collected#scope');
      });
      await page.locator('[data-home-section="for-business"] a').first().click();
      const events = await page.evaluate(() => window.__sectionEventFixture.filter(args => args[0] === 'event' && args[1] === 'home_section_select'));
      assert.deepEqual(events, [['event', 'home_section_select', { section_id: 'for-business', destination_path: '/wilmington-nc-web-design' }]]);
      await page.locator('[data-home-section="for-business"] a[href="/business-brief"]').click(); await page.waitForURL(origin + '/business-brief'); await page.locator('h1').waitFor({ state: 'visible' });
      assert.equal(await page.locator('h1').count(), 1, 'project planner loads from a section choice');
      await visit(page, '/', '#nav'); await page.locator('[data-home-section="local-businesses"] a').first().click();
      await page.waitForURL(origin + '/guide/businesses#guide-grid'); await page.locator('#guide-grid [data-guide-card]').first().waitFor({ state: 'visible' }); assert.equal(await visibleCards(page), 17);
      return { emittedEvents: events, privacy: 'Only section_id and pathname; no query, fragment, link text or user input. Local interception proves emission, not analytics receipt.', followedDestinations: ['/business-brief', '/guide/businesses#guide-grid'] };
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
    ['/business', 'For business', 'page', '/business-brief'],
    ['/wilmington-nc-web-design', 'For business', 'location', '/business-brief'],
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
          assert.equal(await page.locator('#gnav-menu').evaluate(el => el.open), true, 'native summary opens the mobile menu');
          assert.equal(await page.locator('#gnav-links').isVisible(), true); assert.equal(await toggle.getAttribute('aria-expanded'), null, 'native disclosure owns expanded semantics');
          await page.locator('#gnav-links a').first().focus(); await page.keyboard.press('Escape');
          assert.equal(await page.locator('#gnav-links').isVisible(), false); assert.equal(await focusIs(page, '#gnav-toggle'), true);
        } else assert.equal(await page.locator('#gnav-desktop').isVisible(), true, 'desktop guide navigation stays visible');
        await visit(page, '/guide/businesses', '.gnav');
        assert.equal(await visibleCards(page), 17);
        const input = page.locator('#guide-search'); await input.fill('plumber');
        assert.equal(await page.locator('#guide-count').textContent(), '0 listings'); assert.equal(await visibleCards(page), 0);
        assert.equal(await page.locator('#guide-none').isVisible(), true); assert.equal(await focusIs(page, '#guide-search'), true);
        if (width === 390) { await input.scrollIntoViewIfNeeded(); await screenshot(page, 'guide-zero-results-390.png', true); }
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
      assert.ok(menu.scroll > menu.client, 'short shared menu scrolls'); assert.ok(menu.bottom <= menu.viewport + 1, 'short shared menu stays in viewport');
      await page.locator('.sl-cta').focus(); assert.equal(await page.locator('.sl-cta').isVisible(), true);
      await page.keyboard.press('Escape'); assert.equal(await focusIs(page, '.sl-burger'), true, 'Escape restores shared Menu');
      await page.setViewportSize({ width: 390, height: 900 }); await page.locator('.sl-burger').click();
      await page.locator('.sl-links a').first().focus(); await page.mouse.click(8, 700);
      assert.equal(await page.locator('.sl-links').isVisible(), false, 'outside click closes shared menu'); assert.equal(await focusIs(page, '.sl-burger'), true, 'noninteractive outside click restores Menu');
      await page.setViewportSize({ width: 1440, height: 900 }); await page.locator('.sl-links').waitFor({ state: 'visible' }); await page.locator('.sl-links a').first().focus();
      await page.setViewportSize({ width: 390, height: 900 });
      await page.waitForFunction(() => document.activeElement.classList.contains('sl-burger'));
      assert.equal(await page.locator('.sl-links').isVisible(), false, 'breakpoint closes shared menu'); assert.equal(await focusIs(page, '.sl-burger'), true, 'breakpoint preserves visible focus');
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
          assert.equal(await page.locator('#gnav-toggle').isVisible(), true, 'native Menu remains available');
          assert.equal(await page.locator('#gnav-menu').evaluate(el => el.open), false, 'native menu initially closed');
          assert.equal(await page.locator('#gnav-links').isVisible(), false);
          await page.locator('#gnav-toggle').focus(); await page.keyboard.press('Enter');
          assert.equal(await page.locator('#gnav-menu').evaluate(el => el.open), true, 'Enter opens without guide script');
          assert.equal(await page.locator('#gnav-links a[href="/guide/businesses"]').isVisible(), true);
          await page.locator('#gnav-toggle').focus(); await page.keyboard.press('Space');
          assert.equal(await page.locator('#gnav-menu').evaluate(el => el.open), false, 'Space closes without guide script');
          await page.locator('#gnav-toggle').click();
          await page.locator('#gnav-links a[href="/guide/businesses"]').click(); await page.waitForURL(origin + '/guide/businesses');
          await page.locator('#guide-grid [data-guide-card]').first().waitFor({ state: 'visible' });
          assert.equal(await visibleCards(page), 17, 'directory can be reached without guide script');
        }
      } finally { await ctx.close(); }
    }
    return { nativeEnterAndSpace: true, directoryDestination: '/guide/businesses', requiresJavaScript: false };
  });

  await check('Delayed guide script preserves first-paint geometry and the native open state', async () => {
    const { ctx, state } = await contextFor({ width: 390, holdGuide: true }); const page = await ctx.newPage();
    try {
      await page.addInitScript(() => {
        window.__guideLayoutShifts = [];
        new PerformanceObserver(list => { for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__guideLayoutShifts.push(entry.value); }).observe({ type: 'layout-shift', buffered: true });
      });
      const response = await page.goto(origin + '/guide', { waitUntil: 'commit' }); assert.equal(response.status(), 200);
      await page.locator('#main').waitFor({ state: 'visible' });
      await page.evaluate(() => document.fonts.ready); await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const before = await geometry(page, '#main'); assert.ok(Math.abs(before.top - 72) <= 1, 'initial main top=' + before.top);
      await page.locator('#gnav-toggle').click(); assert.equal(await page.locator('#gnav-menu').evaluate(el => el.open), true);
      state.releaseGuide(); await page.waitForLoadState('domcontentloaded');
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const after = await geometry(page, '#main');
      assert.ok(Math.abs(after.top - before.top) <= 1, 'late script must not shift main: ' + JSON.stringify({ before, after }));
      assert.equal(await page.locator('#gnav-menu').evaluate(el => el.open), true, 'late enhancement keeps a visitor-opened native menu open');
      const shifts = await page.evaluate(() => window.__guideLayoutShifts); const cls = shifts.reduce((sum, shift) => sum + shift, 0);
      assert.ok(cls <= 0.1, 'guide first-paint layout shifts: ' + cls);
      await page.keyboard.press('Escape'); assert.equal(await focusIs(page, '#gnav-toggle'), true);
      return { mainTopBefore: before.top, mainTopAfter: after.top, cls, shifts, nativeOpenStatePreserved: true };
    } finally { state.releaseGuide(); await ctx.close(); }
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
  report.checks.push({ name: 'Browser harness execution', status: 'FAIL', error: error.message, stack: error.stack });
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
