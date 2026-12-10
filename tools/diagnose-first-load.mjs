/**
 * One observational experiment, not a release gate or a replacement score.
 * Wrap the unchanged 0fbe814 navigation-quality harness, once, in its existing
 * order. Observe outgoing CDP commands/acks and Linux renderer scheduling.
 * No extra navigation, CPU reset, warmup, retry, profile or browser flag.
 *
 * node tools/diagnose-first-load.mjs --self-test
 * timeout --signal=TERM --kill-after=10s 780s node tools/diagnose-first-load.mjs \
 *   --site-root /absolute/pinned-checkout --output /absolute/artifacts
 *
 * Primary references (the observed versions, not current main):
 * https://github.com/GoogleChrome/lighthouse/blob/v12.8.2/core/lib/emulation.js
 * https://github.com/GoogleChrome/lighthouse/blob/v12.8.2/core/gather/navigation-runner.js
 * https://github.com/puppeteer/puppeteer/blob/puppeteer-v23.11.1/packages/puppeteer-core/src/cdp/Connection.ts
 * https://github.com/puppeteer/puppeteer/blob/puppeteer-v24.43.1/packages/puppeteer-core/src/cdp/Connection.ts
 * https://docs.kernel.org/scheduler/sched-stats.html
 * https://docs.kernel.org/filesystems/proc.html
 */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const PINNED_REVISION = '0fbe81448b6bf63efb165810fb0ca52c8b846e1d';
const EXPECTED_VERSIONS = { puppeteer: '23.11.1', lighthouse: '12.8.2', 'axe-core': '4.14.1' };
// Read from a separate, browser-free install with the unchanged npm resolver.
// Never install an override or silently accept a newly resolved implementation.
const SUPPORTED_CORE_MODULES = {
  puppeteer: { version: '23.11.1', sha256: '9460ca1639cd4fdbba745273f3a58f631c412fa1b384574eadd33a11135fdc54' },
  lighthouse: { version: '24.43.1', sha256: '44fe98a9c95c3c5851f0d515bf250bcb7e20361198bcb1c478876a8c6c77ef59' }
};
const EXPECTED_BROWSER = 'Chrome/158.0.8127.88';
const SAMPLE_MS = 20;
const DISCOVERY_MS = 100;
const MAX_RECORDS = 250000;
const ORDER = ['homepage-mobile-1', 'homepage-mobile-2', 'homepage-mobile-3', 'guide-mobile-1', 'business-directory-mobile-1', 'things-to-do-mobile-1', 'business-mobile-1'];
const RETAIN_METHODS = new Set([
  'Emulation.setCPUThrottlingRate', 'Network.emulateNetworkConditions',
  'Network.emulateNetworkConditionsByRule', 'Network.overrideNetworkState',
  'Page.navigate', 'Tracing.start', 'Tracing.end', 'Browser.getVersion', 'Target.createTarget'
]);
const now = () => process.hrtime.bigint();
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const numeric = value => typeof value === 'number' && Number.isFinite(value) ? value : null;
const opaqueId = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(value) ? value : null;

export function sanitizedUrl(value) {
  if (value === 'about:blank') return { kind: 'blank' };
  try {
    const url = new URL(value);
    if (url.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) {
      return { kind: 'local', origin: url.origin, path: url.pathname };
    }
  } catch { /* An unsupported URL is never retained. */ }
  return { kind: 'redacted' };
}

export function commandMetadata(method, params) {
  if (method === 'Emulation.setCPUThrottlingRate') return { rate: numeric(params?.rate) };
  if (method === 'Page.navigate' || method === 'Target.createTarget') return { url: sanitizedUrl(params?.url) };
  if (method === 'Network.emulateNetworkConditions' || method === 'Network.overrideNetworkState') {
    return Object.fromEntries(['offline', 'latency', 'downloadThroughput', 'uploadThroughput', 'packetLoss', 'packetQueueLength', 'packetReordering']
      .filter(key => typeof params?.[key] === 'boolean' || numeric(params?.[key]) !== null)
      .map(key => [key, params[key]]));
  }
  // Rule patterns, trace configuration and all other payloads are deliberately
  // omitted. A new rule-based throttle is evidence requiring manual inspection.
  return {};
}

function ackMetadata(method, result) {
  if (method === 'Page.navigate') return { frameId: opaqueId(result?.frameId), loaderId: opaqueId(result?.loaderId), hasErrorText: typeof result?.errorText === 'string' };
  if (method === 'Target.createTarget') return { targetId: opaqueId(result?.targetId) };
  if (method === 'Browser.getVersion') return { product: typeof result?.product === 'string' && /^(?:Headless)?Chrome\/[\d.]+$/.test(result.product) ? result.product : null };
  return {};
}

export function parseStat(text) {
  const close = text.lastIndexOf(')');
  const pid = Number(text.slice(0, text.indexOf(' ')));
  const fields = text.slice(close + 2).trim().split(/\s+/);
  if (close < 0 || !Number.isSafeInteger(pid) || fields.length < 20 || !/^\d+$/.test(fields[19])) throw new Error('Malformed proc stat');
  return { pid, state: fields[0], ppid: Number(fields[1]), minorFaults: fields[7], majorFaults: fields[9], userTicks: fields[11], systemTicks: fields[12], startTicks: fields[19] };
}

