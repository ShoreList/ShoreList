import http from 'node:http';
import fs from 'node:fs';
import { resolve, extname } from 'node:path';
import { gzipSync } from 'node:zlib';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const run = promisify(execFile);
const root = process.cwd();
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.avif': 'image/avif', '.webp': 'image/webp', '.js': 'text/javascript; charset=utf-8' };
const paths = new Set(['/shore-intelligence.html', '/shore-intelligence.css', '/favicon.ico', '/shore-intelligence-daylight.js', '/shore-intelligence-campaign.js', '/img/shop/shorelist-photo-shore-800-86efc71a.avif', '/img/shop/shorelist-photo-shore-1133-526435c5.avif', '/img/shop/shorelist-photo-shore-800-a04ec452.webp', '/img/shop/shorelist-photo-shore-1133-47c0b555.webp', '/fonts/dm-sans-400-latin.woff2', '/fonts/dm-sans-500-latin.woff2', '/fonts/libre-caslon-display-400-latin.woff2']);
const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  if (!paths.has(pathname)) { res.writeHead(404); res.end(); return; }
  const type = types[extname(pathname)];
  const file = fs.readFileSync(resolve(root, '.' + pathname));
  if (type.startsWith('text/')) { res.writeHead(200, { 'Content-Type': type, 'Content-Encoding': 'gzip' }); res.end(gzipSync(file)); }
  else { res.writeHead(200, { 'Content-Type': type }); res.end(file); }
}).listen(0);
try {
  await new Promise(resolve => server.once('listening', resolve));
  const url = 'http://localhost:' + server.address().port + '/shore-intelligence.html';
  const [bin, ...prefix] = process.env.LIGHTHOUSE_BIN ? [process.env.LIGHTHOUSE_BIN] : ['npx', '--yes', 'lighthouse@12'];
  const dir = process.env.SHORE_INTELLIGENCE_ARTIFACTS || '/tmp/shore-intelligence-quality';
  fs.mkdirSync(dir, {recursive:true});
  const samples = [];
  for (let i=1; i<=3; i++) {
    const path = resolve(dir, 'mobile-'+i+'.json');
    await run(bin, [...prefix, url, '--only-categories=performance,accessibility,best-practices,seo', '--form-factor=mobile', '--output=json', '--output-path='+path, '--chrome-flags=--headless=new --no-sandbox --disable-gpu', '--quiet'], {timeout:110000});
    const report = JSON.parse(fs.readFileSync(path, 'utf8'));
    const scores = Object.fromEntries(Object.entries(report.categories).map(([k,v])=>[k,Math.round(v.score*100)]));
    const lcp = report.audits['largest-contentful-paint'].numericValue;
    const tbt = report.audits['total-blocking-time'].numericValue;
    const cls = report.audits['cumulative-layout-shift'].numericValue;
    samples.push({ ...scores, lcp, tbt, cls });
    console.log('mobile run', i, JSON.stringify(samples.at(-1)));
  }
  const median = samples.map(s=>s.performance).sort((a,b)=>a-b)[1];
  console.log('mobile performance median', median);
  if (median<90 || samples.some(s=>s.accessibility<96 || s['best-practices']<90 || s.seo<90 || s.cls>.1)) process.exitCode=1;
}
finally { server.close(); }
