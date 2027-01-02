import { createRequire } from 'node:module';
// Site sanity checks. Run: node tools/check-site.mjs   (exits 1 on any failure)
import fs from 'node:fs';
import vm from 'node:vm';
import { loadOperators, publicJson } from './operators-lib.mjs';
const fails = [];
const bad = (m) => fails.push(m);
const pages = fs.readdirSync('.').filter((f) => f.endsWith('.html')).concat(['things-to-do', 'events', 'surf', 'guide', 'guides', 'printables', 'shore-picks', 'shore-picks-2026', 'tours', 'business', 'destinations'].flatMap((d) => (fs.existsSync(d) ? fs.readdirSync(d).filter((f) => f.endsWith('.html')).map((f) => d + '/' + f) : [])));
const htmlFiles = [];
const walkHtml = (dir) => {
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return;
  for (const name of fs.readdirSync(dir)) {
    const p = dir === '.' ? name : dir + '/' + name;
    if (name === 'node_modules' || name === '.git') continue;
    const st = fs.statSync(p);
    if (st.isDirectory()) walkHtml(p);
    else if (name.endsWith('.html')) htmlFiles.push(p);
  }
};
walkHtml('.');
const noindex = new Set(['404.html', 'offline.html', 'dashboard.html', 'success.html', 'guide-success.html', 'goods-success.html']);
const verificationFiles = new Set(['googlee17bbe714e6fe015.html']);

