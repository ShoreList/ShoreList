import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const html = read('shore-intelligence.html'), css = read('shore-intelligence.css');
const route = 'https://shorelist.net/shore-intelligence';
const actions = { beach: ['/wilmington-weather', '/beaches'], events: ['/events', '/this-weekend'], visit: ['/planner', '/plan-your-trip'] };

test('native route choices require no script, subscription or tracking', () => {
  const radios = [...html.matchAll(/<input class="si-radio" type="radio" name="goal" id="si-(\w+)" value="(\w+)"( checked)?>/g)];
  assert.deepEqual(radios.map(m => [m[1],m[2]]), Object.keys(actions).map(id => [id,id]));
  assert.deepEqual(radios.filter(m => m[3]).map(m => m[1]), ['beach']);
  for (const id of Object.keys(actions)) {
    assert(html.includes('for="si-' + id + '"'));
    assert(css.includes('#si-' + id + ':checked ~ .si-panels .si-panel-' + id));
    const panel = html.split('class="si-panel si-panel-' + id + '"')[1]?.split('</section>')[0];
    assert(panel?.includes('Sources:'));
    assert.deepEqual([...panel.matchAll(/href="([^"]+)"/g)].map(m => m[1]), actions[id]);
  }
  assert(!/<(?:iframe|form)\b|<script(?! type="application\/ld\+json")|<link[^>]+(?:href="https?:\/\/(?!shorelist\.net\/))/i.test(html));
  assert(!/https?:\/\//i.test(css));
});

test('destinations are real ShoreList pages and founder narrative stays in scope', () => {
  for (const link of [...Object.values(actions).flat(), '/how-we-verify', '/business', '/legal']) {
    assert(existsSync(new URL('..' + link + '.html', import.meta.url)) || existsSync(new URL('..' + link + '/index.html', import.meta.url)), link);
  }
  assert(html.includes('RJ Brideau, founder of ShoreList'));
  assert(!/late to ai|taskbot market/i.test(html));
});

test('discoverable canonical, sitemap and publisher metadata agree', () => {
  assert(html.includes('rel="canonical" href="' + route + '"'));
  assert(html.includes('property="og:url" content="' + route + '"'));
  assert.equal([...read('sitemap.xml').matchAll(/<loc>https:\/\/shorelist\.net\/shore-intelligence<\/loc>/g)].length, 1);
  for (const f of ['how-we-verify.html','why-shorelist.html']) assert(read(f).includes('href="/shore-intelligence"'));
  const json = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map(m => JSON.parse(m[1]));
  assert.deepEqual(json.map(x => x['@type']), ['WebPage', 'BreadcrumbList']);
  assert.equal(json[0].url, route);
});
