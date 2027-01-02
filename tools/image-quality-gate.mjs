// Sitewide image quality gate for SC-91.
// Fails when a paid guide cover is under 1440px, a cover tag has no 1440 candidate,
// shop cards stop before 1600/2048, category tiles lack a 1920 retina source,
// or a riverfront night photo is under 1200px.
// Hero media also fails when mean luminance, contrast, saturation, or Laplacian sharpness is too low.
// Run: node tools/image-quality-gate.mjs
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root = process.cwd();
const fails = [];
const fail = (msg) => fails.push(msg);

function webpSize(file) {
  const b = fs.readFileSync(file);
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WEBP') return null;
  const chunk = b.toString('ascii', 12, 16);
  if (chunk === 'VP8X') return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
  if (chunk === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
  if (chunk === 'VP8L') {
    const bits = b.readUInt32LE(21);
    return { w: (bits & 0x3fff) + 1, h: ((bits >> 14) & 0x3fff) + 1 };
  }
  return null;
}

const covers = [
  'beach-day-field-guide',
  'wilmington-in-three-days',
  'wilmington-with-kids',
  'winter-in-wilmington',
  'free-and-low-cost-wilmington',
  'day-trips-from-wilmington',
  'on-the-water-wilmington',
  'rainy-day-wilmington',
  'wilmington-on-screen',
  'dog-friendly-wilmington',
  'wilmington-holidays-2026-december-cover',
];

for (const slug of covers) {
  const file = path.join(root, 'img/guides', slug + '.webp');
  if (!fs.existsSync(file)) { fail('missing cover ' + slug); continue; }
  const size = webpSize(file);
  if (!size || size.w < 1440) fail(slug + ' cover is ' + (size ? size.w : '?') + 'px wide, need 1440');
  const small = path.join(root, 'img/guides', slug + '-720.webp');
  if (!fs.existsSync(small)) fail('missing 720 candidate for ' + slug);
}

const guides = fs.readFileSync(path.join(root, 'guides.html'), 'utf8');
for (const slug of covers) {
  const needle = 'src="/img/guides/' + slug + '.webp"';
  const at = guides.indexOf(needle);
  if (at < 0) { fail('guides.html missing cover ' + slug); continue; }
  const tag = guides.slice(at, guides.indexOf('>', at));
  if (!tag.includes(slug + '.webp 1440w')) fail('guides.html cover ' + slug + ' has no 1440 srcset candidate');
}

const shop = fs.readFileSync(path.join(root, 'shop.html'), 'utf8');
if (!shop.includes("sized(u,1600)+' 1600w, '+sized(u,2048)+' 2048w'")) {
  fail('shop.html card srcset does not offer 1600 and 2048');
}
if (!shop.includes('shorelist-cat-ghost-tours_1920x.webp) 3x')) {
  fail('shop.html category tiles lack a 1920 retina source');
}

const luxe = fs.readFileSync(path.join(root, 'luxe.css'), 'utf8');
if (!luxe.includes('shorelist-cat-ghost-tours_1920x.webp) 3x')) {
  fail('luxe.css category tiles lack a 1920 retina source');
}
if (!/max-height:64px/.test(luxe)) fail('luxe.css does not cap the mobile header at 64px');

const dog = fs.readFileSync(path.join(root, 'dog-friendly-wilmington.html'), 'utf8');
if (!dog.includes('/img/hero/rj-beach/dune-path-1600.webp')) fail('dog guide phone hero is not the sharp dune-path photo');
if (/dog-hero-poster|dog-hero-1080x1920|Phone view:|NCSU16|lifeguard-tall/.test(dog)) fail('dog guide still uses a soft hero, the dawn loop, or a stray photo credit');
if (!dog.includes('Photo: RJ Brideau / ShoreList')) fail('dog guide is missing the photo credit');
if (!/\.hero::after\{[^}]*rgba\(14,31,51,0\) 60%/.test(dog)) {
  fail('dog guide hero overlay must leave the top 60% of the photo at full brightness');
}

const HERO_MIN_LUMINANCE = 0.28;
const HERO_MIN_CONTRAST = 4.8;
const HERO_MIN_SATURATION = 0.14;
const HERO_MIN_SHARPNESS = 1800;
const heroMedia = [
  ['dog phone hero', 'img/hero/rj-beach/dune-path-1600.webp', true],
  ['dog desktop hero', 'img/hero/rj-beach/dune-path-desktop-1600.webp', true],
  ['home phone hero', 'img/hero/rj-beach/dune-path-1170.webp', true],
  ['home desktop hero', 'img/hero/rj-beach/dune-path-desktop-1600.webp', true],
  ['shop phone hero', 'img/hero/rj-beach/dune-path-1600.webp', true],
  ['shop desktop hero', 'img/hero/rj-beach/dune-path-desktop-1600.webp', true],
];

function metricsFromRgb(pixels) {
  const lin = (c) => {
    c /= 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const ys = [];
  const sats = [];
  for (let i = 0; i < pixels.length; i += 3) {
    const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
    ys.push(0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b));
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    sats.push(mx === 0 ? 0 : (mx - mn) / mx);
  }
  ys.sort((a, b) => a - b);
  const p10 = ys[Math.floor(ys.length * 0.10)];
  const p90 = ys[Math.floor(ys.length * 0.90)];
  return {
    mean: ys.reduce((a, b) => a + b, 0) / ys.length,
    contrast: (p90 + 0.05) / (p10 + 0.05),
    sat: sats.reduce((a, b) => a + b, 0) / sats.length,
    sharp: 0,
  };
}

async function heroMetrics(file) {
  const py = `
from PIL import Image, ImageFilter, ImageStat
import json, sys
im = Image.open(sys.argv[1]).convert('RGB')
px = list(im.getdata())
step = max(1, len(px)//30000)
def lin(c):
    c = c/255.0
    return c/12.92 if c <= 0.04045 else ((c+0.055)/1.055)**2.4
ys=[]; sats=[]
for r,g,b in px[::step]:
    ys.append(0.2126*lin(r)+0.7152*lin(g)+0.0722*lin(b))
    mx=max(r,g,b); mn=min(r,g,b)
    sats.append(0 if mx==0 else (mx-mn)/mx)
ys.sort()
p10=ys[int(len(ys)*0.10)]; p90=ys[int(len(ys)*0.90)]
gray = im.convert('L')
w,h = gray.size
scale = 800 / max(w,h)
if scale < 1:
    gray = gray.resize((max(1, round(w*scale)), max(1, round(h*scale))), Image.Resampling.LANCZOS)
lap = gray.filter(ImageFilter.Kernel((3,3), [0,1,0,1,-4,1,0,1,0], scale=1, offset=128))
print(json.dumps({
  'mean': sum(ys)/len(ys),
  'contrast': (p90+0.05)/(p10+0.05),
  'sat': sum(sats)/len(sats),
  'sharp': ImageStat.Stat(lap).var[0]
}))
`;
  const run = spawnSync('python3', ['-c', py, file], { encoding: 'utf8' });
  if (run.status === 0) return JSON.parse(run.stdout);

  const puppeteer = (await import(process.env.CHROME_PATH ? 'puppeteer-core' : 'puppeteer')).default;
  const launch = { headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] };
  if (process.env.CHROME_PATH) launch.executablePath = process.env.CHROME_PATH;
  const browser = await puppeteer.launch(launch);
  try {
    const page = await browser.newPage();
    const href = 'file://' + file;
    await page.goto(href);
    const measured = await page.evaluate(async () => {
      const img = document.querySelector('img') || document.body;
      const image = img.tagName === 'IMG' ? img : await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = location.href;
      });
      const srcW = image.naturalWidth || image.width;
      const srcH = image.naturalHeight || image.height;
      const canvas = document.createElement('canvas');
      const w = Math.min(srcW, 480);
      const h = Math.round(srcH * (w / srcW));
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image, 0, 0, w, h);
      const pixels = Array.from(ctx.getImageData(0, 0, w, h).data).filter((_, i) => i % 4 !== 3);
      const scale = 800 / Math.max(srcW, srcH);
      const sw = Math.max(3, Math.round(srcW * Math.min(1, scale)));
      const sh = Math.max(3, Math.round(srcH * Math.min(1, scale)));
      const sharpCanvas = document.createElement('canvas');
      sharpCanvas.width = sw; sharpCanvas.height = sh;
      const sctx = sharpCanvas.getContext('2d');
      sctx.drawImage(image, 0, 0, sw, sh);
      const data = sctx.getImageData(0, 0, sw, sh).data;
      const gray = new Float64Array(sw * sh);
      for (let i = 0, p = 0; i < data.length; i += 4, p++) gray[p] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      let sum = 0, sumSq = 0, n = 0;
      for (let y = 1; y < sh - 1; y++) {
        for (let x = 1; x < sw - 1; x++) {
          const i = y * sw + x;
          const v = gray[i - sw] + gray[i + sw] + gray[i - 1] + gray[i + 1] - 4 * gray[i];
          sum += v; sumSq += v * v; n++;
        }
      }
      const mean = sum / n;
      return { pixels, sharp: (sumSq / n) - mean * mean };
    });
    return { ...metricsFromRgb(measured.pixels), sharp: measured.sharp };
  } finally {
    await browser.close();
  }
}