for (const f of pages) {
  if (verificationFiles.has(f)) continue;
  const h = fs.readFileSync(f, 'utf8');
  if (/Cape Fear coast/i.test(h)) bad(`${f}: banned phrase "Cape Fear coast"`);
  const capeFearHay = f === 'shore-picks/january.html' ? h.replace(/Cape Fear Boulevard/g, '') : h;
  if (/Cape Fear/.test(capeFearHay) && !/^shop\/books\.html$/.test(f) && !/^shop\/products\/(?:pirate-history-wilmington-cape-fear|war-history-wilmington-cape-fear|native-american-history-lower-cape-fear|african-american-history-wilmington-cape-fear|ghost-stories-wilmington-cape-fear|historic-mansions-architecture-wilmington-cape-fear|sports-history-wilmington-cape-fear|politics-power-historic-figures-wilmington-cape-fear|hurricanes-shipwrecks-disasters-wilmington-cape-fear|hollywood-east-wilmington-cape-fear)\.html$/.test(f)) bad(`${f}: banned phrase "Cape Fear"`);
  if (!/<title>[^<]+<\/title>/.test(h)) bad(`${f}: missing <title>`);
  if (!noindex.has(f) && !/name="description"/.test(h)) bad(`${f}: missing meta description`);
  if (!noindex.has(f) && !/rel="canonical"/.test(h)) bad(`${f}: missing canonical`);
  for (const m of h.matchAll(/<img\b[^>]*>/g)) if (!/\balt=/.test(m[0])) bad(`${f}: <img> without alt`);
  if (/<link href="https:\/\/fonts\.googleapis\.com\/css2[^>]*rel="stylesheet"/.test(h.replace(/<noscript>[\s\S]*?<\/noscript>/g, ''))) bad(`${f}: Google Fonts stylesheet is render-blocking (use the preload and onload pattern)`);
  for (const m of h.matchAll(/<img\b[^>]*?\balt="([^"]+)"/g)) if (/^(image|photo|picture|img|logo|banner|untitled)\b\.?$|\.(webp|png|jpe?g|gif)$|^shorelist[-_ ]/i.test(m[1].trim())) bad(`${f}: generic or filename alt text "${m[1]}"`);
  for (const m of h.matchAll(/<img\b[^>]*?\bsrc="(\/[^"?#]+)[^"]*"/g)) if (!fs.existsSync('.' + decodeURI(m[1]))) bad(`${f}: <img> src ${m[1]} does not exist`);
  [...h.matchAll(/<script>([\s\S]*?)<\/script>/g)].forEach((m, i) => {
    try { new vm.Script(m[1]); } catch (e) { bad(`${f}: inline script ${i} syntax: ${e.message}`); }
  });
  // copy rule: no em or en dashes in visible copy (comments, styles and scripts other than JSON-LD are ignored)
  const copy = h.replace(/<!--[\s\S]*?-->/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script(?![^>]*ld\+json)[\s\S]*?<\/script>/g, '');
  if (/\u2014|\u2013|&mdash;|&ndash;|&#8212;|&#8211;|&#x2014;|&#x2013;/i.test(copy)) bad(`${f}: em or en dash in visible copy`);
  // JSON-LD: every block parses and follows the sitewide rules (no ratings or reviews without real data, no price-less offers, Events complete, no invented business hours)
  for (const m of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    let j; try { j = JSON.parse(m[1]); } catch (e) { bad(`${f}: JSON-LD does not parse: ${e.message}`); continue; }
    const walk = (o, top) => {
      if (Array.isArray(o)) return o.forEach((x) => walk(x));
      if (!o || typeof o !== 'object') return;
      const t = [].concat(o['@type'] || []).join(',');
      if (top && !o['@context'] && !o['@graph']) bad(`${f}: JSON-LD block without @context`);
      if (/AggregateRating|^Review$/.test(t)) bad(`${f}: ${t} markup needs real review data`);
      if (t === 'LocalBusiness' && /^ShoreList/.test(o.name || '')) bad(`${f}: ShoreList is not a storefront; use Organization or TravelAgency, not LocalBusiness`);
      if (/^ShoreList/.test(o.name || '') && (t === 'LocalBusiness' || t === 'TravelAgency') && o.address && o.address.streetAddress) bad(`${f}: do not publish a street address ShoreList does not serve`);
      if (o.sameAs && /^(Organization|TravelAgency|LocalBusiness)$/.test(t)) {
        const ok = new Set(['https://www.instagram.com/shorelist', 'https://www.tiktok.com/@shorelist']);
        const urls = [].concat(o.sameAs).map((u) => String(u).replace(/\/$/, ''));
        if (!urls.length || urls.some((u) => !ok.has(u))) bad(`${f}: sameAs may list only the ShoreList Instagram and TikTok profiles linked on the site`);
      }
      if (t === 'Offer' && o.price === undefined) bad(`${f}: Offer without price`);
      if (t === 'AggregateOffer') {
        if (o.lowPrice === undefined || o.lowPrice === null || o.lowPrice === '') bad(`${f}: AggregateOffer missing lowPrice`);
        if (o.highPrice === undefined || o.highPrice === null || o.highPrice === '') bad(`${f}: AggregateOffer missing highPrice`);
        else if (!Number.isFinite(Number(o.highPrice))) bad(`${f}: AggregateOffer highPrice is not numeric`);
        else if (o.lowPrice !== undefined && Number(o.highPrice) < Number(o.lowPrice)) bad(`${f}: AggregateOffer highPrice is below lowPrice`);
      }
      if (t === 'Event') for (const k of ['name', 'startDate', 'location']) if (!o[k]) bad(`${f}: Event missing ${k}`);
      for (const k in o) walk(o[k]);
    };
    walk(j, true);
  }
  if (/api\.anthropic\.com/.test(h)) bad(`${f}: client-side call to api.anthropic.com (use a function)`);
  if (/get-bookings\?password=/.test(h)) bad(`${f}: password in URL`);
}
// Keep the Railroad Museum page out of public indexes until it is approved for indexing.
const railroadPath = '/wilmington-railroad-museum';
const railroadHtml = fs.readFileSync(railroadPath.slice(1) + '.html', 'utf8');
if (!/<meta\s+name="robots"\s+content="[^"]*\bnoindex\b[^"]*"/i.test(railroadHtml)) {
  bad(`${railroadPath}: missing robots noindex`);
}
const isRailroadPath = (path) => /^\/wilmington-railroad-museum(?:\.html)?\/?(?:[?#].*)?$/.test(path);
for (const j of ['shop-catalog.json', 'search-index.json', 'manifest.webmanifest']) {
  try {
    const parsed = JSON.parse(fs.readFileSync(j, 'utf8'));
    if (j === 'search-index.json' && parsed.items.some((item) => isRailroadPath(item.url))) {
      bad(`${j}: ${railroadPath} must stay excluded`);
    }
  } catch (e) { bad(`${j}: ${e.message}`); }
}
const sm = fs.readFileSync('sitemap.xml', 'utf8');
const sitemapLocs = new Set();
for (const m of sm.matchAll(/<loc>([^<]+)<\/loc>/g)) {
  if (sitemapLocs.has(m[1])) bad(`sitemap: duplicate URL ${m[1]}`);
  sitemapLocs.add(m[1]);
}
for (const m of sm.matchAll(/<loc>https:\/\/shorelist\.net(\/[^<]*)<\/loc>/g)) {
  if (isRailroadPath(m[1])) bad(`sitemap: ${railroadPath} must stay excluded`);
  const p = m[1] === '/' ? 'index.html' : m[1].slice(1) + '.html';
  if (!fs.existsSync(p) && !fs.existsSync(m[1].slice(1) + '/index.html')) bad(`sitemap: ${m[1]} has no ${p}`);
}
const cat = JSON.parse(fs.readFileSync('shop-catalog.json', 'utf8'));
const ids = new Set();
for (const i of cat.items || []) {
  if (ids.has(i.id)) bad(`catalog: duplicate id ${i.id}`);
  ids.add(i.id);
  for (const k of ['id', 'name', 'url', 'price']) if (i[k] == null) bad(`catalog ${i.id}: missing ${k}`);
}
// gift guide: every item link must be a live catalog item, with the catalog's url and price (regenerate: node tools/build-store-pages.mjs)
if (fs.existsSync('gift-guide.html')) {
  const gg = fs.readFileSync('gift-guide.html', 'utf8');
  const byId = new Map((cat.items || []).map((i) => [i.id, i]));
  if (fs.existsSync('shop-beach-house.json')) for (const i of JSON.parse(fs.readFileSync('shop-beach-house.json', 'utf8')).items || []) if (!byId.has(i.id)) byId.set(i.id, i); // Gear and Home picks
  for (const m of gg.matchAll(/<a href="([^"]+)" data-item-id="([^"]+)">[\s\S]*?<span class="gg-price">([^<]+)<\/span>/g)) {
    const it = byId.get(m[2].replace(/&amp;/g, '&'));
    if (!it) { bad(`gift-guide: ${m[2]} is not in shop-catalog.json or shop-beach-house.json (run node tools/build-store-pages.mjs)`); continue; }
    if (m[1].replace(/&amp;/g, '&') !== it.url) bad(`gift-guide: ${it.id} url differs from the catalog`);
    if (m[3] !== `${it.from ? 'From ' : ''}$${it.price}`) bad(`gift-guide: ${it.id} price differs from the catalog`);
  }
}
// shop page: the static Product JSON-LD and Start here cards must be live catalog items with the catalog's url and price (regenerate: node tools/build-shop-static.mjs)
if (fs.existsSync('shop.html')) {
  const sh = fs.readFileSync('shop.html', 'utf8');
  const byIdS = new Map((cat.items || []).map((i) => [i.id, i]));
  const retiredS = cat.retired && cat.retired.items ? (Array.isArray(cat.retired.items) ? cat.retired.items.map((r) => (typeof r === 'string' ? r : r.id)) : Object.keys(cat.retired.items)) : [];
  for (const id of cat.startHere || []) { if (!byIdS.has(id)) bad(`shop startHere: ${id} is not in shop-catalog.json`); if (retiredS.includes(id)) bad(`shop startHere: ${id} is retired`); }
  for (const m of sh.matchAll(/data-qv="([a-z0-9-]+)"/g)) if (!byIdS.has(m[1])) bad(`shop.html: static card ${m[1]} is not in shop-catalog.json (run node tools/build-shop-static.mjs)`);
  for (const m of sh.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    let j; try { j = JSON.parse(m[1]); } catch { continue; }
    const walkP = (o) => { if (Array.isArray(o)) return o.forEach(walkP); if (!o || typeof o !== 'object') return;
      if (o['@type'] === 'Product') { const handle = String(o.url || '').split('/products/').pop(); const it = [...byIdS.values()].find((x) => x.url === o.url || x.id === handle); if (!it) bad(`shop.html: JSON-LD product ${o.name} is not in the catalog`); else if (String(it.price) !== String(o.offers && o.offers.price)) bad(`shop.html: JSON-LD price for ${it.id} differs from the catalog (run node tools/build-shop-static.mjs)`); }
      for (const k in o) walkP(o[k]); };
    walkP(j);
  }
}
// Guide merch strips: prices and product links must match shop-catalog.json (regenerate: node tools/build-shop-static.mjs)
{
  const byMerch = new Map((cat.items || []).map((i) => [i.id, i]));
  const moneyM = (i) => `${i.from === true ? 'From ' : ''}$${Number.isInteger(i.price) ? i.price : Number(i.price).toFixed(2)}`;
  for (const f of ['beaches.html', 'masonboro-island.html', 'carolina-beach-boardwalk.html', 'things-to-do/sailboat-rides.html', 'things-to-do/paddleboard.html', 'things-to-do/beach-chairs.html', 'things-to-do/beach-picnics.html', 'things-to-do/fishing-charters.html']) {
    const h = fs.readFileSync(f, 'utf8');
    const region = h.match(/<!--SHOP-STATIC:beach-merch-[a-z0-9-]+-->([\s\S]*?)<!--\/SHOP-STATIC:beach-merch-[a-z0-9-]+-->/);
    if (!region || !region[1].includes('class="bms-card"')) bad(`${f}: beach merch strip is missing (run node tools/build-shop-static.mjs)`);
    else {
      const cards = [...region[1].matchAll(/<a class="bms-card" href="([^"]+)"[^>]*data-sl-product="([^"]+)"[\s\S]*?<span class="bms-price">([^<]*)<\/span>/g)];
      if (cards.length !== 3) bad(`${f}: beach merch strip has ${cards.length} cards, expected 3`);
      for (const m of cards) {
        const it = byMerch.get(m[2]);
        if (!it) bad(`${f}: beach merch ${m[2]} is not in shop-catalog.json`);
        else {
          if (m[1] !== `/shop/products/${it.id}`) bad(`${f}: beach merch ${it.id} link differs from /shop/products/${it.id}`);
          if (m[3] !== moneyM(it)) bad(`${f}: beach merch ${it.id} price "${m[3]}" differs from catalog "${moneyM(it)}"`);
          if (!/^https:\/\/cdn\.shopify\.com\//.test((region[1].match(new RegExp(`data-sl-product="${it.id}"[\\s\\S]*?<img src="([^"]+)"`)) || [])[1] || '')) bad(`${f}: beach merch ${it.id} image is not a Shopify CDN url`);
        }
      }
      if (!region[1].includes('Free US shipping on orders of $75 or more.')) bad(`${f}: beach merch shipping line missing`);
    }
  }
}
for (const f of ['size-guide.html', 'shipping-returns.html', 'gift-guide.html']) {
  if (!fs.existsSync(f)) { bad(`${f}: missing`); continue; }
  const t = fs.readFileSync(f, 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
  if (/[\u2013\u2014]|&mdash;|&ndash;|&#821[12];/.test(t)) bad(`${f}: em or en dash in visible copy`);
  if (/shore thing/i.test(t)) bad(`${f}: banned phrase`);
}
for (const f of fs.readdirSync('netlify/functions', { recursive: true })) {
  if (!/\.js$/.test(f)) continue;
  try { new vm.Script(fs.readFileSync('netlify/functions/' + f, 'utf8').replace(/^#!.*/, '')); } catch (e) { bad(`function ${f}: ${e.message}`); }
}
// ShoreList Direct: a directory under functions/ with index.js or <dir>.js would deploy as a stray function
for (const d of fs.readdirSync('netlify/functions', { withFileTypes: true })) {
  if (d.isDirectory() && (fs.existsSync(`netlify/functions/${d.name}/index.js`) || fs.existsSync(`netlify/functions/${d.name}/${d.name}.js`))) bad(`netlify/functions/${d.name}: would deploy as a function`);
}
// ShoreList Direct goods catalog: well formed, zero surprises
try {
  const goods = JSON.parse(fs.readFileSync('dropship-catalog.json', 'utf8'));
  const G = createRequire(import.meta.url)('../netlify/functions/_goods.js');
  const gid = new Set(), gsku = new Set();
  for (const i of goods.items || []) {
    if (gid.has(i.id)) bad(`dropship-catalog: duplicate id ${i.id}`); gid.add(i.id);
    for (const v of i.variants || []) { if (gsku.has(v.sku)) bad(`dropship-catalog: duplicate variant sku ${v.sku}`); gsku.add(v.sku); }
    for (const pr of G.itemProblems(i)) bad(`dropship-catalog ${i.id}: ${pr}`);
    if (i.status === 'live' && /draft|example|placeholder|REPLACE_WITH/i.test(JSON.stringify(i))) bad(`dropship-catalog ${i.id}: live item still holds draft or placeholder text`);
  }
  if (/[\u2013\u2014]/.test(JSON.stringify(goods))) bad('dropship-catalog: em or en dash');
  if (!/dropship-catalog\.json[\s\S]{0,60}status = 404/.test(fs.readFileSync('netlify.toml', 'utf8'))) bad('netlify.toml: dropship-catalog.json must be blocked from the public web');
  for (const f of ['goods-success.html']) { const t = fs.readFileSync(f, 'utf8').replace(/<script[\s\S]*?<\/script>/g, ''); if (/[\u2013\u2014]|&mdash;|&ndash;/.test(t)) bad(`${f}: em or en dash in visible copy`); }
} catch (e) { bad('dropship-catalog: ' + e.message); }
// operators: data/operators.json is the source; the committed public file must match what the builder makes
try { if (fs.readFileSync('operators-public.json', 'utf8') !== publicJson(loadOperators())) bad('operators-public.json is stale: run node tools/build-operators-public.mjs'); } catch (e) { bad('operators data: ' + e.message); }
for (const f of pages) { // every page that starts a checkout must load the attribution script
  const h = fs.readFileSync(f, 'utf8');
  if (/category-app\.js|create-guide-checkout|create-goods-checkout|shop-cart\.js/.test(h) && !/\/attrib\.js/.test(h)) bad(`${f}: starts checkout but does not load /attrib.js`);
}
// stated facts must match the site: category count, home FAQ markup vs visible text, no blanket claims
try {
  const nCat = fs.readdirSync('things-to-do').filter((f) => f.endsWith('.html') && f !== 'index.html' && f !== 'photo-credits.html').length;
  for (const f of ['index.html', 'llms.txt', 'things-to-do/index.html', 'wilmington-nc-faq.html']) {
    const t = fs.readFileSync(f, 'utf8').replace(/<style[\s\S]*?<\/style>/g, '');
    for (const m of t.matchAll(/\b(\d+)\+?\s+(?:[a-z]+ ){0,3}categories\b/gi)) {
      if (f === 'things-to-do/index.html' && /class="pg-eye">\d+ categor/.test(t.slice(Math.max(0, m.index - 16), m.index + 20))) continue; // per-group counts on the hub
      if (+m[1] !== nCat || /\+/.test(m[0])) bad(`${f}: says "${m[0]}" but there are ${nCat} things-to-do category pages`);
    }
  }
  const home = fs.readFileSync('index.html', 'utf8');
  const dec = (x) => x.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&rsquo;/g, '’').replace(/&nbsp;/g, ' ').replace(/&middot;/g, '·').replace(/\s+/g, ' ').trim();
  const ld = [...home.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => { try { return JSON.parse(m[1]); } catch { return null; } }).find((j) => j && j['@type'] === 'FAQPage');
  if (ld) for (const q of ld.mainEntity) {
    const m = home.match(new RegExp('<summary>' + q.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '<span[^>]*>\\+</span></summary><div class="faq-a-inner">([\\s\\S]*?)</div></details>'));
    if (!m) bad(`index.html: FAQ markup question not found in visible FAQ: ${q.name}`);
    else if (dec(m[1]) !== dec(q.acceptedAnswer.text)) bad(`index.html: FAQ markup and visible answer differ: ${q.name}`);
  }
  const guidesPage = fs.readFileSync('guides.html', 'utf8');
  const guideDesc = 'Printable PDF travel guides to Wilmington, NC and the beaches. $14 each, any 3 for $35, or the original four for $39. Instant download.';
  if (guideDesc.length > 160) bad('guides.html: description is over 160 characters');
  if (guidesPage.split(guideDesc).length - 1 !== 2) bad('guides.html: description is not on both the meta and og tags');
  const guideBlocks = [...guidesPage.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const guideFaq = guideBlocks.find((j) => j && j['@type'] === 'FAQPage');
  if (!guideFaq) bad('guides.html: missing FAQPage');
  const faqStart = guidesPage.indexOf('<div class="gd-faq">');
  const faqEnd = guidesPage.indexOf('</div>', faqStart);
  const faqHtml = faqStart >= 0 && faqEnd > faqStart ? guidesPage.slice(faqStart, faqEnd) : '';
  const pairs = [...faqHtml.matchAll(/<h3>([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>/g)];
  if (!guideFaq.mainEntity || guideFaq.mainEntity.length !== pairs.length) bad('guides.html: FAQPage question count does not match the visible Questions section');
  for (let i = 0; i < pairs.length; i++) {
    const q = guideFaq.mainEntity[i];
    if (dec(pairs[i][1]) !== q.name) bad('guides.html: FAQ question differs from the visible heading: ' + q.name);
    if (dec(pairs[i][2]) !== dec(q.acceptedAnswer && q.acceptedAnswer.text)) bad('guides.html: FAQ answer differs from the visible text: ' + q.name);
  }
  for (const p of guideBlocks.filter((j) => j && j['@type'] === 'Product' && j.sku)) {
    const id = 'guide-' + p.sku;
    if (!guidesPage.includes('id="' + id + '"')) continue;
    if (!p.offers || p.offers.url !== 'https://shorelist.net/guides#' + id) bad('guides.html: ' + p.sku + ' offer URL does not point at its card');
  }
  const liveN = Object.values(JSON.parse(fs.readFileSync('operators-public.json', 'utf8')).categories).flat().filter((t) => t.live).length;
  const six = home.match(/Founding Partner &nbsp;&middot;&nbsp; (\d+) tours/);
  if (six && +six[1] !== liveN) bad(`index.html: founding partner card says ${six[1]} tours but ${liveN} experiences are live in operators-public.json`);
  for (const f of pages) { const t = fs.readFileSync(f, 'utf8'); if (/We verify their business license|personally reviewed before going live|four local operators/i.test(t)) bad(`${f}: unsupported operator claim (license check, personal review or a fixed operator count)`); }
} catch (e) { bad('stated facts: ' + e.message); }
// homepage CSS is inlined from the .css sources: fail if index.html is stale
/* guard: no merge-conflict markers and every root script must parse (a broken sw.js silently kills offline support) */
for (const f of fs.readdirSync('.').filter((x) => /\.(js|mjs|html|css)$/.test(x) || x === '_headers')) {
  const t = fs.readFileSync(f, 'utf8');
  if (/^(<<<<<<<|>>>>>>>) /m.test(t) || /^=======$/m.test(t) && /^<<<<<<< /m.test(t)) bad(f + ': merge conflict markers present');
  if (/\.js$/.test(f)) { try { new vm.Script(t, { filename: f }); } catch (e) { bad(f + ': syntax error: ' + e.message); } }
}
// The committed service worker keeps a placeholder. Netlify stamps the deploy commit at build time.
{
  const sw = fs.readFileSync('sw.js', 'utf8');
  if (!/const VERSION = 'sl-build';/.test(sw)) bad('sw.js: VERSION must stay sl-build; Netlify stamps the deploy commit');
}
// Footer copyright year must match the current year in Wilmington, and the Netlify build must stamp it.
{
  const { copyrightYear, copyrightYears } = await import('./stamp-copyright-year.mjs');
  const year = copyrightYear();
  const stamp = fs.readFileSync('tools/stamp-sw-version.mjs', 'utf8');
  const netlify = fs.readFileSync('netlify.toml', 'utf8');
  if (!stamp.includes('stamp-copyright-year.mjs')) bad('tools/stamp-sw-version.mjs: Netlify build must stamp the copyright year');
  if (!/command\s*=\s*"node tools\/stamp-sw-version\.mjs"/.test(netlify)) bad('netlify.toml: build command must stay node tools/stamp-sw-version.mjs');
  for (const f of htmlFiles) {
    const h = fs.readFileSync(f, 'utf8');
    const years = copyrightYears(h);
    for (const found of years) if (found !== year) bad(`${f}: copyright year ${found} is not ${year}`);
    if (h.includes('Book a downtown walking tour') && /kp-card[^>]*>\s*<img[^>]+dune-path/.test(h)) bad(`${f}: walking tour card uses a dune path photo`);
    if (h.includes('This weekend in Wilmington') && /kp-card[^>]*>\s*<img[^>]+pier-surf/.test(h)) bad(`${f}: weekend card uses a surf photo`);
  }
}
try { const { execFileSync } = await import('node:child_process'); execFileSync('node', ['tools/inline-home-css.mjs', '--check'], { stdio: 'pipe' }); } catch (e) { bad('index.html: inlined homepage CSS is out of date (run node tools/inline-home-css.mjs)'); }
// content guard: no political slogans or lookalike phrasing anywhere in shipped site files (ShoreList is a local coastal shop)
{
  const BAD = /river\s*(?:to|2)\s*(?:the\s*)?sea|between the river and the (?:sea|ocean)|free palestine|intifada/i;
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (['node_modules', '.git', '.claude'].includes(e.name) ? [] : e.isDirectory() ? walk(d + '/' + e.name) : [d + '/' + e.name]));
  for (const f of walk('.')) if (/\.(html|js|json|xml|txt|css|webmanifest)$/.test(f) && f !== './tools/check-site.mjs' && BAD.test(fs.readFileSync(f, 'utf8'))) bad(`${f}: blocked political slogan or lookalike phrase`);
}

{
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (['node_modules', '.git', '.claude'].includes(e.name) ? [] : e.isDirectory() ? walk(d + '/' + e.name) : [d + '/' + e.name]));
  for (const f of walk('.').filter((p) => p.endsWith('.html'))) {
    const h = fs.readFileSync(f, 'utf8');
    for (const m of h.matchAll(/property="og:image" content="([^"]+)"/g)) {
      const url = m[1];
      let rel = '';
      if (url.startsWith('https://shorelist.net/')) rel = url.slice('https://shorelist.net'.length);
      else if (url.startsWith('/')) rel = url;
      else continue;
      rel = rel.split('?')[0];
      if (!rel || rel.endsWith('/')) continue;
      if (!fs.existsSync('.' + decodeURIComponent(rel))) bad(`${f}: og:image ${url} is not a file in the repo`);
    }
  }
}

{
  const setsFile = JSON.parse(fs.readFileSync('shop-sets.json', 'utf8'));
  const bySet = new Map((setsFile.sets || []).map((s) => [s.id, s]));
  const gift = 'Need a gift with no shipping wait? The <a href="/shop#gift-card">ShoreList Gift Card</a> arrives by email.';
  const guides = [
    ['guide/shark-tooth-hunting-wilmington-nc.html', 'carolina-beach-megalodon-set'],
    ['guides/kure-beach-sea-turtle-nesting.html', 'kure-beach-sea-turtle-set'],
    ['guides/masonboro-island-visitor-guide.html', 'kure-beach-sea-turtle-set'],
    ['guides/airlie-gardens-airlie-oak-wilmington-nc.html', 'airlie-oak-wilmington-set'],
    ['guides/wrightsville-beach-sea-oats-dunes.html', 'carolina-coast-sea-oats-set'],
  ];
  for (const [file, setId] of guides) {
    const html = fs.readFileSync(file, 'utf8');
    if (!html.includes(gift)) bad(file + ': missing the ShoreList Gift Card line');
    if (!html.includes("document.documentElement.setAttribute('data-xmas',x)")) bad(file + ': missing the gift card date switch');
    const set = setId ? bySet.get(setId) : null;
    if (!set) {
      if (/Buy the set together and save/.test(html)) bad(file + ': set line present but that set is not in shop-sets.json');
      continue;
    }
    const pct = set.percent || setsFile.percent;
    if (!html.includes(`Buy the set together and save ${pct}%.`)) bad(file + ': set line does not match shop-sets.json');
    for (const handle of set.handles) {
      if (!html.includes('/shop/products/' + handle)) bad(file + ': set piece missing ' + handle);
    }
  }
}

{
  const maps = JSON.parse(fs.readFileSync('tools/design-guides.json', 'utf8'));
  for (const item of cat.items) {
    const handle = String(item.url || '').split('/').filter(Boolean).pop();
    if (!handle) continue;
    const hit = maps.find((g) => new RegExp(g.match, 'i').test(handle + ' ' + (item.name || '')));
    if (!hit) continue;
    const file = 'shop/products/' + handle + '.html';
    const guideFile = hit.href.replace(/^\//, '');
    if (!fs.existsSync(guideFile + '.html') && !fs.existsSync(guideFile + '/index.html')) bad(file + ': design guide missing ' + hit.href);
    const html = fs.readFileSync(file, 'utf8');
    const line = '<p class="pp-guide">' + hit.before + '<a href="' + hit.href + '">' + hit.link + '</a></p>';
    const n = html.split(line).length - 1;
    if (n !== 1) bad(file + ': ' + hit.id + ' guide line appears ' + n + ' times');
    if (/[–—]/.test(line)) bad(file + ': design guide line has an em or en dash');
  }
}

{
  const shop = fs.readFileSync('shop.html', 'utf8');
  const start = shop.indexOf('id="gift-card"');
  const end = shop.indexOf('<!--/SHOP-STATIC:giftcard-->', start);
  const block = start >= 0 && end > start ? shop.slice(start, end) : '';
  const line = '<p class="gcard-guides"><a href="/guides">Want something smaller? Send a $14 printable Wilmington guide that downloads instantly</a>, or <a href="/guides#pick3-h">pick any 3 for $35</a>.</p>';
  if (block.split(line).length - 1 !== 1) bad('shop.html: gift guide line appears ' + (block.split(line).length - 1) + ' times inside #gift-card');
  if (/[–—]/.test(line)) bad('shop.html: gift guide line has an em or en dash');
  const guides = fs.readFileSync('guides.html', 'utf8');
  if (!guides.includes('id="pick3-h"')) bad('shop.html: /guides#pick3-h does not resolve');
  if (shop.split('class="gcard-guides"').length - 1 !== 1) bad('shop.html: gift guide line appears outside #gift-card');
}

{
  const gifts = JSON.parse(fs.readFileSync('tools/print-gift-guides.json', 'utf8'));
  const guidesPage = fs.readFileSync('guides.html', 'utf8');
  const wanted = new Set();
  for (const gift of gifts) {
    const file = 'shop/products/' + gift.handle + '.html';
    const id = String(gift.href).split('#')[1];
    if (!id || !guidesPage.includes('id="' + id + '"')) bad(file + ': gift guide anchor missing ' + gift.href);
    const line = '<p class="pp-gift">Giving this as a gift? Add <a href="' + gift.href + '">' + gift.title + '</a>, a $14 printable trip guide that downloads instantly.</p>';
    if (/[–—]/.test(line)) bad(file + ': gift guide line has an em or en dash');
    const html = fs.readFileSync(file, 'utf8');
    const n = html.split(line).length - 1;
    if (n !== 1) bad(file + ': gift guide line appears ' + n + ' times');
    wanted.add(file);
  }
  for (const file of fs.readdirSync('shop/products')) {
    if (!file.endsWith('.html')) continue;
    const rel = 'shop/products/' + file;
    if (wanted.has(rel)) continue;
    const html = fs.readFileSync(rel, 'utf8');
    if (html.includes('Giving this as a gift?')) bad(rel + ': unexpected gift guide line');
  }
}

// Speculation Rules: Chrome silently drops a rule with an unknown key, and in a pattern string an unescaped ? or # starts the query or hash part, so "/*?*" matches every link. Both mistakes kept prerender off from #83 until this check.
{
  const rules = JSON.parse(fs.readFileSync('speculation-rules.json', 'utf8'));
  const ruleKeys = new Set(['source', 'urls', 'where', 'requires', 'target_hint', 'referrer_policy', 'relative_to', 'eagerness', 'expects_no_vary_search', 'tag']);
  const walkWhere = (w, at) => {
    if (!w || typeof w !== 'object') return bad(`speculation-rules.json ${at}: bad predicate`);
    for (const k of Object.keys(w)) if (!['and', 'or', 'not', 'href_matches', 'selector_matches', 'relative_to'].includes(k)) bad(`speculation-rules.json ${at}: unknown predicate key "${k}"`);
    for (const k of ['and', 'or']) if (w[k]) w[k].forEach((x, i) => walkWhere(x, `${at}.${k}[${i}]`));
    if (w.not) walkWhere(w.not, at + '.not');
    for (const pat of [].concat(w.href_matches || [])) if (typeof pat === 'string' && /(^|[^\\])[?#]/.test(pat)) bad(`speculation-rules.json ${at}: "${pat}" has an unescaped ? or #, which turns it into a query or hash pattern`);
  };
  for (const action of Object.keys(rules)) {
    if (!['prefetch', 'prerender'].includes(action)) { bad(`speculation-rules.json: unknown action "${action}"`); continue; }
    rules[action].forEach((r, i) => {
      for (const k of Object.keys(r)) if (!ruleKeys.has(k)) bad(`speculation-rules.json ${action}[${i}]: unknown key "${k}" makes Chrome skip the rule`);
      if (r.where) walkWhere(r.where, `${action}[${i}].where`);
      if (/cart|checkout|account|login|admin/i.test(JSON.stringify(r.urls || []) + JSON.stringify(r.where?.href_matches || '') + JSON.stringify(r.where?.and?.filter((x) => !x.not) || ''))) bad(`speculation-rules.json ${action}[${i}]: never speculate on cart, checkout, account or admin routes`);
      if (r.eagerness === 'immediate' || r.eagerness === 'eager') bad(`speculation-rules.json ${action}[${i}]: keep eagerness moderate or conservative`);
    });
  }
}

// events.html hero "Updated" line is generated from events-data.json. A date left outside EV-UPDATED goes stale.
{
  const evHtml = fs.readFileSync('events.html', 'utf8');
  const a = evHtml.indexOf('<!--EV-UPDATED-->'), b = evHtml.indexOf('<!--/EV-UPDATED-->');
  const iso = String(JSON.parse(fs.readFileSync('events-data.json', 'utf8')).updated || '');
  if (a < 0 || b < a) bad('events.html: EV-UPDATED markers missing, so the hero Updated line can go stale');
  else if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) bad('events-data.json: updated must be YYYY-MM-DD');
  else {
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const dows = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const x = new Date(iso + 'T12:00:00Z');
    const expect = dows[x.getUTCDay()] + ', ' + months[x.getUTCMonth()] + ' ' + x.getUTCDate() + ', ' + x.getUTCFullYear();
    const m = evHtml.slice(a, b).match(/<p class="ev-updated">Updated ([A-Za-z]+, [A-Za-z]+ \d{1,2}, \d{4}) ET\.<\/p>/);
    if (!m) bad('events.html: hero Updated line missing inside EV-UPDATED');
    else if (m[1] !== expect) bad('events.html: hero Updated date is ' + m[1] + ' but events-data.json updated is ' + iso + ' (' + expect + ')');
  }
}

// Product snippets: every AggregateOffer on the site, including shop pages that the
// root page list does not walk, must carry a numeric highPrice.
for (const f of htmlFiles) {
  const h = fs.readFileSync(f, 'utf8');
  for (const m of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    let j; try { j = JSON.parse(m[1]); } catch { continue; }
    const walkOffer = (o) => {
      if (Array.isArray(o)) return o.forEach(walkOffer);
      if (!o || typeof o !== 'object') return;
      const t = [].concat(o['@type'] || []).join(',');
      if (t === 'AggregateOffer') {
        if (o.highPrice === undefined || o.highPrice === null || o.highPrice === '') bad(`${f}: AggregateOffer missing highPrice`);
        else if (!Number.isFinite(Number(o.highPrice))) bad(`${f}: AggregateOffer highPrice is not numeric`);
        else if (o.lowPrice !== undefined && Number(o.highPrice) < Number(o.lowPrice)) bad(`${f}: AggregateOffer highPrice is below lowPrice`);
      }
      for (const k in o) walkOffer(o[k]);
    };
    walkOffer(j);
  }
}

if (fails.length) { console.error(fails.join('\n')); process.exit(1); }
console.log(`ok: ${pages.length} pages, ${cat.items.length} products`);