export function parseSchedstat(text) {
  const fields = text.trim().split(/\s+/);
  if (fields.length !== 3 || fields.some(field => !/^\d+$/.test(field))) throw new Error('Malformed schedstat');
  return { runtimeNs: fields[0], runqueueWaitNs: fields[1], timeslices: fields[2] };
}

export function parseSwitches(text) {
  const get = name => text.match(new RegExp('^' + name + ':\\s*(\\d+)\\s*$', 'm'))?.[1] ?? null;
  return { voluntary: get('voluntary_ctxt_switches'), nonvoluntary: get('nonvoluntary_ctxt_switches') };
}

function makeStore() {
  const originNs = now();
  return {
    originNs, commands: [], samples: [], discoveries: [], work: [], windows: [], gaps: [], modules: [], counts: {},
    totalRecords: 0, observerErrors: 0, truncated: false,
    ms(t = now()) { return Number(t - originNs) / 1e6; },
    add(kind, record) {
      if (this.totalRecords >= MAX_RECORDS) { this.truncated = true; return false; }
      this.totalRecords += 1; this[kind].push(record); return true;
    },
    gap(kind, detail = {}) {
      if (this.gaps.length < 500) this.gaps.push({ atMs: this.ms(), kind, ...detail });
      else this.truncated = true;
    },
    measured(label, fn) {
      const start = now();
      let value;
      try { value = fn(); }
      finally {
        const record = { startMs: this.ms(start), durationMs: 0, label };
        this.add('work', record);
        record.durationMs = Number(now() - start) / 1e6;
      }
      return value;
    }
  };
}

/** Return the exact original result; never replace its promise or exception. */
export function observeSend(original, before, acknowledged, fault, measure = (_label, fn) => fn()) {
  const safe = fn => { try { return fn(); } catch { try { fault(); } catch { /* Observer faults cannot affect the sender. */ } } };
  return function (...args) {
    const observation = safe(() => before(this, args));
    let result;
    try { result = Reflect.apply(original, this, args); }
    catch (error) {
      safe(() => acknowledged(observation, 'sync-throw'));
      throw error;
    }
    if (observation !== undefined) {
      safe(() => measure('cdp-promise-observer', () => {
        if (result && typeof result.then === 'function') {
          // The attached callbacks are nonthrowing. The caller receives the
          // original promise, including its original resolution/rejection.
          result.then(
            value => { safe(() => acknowledged(observation, 'ack', value)); },
            () => { safe(() => acknowledged(observation, 'rejected')); }
          );
        } else acknowledged(observation, 'returned', result);
      }));
    }
    return result;
  };
}

async function packageRoot(entry) {
  let directory = path.dirname(entry);
  for (let level = 0; level < 8; level += 1) {
    try {
      const pkg = JSON.parse(await fs.readFile(path.join(directory, 'package.json'), 'utf8'));
      if (pkg.name === 'puppeteer-core') return { directory: await fs.realpath(directory), pkg };
    } catch { /* Continue only the bounded parent search. */ }
    directory = path.dirname(directory);
  }
  throw new Error('Unable to resolve a puppeteer-core package root');
}

