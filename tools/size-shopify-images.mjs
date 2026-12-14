// Card and grid photos hosted on Shopify's CDN were linked as full-size originals
// (often 2048px or larger) for cards drawn at 800px or less. Shopify's CDN serves a
// resized copy when the URL carries ?width=N, so this adds width=800 to the src of
// every <img> whose Shopify URL has no size yet. Same photo, a fraction of the bytes.
//
// Run: node tools/size-shopify-images.mjs [--check] [--skip file1,file2] [files...]
// With no files it walks every .html page in the site (not mobile/, app/ or node_modules/).
// --check prints the pages that still link originals and exits 1 if any do.
import fs from 'node:fs';
import path from 'node:path';

const WIDTH = 800;
const args = process.argv.slice(2);
const check = args.includes('--check');
const skipArg = args.find((a) => a.startsWith('--skip='));
const skip = new Set(skipArg ? skipArg.slice(7).split(',').filter(Boolean) : []);
const files = args.filter((a) => !a.startsWith('--'));

const IGNORE = new Set(['node_modules', 'mobile', 'app', '.git', 'netlify']);
function walk(dir, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.') || IGNORE.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith('.html')) out.push(path.relative('.', p));
  }
  return out;
}

// A Shopify CDN image URL that has neither a width parameter nor a _NNNx size suffix.
const ORIGINAL = /^https:\/\/cdn\.shopify\.com\/s\/files\/[^"?#]+?(?<!_\d+x)\.(jpe?g|png|webp)(\?[^"#]*)?$/i;

export function sizeUrl(url, w = WIDTH) {
  const raw = url.replace(/&amp;/g, '&');
  if (!ORIGINAL.test(raw) || /[?&]width=/.test(raw)) return url;
  const amp = url.includes('&amp;') || /\?v=\d+$/.test(url) ? '&amp;' : '&';
  return url + (url.includes('?') ? amp : '?') + 'width=' + w;
}

export function sizeHtml(html) {
  let n = 0;
  const out = html.replace(/<img\b[^>]*>/gi, (tag) => {
    if (/\ssrcset=/i.test(tag)) return tag;
    return tag.replace(/(\ssrc=")([^"]+)(")/i, (m, a, url, b) => {
      const next = sizeUrl(url);
      if (next !== url) n++;
      return a + next + b;
    });
  });
  return { html: out, count: n };
}

const isMain = import.meta.url === `file://${path.resolve(process.argv[1] || '')}`;
if (isMain) {
  const list = (files.length ? files : walk('.', [])).filter((f) => !skip.has(f));
  let pages = 0, imgs = 0;
  for (const f of list) {
    const before = fs.readFileSync(f, 'utf8');
    const { html, count } = sizeHtml(before);
    if (!count) continue;
    pages++; imgs += count;
    if (check) console.log(`${f}: ${count} full-size Shopify photo${count > 1 ? 's' : ''}`);
    else fs.writeFileSync(f, html);
  }
  console.log(`${check ? 'found' : 'sized'} ${imgs} Shopify photos on ${pages} pages`);
  if (check && imgs) process.exit(1);
}
