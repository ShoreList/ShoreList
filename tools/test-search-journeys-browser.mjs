/** Actual search runtime in Chromium with production CSP and local repository data.
 * The minimal host isolates the shared dialog; navigation destinations use real HTML.
 * This is not a production, conversion, field-performance or full-site WCAG audit.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(root, 'artifacts/search-journeys');
await fs.mkdir(output, { recursive: true });
const csp = (await fs.readFile(path.join(root, '_headers'), 'utf8')).match(/^\s*Content-Security-Policy:\s*(.+)$/m)?.[1];
assert.ok(csp);
const index = JSON.parse(await fs.readFile(path.join(root, 'search-index.json'), 'utf8'));
const axe = await fs.readFile(require.resolve('axe-core/axe.min.js'), 'utf8');
let mode = 'ready', indexRequests = 0, leadProviderStatus = null;
const interceptedSignups = [];
const heldIndexes = [];
const mutations = [], external = [];
const report = { startedAt: new Date().toISOString(), scope: 'Actual shared search runtime in a local host with real repository index and CSP; no production or business-outcome claim.', checks: [], screenshots: [], axe: [], sourceSha256: createHash('sha256').update(await fs.readFile(path.join(root, 'shore-plus.js'))).digest('hex') };
const host = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Search journey test host</title><style>body{margin:0;background:#f4f1ea;color:#0e1f33;font:16px/1.6 system-ui}main{padding:40px}button{min-height:44px;padding:8px 16px}h1{font-family:Georgia,serif}</style></head><body><main id="host-main"><h1>ShoreList search test host</h1><button id="open-search" onclick="ShorePlus.open(\'test-launcher\')">Search ShoreList</button></main><section id="locals-list" aria-label="Email signup"><h2>Locals list</h2><form id="slLead" novalidate><label for="slLeadEmail">Email address</label><input id="slLeadEmail" type="email" name="email" required><button type="submit">Sign me up</button><p class="msg" role="status" aria-live="polite"></p></form></section><script src="/front-door.js" defer></script><script src="/shore-plus.js" defer></script></body></html>';
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const server = http.createServer(async (request, response) => {
  if (!['GET', 'HEAD'].includes(request.method)) { mutations.push(request.method + ' ' + request.url); response.writeHead(405); response.end(); return; }
  const url = new URL(request.url, 'http://localhost');
  if (url.pathname === '/search-index.json') {
    indexRequests++;
    if (mode === 'stall') return;
    if (mode === 'held') { heldIndexes.push(response); return; }
    response.writeHead(mode === '503' ? 503 : 200, { 'Content-Type': 'application/json', 'Content-Security-Policy': csp });
    response.end(mode === '503' ? '{}' : mode === 'malformed' ? '{' : mode === 'unsafe' ? JSON.stringify({ items: [{ t: 'page', title: 'Unsafe entry', url: 'javascript:alert(1)' }] }) : JSON.stringify(index)); return;
  }
  if (url.pathname === '/search-fixture') { response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': csp }); response.end(host); return; }
  if (['/ambient.js', '/attrib.js', '/sw.js'].includes(url.pathname)) { response.writeHead(200, { 'Content-Type': 'text/javascript' }); response.end('/* Unrelated module disabled in isolated dialog host. */'); return; }
  const candidate = path.resolve(root, '.' + decodeURIComponent(url.pathname));
  if (!candidate.startsWith(root + path.sep)) { response.writeHead(404); response.end(); return; }
  for (const file of [candidate, candidate + '.html', path.join(candidate, 'index.html')]) {
    try { if (!(await fs.stat(file)).isFile()) continue; const data = await fs.readFile(file); response.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'Content-Security-Policy': csp }); response.end(data); return; } catch {}
  }
  response.writeHead(404); response.end('Not found');
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
let browser;
async function check(name, work) {
  try { const evidence = await work(); report.checks.push({ name, status: 'PASS', ...(evidence ? { evidence } : {}) }); console.log('PASS', name); }
  catch (error) { report.checks.push({ name, status: 'FAIL', error: error.stack || error.message }); console.error('FAIL', name, error.message); }
}
async function fresh(nextMode = 'ready', withRanking = true) {
  mode = nextMode;
  const page = await browser.newPage();
  page.setDefaultTimeout(12000);
  await page.setViewport({ width: 390, height: 844 });
  await page.evaluateOnNewDocument(() => { window.testAnalytics = []; window.gtag = (...args) => window.testAnalytics.push(args); });
  await page.setRequestInterception(true);
  page.on('request', request => {
    if (leadProviderStatus !== null && request.url() === 'https://formspree.io/f/xeevzzqd') {
      interceptedSignups.push({ method: request.method(), simulatedStatus: leadProviderStatus });
      request.respond({ status: request.method() === 'OPTIONS' ? 204 : leadProviderStatus, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type,Accept' }, body: request.method() === 'OPTIONS' ? '' : '{}' });
    } else if (!request.url().startsWith(origin)) { external.push(request.url()); request.abort(); }
    else if (!withRanking && new URL(request.url()).pathname === '/front-door.js') request.abort();
    else request.continue();
  });
  await page.goto(origin + '/search-fixture', { waitUntil: 'networkidle0' });
  await page.waitForFunction(() => !!window.ShorePlus);
  await page.click('#open-search');
  return page;
}
async function query(page, text) {
  await page.focus('#sp-input');
  await page.keyboard.down('Control'); await page.keyboard.press('KeyA'); await page.keyboard.up('Control');
  await page.keyboard.press('Backspace'); await page.keyboard.type(text);
  await page.waitForFunction(value => document.querySelector('#sp-input').value === value, {}, text);
}
async function snapshot(page, name) { await page.screenshot({ path: path.join(output, name) }); report.screenshots.push(name); }
async function accessibility(page, state) {
  await page.addScriptTag({ content: axe });
  const result = await page.evaluate(() => axe.run(document.querySelector('.sp-ov'), { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } }));
  report.axe.push({ state, version: result.testEngine.version, violations: result.violations, incomplete: result.incomplete });
  assert.deepEqual(result.violations.map(item => ({ id: item.id, impact: item.impact, nodes: item.nodes.map(node => node.target) })), []);
  assert.deepEqual(result.incomplete.filter(item => item.id === 'aria-required-children').map(item => item.nodes.map(node => node.target)), [], 'Empty results must not expose a listbox without options');
}
try {
  browser = await puppeteer.launch({ headless: true, executablePath: process.env.CHROME_BIN || process.env.PUPPETEER_EXECUTABLE_PATH || undefined, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  report.browser = await browser.version();
  await check('Six clear starting routes fit all ten widths and every visible control is at least 44px', async () => {
    const page = await fresh();
    await page.waitForFunction(() => document.querySelector('.sp-status').textContent.includes('Choose a section'));
    assert.equal(await page.$eval('#sp-list', list => list.hidden && list.getClientRects().length === 0), true);
    const expected = ['/things-to-do', '/shore-picks', '/events/this-weekend', '/guide/businesses', '/shop', '/business'];
    assert.deepEqual(await page.$$eval('.sp-routes a', nodes => nodes.map(node => node.getAttribute('href'))), expected);
    const widths = [];
    for (const width of [320, 360, 375, 390, 402, 430, 768, 1024, 1440, 1920]) {
      await page.setViewport({ width, height: width === 1280 ? 800 : 844 });
      const measured = await page.evaluate(() => {
        const box = document.querySelector('.sp-box'), rect = box.getBoundingClientRect();
        return { width: innerWidth, document: document.documentElement.scrollWidth, left: rect.left, right: rect.right, bottom: rect.bottom, height: innerHeight, boxOverflow: box.scrollWidth > box.clientWidth + 1, small: [...document.querySelectorAll('.sp-ov a,.sp-ov button,.sp-ov input')].filter(el => el.getClientRects().length).map(el => ({ text: el.textContent || el.id, width: el.getBoundingClientRect().width, height: el.getBoundingClientRect().height })).filter(x => x.width < 44 || x.height < 44) };
      });
      assert.ok(measured.document <= width && measured.left >= 0 && measured.right <= width && measured.bottom <= measured.height + 1 && !measured.boxOverflow, JSON.stringify(measured));
      assert.deepEqual(measured.small, [], JSON.stringify(measured)); widths.push(measured);
      if ([320, 390, 1440].includes(width)) await snapshot(page, `${width}-search-start.png`);
    }
    await page.setViewport({ width: 1280, height: 800 }); await snapshot(page, '1280-search-start.png');
    await accessibility(page, 'start-desktop'); await page.close(); return widths;
  });
  await check('Keyboard stays in search, Escape restores focus and previous background state', async () => {
    const page = await fresh();
    await page.waitForFunction(() => document.activeElement?.id === 'sp-input');
    assert.equal(await page.$eval('#host-main', el => el.inert), true);
    for (let i = 0; i < 24; i++) { await page.keyboard.press('Tab'); assert.equal(await page.evaluate(() => !!document.activeElement.closest('.sp-ov')), true); }
    await page.keyboard.press('Escape');
    assert.equal(await page.$eval('#host-main', el => el.inert), false);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'open-search');
    await page.evaluate(() => { document.documentElement.style.overflow = 'clip'; });
    await page.click('#open-search'); await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.documentElement.style.overflow), 'clip'); await page.close();
  });
  await check('A homepage query opens intact, resolves after loading and stays out of the URL', async () => {
    const page = await fresh();
    await page.keyboard.press('Escape');
    await page.evaluate(() => { document.querySelector('#open-search').focus(); ShorePlus.open('homepage-typed', '  website for my business  '); });
    await page.waitForFunction(() => document.querySelector('.sp-list a[data-i]'));
    assert.equal(await page.$eval('#sp-input', el => el.value), 'website for my business');
    const destinations = await page.$$eval('.sp-list a[data-i]', nodes => nodes.map(node => node.getAttribute('href')));
    assert.ok(destinations.slice(0, 5).some(url => /business|web-design/.test(url)), JSON.stringify(destinations));
    assert.equal(page.url(), origin + '/search-fixture');
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'open-search');
    await page.evaluate(() => ShorePlus.open('homepage-typed', 'x'.repeat(300)));
    assert.equal(await page.$eval('#sp-input', el => el.value.length), 200);
    await page.close();
  });
  await check('Core customer searches surface useful destinations, unique URLs and live result counts', async () => {
    const page = await fresh();
    await page.waitForFunction(() => document.querySelector('.sp-status').textContent.includes('Choose a section'));
    const cases = [['local businesses', '/guide/businesses'], ['website design', '/wilmington-nc-web-design'], ['project planner', '/business-brief'], ['restaurants', '/shore-picks'], ['events this weekend', '/events/this-weekend'], ['walking tours', '/things-to-do/walking-tours'], ['parking', '/wilmington-nc-parking']];
    const evidence = [];
    for (const [text, expected] of cases) {
      const start = Date.now(); await query(page, text);
      const found = await page.$$eval('.sp-list a[data-i]', nodes => nodes.map(node => node.getAttribute('href')));
      assert.ok(found.slice(0, 5).includes(expected), text + ': ' + JSON.stringify(found));
      assert.equal(new Set(found).size, found.length);
      assert.match(await page.$eval('.sp-status', el => el.textContent), /results? shown/);
      assert.equal(await page.$eval('#sp-list', list => list.hidden), false);
      assert.equal(await page.$eval('.sp-status', el => el.getAttribute('aria-live')), 'polite');
      evidence.push({ text, found, typedAndRenderedMs: Date.now() - start });
    }
    await query(page, 'local businesses'); await snapshot(page, '390-business-results.png'); await accessibility(page, 'results-mobile');
    await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowUp');
    await Promise.all([page.waitForNavigation({ waitUntil: 'domcontentloaded' }), page.keyboard.press('Enter')]);
    assert.equal(new URL(page.url()).pathname, '/guide/businesses'); await page.close(); return evidence;
  });
  await check('No matching trade is announced honestly with recovery links; query markup is escaped', async () => {
    const page = await fresh(); await page.waitForFunction(() => document.querySelector('.sp-status').textContent.includes('Choose a section'));
    await query(page, 'plumber'); assert.equal(await page.$$eval('.sp-list a[data-i]', nodes => nodes.length), 0);
    assert.equal(await page.$eval('#sp-list', list => list.hidden && list.getClientRects().length === 0), true);
    assert.equal(await page.$eval('.sp-status', el => el.textContent), 'No matching results.');
    assert.ok((await page.$$eval('.sp-none a', nodes => nodes.map(node => node.getAttribute('href')))).includes('/guide/businesses'));
    await snapshot(page, '390-search-no-results.png'); await accessibility(page, 'no-results-mobile');
    await query(page, '<img src=x onerror=alert(1)>');
    assert.equal(await page.$$eval('.sp-none img', nodes => nodes.length), 0); await page.close();
  });
  await check('Unpriced category results are clearly browse guides for a stated budget', async () => {
    const page = await fresh(); await page.waitForFunction(() => document.querySelector('.sp-status').textContent.includes('Choose a section'));
    await query(page, 'kayaking under $25 with kids');
    await page.waitForSelector('.sp-list a[data-i]');
    const guide = await page.$eval('.sp-list a[href="/things-to-do/kayak-tours"]', el => el.textContent);
    assert.match(guide, /Browse guide\. Matching prices are not confirmed\./);
    await page.close(); return { guide, confirmedOffer: false };
  });
  await check('A failed index keeps routes usable and a real retry preserves the typed query', async () => {
    const start = indexRequests, page = await fresh('503');
    await page.waitForSelector('[data-search-retry]'); await query(page, 'local businesses');
    assert.equal(await page.$$eval('.sp-routes a', nodes => nodes.filter(n => n.getClientRects().length).length), 6);
    await snapshot(page, '390-search-retry.png'); await accessibility(page, 'load-error-mobile'); mode = 'ready';
    await page.click('[data-search-retry]'); await page.waitForSelector('.sp-list a[data-i]');
    assert.equal(await page.$eval('#sp-input', el => el.value), 'local businesses');
    assert.equal(await page.$eval('.sp-list a[data-i]', el => el.getAttribute('href')), '/guide/businesses');
    assert.equal(indexRequests - start, 2); await page.close();
  });
  await check('Malformed data and unsafe destination schemes never become clickable results', async () => {
    const malformed = await fresh('malformed'); await malformed.waitForSelector('[data-search-retry]'); await malformed.close();
    const page = await fresh('unsafe'); await page.waitForFunction(() => document.querySelector('.sp-status').textContent.includes('Choose a section'));
    await query(page, 'unsafe'); assert.equal(await page.$$eval('a[href^="javascript:"]', nodes => nodes.length), 0); await page.close();
  });
  await check('Closing a delayed retry preserves restored focus after the response arrives', async () => {
    const page = await fresh('503'); await page.waitForSelector('[data-search-retry]');
    mode = 'held'; await page.click('[data-search-retry]');
    const started = Date.now();
    while (!heldIndexes.length && Date.now() - started < 2000) await new Promise(resolve => setTimeout(resolve, 20));
    assert.equal(heldIndexes.length, 1, 'retry must actually reach the server');
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'open-search');
    const response = heldIndexes.shift(); response.writeHead(200, { 'Content-Type': 'application/json' }); response.end(JSON.stringify(index));
    await page.waitForNetworkIdle();
    assert.equal(await page.evaluate(() => document.activeElement.id), 'open-search');
    assert.equal(await page.$eval('.sp-ov', el => el.classList.contains('sp-open')), false);
    await page.close();
  });
  await check('Business planning does not show the travel planner and cleared queries remove old filters', async () => {
    const page = await fresh(); await page.waitForFunction(() => document.querySelector('.sp-status').textContent.includes('Choose a section'));
    for (const text of ['plan my business website', 'plan a logo refresh']) {
      await query(page, text); await new Promise(resolve => setTimeout(resolve, 420));
      assert.doesNotMatch(await page.$eval('.sp-answ', el => el.textContent), /Build a day plan/);
      assert.ok(await page.$$eval('.sp-list a[data-i]', nodes => nodes.some(node => /business|web-design|logo-design/.test(node.getAttribute('href')))));
    }
    await query(page, 'plan a day in Wilmington');
    await page.waitForFunction(() => document.querySelector('.sp-answ').textContent.includes('Build a day plan'));
    await query(page, ''); await new Promise(resolve => setTimeout(resolve, 420));
    assert.equal(await page.$eval('.sp-ref', el => el.textContent), '');
    assert.equal(await page.$eval('.sp-ref', el => el.classList.contains('on')), false);
    await page.close();
  });
  await check('A blocked optional ranking module retains useful, unique fallback results', async () => {
    const page = await fresh('ready', false);
    await page.waitForFunction(() => document.querySelector('.sp-status').textContent.includes('Choose a section'));
    assert.equal(await page.evaluate(() => !!window.ShoreFront), false);
    await query(page, 'wilmington');
    const destinations = await page.$$eval('.sp-list a[data-i]', nodes => nodes.map(node => node.getAttribute('href')));
    assert.ok(destinations.length > 0); assert.equal(new Set(destinations).size, destinations.length);
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'open-search');
    await page.close(); return { destinations };
  });
  await check('Eligible app installation remains keyboard accessible in the blank search state', async () => {
    const page = await fresh(); await page.waitForFunction(() => document.querySelector('.sp-status').textContent.includes('Choose a section'));
    await page.evaluate(() => {
      const event = new Event('beforeinstallprompt', { cancelable: true });
      window.installPromptCalls = 0;
      event.prompt = () => { window.installPromptCalls++; return Promise.resolve(); };
      event.userChoice = new Promise(resolve => { window.resolveInstallChoice = resolve; });
      window.dispatchEvent(event);
      window.installDefaultPrevented = event.defaultPrevented;
    });
    assert.equal(await page.evaluate(() => window.installDefaultPrevented), true);
    assert.equal(await page.$eval('[data-install]', el => !el.hidden && el.getBoundingClientRect().height >= 44), true);
    await page.focus('[data-install]'); await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => window.installPromptCalls), 1);
    await page.evaluate(() => window.resolveInstallChoice({ outcome: 'dismissed' }));
    await page.waitForFunction(() => !document.querySelector('.sp-ov').classList.contains('sp-open'));
    assert.equal(await page.evaluate(() => document.activeElement.id), 'open-search');
    await page.click('#open-search');
    assert.equal(await page.$eval('[data-install]', el => el.hidden), true);
    await page.close(); return { evidenceType: 'Simulated browser eligibility and dismissal; no operating-system app installation.' };
  });
  await check('A held index request times out within a bounded wait and leaves usable links', async () => {
    const start = Date.now(), page = await fresh('stall');
    await page.waitForSelector('[data-search-retry]', { timeout: 11000 });
    const elapsed = Date.now() - start; assert.ok(elapsed >= 7800 && elapsed < 11500, elapsed);
    assert.equal(await page.$$eval('.sp-routes a', nodes => nodes.filter(n => n.getClientRects().length).length), 6);
    await page.close(); return { elapsedMs: elapsed, liveRequests: 0 };
  });
  await check('Loaded results work offline and reduced motion keeps navigation usable', async () => {
    const page = await fresh(); await page.waitForFunction(() => document.querySelector('.sp-status').textContent.includes('Choose a section'));
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); await page.setOfflineMode(true);
    await query(page, 'restaurants'); assert.ok(await page.$$eval('.sp-list a[data-i]', nodes => nodes.length) > 0);
    assert.equal(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), true);
    await page.setOfflineMode(false); await page.close();
  });
  await check('Search analytics exclude query text and search submission is never a lead', async () => {
    const page = await fresh();
    await page.waitForFunction(() => document.querySelector('.sp-status').textContent.includes('Choose a section'));
    const text = 'website for my business test.person@example.com';
    await query(page, text);
    await page.waitForSelector('.sp-list a[data-i]');
    await page.evaluate(() => document.querySelector('.sp-list').addEventListener('click', event => event.preventDefault()));
    await page.click('.sp-list a[data-i]');
    const selected = await page.evaluate(() => window.testAnalytics.filter(args => args[1] === 'search_select'));
    assert.equal(selected.length, 1);
    assert.equal(selected[0][2].query_length, text.length);
    assert.deepEqual(Object.keys(selected[0][2]).sort(), ['destination', 'item_type', 'query_length']);
    assert.doesNotMatch(JSON.stringify(selected), /test\.person|example\.com|website for my business|[?#]/);
    await page.evaluate(() => {
      const form = document.createElement('form'); form.id = 'search-fixture-form'; form.setAttribute('role', 'search');
      form.addEventListener('submit', event => event.preventDefault()); document.body.appendChild(form);
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    assert.equal(await page.evaluate(() => window.testAnalytics.filter(args => args[1] === 'generate_lead').length), 0);
    await page.close(); return { selectedEvent: selected[0], searchCountedAsLead: false };
  });
  await check('Signup lead is recorded once only after a mocked provider acceptance', async () => {
    const page = await fresh(); await page.keyboard.press('Escape');
    await page.waitForSelector('#slLeadEmail');
    await page.click('#slLead button[type="submit"]');
    assert.equal(await page.evaluate(() => window.testAnalytics.filter(args => args[1] === 'generate_lead').length), 0);
    leadProviderStatus = 500;
    await page.type('#slLeadEmail', 'navigation-proof@example.com');
    await page.click('#slLead button[type="submit"]');
    await page.waitForFunction(() => document.querySelector('#slLead .msg').textContent.includes('try again'));
    assert.equal(await page.evaluate(() => window.testAnalytics.filter(args => args[1] === 'generate_lead').length), 0);
    leadProviderStatus = 200;
    await page.click('#slLead button[type="submit"]');
    await page.waitForFunction(() => document.querySelector('#slLead .msg').textContent.includes('on the list'));
    const accepted = await page.evaluate(() => window.testAnalytics.filter(args => args[1] === 'generate_lead'));
    assert.equal(accepted.length, 1);
    assert.deepEqual(accepted[0][2], { form_id: 'slLead', page_path: '/search-fixture' });
    assert.doesNotMatch(JSON.stringify(accepted), /navigation-proof|example\.com/);
    assert.equal(await page.$eval('#slLeadEmail', input => input.value), '');
    await page.close(); leadProviderStatus = null;
    return { providerResponses: 'Intercepted 500 and 200; no actual provider or inbox delivery.', acceptedEventCount: 1, interceptedSignups };
  });
  await check('Search makes no unmocked mutations or external requests in the isolated runtime', async () => { assert.deepEqual(mutations, []); assert.deepEqual(external, []); return { indexRequests, unmockedMutations: 0, externalRequests: 0, mockedSignupRequests: interceptedSignups.length }; });
} catch (error) { report.fatal = error.stack || error.message; }
finally {
  if (browser) await browser.close();
  server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
  report.finishedAt = new Date().toISOString(); report.passed = !report.fatal && report.checks.every(check => check.status === 'PASS');
  await fs.writeFile(path.join(output, 'search-report.json'), JSON.stringify(report, null, 2) + '\n');
}
console.log(JSON.stringify({ passed: report.passed, checks: report.checks, fatal: report.fatal }, null, 2));
if (!report.passed) process.exitCode = 1;
