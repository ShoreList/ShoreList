// Reads data/guide/*.json (JSON arrays from the Dec 3, 2026 check) and writes guide/*.html.
// Run: node tools/build-guide-hubs.mjs
// Header-only repair, preserving the released page copy, links and sitemap:
// node tools/build-guide-hubs.mjs --navigation-only
// Refresh only the business directory introduction from COPY below:
// node tools/build-guide-hubs.mjs --business-introduction-only
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DATA = path.join(ROOT, 'data', 'guide');
const OUT = path.join(ROOT, 'guide');
const SITE = 'https://shorelist.net';
const MIN_INDEX = 5;

const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slug = (s) => String(s).toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);

const FEATURED = [
  ['boat-rentals-rides', 'Boat Rentals and Rides'],
  ['events', 'Events'],
  ['beaches', 'Beaches'],
  ['kids-families', 'Kids and Families'],
  ['things-to-do', 'Things to Do'],
  ['businesses', 'Local Businesses'],
];
const MORE = [
  ['running', 'Running'],
  ['biking', 'Biking'],
];
const HUBS = FEATURED.concat(MORE);

const PHOTOS = {
  events: { src: '/img/hero/riverwalk-bridge-1080.webp', w: 1080, h: 771, alt: 'The Wilmington Riverwalk and the Cape Fear Memorial Bridge at dusk', credit: 'Photo: Unexpected Snacks, CC BY-SA 4.0, via Wikimedia Commons.' },
  'things-to-do': { src: '/img/hero/riverwalk-bridge-1080.webp', w: 1080, h: 771, alt: 'The Wilmington Riverwalk and the Cape Fear Memorial Bridge at dusk', credit: 'Photo: Unexpected Snacks, CC BY-SA 4.0, via Wikimedia Commons.' },
  businesses: { src: '/img/hero/riverwalk-bridge-1080.webp', w: 1080, h: 771, alt: 'The Wilmington Riverwalk and the Cape Fear Memorial Bridge at dusk', credit: 'Photo: Unexpected Snacks, CC BY-SA 4.0, via Wikimedia Commons.' },
  beaches: { src: '/img/hero/wb-banks-1280.webp', w: 1280, h: 960, alt: 'Banks Channel and the pier at Wrightsville Beach under a blue sky', credit: 'Photo: Gerry Dincher, CC BY-SA 2.0, via Wikimedia Commons.' },
  'kids-families': { src: '/img/hero-mobile/wb-ocean.webp', w: 960, h: 640, alt: 'The ocean at Wrightsville Beach', credit: 'Photo: DiscoA340, CC BY-SA 4.0, via Wikimedia Commons.' },
  running: { src: '/img/hero-mobile/cb-dunes.webp', w: 960, h: 720, alt: 'Dunes and beach grass at Carolina Beach', credit: 'Photo: Mx. Granger, CC0, via Wikimedia Commons.' },
  biking: { src: '/img/hero-mobile/ff-oaks.webp', w: 960, h: 720, alt: 'Live oaks at Fort Fisher State Historic Site', credit: 'Photo: Staniulis, CC0, via Wikimedia Commons.' },
  'boat-rentals-rides': { src: '/img/hero/wb-banks-1280.webp', w: 1280, h: 960, alt: 'Banks Channel and the pier at Wrightsville Beach under a blue sky', credit: 'Photo: Gerry Dincher, CC BY-SA 2.0, via Wikimedia Commons.' },
};

