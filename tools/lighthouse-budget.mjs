// Performance and quality budget. Serves this folder locally, runs Lighthouse (mobile, simulated slow 4G) on key pages and fails
// if a score drops below its floor. Run: node tools/lighthouse-budget.mjs   (needs Chrome; uses npx lighthouse@12 unless LIGHTHOUSE_BIN points at an installed lighthouse)
// Floors sit a few points under what the pages score today, so only a real regression fails; raise them as the site improves.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const run = promisify(execFile); // async on purpose: a blocking spawn would freeze the server this process is running
const PAGES = [
  ['/', { performance: 90, accessibility: 100, 'best-practices': 90, seo: 100 }],
  ['/shop.html', { performance: 90, accessibility: 98, 'best-practices': 90, seo: 100 }],
  ['/events.html', { performance: 90, accessibility: 98, 'best-practices': 90, seo: 100 }],
  ['/things-to-do/ghost-tours.html', { performance: 90, accessibility: 95, 'best-practices': 90, seo: 100 }],
  ['/where-to-stay.html', { performance: 90, accessibility: 95, 'best-practices': 90, seo: 100 }],
  ['/wilmington-nc-faq.html', { performance: 90, accessibility: 95, 'best-practices': 90, seo: 100 }],
  ['/wilmington-weather.html', { performance: 90, accessibility: 95, 'best-practices': 90, seo: 100 }],
  ['/planner.html', { performance: 90, accessibility: 95, 'best-practices': 90, seo: 100 }],
  // A shop product page (where purchases start) and the gift pages: each scored 75 to 93 before their layout fixes.
  ['/shop/products/banks-channel-sunset-sail-crewneck.html', { performance: 90, accessibility: 98, 'best-practices': 90, seo: 100 }],
  ['/holiday-gift-guide.html', { performance: 90, accessibility: 98, 'best-practices': 90, seo: 100 }],
  ['/prints.html', { performance: 90, accessibility: 98, 'best-practices': 90, seo: 100 }],
  ['/gift-finder.html', { performance: 90, accessibility: 98, 'best-practices': 90, seo: 100 }],
];
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.avif': 'image/avif', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain' };
const csp = (fs.readFileSync('_headers', 'utf8').match(/Content-Security-Policy: (.*)/) || [])[1];
const server = http.createServer((q, r) => {
  let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html';
  const f = path.join(process.cwd(), u);
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end('not found'); }
  let b = fs.readFileSync(f); const t = MIME[path.extname(f)] || 'application/octet-stream';
  const h = { 'Content-Type': t, 'Content-Security-Policy': csp };
  if (/html|css|javascript|json|svg/.test(t)) { b = zlib.gzipSync(b); h['Content-Encoding'] = 'gzip'; }
  r.writeHead(200, h); r.end(b);
}).listen(0);
await new Promise((ok) => server.once('listening', ok));
const port = server.address().port, fails = [];
// A single Lighthouse run on a shared CI runner swings 15+ performance points (observed 79 to 98 on the same homepage commit).
// Google recommends the median of several runs, so a page under its performance floor is re-run up to RERUNS more times
// and judged on the median. Pages that pass on the first run cost nothing extra.
const RERUNS = 2;
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
for (const [p, floors] of PAGES) {
  const out = `/tmp/lh-budget-${p.replace(/\W+/g, '_')}.json`;
  const [bin, ...pre] = process.env.LIGHTHOUSE_BIN ? [process.env.LIGHTHOUSE_BIN] : ['npx', '--yes', 'lighthouse@12'];
  const once = async () => { await run(bin, [...pre, `http://localhost:${port}${p}`, '--only-categories=performance,accessibility,best-practices,seo', '--form-factor=mobile', '--output=json', `--output-path=${out}`, '--chrome-flags=--headless=new --no-sandbox --disable-gpu', '--quiet'], { timeout: 150000 });
  return JSON.parse(fs.readFileSync(out, 'utf8')); };
  let j = await once();
  const got = Object.fromEntries(Object.entries(j.categories).map(([k, v]) => [k, Math.round(v.score * 100)]));
  if (got.performance < floors.performance) {
    const perfRuns = [got.performance];
    for (let i = 0; i < RERUNS; i++) { const r = await once(); perfRuns.push(Math.round(r.categories.performance.score * 100)); if (Math.round(r.categories.performance.score * 100) >= got.performance) j = r; }
    console.log(p.padEnd(36), 'performance runs', JSON.stringify(perfRuns), 'median', median(perfRuns));
    got.performance = median(perfRuns);
  }
  console.log(p.padEnd(36), JSON.stringify(got), 'LCP', j.audits['largest-contentful-paint'].displayValue, 'TBT', j.audits['total-blocking-time'].displayValue, 'CLS', j.audits['cumulative-layout-shift'].displayValue);
  if (p.includes('weather')) console.log('TEMPCLS', JSON.stringify((j.audits['layout-shifts']?.details?.items||[]).map((it)=>[it.score, it.node?.selector, it.node?.snippet?.slice(0,120), (it.subItems?.items||[]).map((c)=>c.cause||c.extra?.value||'')])));
  if (got.performance < floors.performance) {
    const lcpDetails = j.audits['largest-contentful-paint-element']?.details?.items ?? [];
    const lcpNode = lcpDetails[0]?.items?.[0]?.node;
    const candidate = lcpNode?.selector;
    const image = lcpNode?.snippet?.match(/\bsrc="([^"]+)"/)?.[1];
    const lcpPhases = lcpDetails[1]?.items?.map(({ phase, timing }) => [phase, Math.round(timing)]);
    const slowTasks = j.audits['long-tasks']?.details?.items?.slice(0, 3).map(({ url, duration }) => [url, Math.round(duration)]);
    console.log('Performance details', JSON.stringify({ candidate, image, lcpPhases, slowTasks }));
  }
  if (got.accessibility < floors.accessibility) {
    const ids = (j.categories.accessibility.auditRefs || []).map((r) => r.id);
    const failed = ids.filter((id) => j.audits[id] && j.audits[id].score === 0).map((id) => [id, (j.audits[id].details?.items || []).slice(0, 3).map((it) => it.node?.selector || '')]);
    console.log('Accessibility details', JSON.stringify(failed));
  }
  for (const [k, min] of Object.entries(floors)) if (got[k] < min) fails.push(`${p}: ${k} ${got[k]} is under the floor of ${min}`);
}
server.close();
if (fails.length) { console.error('\n' + fails.join('\n')); process.exit(1); }
console.log('budget ok');
