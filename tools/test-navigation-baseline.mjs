#!/usr/bin/env node
/**
 * Same-runner comparison against an exact archived Git baseline.
 * node tools/test-navigation-baseline.mjs --baseline-root DIR --baseline-sha SHA
 *
 * Every measurement gets a fresh Chromium process/profile. No warmup, discarded
 * first run, retry or score adjustment. The separate page-quality harness keeps
 * its own gates. This comparison also retains candidate individual score floors.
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
const expectedBaseline = '5eec9ece98462e215b2ee1d3399526638b7bf741';
const categories = ['performance', 'accessibility', 'best-practices', 'seo'];
const floors = { performance: 90, accessibility: 96, 'best-practices': 90, seo: 90, cls: 0.1 };
const browserArgs = ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'];
const blockedTransactions = ['*formspree.io/*', '*api.stripe.com/*', '*checkout.stripe.com/*'];
const maximumScriptMilliseconds = 11 * 60 * 1000;

export const routes = [
  { key: 'homepage', route: '/', file: 'index.html', pairs: 3 },
  { key: 'guide', route: '/guide/', file: 'guide/index.html', pairs: 1 },
  { key: 'business-directory', route: '/guide/businesses/', file: 'guide/businesses.html', pairs: 1 },
  { key: 'things-to-do', route: '/things-to-do/', file: 'things-to-do/index.html', pairs: 1 },
  { key: 'business', route: '/business.html', file: 'business.html', pairs: 1 }
];

export function measurementPlan() {
  let pairNumber = 0;
  return routes.flatMap(target => Array.from({ length: target.pairs }, (_, index) => {
    pairNumber += 1;
    const order = pairNumber % 2 ? ['baseline', 'candidate'] : ['candidate', 'baseline'];
    return order.map((side, position) => ({
      ...target, pair: index + 1, globalPair: pairNumber, position: position + 1, side,
      key: target.key + '-pair-' + (index + 1) + '-' + side
    }));
  }).flat());
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function compareRoute(target, runs) {
  const bySide = side => runs.filter(run => run.route === target.route && run.side === side);
  const sides = Object.fromEntries(['baseline', 'candidate'].map(side => {
    const measured = bySide(side).filter(run => run.status === 'MEASURED' && Number.isFinite(run.scores?.performance));
    return [side, {
      expectedRuns: target.pairs, measuredRuns: measured.length,
      scores: measured.map(run => run.scores.performance),
      medianPerformance: measured.length === target.pairs ? median(measured.map(run => run.scores.performance)) : null
    }];
  }));
  const complete = Object.values(sides).every(side => side.measuredRuns === side.expectedRuns)
    && ['baseline', 'candidate'].every(side => {
      const entries = bySide(side);
      return entries.length === target.pairs
        && Array.from({ length: target.pairs }, (_, index) => index + 1)
          .every(pair => entries.filter(run => run.pair === pair).length === 1);
    });
  const delta = complete ? sides.candidate.medianPerformance - sides.baseline.medianPerformance : null;
  return {
    route: target.route, ...sides, deltaPerformance: delta,
    status: !complete ? 'INCOMPLETE' : delta < 0 ? 'REGRESSION' : 'NO_REGRESSION_MEASURED',
    interpretation: target.pairs === 3
      ? 'All three paired runs retained; medians compare performance without waiving individual candidate floors.'
      : 'One pair only: measured comparison, not a stability estimate.'
  };
}

export function candidateViolations(lhr) {
  const violations = [];
  for (const category of categories) {
    const score = lhr.categories?.[category]?.score;
    if (!Number.isFinite(score)) violations.push(category + ' score is unavailable');
    else if (score * 100 < floors[category]) violations.push(category + ' scored ' + score * 100 + '; floor ' + floors[category]);
  }
  const cls = lhr.audits?.['cumulative-layout-shift']?.numericValue;
  if (!Number.isFinite(cls)) violations.push('CLS is unavailable');
  else if (cls > floors.cls) violations.push('CLS ' + cls + ' exceeds ' + floors.cls);
  return violations;
}

export async function retainSummary(report, primary, copy, writeFile = fs.writeFile) {
  const targets = [...new Set([primary, copy].filter(Boolean))];
  async function save(file, value, phase) {
    try {
      await writeFile(file, JSON.stringify(value, null, 2) + '\n');
      return true;
    } catch (error) {
      report.status = 'FAIL';
      report.summaryRetention = 'FAILED';
      report.failures.push({ kind: 'report-retention', scope: file, phase, message: errorText(error) });
      return false;
    }
  }
  // Never publish a new primary PASS before its run-directory copy succeeds.
  // A pessimistic primary also prevents a late finalization failure leaving a
  // previously published PASS from this run. Failure rewrites are best effort;
  // the process/report status remains FAIL if a destination is not writable.
  report.summaryRetention = 'COMPLETE';
  const pending = { ...report, status: 'FAIL', summaryRetention: 'PENDING' };
  const primaryPrepared = await save(primary, pending, 'prepare-primary');
  const copySaved = primaryPrepared && (!copy || await save(copy, report, 'run-directory-copy'));
  const primarySaved = copySaved && await save(primary, report, 'final-primary');
  if (primarySaved) return true;
  report.status = 'FAIL';
  report.summaryRetention = 'FAILED';
  for (const file of targets) await save(file, report, 'failure-summary');
  return false;
}

const sha = value => createHash('sha256').update(value).digest('hex');
const errorText = error => error?.stack || error?.message || String(error);
function bounded(promise, milliseconds, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(label + ' timed out after ' + milliseconds + 'ms')), milliseconds);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function hostSnapshot() {
  const cpus = os.cpus();
  const times = cpus.reduce((sum, cpu) => {
    for (const [key, value] of Object.entries(cpu.times)) sum[key] = (sum[key] || 0) + value;
    return sum;
  }, {});
  return {
    recordedAt: new Date().toISOString(), processUptimeSeconds: process.uptime(),
    processCpuUsageMicroseconds: process.cpuUsage(), processResourceUsage: process.resourceUsage(),
    loadAverage: os.loadavg(), freeMemoryBytes: os.freemem(), totalMemoryBytes: os.totalmem(),
    logicalCpuCount: cpus.length, availableParallelism: os.availableParallelism(),
    cpuModels: [...new Set(cpus.map(cpu => cpu.model))], aggregateCpuTimesMilliseconds: times,
    note: 'Host observations, not CPU calibration or proof of exclusive runner capacity.'
  };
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

async function publicFile(sideRoot, pathname) {
  const fixed = routes.find(target => target.route === pathname);
  if (fixed) return path.join(sideRoot, fixed.file);
  let decoded;
  try { decoded = decodeURIComponent(pathname); } catch { return null; }
  if (/^\/(?:\.|data(?:\/|$)|netlify(?:\/|$)|tools(?:\/|$)|docs(?:\/|$)|city-pack(?:\/|$))/.test(decoded) || /\.md$/i.test(decoded)) return null;
  const base = path.resolve(sideRoot, '.' + decoded);
  if (base !== sideRoot && !base.startsWith(sideRoot + path.sep)) return null;
  for (const file of [base, base + '.html', path.join(base, 'index.html')]) {
    try { if ((await fs.stat(file)).isFile()) return file; } catch {}
  }
  return null;
}

async function startServer(side, fail) {
  const server = http.createServer(async (request, response) => {
    if (!['GET', 'HEAD'].includes(request.method)) {
      response.writeHead(405); response.end('Writes are unavailable in this lab'); return;
    }
    try {
      const pathname = new URL(request.url, 'http://localhost').pathname;
      if (pathname.startsWith('/.netlify/functions/') || pathname.startsWith('/api/')) {
        response.writeHead(503, { 'Content-Type': 'application/json' });
        response.end(JSON.stringify({ error: 'Local lab does not execute production functions' })); return;
      }
      const file = await publicFile(side.root, pathname);
      if (!file) { response.writeHead(404); response.end('Not found'); return; }
      const real = await fs.realpath(file);
      assert.ok(real.startsWith(side.root + path.sep), 'Asset resolves outside the recorded source root');
      const data = await fs.readFile(real);
      const name = path.relative(side.root, file).split(path.sep).join('/');
      const digest = sha(data);
      const previous = side.servedSources[name] || side.sources[name];
      if (previous && previous.sha256 !== digest) fail('source-changed', side.name + ':' + name, 'Source changed during measurement');
      side.servedSources[name] = { sha256: digest, bytes: data.length, requests: (side.servedSources[name]?.requests || 0) + 1 };
      const type = contentTypes[path.extname(file)] || 'application/octet-stream';
      const compress = /^(?:text\/|application\/(?:json|manifest\+json|xml))|svg/.test(type) && /\bgzip\b/.test(request.headers['accept-encoding'] || '');
      const body = compress ? gzipSync(data) : data;
      response.writeHead(200, {
        'Content-Type': type, 'Content-Length': body.length, 'Content-Security-Policy': side.csp,
        'X-Content-Type-Options': 'nosniff', 'Vary': 'Accept-Encoding',
        ...(compress ? { 'Content-Encoding': 'gzip' } : {})
      });
      response.end(request.method === 'HEAD' ? undefined : body);
    } catch (error) {
      fail('local-server', side.name + ':' + request.url, errorText(error));
      if (!response.headersSent) response.writeHead(500);
      response.end('Local test server error');
    }
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  return { server, origin: 'http://127.0.0.1:' + server.address().port };
}

export async function main(args = process.argv.slice(2)) {
  const argument = name => {
    const index = args.indexOf(name);
    if (index < 0) return null;
    assert.ok(args[index + 1] && !args[index + 1].startsWith('--'), name + ' needs a value');
    return args[index + 1];
  };
  let output = path.join(root, 'artifacts/navigation-baseline'), directory;
  const report = {
    startedAt: new Date().toISOString(), node: process.version, status: 'UNKNOWN',
    scope: 'Exact archived main baseline versus current candidate on the same runner. Two local gzip servers with each revision\'s production CSP and real assets. No production functions, form submissions, payments or deployment.',
    comparisonPolicy: 'Retain every pair and failure. Candidate performance median below baseline fails. Every candidate measurement also keeps individual floors; baseline accessibility findings are characterized, not called introduced candidate defects.',
    limitations: ['Fresh browser/profile per measurement; no warmup or discarded first run.', 'One pair on non-home routes cannot estimate stability.', 'The new planner has no baseline in this comparison.', 'Host variation and off-CPU time are evidence, never automatic waivers.'],
    localFunctionNote: 'A local function 503 means the static lab cannot execute that dependency. It makes this comparison incomplete, not proof production is broken.',
    floors, browserArgs, plan: measurementPlan(), sides: {}, measurements: [], comparisons: [], failures: []
  };
  const fail = (kind, scope, message) => report.failures.push({ kind, scope, message });
  const servers = [];
  const started = Date.now();
  const relative = file => path.relative(output, file).split(path.sep).join('/');
  let puppeteer, lighthouse;

  async function retain(scope, suffix, value, valid = true) {
    assert.ok(valid, suffix + ' is missing or malformed');
    const file = path.join(directory, scope + suffix);
    const text = typeof value === 'string' ? value : JSON.stringify(value) + '\n';
    await fs.writeFile(file, text);
    return { path: relative(file), bytes: Buffer.byteLength(text), sha256: sha(text) };
  }

  async function measure(step) {
    const side = report.sides[step.side];
    const run = { ...step, status: 'UNKNOWN', artifacts: {}, hostBeforeLaunch: hostSnapshot() };
    report.measurements.push(run);
    let browser;
    let stop = false;
    try {
      browser = await bounded(puppeteer.launch({
        headless: true, executablePath: process.env.CHROME_BIN || process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
        args: browserArgs
      }), 30000, step.key + ': browser launch');
      run.browser = await browser.version();
      run.hostBeforeMeasurement = hostSnapshot();
      const port = Number(new URL(browser.wsEndpoint()).port);
      const result = await bounded(lighthouse(side.origin + step.route, {
        port, logLevel: 'error', output: ['json', 'html'], formFactor: 'mobile',
        onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
        maxWaitForLoad: 35000, maxWaitForFcp: 20000, blockedUrlPatterns: blockedTransactions
      }), 90000, step.key + ': Lighthouse');
      run.hostAfterMeasurement = hostSnapshot();
      assert.ok(result?.lhr, 'Lighthouse did not return an LHR');
      const lhr = result.lhr;
      run.status = lhr.runtimeError ? 'ERROR' : 'MEASURED';
      run.scores = Object.fromEntries(categories.map(key => [key, Number.isFinite(lhr.categories?.[key]?.score) ? lhr.categories[key].score * 100 : null]));
      run.cls = lhr.audits?.['cumulative-layout-shift']?.numericValue ?? null;
      run.environment = lhr.environment;
      run.configSettings = lhr.configSettings;
      run.warnings = lhr.runWarnings || [];
      if (lhr.runtimeError) fail(step.side + '-runtime', step.key, lhr.runtimeError.message || JSON.stringify(lhr.runtimeError));
      if (step.side === 'candidate') for (const message of candidateViolations(lhr)) fail('candidate-floor', step.key, message);
      if (!Number.isFinite(run.scores.performance)) fail('missing-performance', step.key, 'No numeric performance score');
      run.dependencyFailures = (lhr.audits?.['network-requests']?.details?.items || [])
        .filter(request => request.statusCode === 0 || request.statusCode >= 400)
        .map(request => ({ url: request.url, status: request.statusCode, resourceType: request.resourceType }));
      for (const request of run.dependencyFailures) fail(step.side + '-dependency', step.key, 'HTTP ' + request.status + ': ' + request.url);
      // Node Lighthouse exposes these exact public artifacts. Keep both raw
      // objects, including for scores that fail. Do not collect another trace.
      const artifacts = result.artifacts || {};
      const records = [
        ['lhr', '.json', lhr, true],
        ['html', '.html', result.report?.[1], typeof result.report?.[1] === 'string'],
        ['trace', '.trace.json', artifacts.Trace, Array.isArray(artifacts.Trace?.traceEvents) && artifacts.Trace.traceEvents.length > 0],
        ['devtoolsLog', '.devtoolslog.json', artifacts.DevtoolsLog, Array.isArray(artifacts.DevtoolsLog) && artifacts.DevtoolsLog.length > 0],
        ['environment', '.environment.json', {
          scope: step.key, side: step.side, revision: side.revision, browser: run.browser,
          beforeLaunch: run.hostBeforeLaunch, before: run.hostBeforeMeasurement, after: run.hostAfterMeasurement,
          lighthouseEnvironment: lhr.environment, lighthouseTiming: lhr.timing, configSettings: lhr.configSettings,
          metrics: lhr.audits?.metrics?.details?.items || [], domStats: artifacts.DOMStats ?? null,
          consoleMessages: artifacts.ConsoleMessages ?? null, warnings: run.warnings,
          interpretation: 'Reported wall time can include off-CPU intervals. Later DOMStats may occur after deferred initialization; neither observation waives a failed score.'
        }, true]
      ];
      for (const [key, suffix, value, valid] of records) {
        try { run.artifacts[key] = await retain(step.key, suffix, value, valid); }
        catch (error) { fail('artifact-retention', step.key, key + ': ' + errorText(error)); }
      }
      console.log(step.key + ': ' + JSON.stringify({ scores: run.scores, cls: run.cls, benchmark: lhr.environment?.benchmarkIndex }));
    } catch (error) {
      run.status = 'ERROR'; run.error = errorText(error);
      fail(step.side + '-execution', step.key, run.error);
      stop = !browser || /timed out after/.test(run.error);
    } finally {
      run.hostAfter = hostSnapshot();
      if (browser) {
        try { await bounded(browser.close(), 10000, step.key + ': browser cleanup'); }
        catch (error) {
          browser.process()?.kill('SIGKILL');
          fail('browser-cleanup', step.key, errorText(error)); stop = true;
        }
      }
    }
    return stop;
  }

  try {
    output = path.resolve(argument('--output') || output);
    await fs.mkdir(output, { recursive: true });
    directory = await fs.mkdtemp(path.join(output, 'run-'));
    report.artifactDirectory = relative(directory);
    const baselineRoot = argument('--baseline-root');
    assert.ok(baselineRoot, '--baseline-root is required; no historical score substitute');
    const baselineSha = argument('--baseline-sha');
    assert.equal(baselineSha, expectedBaseline, 'This comparison requires the explicitly selected main baseline');
    const candidateSha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
    report.workflowRevision = process.env.GITHUB_SHA || null;
    report.candidateStatus = execFileSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' }).trim();
    report.runner = { platform: process.platform, architecture: process.arch, kernelRelease: os.release(), initial: hostSnapshot() };
    for (const [name, sideRoot, revision] of [['baseline', await fs.realpath(baselineRoot), baselineSha], ['candidate', await fs.realpath(root), candidateSha]]) {
      assert.notEqual(name === 'baseline' ? sideRoot : '', root, 'Baseline must be an isolated archive, not the candidate checkout');
      const side = { name, root: sideRoot, revision, sources: {}, servedSources: {} };
      report.sides[name] = side;
      for (const file of [...routes.map(target => target.file), '_headers']) {
        const data = await fs.readFile(path.join(sideRoot, file));
        const source = { sha256: sha(data), bytes: data.length };
        if (name === 'baseline') {
          const expected = execFileSync('git', ['show', baselineSha + ':' + file], { cwd: root, maxBuffer: 32 * 1024 * 1024 });
          source.matchesBaselineGitObject = sha(expected) === source.sha256;
          assert.ok(source.matchesBaselineGitObject, 'Archived baseline differs from Git: ' + file);
        }
        side.sources[file] = source;
      }
      const headers = await fs.readFile(path.join(sideRoot, '_headers'), 'utf8');
      side.csp = headers.match(/^\s*Content-Security-Policy:\s*(.+)$/m)?.[1];
      assert.ok(side.csp, name + ' production CSP is missing');
      const lab = await startServer(side, fail);
      side.origin = lab.origin;
      servers.push(lab.server);
    }
    ({ default: puppeteer } = await import('puppeteer'));
    ({ default: lighthouse } = await import('lighthouse'));
    report.toolVersions = {};
    for (const name of ['puppeteer', 'lighthouse']) report.toolVersions[name] = JSON.parse(await fs.readFile(require.resolve(name + '/package.json'), 'utf8')).version;
    assert.match(report.toolVersions.puppeteer, /^23\./, 'Use the same Puppeteer23 test dependency as the dedicated quality run');
    assert.match(report.toolVersions.lighthouse, /^12\./, 'Use the same Lighthouse12 test dependency as the dedicated quality run');
    report.harness = { file: 'tools/test-navigation-baseline.mjs', sha256: sha(await fs.readFile(fileURLToPath(import.meta.url))) };
    for (const step of report.plan) {
      if (Date.now() - started > maximumScriptMilliseconds - 135000) {
        fail('deadline', step.key, 'Insufficient bounded job time for another full measurement; remaining pairs are incomplete'); break;
      }
      if (await measure(step)) break;
    }
  } catch (error) {
    fail('startup-or-execution', 'baseline-comparison', errorText(error));
  } finally {
    for (const server of servers) {
      try { await new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }); }
      catch (error) { fail('server-cleanup', 'baseline-comparison', errorText(error)); }
    }
    for (const side of Object.values(report.sides)) {
      side.verifiedSources = {};
      for (const [file, recorded] of Object.entries({ ...side.sources, ...side.servedSources })) {
        const verification = { ...recorded, revision: side.revision, status: 'UNKNOWN' };
        side.verifiedSources[file] = verification;
        try {
          verification.finalDiskSha256 = sha(await fs.readFile(path.join(side.root, file)));
          if (verification.finalDiskSha256 !== recorded.sha256) fail('source-changed', side.name + ':' + file, 'Source bytes changed before final evidence');
          // Verify every measured asset after all browser work, so Git reads do
          // not pollute timing. This binds both sides to their recorded revisions.
          const expected = execFileSync('git', ['show', side.revision + ':' + file], { cwd: root, maxBuffer: 32 * 1024 * 1024 });
          verification.revisionGitSha256 = sha(expected);
          verification.matchesRevisionGitObject = recorded.sha256 === verification.revisionGitSha256;
          verification.status = verification.matchesRevisionGitObject && verification.finalDiskSha256 === recorded.sha256 ? 'VERIFIED' : 'MISMATCH';
          if (!verification.matchesRevisionGitObject) fail('source-revision-mismatch', side.name + ':' + file, 'Measured bytes differ from Git revision ' + side.revision);
        } catch (error) {
          verification.status = 'ERROR';
          verification.error = errorText(error);
          fail('source-verification', side.name + ':' + file, verification.error);
        }
      }
    }
    report.comparisons = routes.map(target => compareRoute(target, report.measurements));
    for (const comparison of report.comparisons) {
      if (comparison.status === 'INCOMPLETE') fail('incomplete-comparison', comparison.route, 'Every planned measurement on both revisions is required');
      if (comparison.status === 'REGRESSION') fail('performance-regression', comparison.route, 'Candidate median ' + comparison.candidate.medianPerformance + ' is below baseline median ' + comparison.baseline.medianPerformance);
    }
    report.finishedAt = new Date().toISOString();
    report.elapsedMilliseconds = Date.now() - started;
    report.status = report.failures.length ? 'FAIL' : 'PASS';
    try {
      await fs.mkdir(output, { recursive: true });
      await retainSummary(report, path.join(output, 'baseline-report.json'), directory ? path.join(directory, 'baseline-report.json') : null);
    } catch (error) {
      fail('report-retention', 'baseline-comparison', errorText(error));
      report.status = 'FAIL';
      console.error('Could not retain baseline evidence: ' + errorText(error));
    }
  }
  console.log(JSON.stringify({ status: report.status, report: path.join(output, 'baseline-report.json'), comparisons: report.comparisons, failures: report.failures }, null, 2));
  return report;
}

if (path.resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)) {
  const result = await main();
  if (result.status !== 'PASS') process.exitCode = 1;
}
