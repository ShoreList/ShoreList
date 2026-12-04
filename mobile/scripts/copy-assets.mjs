// Copies brand fonts and a snapshot of the site's listings into www/ so the
// app works on first launch with no connection. Run before `cap sync`.
import { cpSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../', import.meta.url));
const www = fileURLToPath(new URL('../www/', import.meta.url));
mkdirSync(`${www}fonts`, { recursive: true });
mkdirSync(`${www}data`, { recursive: true });
for (const f of ['libre-caslon-display-400-latin.woff2', 'dm-sans-400-latin.woff2', 'dm-sans-500-latin.woff2', 'dm-mono-500-latin.woff2']) cpSync(`${root}fonts/${f}`, `${www}fonts/${f}`);
cpSync(`${root}search-index.json`, `${www}data/search-index.json`);
cpSync(`${root}icons/icon-512.png`, `${www}icon.png`);
console.log('assets copied');