for (const [label, rel, needSharp] of heroMedia) {
  const file = path.join(root, rel);
  if (!fs.existsSync(file)) { fail(label + ' file missing: ' + rel); continue; }
  let m;
  try { m = await heroMetrics(file); }
  catch (err) { fail(label + ' luminance check failed: ' + err.message); continue; }
  if (m.mean < HERO_MIN_LUMINANCE) fail(label + ' mean luminance ' + m.mean.toFixed(3) + ' is below ' + HERO_MIN_LUMINANCE);
  if (m.contrast < HERO_MIN_CONTRAST) fail(label + ' contrast ' + m.contrast.toFixed(2) + ' is below ' + HERO_MIN_CONTRAST);
  if (m.sat < HERO_MIN_SATURATION) fail(label + ' is hazy or gray: saturation ' + m.sat.toFixed(3) + ' is below ' + HERO_MIN_SATURATION);
  if (needSharp && (m.sharp || 0) < HERO_MIN_SHARPNESS) fail(label + ' Laplacian variance ' + Number(m.sharp || 0).toFixed(0) + ' is below ' + HERO_MIN_SHARPNESS);
}

{
  const heroFiles = new Set();
  const walk = (dir) => {
    for (const name of fs.readdirSync(dir)) {
      if (name === 'node_modules' || name === '.git' || name === 'docs' || name === 'tools' || name === 'mobile') continue;
      const p = path.join(dir, name);
      const st = fs.statSync(p);
      if (st.isDirectory()) walk(p);
      else if (name.endsWith('.html')) {
        const html = fs.readFileSync(p, 'utf8');
        const tags = [
          ...html.matchAll(/<link\b[^>]*rel="preload"[^>]*as="image"[^>]*>/g),
          ...html.matchAll(/<img\b[^>]*fetchpriority="high"[^>]*>/g),
        ];
        for (const tag of tags) {
          const raw = tag[0];
          for (const attr of raw.matchAll(/\b(?:href|src|imagesrcset|srcset)="([^"]+)"/g)) {
            for (const part of attr[1].split(',')) {
              const url = part.trim().split(/\s+/)[0];
              if (url.startsWith('/img/') && !url.startsWith('/img/prints/') && /\.(?:webp|avif|jpe?g|png)$/i.test(url)) heroFiles.add(url.slice(1));
            }
          }
        }
      }
    }
  };
  walk(root);
  for (const rel of [...heroFiles].sort()) {
    const file = path.join(root, rel);
    if (!fs.existsSync(file)) { fail('page hero file missing: ' + rel); continue; }
    let m;
    try { m = await heroMetrics(file); }
    catch (err) { fail(rel + ' page hero sharpness check failed: ' + err.message); continue; }
    if ((m.sharp || 0) < HERO_MIN_SHARPNESS) fail(rel + ' page hero Laplacian variance ' + Number(m.sharp || 0).toFixed(0) + ' is below ' + HERO_MIN_SHARPNESS);
  }
}