const COPY = {
  events: {
    h1: 'Events in Wilmington',
    title: 'Wilmington Events Directory | ShoreList',
    desc: 'Dated Wilmington, NC events from December 2026 through March 2027, each checked on an official page on Dec. 3, 2026.',
    lede: 'Events whose published dates overlap December 2026 through March 2027.',
    notes: [],
    prose: [
      'Each card is one event whose dates were on an official page when this file was checked on Dec. 3, 2026. The name, category, area, address, hours, website, source link, and last verified date are the fields in events.json. Start and end dates are included. Hours stay blank only when the source did not publish them.',
      'The weekend calendar, with its own grouping, stays on the events page. Confirm tickets on the source link before you go. Venues in this list include Airlie Gardens, Cameron Art Museum, and the Wilmington Riverwalk.',
    ],
  },
  'things-to-do': {
    h1: 'Things to do in Wilmington',
    title: 'Wilmington Things to Do Directory | ShoreList',
    desc: 'Museums, parks, and tours in Wilmington, NC, checked on official pages on Dec. 3, 2026, with hours only when the source published them.',
    lede: 'Places and tours with an official page, checked Dec. 3, 2026.',
    notes: ['The North Carolina Aquarium at Fort Fisher is closed for a multi-year renovation and expansion. The aquarium closed May 26, 2026.'],
    prose: [
      'These rows are the things-to-do file from the Dec. 3 check. A card shows the name, category, area, address, hours, website, source link, and the date that source was read. If hours are blank, the source did not publish them.',
      'Bookable experiences on ShoreList stay on the things to do category pages. This directory does not take their place. The Wilmington Riverwalk and the Battleship North Carolina are among the places named in the file.',
    ],
  },
  'kids-families': {
    h1: 'Kids and families in Wilmington',
    title: 'Kids and Families in Wilmington | ShoreList',
    desc: 'Family museums, parks, and programs in Wilmington, NC, checked on official pages on Dec. 3, 2026, including the aquarium closure.',
    lede: 'Family listings from official pages, checked Dec. 3, 2026.',
    notes: ['The North Carolina Aquarium at Fort Fisher is closed for a multi-year renovation and expansion. The aquarium closed May 26, 2026.'],
    prose: [
      'This chapter is the kids and families file. It includes museums, parks, and programs whose own pages were read on Dec. 3, 2026. Hours are copied only when that page published them.',
      'The Children\'s Museum of Wilmington and Cameron Art Museum are in the file. The Wilmington Riverwalk is named where a listing uses it as the place. This page does not add programs that were marked TBD.',
    ],
  },
  running: {
    h1: 'Running in Wilmington',
    title: 'Running in Wilmington, NC | ShoreList',
    desc: 'Running routes, tracks, and parks in Wilmington, NC, with distances and hours taken from official pages checked Dec. 3, 2026.',
    lede: 'Routes and parks whose official pages were read on Dec. 3, 2026.',
    notes: [],
    prose: [
      'Each card is a running route, track, or park from the running file. Distance, surface, and hours appear only when the source published them. Nothing here is a guessed loop.',
      'The list names the Wilmington Riverwalk and Carolina Beach State Park where those places are the route. Use the source link for a map or a closure before you go.',
    ],
  },
  biking: {
    h1: 'Biking in Wilmington',
    title: 'Biking in Wilmington, NC | ShoreList',
    desc: 'Bike trails and routes in Wilmington, NC, checked on official pages on Dec. 3, 2026. Rental shops without posted winter hours were left out.',
    lede: 'Trails and routes from official pages, checked Dec. 3, 2026.',
    notes: ['Winter hours are thin for rentals. Dedicated bike-rental shops did not have published winter hours in this check, aside from the state-park concession note.'],
    prose: [
      'This list is trail and route heavy. A card uses the name, category, area, address, hours, website, and source from biking.json. Carolina Beach State Park is included, with the park hours the official listing published.',
      'The Wilmington Riverwalk is not repeated here unless a row names it. Ask a shop before you assume a rental is open in December.',
    ],
  },
  'boat-rentals-rides': {
    h1: 'Boat rentals and rides',
    title: 'Boat Rentals and Rides in Wilmington | ShoreList',
    desc: 'Kayak, boat, and ferry listings in Wilmington, NC with a December schedule or a year-round ramp, checked Dec. 3, 2026.',
    lede: 'Operators and ramps with a published December or year-round schedule.',
    notes: ['Winter hours are thin. Kayak, jet ski, and pontoon operators without a verifiable winter schedule were left out. The Carolina Beach State Park marina is listed, and the private rental concession\'s own winter hours were not posted.'],
    prose: [
      'These ten rows are the boat file from the Dec. 3 check. A tour is not relabeled as a rental. Hours are the hours the official page printed, including a marina schedule when that is what was published.',
      'The Wilmington Riverwalk and Carolina Beach State Park appear where a listing uses them. Banks Channel is the sheltered water at Wrightsville Beach and is named only when a source does. Booking for a live ShoreList experience still happens on that experience\'s category page.',
    ],
  },
  beaches: {
    h1: 'Beaches near Wilmington',
    title: 'Wilmington Beaches Directory | ShoreList',
    desc: 'Beach accesses, strands, and parks at Wrightsville Beach, Carolina Beach, and Kure Beach, checked on town and state pages on Dec. 3, 2026.',
    lede: 'Accesses and strands from town and state pages, checked Dec. 3, 2026.',
    notes: ['Freeman Park\'s north end is closed to vehicles, and overnight camping is suspended. That is the town notice in this file, checked Dec. 3, 2026.'],
    prose: [
      'The beaches file lists strands, numbered accesses, and parks. Addresses and restroom hours are copied from the town or state page. Paid parking seasons are included only when that page stated them.',
      'Wrightsville Beach Park, the Carolina Beach Boardwalk, and Fort Fisher State Recreation Area are among the names in the file. The longer town guides stay on their own pages. This chapter adds the checked access list beside them.',
    ],
  },
  businesses: {
    h1: 'Local businesses in Wilmington',
    title: 'Wilmington Local Businesses | ShoreList',
    desc: 'Visitor desks, museums shops, and services in Wilmington, NC with an address and a source page checked on Dec. 3, 2026.',
    lede: 'Businesses whose official pages were read on Dec. 3, 2026.',
    notes: [],
    prose: [
      'Find visitor services, tours, shops, cafes and attractions in Wilmington and the beach towns. Each listing includes an address, a website and the source page checked on December 3, 2026.',
      'Hours come from the linked source. If that source did not publish hours, the listing says so. Confirm current hours with the business or venue before you visit.',
    ],
  },
};

