// Sitewide image quality gate for SC-91.
// Fails when a paid guide cover is under 1440px, a cover tag has no 1440 candidate,
// shop cards stop before 1600/2048, category tiles lack a 1920 retina source,
// or a riverfront night photo is under 1200px.
// Run: node tools/image-quality-gate.mjs
import fs from 'node:fs';
import path from 'node:path';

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
if (!dog.includes('/img/hero/dog-guide/dog-hero-1080x1920.webm')) fail('dog guide is missing the dawn video');
if (!dog.includes('/img/hero/dog-guide/dog-hero-poster.webp')) fail('dog guide is missing the video poster');
if (!fs.existsSync(path.join(root, 'img/hero/dog-guide/dog-hero-poster.webp'))) fail('dog poster file missing');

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

if (fails.length) {
  console.error(fails.map((f) => 'FAIL ' + f).join('\n'));
  process.exit(1);
}
console.log('image quality gate: covers 1440, shop 2048, category 1920, night photos 1200, dog video present');
