// Six Founding Partner tour pages from data/operators.json. Facts, dates and
// cancellation rules come from that file. Book buttons open the existing
// walking-tours checkout for that tour id.
import { sharpenHtml } from './sharpen-images.mjs';
import fs from 'node:fs';

const TODAY = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
const data = JSON.parse(fs.readFileSync('data/operators.json', 'utf8'));
const byId = Object.fromEntries(data.tours.map((t) => [t.id, t]));
const opName = Object.fromEntries(data.operators.map((o) => [o.id, o.name]));

const PAGES = [
  {
    id: 'wwt-candlelight',
    slug: 'holiday-victorians-by-candlelight',
    title: 'Candlelight Holiday Walking Tour, Wilmington NC',
    h1: 'Holiday Victorians by Candlelight walking tour',
    town: 'downtown',
    places: ['South Third Street, Wilmington', 'South Front Street, Wilmington', 'Nun Street, Wilmington'],
  },
  {
    id: 'wwt-original',
    slug: 'history-architecture-walking-tour',
    title: 'Wilmington History & Architecture Walking Tour',
    h1: 'History and Architecture Walking Tour, downtown Wilmington',
    town: 'downtown',
    places: ['Front Street Inn, Wilmington', 'Wilmington National Register Historic District'],
  },
  {
    id: 'wwt-happyhour',
    slug: 'historic-happy-hour-tour',
    title: 'Historic Happy Hour Tour, Downtown Wilmington',
    h1: 'Historic Happy Hour Tour',
    town: 'downtown',
    places: ['Wilmington National Register Historic District'],
  },
  {
    id: 'wwt-speakeasy',
    slug: 'speakeasy-walking-tour',
    title: 'Wilmington Speakeasy Walking Tour',
    h1: 'Speakeasy and Historic Happy Hour Walking Tour',
    town: 'downtown',
    places: ['Docs at The Ivey', 'Blind Elephant', 'The Vine', 'Under Front Company', 'Wine Knot Sky Bar', 'C Suite Lounge', 'Banter'],
  },
  {
    id: 'cbt-mural',
    slug: 'carolina-beach-mural-tour',
    title: 'Carolina Beach History & Mural Walking Tour',
    h1: 'Carolina Beach History and Mural Tour',
    town: 'beach',
    places: ['Carolina Beach, North Carolina'],
  },
  {
    id: 'cbt-divebar',
    slug: 'carolina-beach-dive-bar-tour',
    title: 'Carolina Beach Dive Bar Walking Tour',
    h1: 'Carolina Beach History and Dive Bar Tour',
    town: 'beach',
    places: ['Silver Dollar, Carolina Beach', 'The Fat Pelican, Carolina Beach'],
    // The meeting point is confirmed with booking, so dated events name the town, not a bar.
    venue: 'Carolina Beach, North Carolina',
    returnsApril: true,
  },
];

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
function utc(iso) { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); }
function nice(iso) { const dt = utc(iso); return DOW[dt.getUTCDay()] + ', ' + MON[dt.getUTCMonth()] + ' ' + dt.getUTCDate() + ', ' + dt.getUTCFullYear(); }
function offset(iso) {
  // US Eastern: EDT from the second Sunday in March 2027 (March 14) through the first Sunday in November (November 7).
  return iso >= '2027-03-14' && iso < '2027-11-07' ? '-04:00' : '-05:00';
}
function slotIso(date, slot) {
  const m = String(slot).match(/(\d+):(\d+)\s*(AM|PM)/i);
  if (!m) return date;
  let h = +m[1];
  if (/PM/i.test(m[3]) && h < 12) h += 12;
  if (/AM/i.test(m[3]) && h === 12) h = 0;
  return date + 'T' + String(h).padStart(2, '0') + ':' + m[2] + ':00' + offset(date);
}
function upcoming(tour) {
  const out = [];
  const now = Date.now();
  for (const rule of (tour.schedule && tour.schedule.rules) || []) {
    if (rule.from < TODAY) continue;
    for (const slot of rule.slots || []) {
      // Drop a same-day departure once its start time has passed in Eastern time.
      if (new Date(slotIso(rule.from, slot)).getTime() <= now) continue;
      out.push({ date: rule.from, slot });
    }
  }
  return out;
}
function durationOf(tour) {
  // A duration tag starts with a number: "1.5 Hours", "About 2 Hr 15 Min".
  // Plain words like "Wilmington" (which holds "min") must not match.
  const tag = (tour.tags || []).find((t) => /\d[\d.]*\s*(hours?|hrs?|min(ute)?s?)\b/i.test(t));
  if (!tag) return '';
  // "About 2 Hr 15 Min" reads as "about 2 hours 15 minutes" inside a sentence.
  return tag
    .replace(/(\d[\d.]*)\s*(hours?|hrs?)\b/i, (m, n) => n + (n === '1' ? ' hour' : ' hours'))
    .replace(/(\d+)\s*min(ute)?s?\b/i, (m, n) => n + ' minutes')
    .replace(/^About\b/, 'about');
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
function words(html) {
  return html.replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ').split(/\s+/).filter(Boolean).length;
}

function page(spec) {
  const tour = byId[spec.id];
  if (!tour) throw new Error('missing ' + spec.id);
  const brand = opName[tour.operatorId] || 'Wilmington Walking Tours';
  const price = Math.round(tour.priceCents / 100);
  const dur = durationOf(tour);
  const horizon = new Date(TODAY + 'T12:00:00Z');
  horizon.setUTCDate(horizon.getUTCDate() + 60);
  const horizonDay = horizon.toISOString().slice(0, 10);
  const dates = upcoming(tour).filter((d) => d.date <= horizonDay);
  const next = dates.slice(0, 3);
  const url = 'https://shorelist.net/tours/' + spec.slug;
  const book = '/things-to-do/walking-tours?tour=' + spec.id + '#card-' + spec.id;
  const locality = spec.town === 'beach' ? 'Carolina Beach' : 'Wilmington';
  const providerUrl = tour.operatorId === 'wilmington-walking-tours' ? 'https://wilmington-tours.com/' : '';
  const age = /21/.test(tour.description + ' ' + (tour.tags || []).join(' ')) ? '21 and over' : (/Ages 10/.test((tour.tags || []).join(' ')) ? 'Ages 10 and over' : '');
  const family = (tour.tags || []).some((t) => /family/i.test(t));

  const meta = metaOf(spec, tour, dur, price);
  if (meta.length > 155) throw new Error(spec.slug + ' meta ' + meta.length);
  if (spec.title.length > 60) throw new Error(spec.slug + ' title ' + spec.title.length);

  const dateRows = next.length
    ? next.map((d) => '<li><time datetime="' + slotIso(d.date, d.slot) + '">' + esc(nice(d.date)) + ', ' + esc(d.slot) + '</time> <a class="tour-book" href="' + book + '">Book</a></li>').join('')
    : '<li>No upcoming date is listed on the tour record.</li>';
  const april = spec.returnsApril ? '<p class="tour-april" role="status">Returns in April. <a href="/waitlist">Join the waitlist</a> if you want a note before those dates.</p>' : '';

  const tourImage = 'https://cdn.shopify.com/s/files/1/0686/5213/8580/files/shorelist-cat2-walking-tours_1200x630_crop_center.jpg';
  const events = spec.returnsApril && !dates.length ? [] : dates.map((d) => ({
    '@type': 'Event',
    name: tour.name,
    description: tour.name + ' with ' + brand + ' in ' + locality + ', NC. Date: ' + nice(d.date) + ', ' + d.slot + '.',
    startDate: slotIso(d.date, d.slot),
    endDate: d.date,
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    image: tourImage,
    location: {
      '@type': 'Place',
      name: spec.venue || spec.places[0],
      address: { '@type': 'PostalAddress', addressLocality: locality, addressRegion: 'NC', addressCountry: 'US' },
    },
    organizer: { '@type': 'Organization', name: brand, ...(providerUrl ? { url: providerUrl } : {}) },
    offers: { '@type': 'Offer', price: price.toFixed(2), priceCurrency: 'USD', availability: 'https://schema.org/InStock', url },
  }));
  const series = events.length ? [{
    '@type': 'EventSeries',
    name: tour.name,
    description: tour.description,
    startDate: events[0].startDate,
    endDate: events[events.length - 1].endDate,
    eventStatus: 'https://schema.org/EventScheduled',
    image: tourImage,
    location: events[0].location,
    organizer: events[0].organizer,
    offers: events[0].offers,
    url,
    subEvent: events,
  }] : [];

  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'TouristTrip',
        name: tour.name,
        description: tour.description,
        touristType: age || (family ? 'Families' : 'Visitors'),
        url,
        provider: { '@type': 'Organization', name: brand, ...(providerUrl ? { url: providerUrl } : {}) },
        itinerary: { '@type': 'ItemList', itemListElement: spec.places.map((name, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'Place', name } })) },
        offers: { '@type': 'Offer', price: price.toFixed(2), priceCurrency: 'USD', availability: 'https://schema.org/InStock', url },
      },
      ...series,
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://shorelist.net/' },
          { '@type': 'ListItem', position: 2, name: 'Things to Do', item: 'https://shorelist.net/things-to-do' },
          { '@type': 'ListItem', position: 3, name: 'Walking Tours', item: 'https://shorelist.net/things-to-do/walking-tours' },
          { '@type': 'ListItem', position: 4, name: tour.name, item: url },
        ],
      },
    ],
  };

  const moreDates = dates.slice(3, 15).map((d) => nice(d.date) + ' at ' + d.slot).join('; ');
  const related = PAGES.filter((p) => p.slug !== spec.slug).map((p) => '<li><a href="/tours/' + p.slug + '">' + esc(p.h1) + '</a></li>').join('');
  const townLink = spec.town === 'beach' ? '<a href="/carolina-beach">Carolina Beach</a>' : '<a href="/downtown">downtown Wilmington</a>';
  const og = spec.town === 'beach'
    ? { src: 'https://cdn.shopify.com/s/files/1/0686/5213/8580/files/shorelist-hero-cb-dunes_1200x630_crop_center.jpg', alt: 'The beach at Carolina Beach, North Carolina, seen from a dune walkover' }
    : { src: 'https://cdn.shopify.com/s/files/1/0686/5213/8580/files/shorelist-cat2-walking-tours_1200x630_crop_center.jpg', alt: 'The Wilmington Riverwalk along the Cape Fear River in downtown Wilmington' };
  const xmas = spec.id === 'wwt-candlelight' ? ' The December holiday calendar is on <a href="/wilmington-christmas-events-2026">Wilmington Christmas events 2026</a>.' : '';

  const body = `
<p class="tour-sum">${esc(tour.description)}</p>
<ul class="tour-facts">
  <li>Price: $${price} per person, from the ShoreList tour record</li>
  <li>Duration: ${esc(dur ? cap(dur) : 'Listed on the booking calendar')}</li>
  <li>Meeting point: ${esc(meeting(tour))}</li>
</ul>
${april}
<h2>Next dates</h2>
<p>These are the next times on the ShoreList tour record, checked ${esc(nice(TODAY))}. The booking calendar is the same checkout used on the walking tours page.</p>
<ul class="tour-dates">${dateRows}</ul>
${moreDates ? '<p>Later times on the same record include ' + esc(moreDates) + '.</p>' : ''}
<h2>What you'll see</h2>
${see(tour, spec)}
${extra(spec, tour, price, dur)}
<h2>Good to know</h2>
<ul>
  <li>${age ? 'Age: ' + esc(age) + '.' : (family ? 'The tour record marks this walk family friendly. No minimum age is printed.' : 'No age minimum is printed on this tour record.')}</li>
  <li>${/drink/i.test(tour.note + tour.description) ? 'Drinks are not included.' : 'No drink stop is listed on this tour.'}</li>
  <li>Accessibility: the tour record does not describe step-free access, seating, or a restroom stop.</li>
  <li>What to wear: the walking tour notes on ShoreList say comfortable shoes, water in the warm months, and sun protection. This walk is outdoors.</li>
</ul>
<h2>Cancellation</h2>
<p>${esc(tour.note)}</p>
<h2>About your guide</h2>
<p>Amanda Leese hosts this walk. ShoreList lists her as a Founding Partner. Downtown walks are run as Wilmington Walking Tours. Carolina Beach walks are run as Carolina Beach Tours. ${providerUrl ? 'The operator site is <a href="' + providerUrl + '" rel="noopener">wilmington-tours.com</a>.' : 'Carolina Beach Tours is booked on ShoreList. A separate operator website is not listed on this record.'} You book on ShoreList, and the price on this page is the price in the tour record.</p>
<h2>Questions</h2>
${faqs(spec, tour, dur, price, age, family)}
<h2>Related</h2>
<p>More walks, and the town page for ${townLink}.${xmas}</p>
<ul>${related}</ul>
<p class="tour-check">Checked ${esc(nice(TODAY))} against the ShoreList tour record for ${esc(brand)}.</p>`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="google-site-verification" content="3JjpZAoyT4PeULTXMoVbipWnRfQvZCUpEgURuR2lMWg" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover"/>
<meta name="theme-color" content="#0E1F33"/>
<meta name="robots" content="index,follow"/>
<link rel="canonical" href="${url}"/>
<title>${esc(spec.title)} | ShoreList</title>
<meta name="description" content="${esc(meta)}"/>
<meta property="og:type" content="website"/>
<meta property="og:site_name" content="ShoreList"/>
<meta property="og:title" content="${esc(spec.title)} | ShoreList"/>
<meta property="og:description" content="${esc(meta)}"/>
<meta property="og:url" content="${url}"/>
<meta property="og:image" content="${og.src}"/>
<meta property="og:image:width" content="1200"/>
<meta property="og:image:height" content="630"/>
<meta property="og:image:alt" content="${esc(og.alt)}"/>
<meta name="twitter:card" content="summary_large_image"/>
<meta name="twitter:image" content="${og.src}"/>
<meta name="twitter:image:alt" content="${esc(og.alt)}"/>
<link rel="icon" href="/favicon.ico"/>
<link rel="preconnect" href="https://fonts.googleapis.com"/>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin/>
<link rel="preload" as="style" href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=DM+Sans:wght@400;500&family=Libre+Caslon+Display&family=Libre+Caslon+Text:wght@400&display=optional" onload="this.onload=null;this.rel='stylesheet'"/><noscript><link href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=DM+Sans:wght@400;500&family=Libre+Caslon+Display&family=Libre+Caslon+Text:wght@400&display=optional" rel="stylesheet"/></noscript>
<link rel="stylesheet" href="/events.css"/>
<link rel="stylesheet" href="/luxe.css"/>
<link rel="stylesheet" href="/tokens.css"/>
<link rel="stylesheet" href="/tours.css"/>
<link rel="stylesheet" href="/ocean-chrome.css"/>
<script src="/site-header.js" data-sl-src="/site-header.js" defer></script>
<script type="application/ld+json">${JSON.stringify(graph).replace(/</g, '\\u003c')}</script>
</head>
<body class="ev-page">
<a class="skip-link" href="#main">Skip to content</a>
<nav class="ev-nav" aria-label="Primary"><a class="nav-logo" href="/" aria-label="ShoreList home">Shore<span>List</span></a><div class="nav-right"><a href="/things-to-do">Things to do</a><a href="/things-to-do/walking-tours">Walking tours</a><a href="/events/this-weekend">This weekend</a><a href="/events">Events</a></div></nav>
<main id="main">
<header class="ev-hero ev-hero-sub"><div class="ev-wrap">
<p class="ev-eye"><i></i>${esc(brand)}</p>
<h1>${esc(spec.h1)}</h1>
<p class="ev-lede">${esc(tour.description.split('. ')[0])}.</p>
</div></header>
<div class="ev-wrap tour-body">
<p class="tour-crumb"><a href="/">Home</a> / <a href="/things-to-do">Things to Do</a> / <a href="/things-to-do/walking-tours">Walking Tours</a> / ${esc(tour.name)}</p>
${body}
</div>
${shopStrip(spec)}
</main>
<footer class="ev-foot"><div>&copy; 2026 ShoreList LLC</div><div><a href="/events">Events</a><a href="/events/this-weekend">This weekend</a><a href="/things-to-do/walking-tours">Walking tours</a><a href="/wilmington-nc-parking">Parking</a><a href="/legal">Privacy &amp; Terms</a></div></footer>
<script src="/shop-analytics.js" data-ga-id="G-EN91RH3PZV" defer></script>
</body>
</html>`;
  if (/[\u2013\u2014]/.test(html)) throw new Error('dash in ' + spec.slug);
  return { html, words: words(body), meta: meta.length };
}

// The shop strip under each tour. tools/build-shop-static.mjs fills the cards
// between the markers from shop-catalog.json; this builder keeps whatever is
// there so a tour rebuild never empties it.
function shopStrip(spec) {
  const marker = 'beach-merch-tour-' + spec.slug;
  const town = spec.town === 'beach' ? 'Carolina Beach' : 'Wilmington';
  let inner = '';
  try {
    const cur = fs.readFileSync('tours/' + spec.slug + '.html', 'utf8');
    const m = cur.match(new RegExp('<!--SHOP-STATIC:' + marker + '-->([\\s\\S]*?)<!--/SHOP-STATIC:' + marker + '-->'));
    if (m) inner = m[1];
  } catch {}
  return `<section class="bms" aria-labelledby="bms-tour">
  <div class="bms-in">
    <p class="bms-eye">The shop</p>
    <h2 id="bms-tour">Shop the ${town} Collection</h2>
    <!--SHOP-STATIC:${marker}-->${inner || '\n'}<!--/SHOP-STATIC:${marker}-->
  </div>