function field(label, value) {
  const text = value == null || value === '' ? 'Not listed' : String(value);
  return '<div><dt>' + esc(label) + '</dt><dd>' + esc(text) + '</dd></div>';
}

function cardHtml(entry, hub) {
  const find = [entry.name, entry.category, entry.area, entry.address, entry.hours].filter(Boolean).join(' ');
  const links = [];
  if (entry.website) links.push('<a href="' + esc(entry.website) + '" rel="noopener noreferrer">Website</a>');
  else links.push('<span>No website listed</span>');
  if (entry.source_url) links.push('<a href="' + esc(entry.source_url) + '" rel="noopener noreferrer">Source</a>');
  else links.push('<span>No source URL recorded</span>');
  const dates = hub === 'events'
    ? field('Dates', (entry.start_date || 'Not listed') + ' to ' + (entry.end_date || 'Not listed'))
    : '';
  return '<li class="gh-card" data-guide-card data-cats="' + esc(entry.category || '') + '" data-area="' + esc(entry.area || '') + '" data-find="' + esc(find) + '">'
    + '<p class="gh-meta">' + esc(entry.category || 'Listing') + (entry.area ? ' · ' + esc(entry.area) : '') + '</p>'
    + '<h2>' + esc(entry.name) + '</h2>'
    + '<dl class="gh-dl">'
    + dates
    + field('Address', entry.address)
    + field('Hours', entry.hours)
    + '<div><dt>Last verified</dt><dd>' + esc(entry.last_verified || 'Not recorded') + '</dd></div>'
    + '</dl>'
    + '<p class="gh-links">' + links.join('') + '</p>'
    + '</li>';
}

function buttons(kind, values) {
  const all = '<button type="button" data-filter="' + kind + '" data-value="all" aria-pressed="true">All</button>';
  return all + values.map((v) => '<button type="button" data-filter="' + kind + '" data-value="' + esc(v) + '" aria-pressed="false">' + esc(v) + '</button>').join('');
}

function hero(hub) {
  const photo = PHOTOS[hub] || PHOTOS.events;
  if (!PHOTOS[hub] && hub !== 'index') {
    return '<div class="gh-frame gh-gradient"><div class="gh-copy">';
  }
  return '<div class="gh-frame"><img src="' + photo.src + '" alt="' + esc(photo.alt) + '" width="' + photo.w + '" height="' + photo.h + '" fetchpriority="high" decoding="async"><div class="gh-shade" aria-hidden="true"></div><div class="gh-copy">';
}

function creditFor(hub) {
  const photo = PHOTOS[hub];
  return photo ? '<p class="gh-credit">' + esc(photo.credit) + '</p>' : '';
}

function navigationHeader(links) {
  return '<header class="gnav"><a class="gnav-logo" href="/">Shore<span>List</span></a>'
    + '<nav class="gnav-links gnav-desktop" id="gnav-desktop" aria-label="Primary">' + links + '</nav>'
    + '<details class="gnav-menu" id="gnav-menu">'
    + '<summary class="gnav-toggle" id="gnav-toggle" aria-controls="gnav-links">Menu</summary>'
    + '<nav class="gnav-links" id="gnav-links" aria-label="Primary">' + links + '</nav>'
    + '</details></header>';
}