{
  const retired = path.join(root, 'img/hero/rj-beach/lifeguard-tall-1600.webp');
  if (!fs.existsSync(retired)) fail('retired lifeguard hero file missing');
  else {
    try {
      const m = await heroMetrics(retired);
      if ((m.sharp || 0) >= HERO_MIN_SHARPNESS) fail('sharpness floor ' + HERO_MIN_SHARPNESS + ' would not catch the retired soft lifeguard hero (' + Number(m.sharp || 0).toFixed(0) + ')');
    } catch (err) {
      fail('retired lifeguard sharpness check failed: ' + err.message);
    }
  }
}

async function renderedDogHeroLuminance() {
  const http = await import('node:http');
  const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.avif': 'image/avif', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
  const server = http.createServer((q, r) => {
    let u = decodeURIComponent((q.url || '/').split('?')[0]);
    if (u.endsWith('/')) u += 'index.html';
    const f = path.join(root, u);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end('not found'); }
    r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
    r.end(fs.readFileSync(f));
  }).listen(0);
  await new Promise((ok) => server.once('listening', ok));
  const puppeteer = (await import(process.env.CHROME_PATH ? 'puppeteer-core' : 'puppeteer')).default;
  const launch = { headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] };
  if (process.env.CHROME_PATH) launch.executablePath = process.env.CHROME_PATH;
  const browser = await puppeteer.launch(launch);
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
    await page.goto('http://127.0.0.1:' + server.address().port + '/dog-friendly-wilmington.html', { waitUntil: 'networkidle0' });
    const shot = await page.screenshot({ encoding: 'binary', clip: { x: 0, y: 64, width: 390, height: 420 } });
    return shot;
  } finally {
    await browser.close();
    server.close();
  }
}

