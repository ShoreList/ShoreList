/**
 * Touched-page lab evidence. This measures the actual planner, not other site pages.
 * Run with the repository's existing Puppeteer 23.11.1 and Lighthouse 12 families.
 * Both are CI-only tools; neither is delivered to website visitors.
 * Three mobile runs are retained and the median performance score is evaluated.
 * These are lab results, not field Core Web Vitals or proof of inbox delivery.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import puppeteer from 'puppeteer';
import lighthouse from 'lighthouse';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(root, 'artifacts/business-brief/quality');
const require = createRequire(import.meta.url);
const axeSource = await fs.readFile(require.resolve('axe-core/axe.min.js'), 'utf8');
await fs.mkdir(output, { recursive: true });
const html = await fs.readFile(path.join(root, 'business-brief.html'), 'utf8');
const headers = await fs.readFile(path.join(root, '_headers'), 'utf8');
const csp = headers.match(/^\s*Content-Security-Policy:\s*(.+)$/m)?.[1];
assert.ok(csp, 'repository CSP must be applied unchanged');
const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
  .filter(([, attrs]) => !/type=["']application\/(?:ld\+)?json["']/i.test(attrs))
  .map(([, , content]) => content).join('\n');
const styles = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)]
  .map(([, content]) => content).join('\n');
const report = {
  timestamp: new Date().toISOString(),
  scope: 'Local mobile Lighthouse against the exact planner source and production CSP. No form submission. Not production, physical-device, field-performance or inbox evidence.',
  sourceSha256: createHash('sha256').update(html).digest('hex'),
  gitRevision: process.env.GITHUB_SHA || null,
  floors: { performance: 90, accessibility: 96, 'best-practices': 90, seo: 90 },
  budgets: {
    initialJavascriptGzip: { bytes: gzipSync(scripts).length, limit: 150 * 1024 },
    initialCssGzip: { bytes: gzipSync(styles).length, limit: 50 * 1024 },
    htmlGzip: { bytes: gzipSync(html).length, limit: 750 * 1024 }
  },
  runs: [], accessibilityStates: [], failures: []
};
for (const [name, value] of Object.entries(report.budgets)) {
  if (value.bytes >= value.limit) report.failures.push(`${name} exceeds its compressed-byte budget`);
}

const routes = new Map([
  ['/business-brief.html', ['business-brief.html', 'text/html; charset=utf-8']],
  ['/favicon.ico', ['favicon.ico', 'image/x-icon']],
  ['/og-home.jpg', ['og-home.jpg', 'image/jpeg']],
  ['/robots.txt', ['robots.txt', 'text/plain; charset=utf-8']]
]);
const server = http.createServer(async (request, response) => {
  const route = routes.get(new URL(request.url, 'http://localhost').pathname);
  if (!route || !['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(404); response.end('Not found'); return;
  }
  try {
    let data = await fs.readFile(path.join(root, route[0]));
    const responseHeaders = { 'Content-Type': route[1], 'Content-Security-Policy': csp };
    if (/html|text\//.test(route[1])) {
      data = gzipSync(data); responseHeaders['Content-Encoding'] = 'gzip';
    }
    response.writeHead(200, responseHeaders);
    response.end(request.method === 'HEAD' ? undefined : data);
  } catch { response.writeHead(404); response.end('Not found'); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${server.address().port}/business-brief.html`;
let browser;
try {
  browser = await puppeteer.launch({
    headless: true,
    executablePath: process.env.CHROME_BIN || process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  report.browser = await browser.version();
  const port = Number(new URL(browser.wsEndpoint()).port);
  const auditPage = await browser.newPage();
  await auditPage.setViewport({ width: 390, height: 844 });
  await auditPage.goto(url, { waitUntil: 'networkidle0' });
  await auditPage.addScriptTag({ content: axeSource });
  for (const state of ['priorities', 'enquiry']) {
    if (state === 'enquiry') { await auditPage.click('#goal-website'); await auditPage.click('#continue-enquiry'); }
    const result = await auditPage.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } }));
    report.accessibilityStates.push({ state, engine: result.testEngine, violations: result.violations, incomplete: result.incomplete });
    if (result.violations.length) report.failures.push(`${state}: axe violations ${result.violations.map(item => item.id).join(', ')}`);
  }
  await auditPage.close();
  for (let index = 1; index <= 3; index += 1) {
    const result = await lighthouse(url, {
      port,
      logLevel: 'error',
      output: ['json', 'html'],
      formFactor: 'mobile',
      onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo']
    });
    assert.ok(result?.lhr, 'Lighthouse returned a report');
    const lhr = result.lhr;
    await fs.writeFile(path.join(output, `mobile-${index}.json`), JSON.stringify(lhr, null, 2));
    await fs.writeFile(path.join(output, `mobile-${index}.html`), result.report[1]);
    const scores = Object.fromEntries(Object.entries(lhr.categories).map(([key, category]) => [key, Math.round(category.score * 100)]));
    const run = {
      index, lighthouseVersion: lhr.lighthouseVersion, scores,
      lcpMilliseconds: lhr.audits['largest-contentful-paint'].numericValue,
      totalBlockingMilliseconds: lhr.audits['total-blocking-time'].numericValue,
      cumulativeLayoutShift: lhr.audits['cumulative-layout-shift'].numericValue,
      transferBytes: lhr.audits['total-byte-weight'].numericValue,
      warnings: lhr.runWarnings || [],
      failedAudits: Object.entries(lhr.audits)
        .filter(([, audit]) => audit.score !== null && audit.score < 1)
        .map(([id, audit]) => ({ id, score: audit.score, title: audit.title, displayValue: audit.displayValue }))
    };
    report.runs.push(run);
    console.log(`Planner mobile run ${index}:`, JSON.stringify(run));
    if (lhr.runtimeError) report.failures.push(`Run ${index}: ${lhr.runtimeError.message}`);
    for (const [category, floor] of Object.entries(report.floors)) {
      if (category !== 'performance' && scores[category] < floor) report.failures.push(`Run ${index}: ${category} ${scores[category]} below ${floor}`);
    }
    if (run.cumulativeLayoutShift > 0.1) report.failures.push(`Run ${index}: CLS ${run.cumulativeLayoutShift} above hard floor 0.1`);
    if (run.transferBytes >= 750 * 1024) report.failures.push(`Run ${index}: initial transfer ${run.transferBytes} above 750 KiB`);
  }
  const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
  report.medians = {
    performance: median(report.runs.map(run => run.scores.performance)),
    lcpMilliseconds: median(report.runs.map(run => run.lcpMilliseconds)),
    totalBlockingMilliseconds: median(report.runs.map(run => run.totalBlockingMilliseconds)),
    cumulativeLayoutShift: median(report.runs.map(run => run.cumulativeLayoutShift))
  };
  if (report.medians.performance < report.floors.performance) report.failures.push(`Median performance ${report.medians.performance} below ${report.floors.performance}`);
  report.targets = {
    lcpAtMost1800Milliseconds: report.medians.lcpMilliseconds <= 1800,
    clsAtMost005: report.medians.cumulativeLayoutShift <= 0.05,
    fieldInp: 'UNKNOWN: no field measurement in this lab test'
  };
} catch (error) {
  report.failures.push(error.stack || error.message);
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
  report.status = report.failures.length ? 'FAIL' : 'PASS';
  await fs.writeFile(path.join(output, 'quality-report.json'), JSON.stringify(report, null, 2) + '\n');
}
console.log('Planner quality evidence:', JSON.stringify({ status: report.status, sourceSha256: report.sourceSha256, medians: report.medians, budgets: report.budgets, targets: report.targets, failures: report.failures }));
if (report.failures.length) process.exitCode = 1;
