#!/usr/bin/env node
// Generate the destinations hub and one page per registry entry.
// Run: node tools/build-destinations.mjs
// Check: node tools/build-destinations.mjs --check
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const check = process.argv.includes('--check');
const reg = JSON.parse(fs.readFileSync(path.join(root, 'destinations.json'), 'utf8'));
const fails = [];

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function pageShell({ title, desc, canonical, body, destAttr, robots }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="google-site-verification" content="3JjpZAoyT4PeULTXMoVbipWnRfQvZCUpEgURuR2lMWg" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover"/>
<meta name="theme-color" content="#0E1F33"/>
<meta name="robots" content="${robots || 'index,follow'}"/>
<link rel="canonical" href="${canonical}"/>
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}"/>
<meta property="og:title" content="${esc(title)}"/>
<meta property="og:description" content="${esc(desc)}"/>
<meta property="og:url" content="${canonical}"/>
<meta property="og:type" content="website"/>
<meta property="og:image" content="https://shorelist.net/assets/hero/home-wb-aerial-og-1200.jpg"/>
<link rel="icon" href="/favicon.ico"/>
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png"/>
<link rel="preload" as="font" type="font/woff2" href="/fonts/libre-caslon-display-400-latin.woff2" crossorigin/>
<link rel="preload" as="font" type="font/woff2" href="/fonts/dm-sans-400-latin.woff2" crossorigin/>
<link rel="stylesheet" href="/destinations.css"/>
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'CollectionPage', name: title, description: desc, url: canonical, isPartOf: { '@type': 'WebSite', name: 'ShoreList', url: 'https://shorelist.net/' }, publisher: { '@type': 'Organization', name: 'ShoreList', url: 'https://shorelist.net/', logo: 'https://shorelist.net/icons/icon-512.png' } })}</script>
</head>
<body class="sl-dest"${destAttr ? ` data-destination-page="${esc(destAttr)}"` : ''}>
<a class="skip" href="#main">Skip to content</a>
<header class="sl-dest-wrap" style="padding:18px 0;display:flex;justify-content:space-between;gap:12px;align-items:center">
  <a href="/" style="font-family:'Libre Caslon Display',Georgia,serif;font-size:1.5rem;text-decoration:none;color:#0E1F33">ShoreList</a>
  <nav aria-label="Destination"><a href="/destinations">All destinations</a> · <a href="/shop">Shop</a></nav>
</header>
${body}
<footer class="sl-dest-wrap" style="padding:28px 0 40px;color:#3d4d5c">ShoreList LLC · Wilmington, NC</footer>
<script src="/destinations.js" defer></script>
</body>
</html>
`;
}

function hubHtml() {
  const body = `<main id="main">
<section class="sl-dest-hero">
  <img src="/assets/hero/home-wb-aerial-960.webp" srcset="/assets/hero/home-wb-aerial-960.avif 960w, /assets/hero/home-wb-aerial-1440.avif 1440w" sizes="100vw" alt="Aerial view of Wrightsville Beach at dusk, with Banks Channel, the docks and the marsh" width="960" height="540"/>
  <div class="sl-dest-scrim" aria-hidden="true"></div>
  <div class="sl-dest-wrap sl-dest-hero-copy">
    <p class="sl-dest-kicker" style="color:#D9C7A3">ShoreList destinations</p>
    <h1>Choose a coast.</h1>
    <p>Wilmington and the Beaches is live now. Other shore towns are listed for launch notes, with coastal essentials you can buy today.</p>
    <div class="sl-dest-actions">
      <a class="sl-dest-btn primary" href="/destinations/wilmington">Enter Wilmington</a>
      <a class="sl-dest-btn ghost" href="/shop">Shop by city</a>
    </div>
  </div>
</section>
<section class="sl-dest-band sail" id="destHub">
  <div class="sl-dest-wrap">
    <p class="sl-dest-kicker">Find a destination</p>
    <h2>Search the ShoreList map of places</h2>
    <div class="sl-dest-search"><label class="sr" for="destQ" style="position:absolute;width:1px;height:1px;overflow:hidden">Search destinations</label><input id="destQ" data-dest-search type="search" placeholder="Search Nantucket, Charleston, Maine..." maxlength="60"/></div>
    <div class="sl-dest-filters" role="group" aria-label="Filter destinations">
      <button type="button" data-dest-filter="all" aria-pressed="true">All</button>
      <button type="button" data-dest-filter="live" aria-pressed="false">Live now</button>
      <button type="button" data-dest-filter="coming-soon" aria-pressed="false">Coming soon</button>
    </div>
    <div class="sl-dest-grid" data-dest-grid></div>
  </div>