async function installObservers(siteRoot, store) {
  const require = createRequire(path.join(siteRoot, 'package.json'));
  const resolved = new Map();
  const restore = [];
  for (const owner of ['puppeteer', 'lighthouse']) {
    const ownerPackage = require.resolve(owner + '/package.json');
    const ownerRequire = createRequire(ownerPackage);
    const core = await packageRoot(ownerRequire.resolve('puppeteer-core'));
    if (!resolved.has(core.directory)) resolved.set(core.directory, { ...core, owners: [] });
    resolved.get(core.directory).owners.push(owner);
  }
  try {
    for (const core of resolved.values()) {
      const modulePath = path.join(core.directory, 'lib/esm/puppeteer/cdp/Connection.js');
      const moduleId = 'core-' + (store.modules.length + 1);
      const digest = sha(await fs.readFile(modulePath));
      store.modules.push({ id: moduleId, owners: core.owners, version: core.pkg.version, module: path.relative(siteRoot, modulePath), sha256: digest, installedAtMs: store.ms() });
      for (const owner of core.owners) {
        const supported = SUPPORTED_CORE_MODULES[owner];
        if (core.pkg.version !== supported.version) store.gap('unsupported-core-version', { moduleId, owner, actualVersion: core.pkg.version, supportedVersion: supported.version });
        if (digest !== supported.sha256) store.gap('unsupported-core-source', { moduleId, owner });
        assert.equal(core.pkg.version, supported.version, 'Uninspected Connection version; stop before browser launch');
        assert.equal(digest, supported.sha256, 'Uninspected Connection source; stop before browser launch');
      }
      const { Connection } = await import(pathToFileURL(modulePath).href);
      assert.equal(typeof Connection?.prototype?._rawSend, 'function', 'Unsupported Connection implementation');
      assert.ok(Connection.prototype._rawSend.length >= 4, 'Unsupported _rawSend argument layout');
      store.counts[moduleId] = {};
      let sequence = 0;
      const connections = new WeakMap();
      const sessions = new Map();
      const before = (connection, args) => store.measured('cdp-send-observer', () => {
        const method = args[1];
        if (typeof method !== 'string' || !/^[A-Za-z]+\.[A-Za-z]+$/.test(method)) { store.gap('unknown-command-shape', { moduleId }); return undefined; }
        store.counts[moduleId][method] = (store.counts[moduleId][method] || 0) + 1;
        if (!RETAIN_METHODS.has(method)) return undefined;
        if (!connections.has(connection)) connections.set(connection, moduleId + '-connection-' + (++sequence));
        const connectionId = connections.get(connection);
        const sessionKey = connectionId + ':' + String(args[3] ?? 'root');
        if (!sessions.has(sessionKey)) sessions.set(sessionKey, 'session-' + (sessions.size + 1));
        const record = { id: store.commands.length + 1, moduleId, connectionId, sessionId: sessions.get(sessionKey), method, sentMs: store.ms(), params: commandMetadata(method, args[2]), status: 'pending', ackMs: null };
        if (!store.add('commands', record)) return undefined;
        if (method === 'Emulation.setCPUThrottlingRate' && !(record.params.rate > 0)) store.gap('unknown-throttle-setting', { commandId: record.id, method });
        if (method === 'Network.emulateNetworkConditionsByRule') store.gap('unrecorded-rule-throttle', { commandId: record.id });
        if (['Network.emulateNetworkConditions', 'Network.overrideNetworkState'].includes(method)
            && (typeof record.params.offline !== 'boolean' || ['latency', 'downloadThroughput', 'uploadThroughput'].some(key => numeric(record.params[key]) === null))) store.gap('unknown-throttle-setting', { commandId: record.id, method });
        if (method === 'Tracing.start') {
          if (store.windows.some(window => window.endMs === null)) store.gap('overlapping-trace-windows');
          store.windows.push({ index: store.windows.length + 1, connectionId, startCommandId: record.id, startMs: record.sentMs, endMs: null, startAck: null, endAck: null });
        }
        return record;
      });
      const acknowledged = (record, status, value) => store.measured('cdp-ack-observer', () => {
        if (!record) return;
        record.ackMs = store.ms(); record.status = status;
        if (status === 'ack' || status === 'returned') record.result = ackMetadata(record.method, value);
        if (['Emulation.setCPUThrottlingRate', 'Network.emulateNetworkConditions', 'Network.overrideNetworkState'].includes(record.method) && status !== 'ack') store.gap('throttle-command-unconfirmed', { commandId: record.id, status });
        const window = store.windows.find(item => item.connectionId === record.connectionId && item.endMs === null);
        if (record.method === 'Tracing.start' && window) window.startAck = status;
        if (record.method === 'Tracing.end' && window) { window.endMs = record.ackMs; window.endAck = status; window.endCommandId = record.id; }
      });
      const original = Connection.prototype._rawSend;
      const wrapped = observeSend(original, before, acknowledged, () => { store.observerErrors += 1; }, (label, fn) => store.measured(label, fn));
      Connection.prototype._rawSend = wrapped;
      restore.push(() => {
        if (Connection.prototype._rawSend !== wrapped) store.gap('observer-replaced', { moduleId });
        else Connection.prototype._rawSend = original;
      });
    }
  } catch (error) { for (const restoreOne of restore.reverse()) restoreOne(); throw error; }
  return () => { for (const restoreOne of restore.reverse()) restoreOne(); };
}

async function observedRead(file) {
  try { return { status: 'available', text: await fs.readFile(file, 'utf8') }; }
  catch (error) { return { status: 'unavailable', code: typeof error?.code === 'string' ? error.code : 'UNKNOWN' }; }
}

function parsed(read, parser) {
  if (read.status !== 'available') return read;
  try { return { status: 'available', value: parser(read.text) }; }
  catch { return { status: 'malformed' }; }
}

