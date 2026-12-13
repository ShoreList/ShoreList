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
// Places for Explore and The List; the live API adds ratings.
cpSync(`${root}data/places/wilmington-nc.json`, `${www}data/places-wilmington-nc.json`);
// Tours, prices and schedules for booking: the same public file the website's booking widget reads.
cpSync(`${root}operators-public.json`, `${www}data/operators-public.json`);
// Capacitor's own JS: it adds registerPlugin to the native bridge, so the page
// can reach Preferences, Haptics, speech, widgets and the system tab bar.
mkdirSync(`${www}vendor`, { recursive: true });
cpSync(fileURLToPath(new URL('../node_modules/@capacitor/core/dist/capacitor.js', import.meta.url)), `${www}vendor/capacitor.js`);
cpSync(`${root}icons/icon-512.png`, `${www}icon.png`);
console.log('assets copied');
