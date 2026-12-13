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
if (navigationGroups.length !== 7 || core.length !== 32 || new Set(core.map(([href]) => href)).size !== 32) {
  failures.push('Expected seven groups and 32 distinct core destinations.');
}
const allLinks = core.concat(Object.values(navigationContext).flatMap((context) => Object.values(context).flat()));
for (const [href] of allLinks) {
  if (!href.startsWith('/')) continue;
  const [route, anchor] = href.split('#');
  const plain = path.join(root, route.slice(1) + '.html');
  const index = path.join(root, route.slice(1), 'index.html');
  const source = fs.existsSync(plain) ? plain : fs.existsSync(index) ? index : null;
  if (!source) failures.push('No source file for ' + href);
  else if (anchor && !new RegExp('id=["\']' + anchor + '["\']').test(fs.readFileSync(source, 'utf8'))) {
    failures.push('No anchor target for ' + href);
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
  const after = before.replace(marker, (_, context) => renderSiteNavigation(context));
  if (!before.includes('href="/site-navigation.css"') || !before.includes('src="/site-navigation.js"')) {
    failures.push(file + ': missing immediate navigation assets');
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
  console.log((check ? 'Checked ' : 'Generated ') + inspected + ' native menus, seven groups, 32 core destinations and contextual links.');
}
