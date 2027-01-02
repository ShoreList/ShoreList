// Stamp sw.js with the deploy commit so pull requests never edit the cache name.
// Netlify runs this as the build command. COMMIT_REF is the commit being deployed.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { stampTree } from './stamp-copyright-year.mjs';

export const PLACEHOLDER = 'sl-build';
const VERSION_RE = /const VERSION = '[^']*';/;

export function cacheVersion(env = process.env, cwd = process.cwd()) {
  const raw = String(env.COMMIT_REF || env.CACHED_COMMIT_REF || '').trim();
  let sha = raw;
  if (!/^[0-9a-f]{7,40}$/i.test(sha)) {
    try {
      sha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd, encoding: 'utf8' }).trim();
    } catch {
      sha = '';
    }
  }
  if (!/^[0-9a-f]{7,40}$/i.test(sha)) {
    throw new Error('stamp-sw-version: no commit SHA in COMMIT_REF or git');
  }
  return 'sl-' + sha.slice(0, 12).toLowerCase();
}

export function stampSource(source, version) {
  if (!VERSION_RE.test(source)) throw new Error('stamp-sw-version: sw.js has no VERSION line');
  return source.replace(VERSION_RE, "const VERSION = '" + version + "';");
}

export function stampFile(file, version) {
  const next = stampSource(fs.readFileSync(file, 'utf8'), version);
  fs.writeFileSync(file, next);
  return version;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const version = stampFile('sw.js', cacheVersion());
  console.log('sw.js VERSION ' + version);
  const copyright = stampTree('.');
  console.log('copyright year ' + copyright.year + ' stamped in ' + copyright.changed + ' files');
}
