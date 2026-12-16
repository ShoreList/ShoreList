// Sharper photos on high-density phone screens.
// Shopify's CDN makes any size of a photo on request from the file name (_800x, _800x600_crop_center),
// so a srcset lets each screen pick the copy that matches its pixels: a 3x phone gets a sharp large
// copy and a basic screen keeps a small one. Each rule only touches an <img> that has no srcset yet.
//
// Run: node tools/sharpen-images.mjs [--check] [files...]   (no files: every page the rules cover)
// The page generators run sharpenHtml on their output, so rebuilt pages stay sharp.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const CDN = 'https://cdn.shopify.com/s/files/';
const set = (pairs) => pairs.map(([u, d]) => `${u} ${d}`).join(', ');

// 1. "More things to do" cards: a 480x360 crop, drawn up to half a phone wide.
function relCard(tag) {
  const m = tag.match(/src="(https:\/\/cdn\.shopify\.com\/s\/files\/[^"]+?)_480x360_crop_center\.(\w+)(?:\?width=\d+)?"/);
  if (!m || !/width="480" height="360"/.test(tag)) return tag;
  const at = (w, h) => `${m[1]}_${w}x${h}_crop_center.${m[2]}`;
  return tag.replace(m[0], `src="${at(800, 600)}" srcset="${set([[at(480, 360), '480w'], [at(800, 600), '800w'], [at(1200, 900), '1200w']])}" sizes="(max-width:1000px) 50vw, 300px"`);
}

// Width-suffixed product photos (_800x, _1200x, _320x, _160x).
const widthSet = (tag, from, widths, sizes) => {
  const m = tag.match(new RegExp(`src="(https://cdn\\.shopify\\.com/s/files/[^"]+?)_${from}x\\.(\\w+)((?:\\?v=\\d+)?)"`));
  if (!m) return tag;
  const at = (w) => `${m[1]}_${w}x.${m[2]}${m[3]}`;
  return tag.replace(m[0], `src="${at(from)}" srcset="${set(widths.map((w) => [at(w), `${w}w`]))}" sizes="${sizes}"`);
};

export function sharpenTag(tag, ctx = '') {
  if (/\ssrcset=/.test(tag) || !tag.includes(CDN)) return tag;
  if (/_480x360_crop_center/.test(tag)) return relCard(tag);
  // Shop strip cards on guide, tour and town pages: 4:5, up to 300px wide on a phone.
  if (ctx === 'bms' && /_800x\.\w+/.test(tag) && /width="800" height="1000"/.test(tag)) return widthSet(tag, 800, [400, 800, 1200], '(max-width:760px) 300px, 380px');
  // Product page main photo: the full phone width, or the left column on a computer.
  if (/id="ppImg"/.test(tag) && /_1200x\.\w+/.test(tag)) return widthSet(tag, 1200, [800, 1200, 1600, 2048], '(max-width:820px) 100vw, 560px');
  // Product page "Pairs with" and set cards: 160x200 slots, two across a phone.
  if (/width="160" height="200"/.test(tag) && /_320x\.\w+/.test(tag)) return widthSet(tag, 320, [320, 480, 640], '(max-width:820px) 45vw, 180px');
  // Product page photo thumbnails: 64x80 buttons.
  if (/width="64" height="80"/.test(tag) && /_160x\.\w+/.test(tag)) {
    const m = tag.match(/src="(https:\/\/cdn\.shopify\.com\/s\/files\/[^"]+?)_160x\.(\w+)((?:\?v=\d+)?)"/);
    return m ? tag.replace(m[0], `${m[0]} srcset="${m[1]}_160x.${m[2]}${m[3]} 2x, ${m[1]}_240x.${m[2]}${m[3]} 3x"`) : tag;
  }
  return tag;
}

export function sharpenHtml(html) {
  let count = 0;
  const out = html.replace(/(<span class="bms-ph">)?<img\b[^>]*>/g, (tag, bms) => {
    const img = bms ? tag.slice(bms.length) : tag;
    const next = sharpenTag(img, bms ? 'bms' : '');
    if (next !== img) count++;
    return (bms || '') + next;
  });
  return { html: out, count };
}

// The product page gallery swaps the main photo; it must swap the srcset with it.
export const GALLERY_OLD = 'if(!src||!main)return;main.src=src;';
export const GALLERY_NEW = "if(!src||!main)return;var w=/_1200x\\./.test(src)?[800,1200,1600,2048]:null;if(w)main.srcset=w.map(function(n){return src.replace('_1200x.','_'+n+'x.')+' '+n+'w';}).join(', ');else main.removeAttribute('srcset');main.src=src;";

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

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const check = args.includes('--check');
  const files = args.filter((a) => !a.startsWith('--'));
  let total = 0, pages = 0;
  for (const f of files.length ? files : walk('.', [])) {
    const src = fs.readFileSync(f, 'utf8');
    let { html, count } = sharpenHtml(src);
    if (html.includes(GALLERY_OLD)) { html = html.split(GALLERY_OLD).join(GALLERY_NEW); count++; }
    if (!count) continue;
    total += count; pages++;
    if (check) console.log(`${f}: ${count} photo(s) without a sharp srcset`);
    else fs.writeFileSync(f, html);
  }
  console.log(`${check ? 'would sharpen' : 'sharpened'} ${total} photo(s) on ${pages} page(s)`);
  if (check && total) process.exit(1);
}