</section>
</main>`;
  return pageShell({
    title: 'ShoreList destinations: Wilmington and coming coastal towns',
    desc: 'Choose a ShoreList destination. Wilmington and the Beaches is live. Nantucket, Charleston, Maine and other shore towns are open for launch notes.',
    canonical: 'https://shorelist.net/destinations',
    body
  });
}

function destHtml(d) {
  const live = d.status === 'live';
  const launch = live
    ? `<a href="/shop?destination=wilmington"><b>Shop Wilmington</b><span>Originals, books and coastal goods</span></a>
       <a href="/guides"><b>$14 field guides</b><span>PDF downloads</span></a>
       <a href="/shop/books"><b>$13.99 books</b><span>Wilmington history and guides</span></a>
       <a href="/shop#gift-card"><b>Gift cards</b><span>$25 to $200 by email</span></a>
       <a href="/things-to-do"><b>Book a tour</b><span>Wilmington experiences</span></a>
       <a href="/events"><b>Events</b><span>What is on now</span></a>
       <a href="/wilmington-weather"><b>Beach conditions</b><span>Live estimate</span></a>
       <a href="/advertise"><b>Advertise</b><span>Local business placements</span></a>`
    : `<a href="${esc(d.shopUrl)}"><b>Shop essentials</b><span>Coastal pieces available now</span></a>
       <a href="/shop#gift-card"><b>Gift cards</b><span>Email delivery</span></a>
       <a href="/shop/books"><b>Books</b><span>ShoreList digital editions</span></a>
       <a href="/guides"><b>Field guides</b><span>Wilmington PDFs today</span></a>
       <a href="/advertise"><b>Founding partner</b><span>Ask about a local placement</span></a>
       <a href="#notify"><b>Launch note</b><span>First access when this city opens</span></a>
       <a href="/destinations/wilmington"><b>Wilmington live</b><span>The flagship guide</span></a>
       <a href="/destinations"><b>All destinations</b><span>Search the list</span></a>`;
  const notify = live ? '' : `<section class="sl-dest-band" id="notify"><div class="sl-dest-wrap"><div class="sl-notify">
    <p class="sl-dest-kicker">Launch list</p>
    <h2>Get first access to the ${esc(d.name)} collection</h2>
    <p>Leave an email and ShoreList will write when this destination opens. No invented local listings in the meantime.</p>
    <form data-dest-notify data-destination="${esc(d.slug)}" data-list="Destination launch: ${esc(d.name)}">
      <label for="em-${esc(d.slug)}">Email address</label>
      <input id="em-${esc(d.slug)}" name="email" type="email" autocomplete="email" required/>
      <label class="consent"><input type="checkbox" required/> <span>Yes, I want ShoreList emails about this destination. I can unsubscribe at any time. See the <a href="/legal">privacy policy</a>.</span></label>
      <button type="submit">Request a launch note</button>
      <p data-notify-msg role="status" aria-live="polite"></p>
    </form>
  </div></div></section>`;
  const heroImg = live
    ? `<img src="/assets/hero/home-wb-aerial-960.webp" alt="${esc(d.heroAlt)}" width="960" height="540"/>`
    : '';
  const body = `<main id="main">
<section class="sl-dest-hero"${live ? '' : ' style="min-height:42vh;background:#0E1F33"'}>
  ${heroImg}
  <div class="sl-dest-scrim" aria-hidden="true"></div>
  <div class="sl-dest-wrap sl-dest-hero-copy">
    <p class="sl-dest-kicker" style="color:#D9C7A3">${esc(d.kicker)} · ${esc(d.region)}</p>
    <h1>${esc(d.name)}</h1>
    <p>${esc(d.summary)}</p>
    <div class="sl-status" data-coast-status></div>
    <div class="sl-dest-actions">
      <a class="sl-dest-btn primary" href="${esc(d.shopUrl)}">${live ? 'Shop Wilmington' : 'Shop coastal essentials'}</a>
      <a class="sl-dest-btn ghost" href="${live ? '/' : '/destinations'}">${live ? 'Open the Wilmington guide' : 'All destinations'}</a>
    </div>
  </div>
</section>
<section class="sl-dest-band sail"><div class="sl-dest-wrap">
  <p class="sl-dest-kicker">Launchpad</p>
  <h2>${live ? 'Wilmington at a glance' : 'The ShoreList suite for ' + esc(d.name)}</h2>
  <div class="sl-launch">${launch}</div>
</div></section>
<section class="sl-dest-band"><div class="sl-dest-wrap">
  <p class="sl-dest-kicker">Shop</p>
  <h2>${live ? 'Featured Wilmington pieces' : 'Universal coastal essentials'}</h2>
  <p>${live ? 'Live catalog prices from the ShoreList shop.' : 'These pieces are real ShoreList listings. City-specific merchandise is not shown until it is approved.'}</p>
  <div class="sl-shop-grid" data-dest-shop></div>
  <p style="margin-top:18px"><a href="/advertise">Local businesses: ask about a founding ShoreList placement</a></p>
</div></section>
${notify}
</main>`;
  return pageShell({
    title: `${d.name} | ShoreList destinations`,
    desc: d.summary,
    canonical: `https://shorelist.net/destinations/${d.slug}`,
    body,
    destAttr: d.slug,
    robots: d.slug === 'wilmington' ? 'index,follow' : 'noindex,follow'
  });
}

function write(file, html) {
  const full = path.join(root, file);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  const before = fs.existsSync(full) ? fs.readFileSync(full, 'utf8') : '';
  if (before === html) return;
  if (check) fails.push(file + ' is stale');
  else fs.writeFileSync(full, html);
}

if (!Array.isArray(reg.destinations) || !reg.destinations.length) fails.push('destinations.json has no destinations');
const slugs = new Set();
for (const d of reg.destinations) {
  if (!d.slug || slugs.has(d.slug)) fails.push('duplicate or missing slug');
  slugs.add(d.slug);
  const dataPath = path.join(root, 'destination-data', d.slug + '.json');
  if (!fs.existsSync(dataPath)) fails.push('missing ' + dataPath);
  else {
    const data = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
    if (data.slug !== d.slug) fails.push(d.slug + ' data slug mismatch');
    if (!data.lastUpdated) fails.push(d.slug + ' missing lastUpdated');
  }
}
write('destinations.html', hubHtml());
write('destinations/index.html', hubHtml());
for (const d of reg.destinations) write(`destinations/${d.slug}.html`, destHtml(d));

if (fails.length) {
  console.error(fails.join('\n'));
  process.exit(1);
}
console.log(check ? 'destination pages current' : `wrote destinations hub and ${reg.destinations.length} destination pages`);