function nav(current) {
  const item = (href, label) => '<a href="' + href + '"' + (current === href ? ' aria-current="page"' : '') + '>' + label + '</a>';
  const links = '<div class="gnav-drop">' + item('/guide', 'Explore')
    + '<div class="gnav-panel">' + FEATURED.map(([id, label]) => item('/guide/' + id, label)).join('') + '</div></div>'
    + '<div class="gnav-drop">' + item('/where-to-stay', 'Stay &amp; Play')
    + '<div class="gnav-panel">' + item('/where-to-stay', 'Where to stay') + item('/things-to-do', 'Book experiences') + item('/planner', 'Plan a trip') + '</div></div>'
    + item('/shop', 'Shop')
    + item('/events', 'Events');
  return navigationHeader(links);
}

function page(hub, entries) {
  const copy = COPY[hub];
  const indexable = entries.length >= MIN_INDEX;
  const cats = [...new Set(entries.map((e) => e.category).filter(Boolean))].sort();
  const areas = [...new Set(entries.map((e) => e.area).filter(Boolean))].sort();
  const photo = PHOTOS[hub];
  const notes = (copy.notes || []).map((n) => '<p class="gh-note">' + esc(n) + '</p>').join('');
  const tools = '<div class="gh-tools"><label class="sr-label" for="guide-search">Search listings</label><input class="gh-search" id="guide-search" type="search" placeholder="Search by name" autocomplete="off">'
    + '<div class="gh-filters" role="group" aria-label="Category">' + buttons('cat', cats) + '</div>'
    + '<div class="gh-filters" role="group" aria-label="Area">' + buttons('area', areas) + '</div>'
    + '<p class="gh-count" id="guide-count" aria-live="polite">' + entries.length + (entries.length === 1 ? ' listing' : ' listings') + '</p></div>'
    + '<ul class="gh-grid" id="guide-grid">' + entries.map((e) => cardHtml(e, hub)).join('') + '</ul>'
    + '<p class="gh-empty" id="guide-none" hidden>Nothing in this guide matches that filter.</p>';
  const ld = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: copy.h1, url: SITE + '/guide/' + hub, isPartOf: { '@type': 'WebSite', name: 'ShoreList', url: SITE + '/' } };
  const og = photo ? photo.src : '/img/hero/riverwalk-bridge-1080.webp';
  return '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
    + '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
    + '<title>' + esc(copy.title) + '</title>\n'
    + '<meta name="description" content="' + esc(copy.desc) + '">\n'
    + '<meta name="robots" content="' + (indexable ? 'index,follow' : 'noindex,follow') + '">\n'
    + '<link rel="canonical" href="' + SITE + '/guide/' + hub + '">\n'
    + '<meta property="og:title" content="' + esc(copy.title) + '">\n'
    + '<meta property="og:description" content="' + esc(copy.desc) + '">\n'
    + '<meta property="og:type" content="website">\n'
    + '<meta property="og:url" content="' + SITE + '/guide/' + hub + '">\n'
    + '<meta property="og:image" content="' + SITE + og + '">\n'
    + '<meta property="og:site_name" content="ShoreList">\n'
    + '<meta name="twitter:card" content="summary_large_image">\n'
    + '<meta name="theme-color" content="#0E1F33">\n'
    + '<link rel="icon" href="/apple-touch-icon.png">\n'
    + '<link rel="stylesheet" href="/guide/guide.css">\n'
    + '<script type="application/ld+json">' + JSON.stringify(ld) + '</script>\n'
    + '</head>\n<body>\n<a class="skip" href="#main">Skip to content</a>\n'
    + nav('/guide/' + hub) + '\n<main id="main">\n'
    + hero(hub) + '<p class="gh-kicker">Explore</p><h1>' + esc(copy.h1) + '</h1><p class="gh-lede">' + esc(copy.lede) + '</p>' + creditFor(hub) + '</div></div>\n'
    + '<div class="gh-main"><div class="gh-prose">' + notes + copy.prose.map((p) => '<p>' + esc(p) + '</p>').join('') + '</div>\n'
    + tools + '\n</div></main>\n'
    + '<footer class="gh-foot"><div class="gh-foot-inner"><a href="/guide">Explore</a><a href="/where-to-stay">Stay &amp; Play</a><a href="/shop">Shop</a><a href="/events">Events</a><a href="/legal">Privacy &amp; Terms</a></div></footer>\n'
    + '<script type="application/json" id="guide-data">' + JSON.stringify(entries).replace(/</g, '\\u003c') + '</script>\n'
    + '<script src="/guide/guide.js" defer></script>\n</body>\n</html>\n';
}

