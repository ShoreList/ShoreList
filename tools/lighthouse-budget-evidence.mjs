#!/usr/bin/env node
/**
 * Retain every invocation made by the existing Lighthouse budget, including
 * failed measurements. This wrapper changes output paths only and requests the
 * CLI's documented trace assets. It does not change scores, retries, browser
 * flags, throttling, page content or the budget's acceptance policy.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';

const args = process.argv.slice(2);
const outputIndex = args.findIndex(value => value.startsWith('--output-path='));
if (outputIndex < 0) throw new Error('The budget must provide --output-path');
const requestedOutput = path.resolve(args[outputIndex].slice('--output-path='.length));
const root = path.resolve('artifacts/lighthouse-budget');
await fs.mkdir(root, { recursive: true });
const label = path.basename(requestedOutput, '.json').replace(/[^a-zA-Z0-9_-]/g, '_');
const directory = await fs.mkdtemp(path.join(root, label + '-'));
const retainedOutput = path.join(directory, 'report.json');
const snapshot = () => ({
  timestamp: new Date().toISOString(), loadAverage: os.loadavg(),
  freeMemoryBytes: os.freemem(), totalMemoryBytes: os.totalmem(),
  cpuCount: os.cpus().length, cpuModel: os.cpus()[0]?.model ?? null
});
const evidence = {
  policy: 'Original Lighthouse budget settings and acceptance policy; each CLI measurement retained, including failures. No warm-up navigation or scoring change.',
  node: process.version, platform: process.platform, architecture: process.arch,
  revision: process.env.GITHUB_SHA ?? null,
  workflowRun: process.env.GITHUB_RUN_ID ?? null,
  workflowAttempt: process.env.GITHUB_RUN_ATTEMPT ?? null,
  originalArguments: args, before: snapshot()
};
const retainedArgs = [...args];
retainedArgs[outputIndex] = '--output-path=' + retainedOutput;
retainedArgs.push('--save-assets');
let exitCode = 1;
try {
  const result = await new Promise((resolve, reject) => {
    const child = spawn('npx', ['--yes', 'lighthouse@12', ...retainedArgs], { stdio: 'inherit' });
    child.once('error', reject);
    child.once('exit', (code, signal) => resolve({ code, signal }));
  });
  evidence.processResult = result;
  exitCode = result.code ?? 1;
  if (exitCode === 0) {
    const report = JSON.parse(await fs.readFile(retainedOutput, 'utf8'));
    evidence.measurement = {
      lighthouseVersion: report.lighthouseVersion, environment: report.environment,
      configSettings: report.configSettings, runtimeError: report.runtimeError ?? null,
      warnings: report.runWarnings ?? [],
      scores: Object.fromEntries(Object.entries(report.categories ?? {}).map(([key, category]) => [key, category.score])),
      lcpMilliseconds: report.audits?.['largest-contentful-paint']?.numericValue ?? null,
      totalBlockingMilliseconds: report.audits?.['total-blocking-time']?.numericValue ?? null,
      cumulativeLayoutShift: report.audits?.['cumulative-layout-shift']?.numericValue ?? null
    };
    await fs.copyFile(retainedOutput, requestedOutput);
  }
} catch (error) {
  evidence.error = error?.stack || String(error);
  console.error(evidence.error);
  exitCode = 1;
} finally {
  evidence.after = snapshot();
  await fs.writeFile(path.join(directory, 'environment.json'), JSON.stringify(evidence, null, 2) + '\n');
}
process.exitCode = exitCode;