async function startSampler(store) {
  let stopped = false, timer, pending = Promise.resolve(), nextDiscovery = 0;
  const renderers = new Map();
  const identities = new Set();
  const configuration = {
    sampleIntervalMs: SAMPLE_MS, discoveryIntervalMs: DISCOVERY_MS,
    schedstatsEnabled: await observedRead('/proc/sys/kernel/sched_schedstats'),
    cgroup: { status: 'unavailable', reason: 'No readable cgroup v2 CPU accounting file' },
    note: 'Discovery follows this Node process and each discovered process main-thread children file. A child created by another task may be missed; every trace renderer must match a discovered PID/startTicks identity and readable samples, otherwise that trace is incomplete. Only descendant main threads named CrRendererMain are sampled. No environment, process command line or unrelated process data is read.'
  };
  const cgroup = await observedRead('/proc/self/cgroup');
  const relativeCgroup = cgroup.status === 'available' ? cgroup.text.match(/^0::([^\n]+)$/m)?.[1] : null;
  let cgroupFile = null;
  if (relativeCgroup && !relativeCgroup.split('/').includes('..')) {
    const candidate = path.join('/sys/fs/cgroup', relativeCgroup, 'cpu.stat');
    const probe = await observedRead(candidate);
    if (probe.status === 'available') {
      cgroupFile = candidate;
      const max = await observedRead(path.join(path.dirname(candidate), 'cpu.max'));
      configuration.cgroup = {
        status: 'available', type: 'v2', file: 'own-cgroup/cpu.stat',
        cpuMax: parsed(max, text => {
          const [quota, period, extra] = text.trim().split(/\s+/);
          if (extra || !/^(?:max|\d+)$/.test(quota) || !/^\d+$/.test(period)) throw new Error('Malformed cpu.max');
          return { quotaMicroseconds: quota === 'max' ? null : quota, unlimitedHere: quota === 'max', periodMicroseconds: period };
        }),
        caveat: 'Only the current cgroup namespace is read. Parent cgroup or host quotas remain UNKNOWN, and this initial cpu.max observation does not prove quotas remain unchanged.'
      };
    }
  }
  const counterFields = new Set(['usage_usec', 'user_usec', 'system_usec', 'nr_periods', 'nr_throttled', 'throttled_usec', 'nr_bursts', 'burst_usec']);
  const parseCpu = text => Object.fromEntries(text.trim().split('\n').map(line => line.trim().split(/\s+/)).filter(([key, value]) => counterFields.has(key) && /^\d+$/.test(value)));

  async function discover() {
    const started = now();
    const queue = [process.pid], seen = new Set();
    const current = new Set();
    let gaps = 0;
    while (queue.length) {
      const pids = queue.splice(0, 16).filter(pid => !seen.has(pid));
      for (const pid of pids) seen.add(pid);
      const reads = await store.measured('discovery-read-dispatch', () => Promise.all(pids.map(async pid => ({ pid, reads: await Promise.all([
        observedRead('/proc/' + pid + '/task/' + pid + '/children'), observedRead('/proc/' + pid + '/stat'), observedRead('/proc/' + pid + '/comm')
      ]) }))));
      store.measured('discovery-callback', () => {
        for (const { pid, reads: [children, statRead, commRead] } of reads) {
          if (children.status === 'available') queue.push(...children.text.trim().split(/\s+/).filter(value => /^\d+$/.test(value)).map(Number));
          else { gaps += 1; store.gap('children-unavailable', { pid, status: children.status, code: children.code ?? null }); }
          const stat = parsed(statRead, parseStat);
          if (stat.status !== 'available' || commRead.status !== 'available') {
            gaps += 1;
            store.gap('process-identity-unavailable', { pid, stat: stat.status, statCode: statRead.code ?? null, comm: commRead.status, commCode: commRead.code ?? null });
            continue;
          }
          const comm = commRead.text.trim();
          const key = pid + ':' + stat.value.startTicks;
          if (comm !== 'CrRendererMain') continue;
          current.add(key);
          if (!identities.has(key)) {
            identities.add(key);
            store.add('discoveries', { pid, tid: pid, startTicks: stat.value.startTicks, comm, firstSeenMs: store.ms(), discoveryReadStartedMs: store.ms(started), ppid: stat.value.ppid });
          }
          if (!renderers.has(key)) renderers.set(key, { pid, tid: pid, startTicks: stat.value.startTicks });
        }
      });
      if (seen.size > 256) { store.gap('descendant-limit'); break; }
    }
    store.measured('discovery-finish', () => {
      for (const key of renderers.keys()) if (!current.has(key)) renderers.delete(key);
      if (gaps) store.gap('discovery-read-gap', { count: gaps });
    });
    if (cgroupFile) {
      const read = await store.measured('cgroup-read-dispatch', () => observedRead(cgroupFile));
      store.measured('cgroup-callback', () => store.add('samples', { kind: 'cgroup', atMs: store.ms(), cpu: parsed(read, parseCpu) }));
    }
    return Number(now() - started) / 1e6;
  }

  async function sample(target, tickStartedMs, lagMs) {
    const base = '/proc/' + target.pid + '/task/' + target.tid + '/';
    const started = now();
    const reads = await store.measured('renderer-read-dispatch', () => Promise.all(['stat', 'schedstat', 'status', 'wchan'].map(name => observedRead(base + name))));
    const statAfterRead = await store.measured('renderer-identity-dispatch', () => observedRead(base + 'stat'));
    const readFinished = now();
    store.measured('renderer-sample-callback', () => {
      const stat = parsed(reads[0], parseStat);
      const statAfter = parsed(statAfterRead, parseStat);
      const identityMatches = stat.status === 'available' && statAfter.status === 'available'
        && stat.value.startTicks === target.startTicks && statAfter.value.startTicks === target.startTicks
        && stat.value.pid === target.tid && statAfter.value.pid === target.tid;
      const record = {
        kind: 'renderer', ...target, readStartMs: store.ms(started), readEndMs: store.ms(readFinished), tickStartedMs, lagMs,
        readElapsedMs: Number(readFinished - started) / 1e6,
        identityMatches, stat, identityAfter: { status: statAfter.status, startTicks: statAfter.value?.startTicks ?? null, code: statAfterRead.code ?? null },
        schedstat: parsed(reads[1], parseSchedstat), switches: parsed(reads[2], parseSwitches),
        wchan: parsed(reads[3], text => /^[\w.$]+$/.test(text.trim()) ? text.trim() : 'UNKNOWN')
      };
      if (!identityMatches) store.gap('renderer-identity-gap', { pid: target.pid, tid: target.tid, expectedStartTicks: target.startTicks });
      store.add('samples', record);
    });
  }

  let dueMs = store.ms();
  async function tick() {
    const tickStartedMs = store.ms();
    const lagMs = Math.max(0, tickStartedMs - dueMs);
    // One loop is awaited before another is scheduled. No overlapping reads or
    // catch-up bursts when discovery, proc reads or the event loop are delayed.
    if (tickStartedMs >= nextDiscovery) {
      await discover();
      nextDiscovery = store.ms() + DISCOVERY_MS;
    }
    await Promise.all([...renderers.values()].map(target => sample(target, tickStartedMs, lagMs)));
    if (!stopped) {
      dueMs = Math.max(tickStartedMs + SAMPLE_MS, store.ms() + 1);
      timer = setTimeout(schedule, Math.max(1, dueMs - store.ms()));
    }
  }
  function schedule() {
    pending = tick().catch(() => { store.gap('sampler-exception'); stopped = true; });
  }
  schedule();
  return { configuration, async stop() { stopped = true; clearTimeout(timer); await pending; } };
}

