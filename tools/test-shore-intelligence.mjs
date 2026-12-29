import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const html = read('shore-intelligence.html'), css = read('shore-intelligence.css');
const route = 'https://shorelist.net/shore-intelligence';
const actions = { beach: ['/wilmington-weather', '/beaches'], events: ['/events', '/events/this-weekend'], visit: ['/planner', '/plan-your-trip'] };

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
  assert(!/<iframe\b|<link[^>]+(?:href="https?:\/\/(?!shorelist\.net\/))/i.test(html));
  const scripts=[...html.matchAll(/<script(?! type="application\/ld\+json")[^>]*>/g)].map(m=>m[0]);
  assert(scripts.includes('<script src="/shore-intelligence-daylight.js" defer>'));
  assert(scripts.every(t=>t==='<script src="/shore-intelligence-daylight.js" defer>' || t==='<script src="/shore-intelligence-campaign.js" defer>'));
  assert(!/https?:\/\//i.test(css));
});

test('daylight starts offline and the visual is a credited local asset', () => {
  assert(html.includes('data-si-daylight-controls hidden'));
  assert(html.includes('data-si-daylight-result hidden'));
  assert(html.includes('not observed conditions, tides, or a swimming advisory'));
  assert(html.includes('ShoreList photography'));
  for (const src of [...html.matchAll(/(?:src|srcset)="(\/img\/[^"]+)"/g)].flatMap(m=>m[1].split(/, +/).map(p=>p.split(' ')[0]))) assert(existsSync(new URL('..' + src, import.meta.url)), src);
  assert(css.includes('prefers-reduced-transparency:reduce'));
});

test('destinations are real ShoreList pages and founder narrative stays in scope', () => {
  for (const link of [...Object.values(actions).flat(), '/how-we-verify', '/business', '/legal']) {
    assert(existsSync(new URL('..' + link + '.html', import.meta.url)) || existsSync(new URL('..' + link + '/index.html', import.meta.url)), link);
  }
  assert(html.includes('RJ Brideau, founder of ShoreList'));
  assert(!/late to ai|taskbot market/i.test(html));
});

test('one-tap Shop and an accessible continuation shelf expose real on-site routes', () => {
  assert(html.includes('class="si-source-link si-nav-shop" href="/shop">Shop'));
  const discover = html.split('aria-label="More ShoreList destinations"')[1]?.split('</nav>')[0];
  assert.deepEqual([...discover.matchAll(/href="([^"]+)"/g)].map(m=>m[1]), ['/shop','/guides','/things-to-do']);
  for (const link of ['/shop','/guides','/things-to-do']) assert(existsSync(new URL('..'+link+'.html',import.meta.url)) || existsSync(new URL('..'+link+'/index.html',import.meta.url)), link);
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
