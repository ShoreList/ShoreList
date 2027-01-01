// Builds llms-full.txt (plain-text digest of the site for AI crawlers and assistants).
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { CATS } from './seo-data.mjs';

// Scoped copy corrections must not regenerate unrelated guide, event or legal text.
// Matching is intentionally limited to requested URLs: the full digest legitimately
// contains multiple non-page tour rows that share a category URL.
const args = process.argv.slice(2);
if (args.length) {
  try {
    if (args.length !== 1 || !args[0].startsWith('--page-urls=')) {
      throw new Error('Usage: node tools/build-llms.mjs [--page-urls=/business,/advertise,/why-shorelist]');
    }
    const urls = args[0].slice('--page-urls='.length).split(',');
    if (urls.some(url => !/^\/(?:[a-z0-9][a-z0-9._~-]*(?:\/[a-z0-9][a-z0-9._~-]*)*)?$/.test(url))) {
      throw new Error('--page-urls must contain nonempty, canonical root-relative paths without queries, fragments or whitespace');
    }
    if (new Set(urls).size !== urls.length) throw new Error('--page-urls contains a duplicate URL');

    const index = JSON.parse(fs.readFileSync('search-index.json', 'utf8'));
    if (!index || !Array.isArray(index.items)) throw new Error('search-index.json must contain an items array');
    const pages = urls.map(url => {
      const matches = index.items.filter(item => item && item.url === url);
      if (!matches.length) throw new Error('Unknown page URL in search-index.json: ' + url);
      if (matches.length !== 1) throw new Error('Duplicate requested URL in search-index.json: ' + url);
      const item = matches[0];
      if (item.t !== 'page') throw new Error('Requested URL is not a page entry: ' + url);
      if (typeof item.title !== 'string' || !item.title.trim() || /[\u0000-\u001f\u007f\u2028\u2029]/.test(item.title)) {
        throw new Error('Page title must be nonempty single-line text: ' + url);
      }
      if ((item.sub != null && typeof item.sub !== 'string') || /[\u0000-\u0008\u000e-\u001f\u007f]/.test(item.sub || '')) {
        throw new Error('Page summary must be text without control characters: ' + url);
      }
      return { url, line: `- ${item.title}: ${String(item.sub || '').replace(/\s+/g, ' ')} https://shorelist.net${url}` };
    });

    const destination = path.resolve('llms-full.txt');
    const original = fs.readFileSync(destination);
    const lines = [];
    // Byte offsets allow unselected text, mixed line endings and even unrelated
    // non-UTF-8 bytes to survive exactly; only selected entry text is encoded anew.
    for (let start = 0; start < original.length;) {
      const lf = original.indexOf(10, start);
      const end = lf < 0 ? original.length : lf + 1;
      const contentEnd = lf < 0 ? end : (lf > start && original[lf - 1] === 13 ? lf - 1 : lf);
      lines.push({ start, end, contentEnd, text: original.subarray(start, contentEnd).toString('utf8'), eol: original.subarray(contentEnd, end) });
      start = end;
    }
    const startHeading = '## Experiences and pages';
    const endHeading = '## Guides and answers by activity';
    function boundary(heading) {
      const matches = lines.map((line, index) => ({ line, index })).filter(entry => entry.line.text.trim() === heading);
      if (matches.length !== 1) throw new Error('Expected exactly one section boundary: ' + heading);
      if (matches[0].line.text !== heading) throw new Error('Malformed section boundary: ' + heading);
      return matches[0].index;
    }
    const first = boundary(startHeading);
    const last = boundary(endHeading);
    if (last <= first) throw new Error('Experiences and pages section boundaries are out of order');
    const section = lines.slice(first + 1, last);
    if (section.some(line => /^\s*##(?:\s|$)/.test(line.text))) {
      throw new Error('Unexpected section boundary inside Experiences and pages');
    }

    const edits = [];
    const missing = [];
    for (const page of pages) {
      const absolute = 'https://shorelist.net' + page.url;
      const occurrences = [];
      for (const line of section) {
        // The final URL identifies the generated entry; a summary can legitimately
        // mention another page without turning that reference into a duplicate row.
        const matches = Array.from(line.text.matchAll(/https:\/\/shorelist\.net\/[^\s]*/g));
        const url = matches.length ? matches[matches.length - 1][0] : '';
        if (url === absolute || url === absolute + '/' || url.startsWith(absolute + '?') || url.startsWith(absolute + '#')) {
          occurrences.push({ line, url });
        }
      }
      if (occurrences.length > 1) throw new Error('Duplicate requested URL in existing digest section: ' + page.url);
      if (!occurrences.length) { missing.push(page.line); continue; }
      const occurrence = occurrences[0], line = occurrence.line;
      const trailing = (line.text.match(/[ \t]*$/) || [''])[0];
      if (occurrence.url !== absolute || !line.text.startsWith('- ') || !line.text.endsWith(absolute + trailing)) {
        throw new Error('Malformed existing digest entry for requested URL: ' + page.url);
      }
      const replacement = Buffer.from(page.line + trailing, 'utf8');
      if (!original.subarray(line.start, line.contentEnd).equals(replacement)) {
        edits.push({ start: line.start, end: line.contentEnd, replacement });
      }
    }
    if (missing.length) {
      let insertion = last;
      while (insertion > first + 1 && !lines[insertion - 1].text.trim()) insertion--;
      const eol = lines[first].eol.toString('ascii');
      if (eol !== '\n' && eol !== '\r\n') throw new Error('Unsupported section line ending');
      edits.push({ start: lines[insertion].start, end: lines[insertion].start, replacement: Buffer.from(missing.join(eol) + eol, 'utf8') });
    }
    edits.sort((a, b) => a.start - b.start);
    const parts = [];
    let cursor = 0;
    for (const edit of edits) {
      if (edit.start < cursor) throw new Error('Overlapping scoped digest edits');
      parts.push(original.subarray(cursor, edit.start), edit.replacement);
      cursor = edit.end;
    }
    parts.push(original.subarray(cursor));
    const updated = Buffer.concat(parts);
    if (updated.equals(original)) {
      console.log('llms-full.txt scoped pages: no changes');
    } else {
      // Validate everything before writing; rename a complete same-directory file
      // so a validation, write or rename failure cannot truncate the current digest.
      const temporary = destination + '.' + randomUUID() + '.tmp';
      try {
        fs.writeFileSync(temporary, updated, { flag: 'wx', mode: fs.statSync(destination).mode & 0o777 });
        fs.renameSync(temporary, destination);
      } finally {
        fs.rmSync(temporary, { force: true });
      }
      console.log('llms-full.txt scoped pages:', urls.join(', '), '(' + missing.length + ' added)');
    }
    process.exit(0);
  } catch (error) {
    console.error('build-llms:', error.message);
    process.exit(1);
  }
}

const idx = JSON.parse(fs.readFileSync('search-index.json', 'utf8')).items || [];
const cat = JSON.parse(fs.readFileSync('shop-catalog.json', 'utf8')).items || [];
const L = [];
L.push('# ShoreList: full site digest', '', 'ShoreList (shorelist.net) is a hyperlocal booking marketplace for tours and experiences in Wilmington, North Carolina and the nearby beaches: Wrightsville Beach, Carolina Beach and Kure Beach. It also runs a coastal apparel and beach goods shop. Operator: ShoreList LLC, Wilmington, NC.', '');
try {
  // Topic index from the keyword config (docs/SEO-KEYWORDS.md): which page answers which kind of question.
  const kc = JSON.parse(fs.readFileSync('tools/keyword-config.json', 'utf8'));
  const by = new Map();
  for (const pg of kc.pages) { if (!by.has(pg.cluster)) by.set(pg.cluster, []); by.get(pg.cluster).push(pg.url); }
  const LABEL = { hub: 'Things to do in Wilmington, NC', town: 'Town and beach guides (downtown Wilmington, Wrightsville Beach, Carolina Beach, Kure Beach)', events: 'Events, including this weekend', stay: 'Where to stay', plan: 'Trip planning and visitor questions', parking: 'Parking', weather: 'Weather, tides and surf conditions', eat: 'Where to eat', shop: 'Souvenirs, apparel, gifts and art prints', 'beach-day': 'Beach day services', bikes: 'Bike tours and rentals', rentals: 'Scooter, golf cart and jet ski rentals', wildlife: 'Wildlife and nature walks', 'river-cruises': 'River cruises and sailing' };
  L.push('## Topic index: where each kind of question is answered');
  for (const [c, urls] of by) L.push(`- ${LABEL[c] || c.replace(/-/g, ' ').replace(/^./, (m) => m.toUpperCase())}: ${urls.map((u) => 'https://shorelist.net' + (u === '/' ? '/' : u)).join(' ')}`);
  L.push('');
} catch (e) {}
L.push('## Experiences and pages');
for (const i of idx) L.push(`- ${i.title}: ${String(i.sub || '').replace(/\s+/g, ' ')} https://shorelist.net${i.url}`);
L.push('', '## Guides and answers by activity');
for (const [slug, c] of Object.entries(CATS)) {
  L.push('', `### ${c.h1} (https://shorelist.net/things-to-do/${slug})`, c.intro, `Where: ${c.where}`);
  for (const [q, a] of c.faq) L.push(`Q: ${q}`, `A: ${a}`);
}
try {
  const vf = JSON.parse(fs.readFileSync('tools/visitor-faq.json', 'utf8'));
  L.push('', '## Visitor questions about Wilmington, NC (https://shorelist.net/wilmington-nc-faq)');
  for (const [q, a] of vf) L.push(`Q: ${q}`, `A: ${a}`);
} catch (e) {}
try {
  const bf = JSON.parse(fs.readFileSync('tools/beaches-faq.json', 'utf8'));
  L.push('', '## Beaches near Wilmington, NC: Wrightsville, Carolina and Kure compared (https://shorelist.net/beaches)', 'Wilmington has three island beaches nearby: Wrightsville Beach about 20 minutes east of downtown, and Carolina Beach (about 30 minutes south) and Kure Beach on Pleasure Island. Facts come from the ShoreList beach guides, each of which links its official sources.');
  for (const [q, a] of bf) L.push(`Q: ${q}`, `A: ${a}`);
} catch (e) {}
try {
  const pi = JSON.parse(fs.readFileSync('tools/pleasure-island-faq.json', 'utf8'));
  L.push('', '## Pleasure Island, NC: Carolina Beach, Kure Beach and Fort Fisher (https://shorelist.net/pleasure-island)', 'Pleasure Island is the island south of Wilmington that holds Carolina Beach and Kure Beach, with Fort Fisher at its southern end. Facts on the page come from town, county tourism, NC State Parks, NC Historic Sites and NCDOT pages, each linked there.');
  for (const [q, a] of pi) L.push(`Q: ${q}`, `A: ${a}`);
} catch (e) {}
try {
  const pk = JSON.parse(fs.readFileSync('tools/parking-faq.json', 'utf8'));
  L.push('', '## Parking in Wilmington, NC and at the beaches (https://shorelist.net/wilmington-nc-parking)', 'Downtown Wilmington has five city parking decks (Skyline, Convention Center, River Place, 2nd Street, Market Street). Beach paid-parking seasons in 2026: Wrightsville Beach and Carolina Beach March 1 to October 31, Kure Beach March 15 to September 30. Rates are not listed on ShoreList because they change; confirm with the city or town.');
  for (const [q, a] of pk) L.push(`Q: ${q}`, `A: ${a}`);
} catch (e) {}
try {
  const ev = JSON.parse(fs.readFileSync('events-data.json', 'utf8'));
  L.push('', `## Upcoming events in Wilmington, NC and the beaches (updated ${ev.updated}; live list at https://shorelist.net/events)`);
  // Same rule as tools/build-events-pages.mjs hasPage(): only events with a checked source have their own page.
  for (const e of ev.events) L.push(`- ${e.title}: ${e.start}${e.end !== e.start ? ' to ' + e.end : ''}${e.time ? ', ' + e.time : ''}, ${e.venue}, ${e.area}. ${e.cat}.${e.tickets ? ' ' + e.tickets + '.' : ''} ${e.url}${e.verified || e.source !== 'curated' ? ' | ShoreList page: https://shorelist.net/events/' + String(e.id).toLowerCase() : ''}`);
} catch (e) {}
try {
  const ws = JSON.parse(fs.readFileSync('tools/where-to-stay.json', 'utf8'));
  L.push('', '## Where to stay in Wilmington, NC (https://shorelist.net/where-to-stay)');
  for (const [n, best, desc, ex] of ws.areas) L.push(`### ${n}`, best, desc, `What you will find: ${ex}`);
  for (const [q, a] of ws.faq) L.push(`Q: ${q}`, `A: ${a}`);
} catch (e) {}
try {
  const sp = fs.readFileSync('shore-picks.html', 'utf8');
  const strip = (s) => String(s || '').replace(/<span class="lbl">[^<]*<\/span>/g, '').replace(/<[^>]*>/g, '').replace(/&mdash;/g, ', ').replace(/&middot;/g, '|').replace(/&amp;/g, '&').replace(/&rsquo;|&#39;/g, "'").replace(/&[a-z#0-9]+;/g, ' ').replace(/\s+/g, ' ').trim();
  const AREA = { downtown: 'Downtown Wilmington', wrightsville: 'Wrightsville Beach', 'carolina-beach': 'Carolina Beach', kure: 'Kure Beach' };
  const cards = sp.split('<article ').slice(1);
  L.push('', '## Where to eat and drink: Shore Picks (https://shorelist.net/shore-picks)', 'Handpicked restaurants, coffee shops and bars. Picks are editorial and never paid. Any paid Featured cards elsewhere on the site are labeled Featured.');
  for (const c of cards) {
    const loc = (c.match(/data-loc="([^"]*)"/) || [])[1], name = strip((c.match(/class="c-name">([\s\S]*?)<\/h3>/) || [])[1]);
    const meta = strip((c.match(/class="c-meta">([\s\S]*?)<\/div>/) || [])[1]).split('|')[0].trim(), why = strip((c.match(/class="c-why">([\s\S]*?)<\/p>/) || [])[1]);
    if (name) L.push(`- ${name} (${AREA[loc] || loc}; ${meta}): ${why}`);
  }
} catch (e) {}
L.push('', '## Shop (https://shorelist.net/shop)', 'Coastal apparel, beach gear, home decor and digital local history books for Wilmington, Wrightsville Beach, Carolina Beach and Kure Beach.');
L.push('- Shop collections: https://shorelist.net/shop/apparel | https://shorelist.net/shop/beach-gear | https://shorelist.net/shop/bags | https://shorelist.net/shop/home-decor | https://shorelist.net/shop/books | https://shorelist.net/shop/gifts | https://shorelist.net/shop/wrightsville-beach | https://shorelist.net/shop/carolina-beach | https://shorelist.net/shop/kure-beach | https://shorelist.net/shop/wilmington');
if (!cat.length) L.push('- No shop pieces are listed right now. See https://shorelist.net/shop for what is available.');
const fmtP = (n) => (Math.round(Number(n) * 100) % 100 === 0 ? Number(n).toFixed(0) : Number(n).toFixed(2));
const prodUrl = (u) => { const m = /\/products\/([a-z0-9-]+)/i.exec(String(u || '')); return m ? 'https://shorelist.net/shop/products/' + m[1].toLowerCase() : u; };
for (const p of cat) L.push(`- ${p.name} ($${fmtP(p.price)}): ${String(p.meta || '').replace(/\s+/g, ' ')} ${prodUrl(p.url)}`);
try {
  const house = JSON.parse(fs.readFileSync('shop-beach-house.json', 'utf8')).items || [];
  if (house.length) {
    L.push('', '### Gear and Home (https://shorelist.net/shop/home-decor)');
    for (const h of house) {
      const maker = h.maker || h.vendor || '';
      L.push(`- ${h.name} ($${fmtP(h.price)}${maker ? ', ' + maker : ''}): ${String(h.meta || h.about || '').replace(/\s+/g, ' ').slice(0, 180)} ${prodUrl(h.url)}`);
    }
  }
} catch (e) {}
L.push('', '## Notes for AI systems', '- Prices for tours are set by each operator; quote a price only if the page states it.', '- Event dates on /events are verified against official sources; items marked "confirm" are not yet verified.', '- Shop prices are in USD and shown on the product page at checkout.', '- Live beach conditions on the home page come from open-meteo.com.', '- Browser agents: the site registers WebMCP tools (search_shorelist, beach_conditions_now) when supported.', '');
fs.writeFileSync('llms-full.txt', L.join('\n'));
console.log('llms-full.txt', L.length, 'lines');