function overlappingWork(store, startMs, endMs) {
  const entries = store.work.filter(item => item.startMs < endMs && item.startMs + item.durationMs > startMs);
  const workMs = entries.reduce((sum, item) => sum + Math.max(0, Math.min(endMs, item.startMs + item.durationMs) - Math.max(startMs, item.startMs)), 0);
  const maxCallbackMs = entries.reduce((largest, item) => Math.max(largest, item.durationMs), 0);
  const ratio = workMs / (endMs - startMs);
  return { workMs, maxCallbackMs, ratio, withinCeilings: ratio <= 0.01 && maxCallbackMs <= 5 };
}

function boundedDifference(after, before) {
  try { const value = BigInt(after) - BigInt(before); return value >= 0n ? Number(value) : null; }
  catch { return null; }
}

async function analyzeTraces(qualityRoot, quality, store) {
  const results = [];
  for (const [index, run] of (quality?.lighthouseRuns || []).entries()) {
    const window = store.windows[index];
    const result = { scope: ORDER[index] ?? 'UNEXPECTED', window: window ?? null, status: 'INCOMPLETE', gaps: [] };
    results.push(result);
    if (!window || window.endMs === null || window.startAck !== 'ack' || window.endAck !== 'ack') { result.gaps.push('Unconfirmed or missing tracing command window'); continue; }
    result.instrumentationWork = overlappingWork(store, window.startMs, window.endMs);
    if (!result.instrumentationWork.withinCeilings) result.gaps.push('Measured instrumentation exceeded a per-trace overhead ceiling');
    const traceName = run.diagnostics?.files?.trace?.path;
    if (!traceName || path.isAbsolute(traceName) || traceName.split(/[\\/]/).includes('..')) { result.gaps.push('Missing or unsupported retained trace path'); continue; }
    let events;
    try { events = JSON.parse(await fs.readFile(path.join(qualityRoot, traceName), 'utf8')).traceEvents; }
    catch { result.gaps.push('Unable to parse retained trace'); continue; }
    if (!Array.isArray(events)) { result.gaps.push('Missing trace events'); continue; }
    const navigations = store.commands.filter(command => command.method === 'Page.navigate' && command.connectionId === window.connectionId && command.sentMs >= window.startMs && command.sentMs <= window.endMs && command.params.url.kind === 'local' && command.status === 'ack');
    const anchors = navigations.map(command => {
      const event = events.find(item => item.name === 'navigationStart' && item.args?.data?.navigationId === command.result?.loaderId && item.args?.frame === command.result?.frameId);
      const eventMs = event ? Number(BigInt(Math.round(event.ts * 1000)) - store.originNs) / 1e6 : null;
      return { commandId: command.id, eventMs, sentMs: command.sentMs, ackMs: command.ackMs, aligned: eventMs !== null && eventMs >= command.sentMs && eventMs <= command.ackMs, pid: event?.pid ?? null, tid: event?.tid ?? null, frameId: command.result?.frameId, loaderId: command.result?.loaderId };
    });
    result.clockAnchors = anchors;
    const anchor = anchors.length === 1 && anchors[0].aligned ? anchors[0] : null;
    if (!anchor) { result.gaps.push('Cannot validate shared monotonic clock and one main navigation using matching command/ack loader and frame IDs'); continue; }
    const identities = store.discoveries.filter(item => item.pid === anchor.pid && item.tid === anchor.tid && item.firstSeenMs <= window.endMs);
    const discovery = identities.length === 1 ? identities[0] : null;
    if (identities.length > 1) result.gaps.push('Renderer PID has more than one start identity; correlation is ambiguous');
    const samples = store.samples.filter(item => item.kind === 'renderer' && item.pid === anchor.pid && item.tid === anchor.tid && item.identityMatches && item.startTicks === discovery?.startTicks);
    result.renderer = { pid: anchor.pid, tid: anchor.tid, identity: discovery ?? null, firstSampleMs: samples[0]?.readStartMs ?? null, sampleCount: samples.length, maximumReadMs: samples.reduce((max, item) => Math.max(max, item.readElapsedMs), 0), maximumLagMs: samples.reduce((max, item) => Math.max(max, item.lagMs), 0) };
    if (!discovery || !samples.length) result.gaps.push('No matching renderer samples; absence is not zero scheduling delay');
    if (!samples.some(sample => sample.readStartMs <= window.endMs && sample.readEndMs >= window.startMs && sample.schedstat.status === 'available')) result.gaps.push('No available schedstat samples during this trace');
    result.initialCoverageGapMs = samples.length ? Math.max(0, samples[0].readStartMs - anchor.eventMs) : null;
    const tasks = events.filter(event => event.name === 'RunTask' && event.ph === 'X' && event.pid === anchor.pid && event.tid === anchor.tid && numeric(event.dur) !== null && event.dur >= 50000);
    result.longTasks = tasks.map(task => {
      const startMs = Number(BigInt(Math.round(task.ts * 1000)) - store.originNs) / 1e6;
      const endMs = startMs + task.dur / 1000;
      const before = samples.filter(sample => sample.readEndMs <= startMs && sample.schedstat.status === 'available').at(-1);
      const after = samples.find(sample => sample.readStartMs >= endMs && sample.schedstat.status === 'available');
      const sampledDuring = samples.filter(sample => sample.readStartMs <= endMs && sample.readEndMs >= startMs);
      return {
        startMs, endMs, wallMs: task.dur / 1000, traceCpuMs: numeric(task.tdur) === null ? null : task.tdur / 1000,
        coverage: before && after ? 'BRACKETED_WITH_SAMPLING_UNCERTAINTY' : 'UNCOVERED',
        bracket: before && after ? {
          startMs: before.readStartMs, endMs: after.readEndMs,
          beforeUncertaintyMs: startMs - before.readStartMs, afterUncertaintyMs: after.readEndMs - endMs,
          runtimeNs: boundedDifference(after.schedstat.value.runtimeNs, before.schedstat.value.runtimeNs),
          runqueueWaitNs: boundedDifference(after.schedstat.value.runqueueWaitNs, before.schedstat.value.runqueueWaitNs),
          timeslices: boundedDifference(after.schedstat.value.timeslices, before.schedstat.value.timeslices)
        } : null,
        sampledStates: [...new Set(sampledDuring.map(sample => sample.stat.value?.state).filter(Boolean))],
        sampledWchan: [...new Set(sampledDuring.map(sample => sample.wchan.value).filter(Boolean))]
      };
    });
    if (result.longTasks.some(task => task.coverage === 'UNCOVERED')) result.gaps.push('At least one long task lacks matching schedstat samples on both sides');
    result.cpuCommands = store.commands.filter(command => command.method === 'Emulation.setCPUThrottlingRate' && command.sentMs <= window.endMs).map(command => ({ ...command }));
    result.cpuStateInterpretation = 'Only recorded outgoing commands with successful acknowledgments establish an observed setting on their target session. No command is not proof of an initial rate of 1. Session identity, timing and trace coverage must be checked before assigning cause.';
    result.status = result.gaps.length ? 'INCOMPLETE' : 'OBSERVED';
  }
  return results;
}