try {
  const shot = await renderedDogHeroLuminance();
  const shotPath = path.join('/tmp', 'dog-hero-luminance.png');
  fs.writeFileSync(shotPath, shot);
  const py = `
from PIL import Image
import json, sys
im = Image.open(sys.argv[1]).convert('RGB')
px = list(im.getdata())
def lin(c):
    c = c/255.0
    return c/12.92 if c <= 0.04045 else ((c+0.055)/1.055)**2.4
ys=[]
for r,g,b in px[::4]:
    ys.append(0.2126*lin(r)+0.7152*lin(g)+0.0722*lin(b))
print(json.dumps({'mean': sum(ys)/len(ys)}))
`;
  const run = spawnSync('python3', ['-c', py, shotPath], { encoding: 'utf8' });
  let mean;
  if (run.status === 0) mean = JSON.parse(run.stdout).mean;
  else {
    const puppeteer = (await import(process.env.CHROME_PATH ? 'puppeteer-core' : 'puppeteer')).default;
    const launch = { headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] };
    if (process.env.CHROME_PATH) launch.executablePath = process.env.CHROME_PATH;
    const browser = await puppeteer.launch(launch);
    const shotServer = (await import('node:http')).createServer((q, r) => {
      r.writeHead(200, { 'Content-Type': 'image/png' });
      r.end(fs.readFileSync(shotPath));
    }).listen(0);
    await new Promise((ok) => shotServer.once('listening', ok));
    try {
      const page = await browser.newPage();
      await page.goto('http://127.0.0.1:' + shotServer.address().port + '/dog-hero-luminance.png');
      mean = await page.evaluate(async () => {
        const image = document.querySelector('img') || await new Promise((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = reject;
          el.src = location.href;
        });
        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, 0, 0);
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        const lin = (c) => {
          c /= 255;
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        };
        let sum = 0, n = 0;
        for (let i = 0; i < data.length; i += 16) {
          sum += 0.2126 * lin(data[i]) + 0.7152 * lin(data[i + 1]) + 0.0722 * lin(data[i + 2]);
          n++;
        }
        return sum / n;
      });
    } finally {
      await browser.close();
      shotServer.close();
    }
  }
  // The previous full-hero navy overlay measured about 0.16. A bright top crop stays above 0.24.
  if (mean < 0.24) fail('rendered dog phone hero top mean luminance ' + mean.toFixed(3) + ' is below 0.24');
} catch (err) {
  fail('rendered dog hero luminance check failed: ' + err.message);
}