function chapterCard(id, label, counts) {
  const n = counts[id] || 0;
  const meta = n >= MIN_INDEX ? n + ' listings' : 'Coming soon';
  return '<li><a href="/guide/' + id + '"><span>' + meta + '</span><strong>' + label + '</strong></a></li>';
}

function indexPage(counts) {
  const cards = FEATURED.map(([id, label]) => chapterCard(id, label, counts)).join('');
  const more = MORE.map(([id, label]) => '<li><a href="/guide/' + id + '">' + label + '</a></li>').join('');
  const prose = [
    'Explore leads with boat rentals and rides, events, beaches, kids and families, and things to do. Each chapter was checked on Dec. 3, 2026. A card shows the name, the area, the address, the hours when they were published, and a link to the source. When hours were not published, the card says they are not listed.',
    'Running and biking stay available under More outdoors. They are not on the homepage. Events cover published dates from December 2026 through March 2027. The North Carolina Aquarium at Fort Fisher is closed for renovation. Freeman Park\'s north end is closed to vehicles. Winter hours for boat rentals are thin because unpublished schedules were left out.',
    'The booking flow is unchanged. Live experiences are still reserved on the things to do pages, and the shop is still at Shop. The Wilmington Riverwalk, the Battleship North Carolina, Airlie Gardens, and Carolina Beach State Park already have their own pages. This index points at the checked chapters.',
    'Stay and play covers where to stay, bookable experiences, and the trip planner. Dates and hours on a card are only as current as the Dec. 3 reading. Use the source link when you need the organizer\'s own page. The Wilmington Riverwalk, Airlie Gardens, and Carolina Beach State Park already have their own guides beside these chapters. Filters on a chapter narrow that same checked list by category and by town.',
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Explore Wilmington', url: SITE + '/guide', isPartOf: { '@type': 'WebSite', name: 'ShoreList', url: SITE + '/' } };
  return '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
    + '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
    + '<title>Explore Wilmington | ShoreList Guides</title>\n'
    + '<meta name="description" content="ShoreList guides for Wilmington, NC: boat rentals, events, beaches, kids and families, and things to do, checked Dec. 3, 2026.">\n'
    + '<meta name="robots" content="index,follow">\n'
    + '<link rel="canonical" href="' + SITE + '/guide">\n'
    + '<meta property="og:title" content="Explore Wilmington | ShoreList Guides">\n'
    + '<meta property="og:description" content="Boat rentals, events, beaches, kids and families, and things to do in Wilmington, NC.">\n'
    + '<meta property="og:type" content="website">\n'
    + '<meta property="og:url" content="' + SITE + '/guide">\n'
    + '<meta property="og:image" content="' + SITE + '/img/hero/riverwalk-bridge-1080.webp">\n'
    + '<meta property="og:site_name" content="ShoreList">\n'
    + '<meta name="twitter:card" content="summary_large_image">\n'
    + '<meta name="theme-color" content="#0E1F33">\n'
    + '<link rel="icon" href="/apple-touch-icon.png">\n'
    + '<link rel="stylesheet" href="/guide/guide.css">\n'
    + '<script type="application/ld+json">' + JSON.stringify(ld) + '</script>\n'
    + '</head>\n<body>\n<a class="skip" href="#main">Skip to content</a>\n'
    + nav('/guide') + '\n<main id="main">\n'
    + hero('events') + '<p class="gh-kicker">Wilmington, NC</p><h1>Explore the coast</h1><p class="gh-lede">Boats, the weekend, the beaches, and the family list. Checked Dec. 3, 2026.</p><p class="gh-credit">Photo: Unexpected Snacks, CC BY-SA 4.0, via Wikimedia Commons.</p></div></div>\n'
    + '<div class="gh-main"><div class="gh-prose">' + prose.map((p) => '<p>' + p + '</p>').join('') + '</div>\n'
    + '<ul class="gh-chapters">' + cards + '</ul>\n'
    + '<h2 class="gh-more-h">More outdoors</h2><ul class="gh-more">' + more + '</ul></div></main>\n'
    + '<footer class="gh-foot"><div class="gh-foot-inner"><a href="/where-to-stay">Stay &amp; Play</a><a href="/shop">Shop</a><a href="/events">Events</a><a href="/legal">Privacy &amp; Terms</a></div></footer>\n'
    + '<script src="/guide/guide.js" defer></script>\n</body>\n</html>\n';
}

function updateSitemap(indexable) {
  const smPath = path.join(ROOT, 'sitemap.xml');
  let xml = fs.readFileSync(smPath, 'utf8');
  const start = '<!-- guide-hubs:start -->';
  const end = '<!-- guide-hubs:end -->';
  const block = start + '\n' + indexable.map((loc) => '  <url><loc>' + loc + '</loc><lastmod>2026-12-04</lastmod><changefreq>weekly</changefreq><priority>0.7</priority></url>').join('\n') + '\n  ' + end;
  if (xml.includes(start) && xml.includes(end)) xml = xml.replace(new RegExp(start + '[\\s\\S]*?' + end), block);
  else xml = xml.replace('</urlset>', block + '\n</urlset>');
  fs.writeFileSync(smPath, xml);
}

function updateNavigationOnly() {
  // Use each page's current links. Some released hubs intentionally point to
  // canonical main-site routes instead of the original directory chapters.
  // Validate the whole set before writing so a markup mismatch fails clearly.
  const updates = ['index', ...HUBS.map(([hub]) => hub)].map((hub) => {
    const file = path.join(OUT, hub + '.html');
    const html = fs.readFileSync(file, 'utf8');
    const header = html.match(/<header class="gnav">[\s\S]*?<\/header>/g);
    if (!header || header.length !== 1) throw new Error(hub + ': expected one guide header');
    const links = header[0].match(/<nav\b[^>]*\bid="gnav-links"[^>]*>([\s\S]*?)<\/nav>/);
    if (!links) throw new Error(hub + ': current primary navigation not found');
    return { file, hub, html: html.replace(header[0], navigationHeader(links[1])) };
  });
  for (const update of updates) {
    fs.writeFileSync(update.file, update.html);
    console.log('updated navigation only', update.hub + '.html');
  }
}

function updateBusinessIntroductionOnly() {
  const file = path.join(OUT, 'businesses.html');
  const html = fs.readFileSync(file, 'utf8');
  const pattern = /<div class="gh-main"><div class="gh-prose">[\s\S]*?<\/div>/g;
  const matches = html.match(pattern);
  if (!matches || matches.length !== 1) throw new Error('businesses: expected one directory introduction');
  const replacement = '<div class="gh-main"><div class="gh-prose">'
    + COPY.businesses.prose.map((paragraph) => '<p>' + paragraph + '</p>').join('') + '</div>';
  fs.writeFileSync(file, html.replace(pattern, replacement));
  console.log('updated introduction only businesses.html');
}

if (process.argv.includes('--navigation-only')) {
  updateNavigationOnly();
} else if (process.argv.includes('--business-introduction-only')) {
  updateBusinessIntroductionOnly();
} else {
const counts = {};
const indexable = [SITE + '/guide'];
for (const [hub] of HUBS) {
  const file = path.join(DATA, hub + '.json');
  const entries = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(entries)) throw new Error(hub + ' must be a JSON array');
  const seen = new Set();
  for (const entry of entries) {
    for (const key of ['name', 'category', 'area', 'address', 'hours', 'website', 'source_url', 'last_verified']) {
      if (!(key in entry)) throw new Error(hub + ' missing ' + key + ' on ' + entry.name);
    }
    const id = slug(entry.name);
    if (seen.has(id)) throw new Error(hub + ' duplicate name ' + entry.name);
    seen.add(id);
  }
  const html = page(hub, entries);
  if (/\u2014|\u2013|&mdash;|&ndash;/.test(html)) throw new Error(hub + ': em or en dash in output');
  fs.writeFileSync(path.join(OUT, hub + '.html'), html);
  counts[hub] = entries.length;
  if (entries.length >= MIN_INDEX) indexable.push(SITE + '/guide/' + hub);
  console.log('wrote', hub + '.html', entries.length);
}
const indexHtml = indexPage(counts);
if (/\u2014|\u2013|&mdash;|&ndash;/.test(indexHtml)) throw new Error('index: em or en dash');
fs.writeFileSync(path.join(OUT, 'index.html'), indexHtml);
updateSitemap(indexable);
console.log('sitemap', indexable.length);
}
