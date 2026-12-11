/**
 * Actual touched-page lab characterization: Puppeteer 23, Lighthouse 12, axe 4.
 * Run: node tools/test-navigation-quality.mjs [--output artifacts/navigation-quality]
 * Three mobile homepage runs; one mobile run per other route. Every completed
 * run must meet the floors. Full-document axe runs at 390 and 1280 CSS pixels.
 * Public external assets are real dependencies, not mocked successes. The local
 * server does not execute Netlify functions or accept writes. No forms are sent.
 * This is not production, field Core Web Vitals, or a historical baseline audit.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const outputArg = process.argv.indexOf('--output');
const output = path.resolve(outputArg < 0 ? path.join(root, 'artifacts/navigation-quality') : process.argv[outputArg + 1]);
const pages = [
  { key: 'homepage', route: '/', file: 'index.html', mobileRuns: 3 },
  { key: 'guide', route: '/guide/', file: 'guide/index.html', mobileRuns: 1 },
  { key: 'business-directory', route: '/guide/businesses/', file: 'guide/businesses.html', mobileRuns: 1 },
  { key: 'things-to-do', route: '/things-to-do/', file: 'things-to-do/index.html', mobileRuns: 1 },
  { key: 'business', route: '/business.html', file: 'business.html', mobileRuns: 1 }
];
const plannedLighthouseRuns = pages.reduce((sum, page) => sum + page.mobileRuns, 0);
const report = {
  startedAt: new Date().toISOString(), node: process.version,
  scope: 'Local gzip server, exact repository pages and unchanged production CSP. Real public external assets; no fake function data, no form submission. Lab characterization only, not deployment, field INP, or a production baseline comparison.',
  floors: { performance: 90, accessibility: 96, 'best-practices': 90, seo: 90, cls: 0.1 },
  policy: 'Every measured Lighthouse run must meet every score floor and CLS <= 0.1. Axe WCAG violations fail. Missing runs, startup errors and failed dependencies cannot pass. Axe incomplete findings require manual review.',
  diagnosticPolicy: 'Keep every run, including the first and failures. Save the exact returned Lighthouse Trace and DevtoolsLog plus environment/timing context. Host snapshots are observations only: no warmup, extra navigation, retries, order changes, score adjustment or gate exclusions.',
  plannedLighthouseRuns, plannedAxeRuns: pages.length * 2,
  localFunctionNote: 'A local function 503 means this static lab cannot execute that production dependency. It is incomplete local evidence, not proof the production function is broken.',
  telemetryNote: 'Axe blocks analytics writes and records them separately. Rendering assets remain real dependencies. This harness makes no claim about analytics delivery.',
  cspPolicy: 'Production CSP is unchanged. Every page or unattributed CSP event fails, including events during the audit. Only connect-src events positively attributed to the uniquely named injected axe source, during axe, targeting an actual external stylesheet are recorded separately as audit CSSOM preload limitations. These events and all axe incomplete results remain review evidence.',
  axePreload: {
    enabled: true,
    documentation: 'https://github.com/dequelabs/axe-core/blob/develop/doc/API.md#preload-configuration-in-options-parameter',
    reason: 'Deque documents that CSSOM preload fetches external cross-domain stylesheets. Keep preload and all selected rules enabled; identify audit-generated requests by source and phase instead of weakening the site CSP or disabling accessibility checks.'
  },
  routes: pages, sources: {}, servedSources: {}, lighthouseRuns: [], axeRuns: [],
  dependencies: [], excludedTelemetryWrites: [], applicationErrors: [], failures: [], summaries: []
};
const sha = value => createHash('sha256').update(value).digest('hex');
const relative = file => path.relative(output, file).split(path.sep).join('/');
const failure = (kind, scope, message) => report.failures.push({ kind, scope, message });
const errorText = error => error?.stack || error?.message || String(error);
const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const blockedTransactions = ['*formspree.io/*', '*api.stripe.com/*', '*checkout.stripe.com/*'];
let directory, server, origin, browser, puppeteer, lighthouse, axeSource;

function hostSnapshot() {
  const cpus = os.cpus();
  const cpuTimes = cpus.reduce((total, cpu) => {
    for (const [key, value] of Object.entries(cpu.times)) total[key] = (total[key] || 0) + value;
    return total;
  }, {});
  const frequencies = cpus.map(cpu => cpu.speed).filter(Number.isFinite);
  return {
    recordedAt: new Date().toISOString(),
    processUptimeSeconds: process.uptime(),
    processCpuUsageMicroseconds: process.cpuUsage(),
    processResourceUsage: process.resourceUsage(),
    systemUptimeSeconds: os.uptime(),
    loadAverage: os.loadavg(),
    freeMemoryBytes: os.freemem(),
    totalMemoryBytes: os.totalmem(),
    logicalCpuCount: cpus.length,
    availableParallelism: os.availableParallelism(),
    cpuModels: [...new Set(cpus.map(cpu => cpu.model))],
    cpuFrequencyMHz: frequencies.length ? { min: Math.min(...frequencies), max: Math.max(...frequencies) } : null,
    aggregateCpuTimesMilliseconds: cpuTimes,
    note: 'Cumulative host/process observations, not a CPU calibration or proof of exclusive runner capacity.'
  };
}

async function retainLighthouseDiagnostics(result, scope, context) {
  // Node API returns these public artifacts; saving them does not request a
  // second trace or change the Lighthouse run. Keep data in its returned shape.
  // https://github.com/GoogleChrome/lighthouse/blob/main/docs/readme.md
  // https://github.com/GoogleChrome/lighthouse/blob/main/docs/plugins.md
  const retained = { status: 'COMPLETE', files: {}, errors: [] };
  const artifacts = result.artifacts || {};
  async function save(key, suffix, value, valid) {
    try {
      assert.ok(valid, 'Lighthouse ' + key + ' artifact is missing or malformed');
      const content = JSON.stringify(value) + '\n';
      const file = path.join(directory, scope + suffix);
      await fs.writeFile(file, content);
      retained.files[key] = { path: relative(file), sha256: sha(content), bytes: Buffer.byteLength(content) };
    } catch (error) {
      retained.status = 'INCOMPLETE';
      retained.errors.push({ artifact: key, error: errorText(error) });
      failure('diagnostic-evidence', scope, key + ': ' + errorText(error));
    }
  }
  await save('trace', '.trace.json', artifacts.Trace, Array.isArray(artifacts.Trace?.traceEvents) && artifacts.Trace.traceEvents.length > 0);
  await save('devtoolsLog', '.devtoolslog.json', artifacts.DevtoolsLog, Array.isArray(artifacts.DevtoolsLog) && artifacts.DevtoolsLog.length > 0);
  const environment = {
    scope,
    gitRevision: report.gitRevision,
    workflowRevision: report.workflowRevision,
    toolVersions: report.toolVersions,
    browser: report.browser,
    before: context.before,
    after: context.after,
    lighthouseEnvironment: result.lhr.environment,
    lighthouseTiming: result.lhr.timing,
    configSettings: result.lhr.configSettings,
    runWarnings: result.lhr.runWarnings || [],
    observedAndSimulatedMetrics: result.lhr.audits?.metrics?.details?.items || [],
    mainThreadWork: result.lhr.audits?.['mainthread-work-breakdown']?.details?.items || [],
    domAudit: result.lhr.audits?.['dom-size']?.details?.items || [],
    // DOMStats is optional internal evidence, unlike the public Trace/DevtoolsLog.
    // Its collection can happen after a delayed app bootstrap; retain its timing.
    domStatsArtifact: artifacts.DOMStats ?? null,
    consoleMessages: artifacts.ConsoleMessages ?? null,
    artifactKeys: Object.keys(artifacts).sort(),
    traceEventCount: artifacts.Trace?.traceEvents?.length ?? null,
    devtoolsMessageCount: Array.isArray(artifacts.DevtoolsLog) ? artifacts.DevtoolsLog.length : null,
    retention: retained,
    interpretation: 'Trace metrics and later DOM audit state may cover different intervals. Host/benchmark variation is diagnostic evidence, never an automatic waiver of a failed score.'
  };
  // Snapshot retention first to avoid a self-reference when adding this file.
  environment.retention = JSON.parse(JSON.stringify(retained));
  await save('environment', '.environment.json', environment, true);
  return retained;
}

function bounded(promise, milliseconds, label) {
  let timer;
  const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(label + ' timed out after ' + milliseconds + 'ms')), milliseconds); });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function publicUrl(value) {
  try {
    const url = new URL(value);
    if (!/^https?:$/.test(url.protocol)) return null;
    return { location: url.origin === origin ? 'local' : 'external', url: url.origin + url.pathname };
  } catch { return null; }
}

function dependency(scope, value, detail) {
  const url = publicUrl(value);
  if (!url) return;
  const entry = { scope, ...url, ...detail };
  report.dependencies.push(entry);
  failure(url.location + '-dependency', scope, entry.url + ': ' + (detail.error || 'HTTP ' + detail.status));
}

function telemetryWrite(value) {
  try {
    const url = new URL(value);
    return /(^|\.)google-analytics\.com$|(^|\.)analytics\.google\.com$|^stats\.g\.doubleclick\.net$/.test(url.hostname)
      || url.hostname === 'www.google.com' && /^\/(?:g\/collect|measurement\/)/.test(url.pathname);
  } catch { return false; }
}

function classifyCspViolation(event, audit) {
  const directive = event.effectiveDirective || event.directive;
  const knownExternalStylesheet = audit.externalStylesheets.includes(event.blockedURI);
  if (event.phase === 'axe' && event.sourceFile === audit.sourceUrl
      && directive === 'connect-src' && knownExternalStylesheet) {
    return 'axe-cssom-preload';
  }
  if (event.phase === 'page-before-audit') return 'page-before-audit';
  if (event.phase === 'page-after-audit') return 'page-after-audit';
  return 'page-or-unattributed-during-audit';
}

async function recordCspEvidence(page, run, scope) {
  const audit = run.auditInstrumentation || { sourceUrl: '', externalStylesheets: [] };
  const events = await page.evaluate(() => window.__qualityCspViolations || []);
  run.cspViolations = events.map(event => ({ ...event, classification: classifyCspViolation(event, audit) }));
  run.auditPreloadCspLimitations = run.cspViolations.filter(event => event.classification === 'axe-cssom-preload');
  const pageViolations = run.cspViolations.filter(event => event.classification !== 'axe-cssom-preload');
  if (pageViolations.length) failure('csp-violation', scope, JSON.stringify(pageViolations));
  run.manualReviewRequired = (run.incomplete || []).length > 0 || run.auditPreloadCspLimitations.length > 0;
}

const contentTypes = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.svg': 'image/svg+xml',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.ico': 'image/x-icon',
  '.mp4': 'video/mp4', '.webm': 'video/webm'
};

async function publicFile(pathname) {
  const fixed = pages.find(page => page.route === pathname);
  if (fixed) return path.join(root, fixed.file);
  let decoded;
  try { decoded = decodeURIComponent(pathname); } catch { return null; }
  if (/^\/(?:\.|data(?:\/|$)|netlify(?:\/|$)|tools(?:\/|$)|docs(?:\/|$)|city-pack(?:\/|$))/.test(decoded) || /\.md$/i.test(decoded)) return null;
  const base = path.resolve(root, '.' + decoded);
  if (base !== root && !base.startsWith(root + path.sep)) return null;
  for (const file of [base, base + '.html', path.join(base, 'index.html')]) {
    try { if ((await fs.stat(file)).isFile()) return file; } catch {}
  }
  return null;
}

async function startServer(csp) {
  server = http.createServer(async (request, response) => {
    if (!['GET', 'HEAD'].includes(request.method)) { response.writeHead(405); response.end('Writes are unavailable in this lab'); return; }
    try {
      const pathname = new URL(request.url, 'http://localhost').pathname;
      if (pathname.startsWith('/.netlify/functions/') || pathname.startsWith('/api/')) {
        response.writeHead(503, { 'Content-Type': 'application/json' });
        response.end(JSON.stringify({ error: 'Local lab does not execute production functions' })); return;
      }
      const file = await publicFile(pathname);
      if (!file) { response.writeHead(404); response.end('Not found'); return; }
      const data = await fs.readFile(file);
      const name = path.relative(root, file).split(path.sep).join('/');
      const digest = sha(data);
      if (report.servedSources[name] && report.servedSources[name].sha256 !== digest) failure('source-changed', name, 'Source changed during the measurement');
      const type = contentTypes[path.extname(file)] || 'application/octet-stream';
      const compress = /^(?:text\/|application\/(?:json|manifest\+json|xml))|svg/.test(type) && /\bgzip\b/.test(request.headers['accept-encoding'] || '');
      const body = compress ? gzipSync(data) : data;
      report.servedSources[name] = { sha256: digest, bytes: data.length, requests: (report.servedSources[name]?.requests || 0) + 1 };
      response.writeHead(200, {
        'Content-Type': type, 'Content-Length': body.length, 'Content-Security-Policy': csp,
        'X-Content-Type-Options': 'nosniff', 'Vary': 'Accept-Encoding',
        ...(compress ? { 'Content-Encoding': 'gzip' } : {})
      });
      response.end(request.method === 'HEAD' ? undefined : body);
    } catch (error) {
      failure('local-server', request.url, errorText(error));
      if (!response.headersSent) response.writeHead(500);
      response.end('Local test server error');
    }
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  origin = 'http://127.0.0.1:' + server.address().port;
}

async function mobileRun(page, index) {
  const scope = page.key + '-mobile-' + index;
  const run = { route: page.route, index, plannedCount: page.mobileRuns, status: 'UNKNOWN' };
  report.lighthouseRuns.push(run);
  try {
    const port = Number(new URL(browser.wsEndpoint()).port);
    const before = hostSnapshot();
    run.hostContext = { before };
    const result = await bounded(lighthouse(origin + page.route, {
      port, logLevel: 'error', output: ['json', 'html'], formFactor: 'mobile',
      onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
      maxWaitForLoad: 35000, maxWaitForFcp: 20000, blockedUrlPatterns: blockedTransactions
    }), 90000, scope);
    const after = hostSnapshot();
    run.hostContext.after = after;
    assert.ok(result?.lhr, 'Lighthouse did not return an LHR');
    const lhr = result.lhr;
    const jsonFile = path.join(directory, scope + '.json');
    const htmlFile = path.join(directory, scope + '.html');
    await fs.writeFile(jsonFile, JSON.stringify(lhr, null, 2) + '\n');
    run.diagnostics = await retainLighthouseDiagnostics(result, scope, { before, after });
    assert.ok(Array.isArray(result.report) && typeof result.report[1] === 'string', 'Lighthouse HTML report is missing');
    await fs.writeFile(htmlFile, result.report[1]);
    Object.assign(run, {
      status: lhr.runtimeError ? 'ERROR' : 'MEASURED', lighthouseVersion: lhr.lighthouseVersion,
      artifacts: { json: relative(jsonFile), html: relative(htmlFile) },
      scores: Object.fromEntries(['performance', 'accessibility', 'best-practices', 'seo'].map(key => [key, Number.isFinite(lhr.categories?.[key]?.score) ? Math.round(lhr.categories[key].score * 100) : null])),
      lcpMilliseconds: lhr.audits?.['largest-contentful-paint']?.numericValue ?? null,
      totalBlockingMilliseconds: lhr.audits?.['total-blocking-time']?.numericValue ?? null,
      cumulativeLayoutShift: lhr.audits?.['cumulative-layout-shift']?.numericValue ?? null,
      transferBytes: lhr.audits?.['total-byte-weight']?.numericValue ?? null,
      configSettings: lhr.configSettings, warnings: lhr.runWarnings || [],
      failedAudits: Object.entries(lhr.audits || {}).filter(([, audit]) => audit.score !== null && audit.score < 1)
        .map(([id, audit]) => ({ id, score: audit.score, title: audit.title, displayValue: audit.displayValue }))
    });
    if (lhr.runtimeError) failure('lighthouse-runtime', scope, lhr.runtimeError.message || JSON.stringify(lhr.runtimeError));
    for (const category of ['performance', 'accessibility', 'best-practices', 'seo']) {
      const score = lhr.categories?.[category]?.score;
      if (!Number.isFinite(score)) failure('missing-measurement', scope, category + ' score is unavailable');
      else if (score * 100 < report.floors[category]) failure('score-floor', scope, category + ' scored ' + run.scores[category] + '; floor ' + report.floors[category]);
    }
    if (!Number.isFinite(run.cumulativeLayoutShift)) failure('missing-measurement', scope, 'CLS is unavailable');
    else if (run.cumulativeLayoutShift > report.floors.cls) failure('cls-floor', scope, 'CLS ' + run.cumulativeLayoutShift + ' exceeds ' + report.floors.cls);
    for (const request of lhr.audits?.['network-requests']?.details?.items || []) {
      if (request.statusCode === 0 || request.statusCode >= 400) dependency(scope, request.url, { status: request.statusCode, resourceType: request.resourceType });
    }
    console.log(scope + ': ' + JSON.stringify({ status: run.status, scores: run.scores, cls: run.cumulativeLayoutShift }));
  } catch (error) {
    if (run.hostContext && !run.hostContext.after) run.hostContext.after = hostSnapshot();
    run.status = 'ERROR'; run.error = errorText(error); failure('lighthouse-execution', scope, run.error);
    console.error(scope + ': ' + run.error);
    if (/timed out after/.test(run.error)) throw error; // a timed-out audit must not overlap the next run
  }
}

async function axeRun(target, width) {
  const scope = target.key + '-' + width;
  const run = { route: target.route, viewport: { width, height: width === 390 ? 844 : 800 }, state: 'full document, default navigation state', status: 'UNKNOWN' };
  report.axeRuns.push(run);
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const expectedBlockedTelemetry = new Set();
  page.setDefaultTimeout(15000);
  page.on('requestfailed', request => {
    const error = request.failure()?.errorText || 'Request failed';
    if (error !== 'net::ERR_ABORTED' && !expectedBlockedTelemetry.has(request.url())) dependency(scope, request.url(), { error, resourceType: request.resourceType() });
  });
  page.on('response', response => { if (response.status() >= 400) dependency(scope, response.url(), { status: response.status() }); });
  page.on('pageerror', error => { report.applicationErrors.push({ scope, error: errorText(error) }); failure('page-runtime', scope, errorText(error)); });
  try {
    await page.setViewport({ ...run.viewport, deviceScaleFactor: 1 });
    await page.setBypassServiceWorker(true);
    await page.setRequestInterception(true);
    page.on('request', request => {
      if (!['GET', 'HEAD'].includes(request.method()) && telemetryWrite(request.url())) {
        expectedBlockedTelemetry.add(request.url());
        report.excludedTelemetryWrites.push({ scope, ...publicUrl(request.url()), method: request.method() });
        request.abort('blockedbyclient');
      } else if (!['GET', 'HEAD'].includes(request.method()) || /^https:\/\/(?:formspree\.io|api\.stripe\.com|checkout\.stripe\.com)\//.test(request.url())) {
        dependency(scope, request.url(), { error: 'Request blocked: this audit does not submit forms, payments or other writes', method: request.method() });
        request.abort('blockedbyclient');
      } else request.continue();
    });
    await page.evaluateOnNewDocument(() => {
      window.__qualityCspPhase = 'page-before-audit';
      window.__qualityCspViolations = [];
      document.addEventListener('securitypolicyviolation', event => window.__qualityCspViolations.push({
        phase: window.__qualityCspPhase,
        observedAtMilliseconds: performance.now(),
        directive: event.violatedDirective,
        effectiveDirective: event.effectiveDirective,
        blockedURI: event.blockedURI,
        sourceFile: event.sourceFile,
        lineNumber: event.lineNumber,
        columnNumber: event.columnNumber,
        disposition: event.disposition
      }));
    });
    const response = await page.goto(origin + target.route, { waitUntil: 'networkidle0', timeout: 30000 });
    assert.equal(response?.status(), 200, 'The real route must resolve successfully');
    await bounded(page.evaluate(() => document.fonts.ready.then(() => true)), 15000, scope + ' font loading');
    // A unique source URL is diagnostic metadata, not a fetched script or a CSP
    // exemption. Missing/ambiguous attribution still fails the CSP gate.
    const sourceUrl = origin + '/__quality__/axe-core-instrumentation.js';
    const externalStylesheets = await page.evaluate(() => Array.from(document.styleSheets)
      .map(sheet => sheet.href).filter(href => href && new URL(href, location.href).origin !== location.origin));
    run.auditInstrumentation = { sourceUrl, externalStylesheets, cssomPreload: true };
    run.preAuditCspViolations = await page.evaluate(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
      const before = window.__qualityCspViolations.slice();
      window.__qualityCspPhase = 'axe-injection';
      return before;
    });
    await page.addScriptTag({ content: axeSource + '\n//# sourceURL=' + sourceUrl });
    await page.evaluate(() => { window.__qualityCspPhase = 'axe'; });
    const result = await bounded(page.evaluate(() => window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
      resultTypes: ['violations', 'incomplete'],
      preload: true
    })), 30000, scope + ' axe');
    await page.evaluate(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
      window.__qualityCspPhase = 'page-after-audit';
    });
    const axeFile = path.join(directory, scope + '-axe.json');
    const screenshotFile = path.join(directory, scope + '.png');
    await fs.writeFile(axeFile, JSON.stringify(result, null, 2) + '\n');
    await page.screenshot({ path: screenshotFile, fullPage: true });
    Object.assign(run, {
      status: 'MEASURED', engine: result.testEngine,
      artifacts: { axe: relative(axeFile), screenshot: relative(screenshotFile) },
      violations: result.violations.map(item => ({ id: item.id, impact: item.impact, help: item.help, nodes: item.nodes.length })),
      incomplete: result.incomplete.map(item => ({ id: item.id, impact: item.impact, help: item.help, nodes: item.nodes.length })),
      geometry: await page.evaluate(() => ({ viewport: innerWidth, document: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight }))
    });
    if (result.violations.length) failure('axe-violation', scope, result.violations.map(item => item.id).join(', '));
    console.log(scope + ': ' + JSON.stringify({ status: run.status, violations: run.violations, incomplete: run.incomplete.length }));
  } catch (error) {
    run.status = 'ERROR'; run.error = errorText(error); failure('axe-execution', scope, run.error);
    console.error(scope + ': ' + run.error);
  } finally {
    try { await recordCspEvidence(page, run, scope); }
    catch (error) { failure('csp-evidence', scope, errorText(error)); }
    await context.close();
  }
}

try {
  await fs.mkdir(output, { recursive: true });
  directory = await fs.mkdtemp(path.join(output, 'run-'));
  report.artifactDirectory = relative(directory);
  report.gitRevision = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  report.workflowRevision = process.env.GITHUB_SHA || null;
  report.gitStatus = execFileSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' }).trim();
  report.baselineRevision = process.env.NAV_QUALITY_BASELINE || '5eec9ece98462e215b2ee1d3399526638b7bf741';
  report.baselineNote = 'Source equality alone does not prove a failure was pre-existing. No historical browser baseline is measured, and unchanged HTML receives no exemption from the floors.';
  const files = [...new Set([...pages.map(page => page.file), '_headers', 'site-header.js', 'shore-plus.js', 'front-door.js', 'search-index.json', 'guide/guide.js', 'guide/guide.css', 'guide-boot.js', 'idle-boot.js', 'tools/test-navigation-quality.mjs'])];
  await Promise.all(files.map(async file => {
    const data = await fs.readFile(path.join(root, file));
    const entry = { sha256: sha(data), bytes: data.length };
    if (pages.some(page => page.file === file)) {
      try { entry.matchesBaselineSource = sha(execFileSync('git', ['show', report.baselineRevision + ':' + file], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] })) === entry.sha256; }
      catch { entry.matchesBaselineSource = 'UNKNOWN: baseline object unavailable in this checkout'; }
    }
    report.sources[file] = entry;
  }));
  const headers = await fs.readFile(path.join(root, '_headers'), 'utf8');
  const csp = headers.match(/^\s*Content-Security-Policy:\s*(.+)$/m)?.[1];
  assert.ok(csp, 'Production CSP is missing; refusing to measure a weakened local policy');
  report.productionCsp = csp;
  ({ default: puppeteer } = await import('puppeteer'));
  ({ default: lighthouse } = await import('lighthouse'));
  axeSource = await fs.readFile(require.resolve('axe-core/axe.min.js'), 'utf8');
  report.toolVersions = {};
  for (const name of ['puppeteer', 'lighthouse', 'axe-core']) report.toolVersions[name] = JSON.parse(await fs.readFile(require.resolve(name + '/package.json'), 'utf8')).version;
  assert.match(report.toolVersions.lighthouse, /^12\./, 'This harness is characterized for Lighthouse 12');
  assert.match(report.toolVersions['axe-core'], /^4\./, 'This harness requires axe-core 4');
  await startServer(csp);
  browser = await puppeteer.launch({
    headless: true, executablePath: process.env.CHROME_BIN || process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
  });
  report.browser = await browser.version();
  report.runnerContext = {
    platform: process.platform, architecture: process.arch, kernelRelease: os.release(),
    nodeVersions: process.versions,
    runner: Object.fromEntries(['CI', 'RUNNER_OS', 'RUNNER_ARCH', 'ImageOS', 'ImageVersion', 'GITHUB_RUN_ID', 'GITHUB_RUN_ATTEMPT', 'GITHUB_JOB']
      .filter(key => process.env[key] !== undefined).map(key => [key, process.env[key]])),
    beforeMeasurements: hostSnapshot(),
    browserProcessId: browser.process()?.pid ?? null,
    executionOrder: pages.flatMap(target => Array.from({ length: target.mobileRuns }, (_, index) => target.key + '-mobile-' + (index + 1))),
    note: 'One reused browser, sequential measured runs, no preparatory page navigation or discarded first run. Axe checks still follow each route as before.'
  };
  for (const target of pages) {
    for (let index = 1; index <= target.mobileRuns; index += 1) await mobileRun(target, index);
    for (const width of [390, 1280]) await axeRun(target, width);
  }
} catch (error) {
  failure(browser ? 'harness-execution' : 'startup', 'navigation-quality', errorText(error));
} finally {
  if (browser) { try { await browser.close(); } catch (error) { failure('cleanup', 'browser', errorText(error)); } }
  if (server?.listening) await new Promise(resolve => { server.close(resolve); server.closeAllConnections(); });
  for (const target of pages) {
    const runs = report.lighthouseRuns.filter(run => run.route === target.route && run.status === 'MEASURED');
    const axe = report.axeRuns.filter(run => run.route === target.route && run.status === 'MEASURED');
    report.summaries.push({
      route: target.route, plannedMobileRuns: target.mobileRuns, completedMobileRuns: runs.length,
      characterization: target.mobileRuns === 3 ? 'Three runs; individual floors apply. Median is descriptive.' : 'One run; characterization only, no stability estimate.',
      medianPerformance: runs.length && runs.every(run => Number.isFinite(run.scores.performance)) ? median(runs.map(run => run.scores.performance)) : null,
      worstCls: runs.length && runs.every(run => Number.isFinite(run.cumulativeLayoutShift)) ? Math.max(...runs.map(run => run.cumulativeLayoutShift)) : null,
      completedAxeWidths: axe.map(run => run.viewport.width),
      manualAxeReviewNeeded: axe.some(run => run.manualReviewRequired),
      sourceComparison: report.sources[target.file]?.matchesBaselineSource ?? 'UNKNOWN'
    });
    if (runs.length !== target.mobileRuns) failure('incomplete-evidence', target.route, 'Completed ' + runs.length + '/' + target.mobileRuns + ' Lighthouse runs');
    if (axe.length !== 2) failure('incomplete-evidence', target.route, 'Completed ' + axe.length + '/2 axe viewport runs');
  }
  report.finishedAt = new Date().toISOString();
  report.status = report.failures.length ? 'FAIL' : 'PASS';
  report.fieldInp = 'UNKNOWN: no field data was collected';
  try {
    await fs.mkdir(output, { recursive: true });
    await fs.writeFile(path.join(output, 'quality-report.json'), JSON.stringify(report, null, 2) + '\n');
    if (directory) await fs.writeFile(path.join(directory, 'quality-report.json'), JSON.stringify(report, null, 2) + '\n');
  } catch (error) { console.error('Could not save quality evidence: ' + errorText(error)); report.status = 'FAIL'; }
}
console.log(JSON.stringify({ status: report.status, report: path.join(output, 'quality-report.json'), summaries: report.summaries, failures: report.failures }, null, 2));
if (report.status !== 'PASS') process.exitCode = 1;