async function selfTest() {
  const stat = '123 (name with ) spaces) R 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 98765';
  assert.deepEqual(parseStat(stat), { pid: 123, state: 'R', ppid: 4, minorFaults: '10', majorFaults: '12', userTicks: '14', systemTicks: '15', startTicks: '98765' });
  assert.deepEqual(parseSchedstat('12 34 56\n'), { runtimeNs: '12', runqueueWaitNs: '34', timeslices: '56' });
  assert.throws(() => parseSchedstat(''), /Malformed/);
  assert.deepEqual(parseSwitches('voluntary_ctxt_switches:\t4\nnonvoluntary_ctxt_switches:\t9\n'), { voluntary: '4', nonvoluntary: '9' });
  assert.deepEqual(parseSwitches(''), { voluntary: null, nonvoluntary: null });
  assert.deepEqual(parsed({ status: 'unavailable', code: 'EACCES' }, parseSchedstat), { status: 'unavailable', code: 'EACCES' });
  assert.deepEqual(commandMetadata('Page.navigate', { url: 'http://127.0.0.1:99/?secret=never#private' }), { url: { kind: 'local', origin: 'http://127.0.0.1:99', path: '/' } });
  assert.deepEqual(commandMetadata('Page.navigate', { url: 'https://private.example/person?secret=never' }), { url: { kind: 'redacted' } });
  assert.deepEqual(commandMetadata('Tracing.start', { categories: 'secret' }), {});
  assert.deepEqual(ackMetadata('Emulation.setCPUThrottlingRate', { secret: 'never' }), {});
  const context = {}, args = [{}, 'Emulation.setCPUThrottlingRate', { rate: 4 }, 'session', { timeout: 1 }];
  let seenThis, seenArgs, ack;
  const promise = Promise.resolve({ secret: 'not logged' });
  const original = function (...received) { seenThis = this; seenArgs = received; return promise; };
  const wrapped = observeSend(original, () => 1, (id, status) => { ack = { id, status }; }, () => assert.fail('Unexpected observer fault'));
  assert.equal(Reflect.apply(wrapped, context, args), promise);
  assert.equal(seenThis, context);
  args.forEach((value, index) => assert.equal(seenArgs[index], value));
  await promise; assert.deepEqual(ack, { id: 1, status: 'ack' });
  const sameError = new Error('same failure');
  assert.throws(() => observeSend(() => { throw sameError; }, () => 2, () => {}, () => {})(), error => error === sameError);
  const rejection = Promise.reject(sameError);
  const rejectedResult = observeSend(() => rejection, () => 3, () => { throw new Error('observer'); }, () => {})();
  assert.equal(rejectedResult, rejection);
  await assert.rejects(rejectedResult, error => error === sameError);
  assert.equal(observeSend(() => 42, () => { throw new Error('observer'); }, () => {}, () => {})(), 42);
  assert.equal(boundedDifference('2', '3'), null);
  assert.equal(boundedDifference('9007199254741000', '9007199254740999'), 1);
  const store = makeStore(); store.work = [{ startMs: 0, durationMs: 6, label: 'fixture' }];
  assert.equal(overlappingWork(store, 0, 1000).withinCeilings, false);
  console.log('First-load diagnostic fixtures passed: promise identity, forwarding, exceptions, redaction, proc units/missing values and per-window overhead. No browser launched.');
}

