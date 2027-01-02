// Compile changelog.d/*.md into CHANGELOG.md. Run on release, after merge to main.
// Feature pull requests add a fragment and leave CHANGELOG.md alone.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const FRAGMENT = /\.md$/i;

export function listFragments(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((name) => FRAGMENT.test(name) && name.toLowerCase() !== 'readme.md')
    .sort()
    .map((name) => path.join(dir, name));
}

export function fragmentBody(text) {
  const body = String(text).replace(/\r\n/g, '\n').trim();
  if (!body) return '';
  return body.split('\n').map((line) => line.trimEnd()).join('\n');
}

export function compileChangelog(changelog, fragments, date) {
  const notes = fragments.map((item) => fragmentBody(item.text)).filter(Boolean);
  if (!notes.length) return { changelog, compiled: 0 };
  const block = notes.join('\n\n');
  const heading = '## ' + date;
  const source = String(changelog).replace(/\r\n/g, '\n');
  if (source.includes('\n' + heading + '\n') || source.startsWith(heading + '\n')) {
    const next = source.replace(heading + '\n', heading + '\n\n' + block + '\n');
    return { changelog: next.endsWith('\n') ? next : next + '\n', compiled: notes.length };
  }
  const marker = 'rollback.\n';
  const at = source.indexOf(marker);
  if (at === -1) throw new Error('compile-changelog: CHANGELOG.md is missing the format line');
  const insertAt = at + marker.length;
  const next = source.slice(0, insertAt) + '\n' + heading + '\n\n' + block + '\n' + source.slice(insertAt);
  return { changelog: next, compiled: notes.length };
}

export function releaseDate(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

function main() {
  const dir = 'changelog.d';
  const files = listFragments(dir);
  const fragments = files.map((file) => ({ file, text: fs.readFileSync(file, 'utf8') }));
  const result = compileChangelog(fs.readFileSync('CHANGELOG.md', 'utf8'), fragments, releaseDate());
  if (!result.compiled) {
    console.log('compile-changelog: no fragments');
    return;
  }
  fs.writeFileSync('CHANGELOG.md', result.changelog);
  for (const file of files) fs.unlinkSync(file);
  console.log('compile-changelog: compiled ' + result.compiled + ' fragment(s)');
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) main();
