#!/usr/bin/env node
// Fail if a card title or image alt names a different town than the RJ beach photo's recorded location.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const MAP_PATH = path.join(ROOT, 'tools/rj-beach-photo-locations.json');
const TOWNS = ['Wrightsville Beach', 'Carolina Beach', 'Kure Beach', 'Wilmington'];
const SKIP_DIR = new Set(['node_modules', '.git', 'mobile']);

export function loadMap(file = MAP_PATH) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

export function photoIdFromUrl(url) {
  const m = String(url || '').match(/\/img\/hero\/rj-beach\/([a-z0-9-]+?)(?:-\d+)?\.(?:avif|webp|jpg|jpeg|png)/i);
  return m ? m[1] : null;
}

export function townsNamed(text) {
  const hay = String(text || '');
  return TOWNS.filter((town) => hay.includes(town));
}

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    if (SKIP_DIR.has(name)) continue;
    const full = path.join(dir, name);
    const st = fs.statSync(full);
    if (st.isDirectory()) walk(full, out);
    else if (name.endsWith('.html')) out.push(full);
  }
  return out;
}

function cardTitle(html, imgIndex) {
  const before = html.lastIndexOf('<a ', imgIndex);
  const after = html.indexOf('</a>', imgIndex);
  if (before < 0 || after < 0 || before > imgIndex) return '';
  const card = html.slice(before, after);
  const bold = card.match(/<b>([^<]+)<\/b>/);
  if (bold) return bold[1].trim();
  return card.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

export function findMismatches(html, map, file = 'page.html') {
  const photos = map.photos || {};
  const misses = [];
  const imgRe = /<img\b[^>]*>/gi;
  let m;
  while ((m = imgRe.exec(html))) {
    const tag = m[0];
    const src = (tag.match(/\bsrc="([^"]+)"/) || [])[1] || '';
    const srcset = (tag.match(/\bsrcset="([^"]+)"/) || [])[1] || '';
    const id = photoIdFromUrl(src) || photoIdFromUrl(srcset.split(',')[0] || '');
    if (!id || !photos[id]) continue;
    const location = photos[id].location;
    if (!location || location === 'unknown') continue;
    const alt = (tag.match(/\balt="([^"]*)"/) || [])[1] || '';
    const title = cardTitle(html, m.index);
    for (const [field, text] of [['alt', alt], ['title', title]]) {
      for (const town of townsNamed(text)) {
        if (town !== location) {
          misses.push(`${file}: ${id} is ${location}, but ${field} names ${town}: ${text}`);
        }
      }
    }
  }
  return misses;
}

export function checkSite(root = ROOT, map = loadMap()) {
  const misses = [];
  for (const file of walk(root)) {
    const rel = path.relative(root, file);
    misses.push(...findMismatches(fs.readFileSync(file, 'utf8'), map, rel));
  }
  const published = new Set();
  const heroDir = path.join(root, 'img/hero/rj-beach');
  if (fs.existsSync(heroDir)) {
    for (const name of fs.readdirSync(heroDir)) {
      const id = photoIdFromUrl('/img/hero/rj-beach/' + name);
      if (id) published.add(id);
    }
  }
  for (const id of published) {
    if (!map.photos[id]) misses.push(`tools/rj-beach-photo-locations.json is missing ${id}`);
  }
  return misses;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);
if (isMain) {
  const misses = checkSite();
  if (misses.length) {
    console.error(misses.join('\n'));
    process.exit(1);
  }
  console.log('rj-beach photo locations match card titles and alts');
}