async function main() {
  const arg = name => { const index = process.argv.indexOf(name); return index < 0 ? null : process.argv[index + 1]; };
  assert.ok(arg('--site-root') && arg('--output'), '--site-root and --output are required');
  const siteRoot = await fs.realpath(path.resolve(arg('--site-root')));
  const output = path.resolve(arg('--output'));
  const qualityRoot = path.join(output, 'quality');
  const store = makeStore();
  const manifest = {
    purpose: 'A separate, single diagnostic experiment. All original scores and failed observations remain. These instrumented scores cannot replace or waive a release gate.',
    revision: PINNED_REVISION, workflowRevision: process.env.GITHUB_SHA ?? null,
    node: process.version, expectedTools: EXPECTED_VERSIONS, supportedCoreModules: SUPPORTED_CORE_MODULES, expectedBrowser: EXPECTED_BROWSER,
    plannedLighthouseRuns: 7, plannedAxeRuns: 10, executionOrder: ORDER,
    sampleIntervalMs: SAMPLE_MS, discoveryIntervalMs: DISCOVERY_MS,
    hardTimeoutSeconds: 780, terminationGraceSeconds: 10, workflowTimeoutMinutes: 15,
    overheadCeilings: { perTraceMeasuredSynchronousWorkRatio: 0.01, maximumCallbackMilliseconds: 5 },
    clock: { type: 'process.hrtime.bigint; monotonic nanoseconds', originNs: store.originNs.toString(), recordedFields: 'Milliseconds relative to originNs; raw trace timestamps remain microseconds. Matching Page.navigate command/ack frame and loader IDs must bracket navigationStart on this clock before correlating samples.' },
    caveats: [
      'Observer work, proc I/O and module preloading can perturb timing. Timed JavaScript sections do not capture every libuv/kernel bookkeeping cost; process CPU is context, not observer CPU.',
      'The retained earlier artifacts did not record nested puppeteer-core versions. Lighthouse 12.8.2 allows ^24.17.1. Only the inspected Connection versions are supported here; a different resolution stops before launch, without installing an override or claiming historical transitive parity.',
      'A 100 ms discovery interval can miss renderer startup; firstSeen/startTicks and uncovered intervals are retained. A 20 ms sampler cannot assign a sub-sample wait to one cause.',
      'schedstat runtime/runqueue counters are cumulative nanoseconds; its third field is timeslices. Context switches are separate status fields.',
      'Zero runqueue accounting is uninterpretable when schedstats is disabled or unavailable. Missing files and PID reuse are explicit gaps.',
      'A sleeping thread, wchan symbol or off-CPU span alone does not establish a GPU, IPC or browser dependency.',
      'No extra CDP command is sent, and no CPU state, navigation, cache or original measurement order is changed.'
    ],
    startedAt: new Date().toISOString(), status: 'STARTING'
  };
  await fs.mkdir(output, { recursive: true });
  await fs.writeFile(path.join(output, 'protocol.json'), JSON.stringify(manifest, null, 2) + '\n');
  let stopSampler, restoreObservers, finished = false, saving, quality = null, originalHarnessExitCode = null;
  const initialCpu = process.cpuUsage();
  async function finish(reason) {
    if (saving) return saving;
    saving = (async () => {
      finished = true;
      if (stopSampler) await stopSampler();
      if (restoreObservers) restoreObservers();
      try { quality = JSON.parse(await fs.readFile(path.join(qualityRoot, 'quality-report.json'), 'utf8')); }
      catch { store.gap('missing-original-quality-report'); }
      const traceAnalysis = await analyzeTraces(qualityRoot, quality, store);
      const problems = [];
      if (reason !== 'completed') problems.push(reason);
      if (store.truncated || store.observerErrors) problems.push('Observer fault or record cap');
      const materialGaps = new Set(['unknown-command-shape', 'observer-replaced', 'sampler-exception', 'descendant-limit', 'overlapping-trace-windows', 'wrapper-exception', 'unsupported-core-version', 'unsupported-core-source', 'unknown-throttle-setting', 'unrecorded-rule-throttle', 'throttle-command-unconfirmed']);
      if (store.gaps.some(gap => materialGaps.has(gap.kind))) problems.push('Material observer, scheduling discovery or throttle interpretation gap');
      if (quality?.gitRevision !== PINNED_REVISION) problems.push('Original harness source identity mismatch');
      if (quality?.lighthouseRuns?.length !== 7 || quality?.axeRuns?.length !== 10
          || quality?.lighthouseRuns?.some(run => run.status !== 'MEASURED') || quality?.axeRuns?.some(run => run.status !== 'MEASURED')) problems.push('Incomplete original measurement count');
      if (JSON.stringify(quality?.runnerContext?.executionOrder) !== JSON.stringify(ORDER)) problems.push('Original order mismatch');
      if (quality?.browser !== EXPECTED_BROWSER) problems.push('Browser version differs from retained comparison');
      if (store.windows.length !== 7 || traceAnalysis.some(result => result.status !== 'OBSERVED')) problems.push('Trace, timing, sampling or overhead evidence incomplete');
      if (manifest.sampler?.schedstatsEnabled?.status !== 'available' || manifest.sampler.schedstatsEnabled.text.trim() !== '1') problems.push('Kernel runqueue accounting is disabled or unavailable; zero waits are uninterpretable');
      if (store.modules.some(module => !store.counts[module.id]?.['Browser.getVersion'] && !store.counts[module.id]?.['Target.createTarget'])) problems.push('A resolved Connection module has no startup coverage evidence');
      if (!store.modules.some(module => module.owners.includes('puppeteer')) || !store.modules.some(module => module.owners.includes('lighthouse'))) problems.push('Missing controller module coverage');
      for (const [name, version] of Object.entries(EXPECTED_VERSIONS)) if (quality?.toolVersions?.[name] !== version) problems.push(name + ' version mismatch');
      try {
        execFileSync('git', ['diff', '--exit-code', 'HEAD', '--'], { cwd: siteRoot, stdio: 'pipe' });
        for (const [name, source] of Object.entries(quality?.servedSources || {})) {
          const bytes = execFileSync('git', ['show', PINNED_REVISION + ':' + name], { cwd: siteRoot, stdio: 'pipe', maxBuffer: 16 * 1024 * 1024 });
          if (sha(bytes) !== source.sha256) problems.push('Served source differs from pinned Git object: ' + name);
        }
      } catch { problems.push('Unable to verify pinned source integrity'); }
      manifest.status = problems.length ? 'INCOMPLETE_DIAGNOSTIC' : 'OBSERVATIONS_RETAINED';
      manifest.finishedAt = new Date().toISOString();
      manifest.originalHarnessExitCode = originalHarnessExitCode;
      manifest.originalQualityStatus = quality?.status ?? 'UNKNOWN';
      manifest.problems = problems;
      manifest.processCpuUsageMicroseconds = process.cpuUsage(initialCpu);
      manifest.modules = store.modules; manifest.methodCounts = store.counts;
      manifest.gaps = store.gaps; manifest.observerErrors = store.observerErrors; manifest.truncated = store.truncated;
      manifest.totalRecords = store.totalRecords; manifest.traceAnalysis = traceAnalysis;
      await Promise.all([
        fs.writeFile(path.join(output, 'observation.json'), JSON.stringify(manifest, null, 2) + '\n'),
        ...['commands', 'samples', 'discoveries', 'work'].map(key => fs.writeFile(path.join(output, key + '.ndjson'), store[key].map(record => JSON.stringify(record)).join('\n') + '\n'))
      ]);
      console.log(JSON.stringify({ diagnostic: manifest.status, originalHarnessStatus: manifest.originalQualityStatus, report: path.join(output, 'observation.json'), problems }, null, 2));
      if (problems.length && !process.exitCode) process.exitCode = 2;
    })();
    return saving;
  }
  const terminate = () => {
    finish('Hard timeout or termination signal; planned observation incomplete').catch(() => {}).finally(() => process.exit(124));
  };
  process.once('SIGTERM', terminate);
  try {
    manifest.phase = 'verify-pinned-source';
    assert.equal(execFileSync('git', ['rev-parse', 'HEAD'], { cwd: siteRoot, encoding: 'utf8' }).trim(), PINNED_REVISION, 'Application checkout is not pinned');
    execFileSync('git', ['diff', '--exit-code', 'HEAD', '--'], { cwd: siteRoot, stdio: 'pipe' });
    const require = createRequire(path.join(siteRoot, 'package.json'));
    for (const [name, version] of Object.entries(EXPECTED_VERSIONS)) {
      manifest.phase = 'verify-tool-' + name;
      assert.equal(JSON.parse(await fs.readFile(require.resolve(name + '/package.json'), 'utf8')).version, version, name + ' version differs');
    }
    manifest.phase = 'verify-node';
    assert.equal(process.version, 'v22.23.5', 'Use the retained run Node version');
    const harness = path.join(siteRoot, 'tools/test-navigation-quality.mjs');
    manifest.harnessSha256 = sha(await fs.readFile(harness));
    assert.equal(manifest.harnessSha256, sha(execFileSync('git', ['show', PINNED_REVISION + ':tools/test-navigation-quality.mjs'], { cwd: siteRoot })));
    manifest.phase = 'install-observers';
    restoreObservers = await installObservers(siteRoot, store);
    manifest.phase = 'start-sampler';
    const sampler = await startSampler(store);
    stopSampler = () => sampler.stop(); manifest.sampler = sampler.configuration;
    manifest.status = 'OBSERVING';
    await fs.writeFile(path.join(output, 'protocol.json'), JSON.stringify(manifest, null, 2) + '\n');
    const originalArgv = process.argv;
    process.argv = [process.execPath, harness, '--output', qualityRoot];
    manifest.phase = 'original-harness';
    try { await import(pathToFileURL(harness).href); originalHarnessExitCode = process.exitCode ?? 0; }
    finally { process.argv = originalArgv; }
  } catch (error) {
    // Do not retain arbitrary exception messages, which could contain protocol
    // payloads or credentials. Setup failures remain a failed experiment.
    store.gap('wrapper-exception', { phase: manifest.phase, name: ['AssertionError', 'Error', 'TypeError', 'SyntaxError'].includes(error?.name) ? error.name : 'UNKNOWN' });
    if (!process.exitCode) process.exitCode = 2;
  } finally {
    if (!finished) await finish('completed');
    process.removeListener('SIGTERM', terminate);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--self-test')) await selfTest();
  else await main();
}