const nightDir = path.join(root, 'img/riverfront-night');
const night = fs.readdirSync(nightDir).filter((n) => n.endsWith('-1200.webp'));
if (night.length < 5) fail('expected riverfront night photos at 1200px');
for (const name of night) {
  const size = webpSize(path.join(nightDir, name));
  if (!size || size.w < 1200) fail(name + ' is under 1200px');
}

const downtown = fs.readFileSync(path.join(root, 'downtown.html'), 'utf8');
const riverwalk = fs.readFileSync(path.join(root, 'guides/wilmington-riverwalk.html'), 'utf8');
const christmas = fs.readFileSync(path.join(root, 'wilmington-christmas-events-2026.html'), 'utf8');
for (const page of [['downtown.html', downtown], ['guides/wilmington-riverwalk.html', riverwalk]]) {
  if (/tree-night/.test(page[1])) fail(page[0] + ' uses a Christmas tree night frame');
  if (!page[1].includes('Photo: RJ Brideau / ShoreList')) fail(page[0] + ' is missing the RJ Brideau credit');
  const hero = page[1].match(/<(?:header|section)[^>]*class="[^"]*hero[^"]*"[\s\S]*?<\/(?:header|section)>/);
  if (hero && /riverfront-night/.test(hero[0])) fail(page[0] + ' uses a night photo as the hero');
}
if (!christmas.includes('federal-building-tree-night-1200.webp')) fail('Christmas page is missing the holiday tree photo');
if (!christmas.includes('Photo: RJ Brideau / ShoreList')) fail('Christmas page is missing the RJ Brideau credit');
if (/hero-photo[\s\S]{0,200}riverfront-night/.test(christmas)) fail('Christmas page uses a night photo as the hero');