</section>`;
}

function extra(spec, tour, price, dur) {
  if (spec.id === 'wwt-happyhour') {
    return '<p>The record describes this as the same 1.5 mile stroll as the History and Architecture walk, with three stops at local watering holes: a start, a middle, and a finish. It does not name the bars. It is about 2 hours and 15 minutes, $' + price + ' per person, for ages 21 and over. Drinks are not included. The group minimum on the record is 4 people, and the capacity is ' + tour.capacity + '. The listed times are December 27, December 30, and January 2, each at 4:00 PM. A cancellation outside of 72 hours is refundable. Inside that window the record does not promise a refund.</p>';
  }
  if (spec.id === 'cbt-divebar') {
    return '<p>The record calls this a seasonal walk and says dates are listed as they are released. The dates on the record now start in April: April 2, April 9, and April 16, 2027, each at 6:00 PM. Until then the page says the tour returns in April. It is about 2 hours and 15 minutes, $' + price + ' per person, ages 21 and over, capacity ' + tour.capacity + '. Drinks are not included. The meeting point is confirmed with the booking, not printed as a street address. The places named in the description are the Silver Dollar and The Fat Pelican, and stops can vary. A cancellation up to 24 hours before is refundable. The group minimum on the record is 4 people.</p>';
  }
  return '<p>The price on the record is $' + price + ' per person. ' + (dur ? 'The walk runs ' + esc(dur) + '.' : 'The length is printed on each date.') + ' Capacity on the record is ' + tour.capacity + '. Book through the walking tours checkout, which uses this same tour id.</p>';
}
function meeting(tour) {
  const n = tour.note || '';
  const m = n.match(/Meet[^.]+/i) || n.match(/Meeting place[^.]+/i) || n.match(/Meeting point[^.]+/i);
  return m ? m[0].replace(/\.$/, '') : 'The tour record does not name a street corner. The booking note says the meeting point is confirmed with your booking.';
}
function see(tour, spec) {
  const bits = tour.description.split(/(?<=\.)\s+/).filter(Boolean).map((s) => '<p>' + esc(s) + '</p>').join('');
  const stops = spec.places.map((p) => esc(p)).join('; ');
  return bits + '<p>Places named on this record: ' + stops + '. A place is listed only when the tour description or the meeting note names it.</p>';
}
function faqs(spec, tour, dur, price, age, family) {
  const route = /1\.5 miles|1\.5-mile/i.test(tour.description) ? 'The route is about 1.5 miles.' : 'The record does not print a distance.';
  const q = [
    ['How long is it?', (dur ? 'The tour record lists ' + dur + '.' : 'The length is printed on each date.') + ' ' + route + ' The price is $' + price + ' per person. Times on the next dates are the times in the schedule rules, and the full calendar is the booking form on the walking tours page.'],
    ['Where do I park?', 'ShoreList does not assign a lot to this walk. Downtown decks and the beach town lots are on the <a href="/wilmington-nc-parking">Wilmington parking guide</a>. Each town sets its own hours and rates, so use that guide and the town page before you leave the car.'],
    ['Can kids come?', age ? 'This tour is ' + age + '. ' + (/drink/i.test(tour.note) ? 'Drinks are not included, and the record says you can come for the history even when a stop is a bar.' : 'The age line is the one printed on the tour record.') : (family ? 'The record marks the walk family friendly and does not print a minimum age. It is outdoors for the length listed above.' : 'No minimum age is printed on this tour record. It is an outdoor walk, so use the duration and the weather note to decide.')],
    ['What if the weather turns?', esc(tour.note)],
    ['What is not included?', /drink/i.test(tour.note + tour.description) ? 'Drinks are not included. The ticket is the guided walk at $' + price + ' per person. Tax is added at checkout on the walking tours page, the same way the other ShoreList tours are booked.' : 'The ticket is the guided walk at $' + price + ' per person. The record does not list gear, food, or a drink as included. Tax is added at checkout.'],
  ];
  return q.map(([a, b]) => '<h3>' + esc(a) + '</h3><p>' + b + '</p>').join('');
}
function metaOf(spec, tour, dur, price) {
  const miles = /1\.5/.test(tour.description) ? 'about 1.5 miles' : 'the published route';
  let cancel = 'Free cancellation up to 24 hours';
  if (spec.id === 'wwt-candlelight') cancel = 'Reschedule or credit up to 24 hours before';
  else if (spec.id === 'wwt-happyhour') cancel = 'Free cancellation up to 72 hours';
  else if (spec.id === 'wwt-speakeasy') cancel = 'Refund up to 24 hours before, then credit';
  const lead = tour.name.replace(/&/g, 'and');
  let meta = lead + ' with ' + (opName[tour.operatorId] || 'Wilmington Walking Tours') + ': ' + (dur || 'scheduled times') + ', ' + miles + ', from $' + price + '. ' + cancel + '. Book on ShoreList.';
  if (meta.length > 155) meta = lead + ': ' + (dur || 'scheduled times') + ', from $' + price + '. ' + cancel + '. Book on ShoreList.';
  return meta;
}

fs.mkdirSync('tours', { recursive: true });
for (const spec of PAGES) {
  const out = page(spec);
  fs.writeFileSync('tours/' + spec.slug + '.html', sharpenHtml(out.html).html);
  console.log(spec.slug, 'words', out.words, 'meta', out.meta);
}

let sm = fs.readFileSync('sitemap.xml', 'utf8');
for (const spec of PAGES) {
  const loc = 'https://shorelist.net/tours/' + spec.slug;
  if (!sm.includes(loc)) {
    sm = sm.replace('</urlset>', '  <url><loc>' + loc + '</loc><lastmod>' + TODAY + '</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>\n</urlset>');
  }
}
fs.writeFileSync('sitemap.xml', sm);
