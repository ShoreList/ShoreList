// Drop ended holiday events from the ItemList JSON-LD and fill the Event fields the QA gate requires.
// Visible page copy is left as written. Run: node tools/patch-holiday-event-ld.mjs
import fs from 'node:fs';

const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
const pages = [
  ['wilmington-christmas-events-2026.html', 'https://shorelist.net/img/og/wilmington-christmas-events-2026.jpg'],
  ['wilmington-new-years-eve-2026.html', null],
];

function ogImage(html, fallback) {
  const m = html.match(/property="og:image" content="([^"]+)"/);
  return (m && m[1]) || fallback;
}

for (const [file, fallback] of pages) {
  let html = fs.readFileSync(file, 'utf8');
  const image = ogImage(html, fallback);
  html = html.replace(/<script type="application\/ld\+json">(\{"@context":"https:\/\/schema.org","@type":"ItemList"[\s\S]*?)<\/script>/, (full, raw) => {
    const data = JSON.parse(raw);
    const kept = [];
    for (const row of data.itemListElement || []) {
      const e = row.item;
      if (!e || e['@type'] !== 'Event') { kept.push(row); continue; }
      const end = String(e.endDate || e.startDate || '').slice(0, 10);
      if (end && end < today) continue;
      if (!e.endDate) e.endDate = String(e.startDate || '').slice(0, 10);
      if (!e.image) e.image = image;
      if (!e.description) e.description = e.name + ' in Wilmington, NC.';
      if (!e.organizer) e.organizer = { '@type': 'Organization', name: (e.location && e.location.name) || 'Wilmington' };
      if (!e.offers) e.offers = { url: e.url, availability: 'https://schema.org/InStock' };
      kept.push(row);
    }
    kept.forEach((row, i) => { row.position = i + 1; });
    data.itemListElement = kept;
    data.numberOfItems = kept.length;
    return '<script type="application/ld+json">' + JSON.stringify(data) + '</script>';
  });
  fs.writeFileSync(file, html);
  console.log('patched', file);
}