const EVENT_MIN_WIDTH = 1280;
const eventDir = path.join(root, 'events');
const eventPages = fs.readdirSync(eventDir).filter((name) => name.endsWith('.html')).map((name) => path.join('events', name));
const eventHeroFiles = new Set();
for (const rel of eventPages) {
  const html = fs.readFileSync(path.join(root, rel), 'utf8');
  if (!html.includes('About this event')) continue;
  const jump = (html.match(/<div class="ev-jump">([\s\S]*?)<\/div>/) || [])[1] || '';
  if (/Christmas events|New Year/.test(jump)) fail(rel + ' still has a holiday jump chip');
  if (!html.includes('ev-hero-detail')) fail(rel + ' is missing the bright event detail hero');
  if (!html.includes('ev-hero-panel')) fail(rel + ' is missing the frosted hero text panel');
  const hero = (html.match(/<header class="ev-hero[\s\S]*?<\/header>/) || [])[0] || '';
  if (/ev-jump|hero-credit/.test(hero)) fail(rel + ' still keeps the chip row or photo credit inside the hero');
  if (!html.includes('ev-detail-nav')) fail(rel + ' is missing the chip row and photo credit below the hero');
  if (html.includes('This event has ended')) {
    if (!/<a class="ed-btn" href="\/events\/this-weekend">See what's on this weekend<\/a>/.test(html)) fail(rel + ' ended event is missing the weekend primary button');
    if (/Add to calendar|Tickets and event details|<a class="ed-btn ed-alt"/.test(html)) fail(rel + ' ended event still shows Add to calendar or the ticket button');
  }
  const lede = (html.match(/<p class="ed-lede">([\s\S]*?)<\/p>/) || [])[1] || '';
  if (!lede) fail(rel + ' is missing the About this event sentence');
  if (/\bDate:|\bSchedule:|Tickets and admission:/.test(lede)) fail(rel + ' About this event still reads like a data dump');
  const src = (html.match(/<img class="ev-hero-img"[^>]*\bsrc="([^"]+)"/) || [])[1] || '';
  if (!src) { fail(rel + ' is missing an event hero image'); continue; }
  if (/^https?:/.test(src)) fail(rel + ' event hero still uses a remote photo that has not been gated: ' + src);
  else eventHeroFiles.add(src.replace(/^\//, ''));
}
for (const rel of eventHeroFiles) {
  const file = path.join(root, rel);
  if (!fs.existsSync(file)) { fail('event hero file missing: ' + rel); continue; }
  let m;
  try { m = await heroMetrics(file); }
  catch (err) { fail(rel + ' event hero luminance check failed: ' + err.message); continue; }
  const size = rel.endsWith('.webp') ? webpSize(file) : null;
  const width = size ? size.w : 0;
  if (width && width < EVENT_MIN_WIDTH) fail(rel + ' event hero is ' + width + 'px wide, need ' + EVENT_MIN_WIDTH);
  if (m.mean < HERO_MIN_LUMINANCE) fail(rel + ' event hero mean luminance ' + m.mean.toFixed(3) + ' is below ' + HERO_MIN_LUMINANCE);
  if ((m.sharp || 0) < HERO_MIN_SHARPNESS) fail(rel + ' event hero Laplacian variance ' + Number(m.sharp || 0).toFixed(0) + ' is below ' + HERO_MIN_SHARPNESS);
}
{
  const css = fs.readFileSync(path.join(root, 'events.css'), 'utf8');
  if (!/\.ev-hero-detail::before\{[^}]*linear-gradient\(90deg/.test(css) || !/\.ev-hero-detail::before\{[^}]*linear-gradient\(0deg/.test(css)) {
    fail('event detail hero overlay must be a left and bottom gradient');
  }
  if (!/@media\(max-width:767px\)\{[\s\S]*?\.ev-hero-detail::before\{[^}]*linear-gradient\(0deg/.test(css)) {
    fail('event detail phone hero must keep a bottom gradient so the upper photo stays bright');
  }
  if (/\.ev-hero-detail::before\{[^}]*rgba\(14,31,51,\.93\)/.test(css)) fail('event detail hero still uses the heavy full-hero navy overlay');
  if (!/\.ev-hero-panel\{[^}]*backdrop-filter:blur/.test(css) || !/\.ev-hero-panel\{[^}]*rgba\(14,31,51,\.55\)/.test(css) || !/\.ev-hero-panel\{[^}]*width:fit-content/.test(css)) {
    fail('event detail hero text panel must be frosted Harbor Navy at about 0.55 alpha');
  }
}

async function renderedEventHeroLuminance() {
  const http = await import('node:http');
  const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.avif': 'image/avif', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
  const server = http.createServer((q, r) => {
    let u = decodeURIComponent((q.url || '/').split('?')[0]);
    if (u.endsWith('/')) u += 'index.html';
    const f = path.join(root, u);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end('not found'); }
    r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
    r.end(fs.readFileSync(f));
  }).listen(0);
  await new Promise((ok) => server.once('listening', ok));
  const puppeteer = (await import(process.env.CHROME_PATH ? 'puppeteer-core' : 'puppeteer')).default;
  const launch = { headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] };
  if (process.env.CHROME_PATH) launch.executablePath = process.env.CHROME_PATH;
  const browser = await puppeteer.launch(launch);
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
    await page.goto('http://127.0.0.1:' + server.address().port + '/events/47th-annual-north-carolina-jazz-festival-2027-02-04.html', { waitUntil: 'networkidle0' });
    const clip = await page.evaluate(() => {
      const hero = document.querySelector('.ev-hero-detail').getBoundingClientRect();
      const panel = document.querySelector('.ev-hero-panel').getBoundingClientRect();
      if (panel.height > hero.height * 0.72) throw new Error('event hero panel covers too much of the photo');
      if (panel.top < hero.top + 80) throw new Error('event hero photo is not visible above the panel');
      const x = Math.min(hero.right - 8, Math.max(panel.right + 4, hero.left + 8));
      const width = Math.max(24, hero.right - x - 4);
      return { x, y: hero.top + 8, width: Math.max(width, 48), height: Math.min(120, Math.max(48, panel.top - hero.top - 12)) };
    });
    return await page.screenshot({ encoding: 'binary', clip });
  } finally {
    await browser.close();
    server.close();
  }
}

try {
  const shot = await renderedEventHeroLuminance();
  const shotPath = path.join('/tmp', 'event-hero-luminance.png');
  fs.writeFileSync(shotPath, shot);
  const py = `
from PIL import Image
import json, sys
im = Image.open(sys.argv[1]).convert('RGB')
px = list(im.getdata())
def lin(c):
    c = c/255.0
    return c/12.92 if c <= 0.04045 else ((c+0.055)/1.055)**2.4
ys=[]
for r,g,b in px[::4]:
    ys.append(0.2126*lin(r)+0.7152*lin(g)+0.0722*lin(b))
print(json.dumps({'mean': sum(ys)/len(ys)}))
`;
  const run = spawnSync('python3', ['-c', py, shotPath], { encoding: 'utf8' });
  let mean;
  if (run.status === 0) mean = JSON.parse(run.stdout).mean;
  else {
    const puppeteer = (await import(process.env.CHROME_PATH ? 'puppeteer-core' : 'puppeteer')).default;
    const launch = { headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] };
    if (process.env.CHROME_PATH) launch.executablePath = process.env.CHROME_PATH;
    const browser = await puppeteer.launch(launch);
    try {
      const page = await browser.newPage();
      await page.goto('data:image/png;base64,' + fs.readFileSync(shotPath).toString('base64'));
      mean = await page.evaluate(async () => {
        const image = await new Promise((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = reject;
          el.src = location.href;
        });
        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, 0, 0);
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        const lin = (c) => {
          c /= 255;
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        };
        let sum = 0, n = 0;
        for (let i = 0; i < data.length; i += 16) {
          sum += 0.2126 * lin(data[i]) + 0.7152 * lin(data[i + 1]) + 0.0722 * lin(data[i + 2]);
          n++;
        }
        return sum / n;
      });
    } finally {
      await browser.close();
    }
  }
  // The previous full-hero navy overlay on the jazz page measured well below 0.22. The open upper-right crop stays brighter.
  if (mean < 0.22) fail('rendered jazz event hero upper-right mean luminance ' + mean.toFixed(3) + ' is below 0.22');
} catch (err) {
  fail('rendered event hero luminance check failed: ' + err.message);
}

async function eventHeroTextContrast() {
  const http = await import('node:http');
  const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.avif': 'image/avif', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
  const server = http.createServer((q, r) => {
    let u = decodeURIComponent((q.url || '/').split('?')[0]);
    if (u.endsWith('/')) u += 'index.html';
    const f = path.join(root, u);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end('not found'); }
    r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
    r.end(fs.readFileSync(f));
  }).listen(0);
  await new Promise((ok) => server.once('listening', ok));
  const puppeteer = (await import(process.env.CHROME_PATH ? 'puppeteer-core' : 'puppeteer')).default;
  const launch = { headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] };
  if (process.env.CHROME_PATH) launch.executablePath = process.env.CHROME_PATH;
  const browser = await puppeteer.launch(launch);
  const pages = [
    '/events/47th-annual-north-carolina-jazz-festival-2027-02-04.html',
    '/events/wrightsville-plunge-2027-01-01.html',
  ];
  const failsHere = [];
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
    for (const rel of pages) {
      await page.goto('http://127.0.0.1:' + server.address().port + rel, { waitUntil: 'networkidle0' });
      const samples = await page.evaluate(() => {
        const parse = (c) => {
          const m = String(c).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
          return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
        };
        const lin = (c) => {
          c /= 255;
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        };
        const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
        const ratio = (a, b) => {
          const L1 = lum(a), L2 = lum(b);
          const hi = Math.max(L1, L2), lo = Math.min(L1, L2);
          return (hi + 0.05) / (lo + 0.05);
        };
        const nodes = [...document.querySelectorAll('.ev-hero-detail h1, .ev-hero-detail .ev-eye, .ev-hero-detail .hero-facts li, .ev-hero-detail .ed-btn, .ev-hero-detail .ev-ended, .ev-hero-detail .ev-ended a')];
        return nodes.map((el) => {
          const style = getComputedStyle(el);
          const color = parse(style.color);
          const rect = el.getBoundingClientRect();
          return { text: (el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 48), color, x: rect.x, y: rect.y, w: rect.width, h: rect.height, size: parseFloat(style.fontSize), weight: Number(style.fontWeight) || 400 };
        }).filter((s) => s.color && s.w > 2 && s.h > 2);
      });
      await page.evaluate(() => {
        for (const el of document.querySelectorAll('.ev-hero-detail h1, .ev-hero-detail .ev-eye, .ev-hero-detail .hero-facts li, .ev-hero-detail .ed-btn, .ev-hero-detail .ev-ended, .ev-hero-detail .ev-ended a, .ev-hero-detail .evi, .ev-hero-detail .ev-eye i')) {
          el.style.setProperty('color', 'transparent', 'important');
          el.style.setProperty('text-shadow', 'none', 'important');
          el.style.setProperty('fill', 'transparent', 'important');
        }
      });
      const shot = await page.screenshot({ encoding: 'binary' });
      const b64 = Buffer.from(shot).toString('base64');
      const measured = await page.evaluate(async (payload) => {
        const image = await new Promise((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = reject;
          el.src = 'data:image/png;base64,' + payload.b64;
        });
        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, 0, 0);
        const lin = (c) => {
          c /= 255;
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        };
        const lumRgb = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
        return payload.samples.map((s) => {
          const x = Math.max(0, Math.floor(s.x));
          const y = Math.max(0, Math.floor(s.y));
          const w = Math.max(1, Math.min(canvas.width - x, Math.ceil(s.w)));
          const h = Math.max(1, Math.min(canvas.height - y, Math.ceil(s.h)));
          const data = ctx.getImageData(x, y, w, h).data;
          let sum = 0, n = 0, r = 0, g = 0, b = 0;
          for (let i = 0; i < data.length; i += 16) {
            r += data[i]; g += data[i + 1]; b += data[i + 2];
            sum += lumRgb(data[i], data[i + 1], data[i + 2]);
            n++;
          }
          const bg = [r / n, g / n, b / n];
          const L1 = lumRgb(s.color[0], s.color[1], s.color[2]);
          const L2 = sum / n;
          const hi = Math.max(L1, L2), lo = Math.min(L1, L2);
          const large = s.size >= 24 || (s.size >= 18.66 && s.weight >= 700);
          return { text: s.text, ratio: (hi + 0.05) / (lo + 0.05), need: large ? 3 : 4.5, bg };
        });
      }, { b64, samples });
      for (const row of measured) {
        if (row.ratio + 0.01 < row.need) failsHere.push(rel + ' "' + row.text + '" contrast ' + row.ratio.toFixed(2) + ' is below ' + row.need);
      }
    }
  } finally {
    await browser.close();
    server.close();
  }
  return failsHere;
}

try {
  for (const msg of await eventHeroTextContrast()) fail(msg);
} catch (err) {
  fail('event hero text contrast check failed: ' + err.message);
}

if (fails.length) {
  console.error(fails.map((f) => 'FAIL ' + f).join('\n'));
  process.exit(1);
}
console.log('image quality gate: covers 1440, shop 2048, category 1920, night photos 1200, bright sharp hero media');
