// Regenerate with: node tools/build-site-navigation.mjs
// CI/read-only check: node tools/build-site-navigation.mjs --check
// One fragment: node tools/build-site-navigation.mjs --fragment=home
// Scoped integration: node tools/build-site-navigation.mjs --only=shop.html,site-navigation.js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { navigationGroups, navigationContext, renderSiteNavigation } from './site-navigation-data.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const fragment = args.find((arg) => arg.startsWith('--fragment='));
if (fragment) {
  process.stdout.write(renderSiteNavigation(fragment.slice('--fragment='.length)) + '\n');
  process.exit(0);
}
const check = args.includes('--check');
const only = args.find((arg) => arg.startsWith('--only='));
const selected = only ? new Set(only.slice('--only='.length).split(',')) : null;
const failures = [];
const core = navigationGroups.flatMap((group) => group.links);
if (navigationGroups.length !== 4 || core.length !== 34 || new Set(core.map(([href]) => href)).size !== 34) {
  failures.push('Expected four audience groups and 34 distinct core destinations.');
}
const allLinks = core.concat(Object.values(navigationContext).flatMap((context) => Object.values(context).flat()));
const coreRoutes = new Set(core.map(([href]) => href));
for (const [href] of allLinks) {
  if (!href.startsWith('/')) continue;
  const [route, anchor] = href.split('#');
  const plain = path.join(root, route.slice(1) + '.html');
  const index = path.join(root, route.slice(1), 'index.html');
  const source = fs.existsSync(plain) ? plain : fs.existsSync(index) ? index : null;
  if (!source) failures.push('No source file for ' + href);
  else {
    const html = fs.readFileSync(source, 'utf8');
    if (anchor && !new RegExp('id=["\']' + anchor + '["\']').test(html)) failures.push('No anchor target for ' + href);
    if (coreRoutes.has(href)) {
      const scripts = [...html.matchAll(/<script\b[^>]*>/g)].map((match) => match[0]);
      const native = /<!--SITE-NAVIGATION:(?:home|shop|guide)-->/.test(html);
      const direct = scripts.some((tag) => /\ssrc=["']\/(?:site-header|luxe)\.js["']/.test(tag));
      const idle = scripts.some((tag) => /\sdata-idle=["']\/luxe\.js["']/.test(tag))
        && scripts.some((tag) => /\ssrc=["']\/idle-boot\.js["']/.test(tag));
      if (!native && !direct && !idle) failures.push(href + ': no active directory or shared-header loader');
    }
  }
}
const templates = ['index.html', 'shop.html'].concat(fs.readdirSync(path.join(root, 'guide'))
  .filter((file) => file.endsWith('.html')).map((file) => 'guide/' + file));
let inspected = 0;
for (const file of templates) {
  if (selected && !selected.has(file)) continue;
  const filePath = path.join(root, file);
  const before = fs.readFileSync(filePath, 'utf8');
  const marker = /<!--SITE-NAVIGATION:(home|shop|guide)-->[\s\S]*?<!--\/SITE-NAVIGATION:\1-->/g;
  const matches = [...before.matchAll(marker)];
  if (matches.length !== 1) { failures.push(file + ': expected exactly one static navigation block'); continue; }
  const expectedContext = file === 'index.html' ? 'home' : file === 'shop.html' ? 'shop' : 'guide';
  if (matches[0][1] !== expectedContext) failures.push(file + ': expected ' + expectedContext + ' navigation context');
  const after = before.replace(marker, (_, context) => renderSiteNavigation(context));
  const inlineStyles = ['index.html', 'shop.html'].includes(file)
    && /<style\b[^>]*data-site-navigation-styles/.test(before)
    && before.includes(fs.readFileSync(path.join(root, 'site-navigation.css'), 'utf8').trim());
  if ((!before.includes('href="/site-navigation.css"') && !inlineStyles) || !before.includes('src="/site-navigation.js"')) {
    failures.push(file + ': missing immediate navigation assets');
  }
  if (/<button\b[^>]*\bclass="[^"]*\b(?:sl-burger|gnav-toggle)\b/.test(before)) {
    failures.push(file + ': redundant legacy menu button');
  }
  if (before !== after) {
    if (check) failures.push(file + ': generated navigation differs');
    else fs.writeFileSync(filePath, after);
  }
  inspected++;
}
if (!selected || selected.has('site-navigation.js')) {
  const file = path.join(root, 'site-navigation.js');
  const before = fs.readFileSync(file, 'utf8');
  const marker = /\/\* SITE-NAVIGATION:runtime \*\/[\s\S]*?\/\* \/SITE-NAVIGATION:runtime \*\//;
  if (!marker.test(before)) failures.push('site-navigation.js: missing runtime generation markers');
  const block = '/* SITE-NAVIGATION:runtime */\n  var sharedNavigation = ' + JSON.stringify(renderSiteNavigation('shared')) + ';\n  /* /SITE-NAVIGATION:runtime */';
  const after = before.replace(marker, block);
  if (before !== after) {
    if (check) failures.push('site-navigation.js: generated navigation differs');
    else fs.writeFileSync(file, after);
  }
}
if (failures.length) {
  console.error(failures.join('\n'));
  process.exitCode = 1;
} else {
  console.log((check ? 'Checked ' : 'Generated ') + inspected + ' native menus, four audience groups, 34 core destinations and their loading paths, and contextual links.');
}
