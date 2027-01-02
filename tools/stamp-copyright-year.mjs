// Stamp the ShoreList copyright year at build time so footers cannot stay on last year.
// Netlify already runs tools/stamp-sw-version.mjs; that build step calls this file.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const SKIP = new Set(['node_modules', '.git', '.claude']);
const COPYRIGHT_RE = /((?:&copy;|©|&#169;)\s*)(20\d\d)(\s+ShoreList)/g;

export function copyrightYear(now = new Date()) {
  return new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric' }).format(now);
}

export function stampCopyright(source, year = copyrightYear()) {
  return source.replace(COPYRIGHT_RE, '$1' + year + '$3');
}

export function copyrightYears(source) {
  return [...source.matchAll(COPYRIGHT_RE)].map((m) => m[2]);
}

function walk(dir, out) {
  for (const name of fs.readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (/\.(html|mjs|js|cjs)$/.test(name)) out.push(p);
  }
  return out;
}

export function stampTree(root = '.', year = copyrightYear()) {
  const files = walk(root, []);
  let changed = 0;
  for (const file of files) {
    const before = fs.readFileSync(file, 'utf8');
    const after = stampCopyright(before, year);
    if (after !== before) {
      fs.writeFileSync(file, after);
      changed += 1;
    }
  }
  return { year, changed, files: files.length };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const result = stampTree('.');
  console.log('copyright year ' + result.year + ' stamped in ' + result.changed + ' files');
}
