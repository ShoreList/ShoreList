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
    hero: {
      src: '/img/tours/candlelight-derosset-1440.webp',
      srcset: '/img/tours/candlelight-derosset-960.webp 960w, /img/tours/candlelight-derosset-1440.webp 1440w',
      width: 1440,
      height: 964,
      alt: 'The DeRosset House on South Second Street in downtown Wilmington',
      credit: 'Photo: Historic Wilmington Foundation, public domain, via <a href="https://commons.wikimedia.org/wiki/File:DeRosset_House.JPG" rel="noopener">Wikimedia Commons</a>',
    },
  },
  {
    id: 'wwt-original',
    slug: 'history-architecture-walking-tour',
    title: 'Wilmington History & Architecture Walking Tour',
    h1: 'History and Architecture Walking Tour, downtown Wilmington',
    town: 'downtown',
    places: ['Front Street Inn, Wilmington', 'Wilmington National Register Historic District'],
    hero: {
      src: '/img/tours/history-thalian-1440.webp',
      srcset: '/img/tours/history-thalian-960.webp 960w, /img/tours/history-thalian-1440.webp 1440w',
      width: 1440,
      height: 1080,
      alt: 'City Hall and Thalian Hall on Third Street in downtown Wilmington',
      credit: 'Photo: Upstateherd, <a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="noopener license">CC BY-SA 4.0</a>, via <a href="https://commons.wikimedia.org/wiki/File:City_Hall-Thalian_Hall_-_Wilmington.jpg" rel="noopener">Wikimedia Commons</a>',
    },
  },
  {
    id: 'wwt-happyhour',
    slug: 'historic-happy-hour-tour',
    title: 'Historic Happy Hour Tour, Downtown Wilmington',
    h1: 'Historic Happy Hour Tour',
    town: 'downtown',
    places: ['Wilmington National Register Historic District'],
    hero: {
      src: '/img/tours/happyhour-bellamy-1080.webp',
      srcset: '/img/tours/happyhour-bellamy-960.webp 960w, /img/tours/happyhour-bellamy-1080.webp 1080w',
      width: 1080,
      height: 720,
      alt: 'The Bellamy-Wiggins Building in the downtown Wilmington historic district',
      credit: 'Photo: Upstateherd, <a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="noopener license">CC BY-SA 4.0</a>, via <a href="https://commons.wikimedia.org/wiki/File:Bellamy-Wiggins_Building.jpg" rel="noopener">Wikimedia Commons</a>. Cropped from the original.',
    },
  },
  {
    id: 'wwt-speakeasy',
    slug: 'speakeasy-walking-tour',
    title: 'Wilmington Speakeasy Walking Tour',
    h1: 'Speakeasy and Historic Happy Hour Walking Tour',
    town: 'downtown',
    places: ['Docs at The Ivey', 'Blind Elephant', 'The Vine', 'Under Front Company', 'Wine Knot Sky Bar', 'C Suite Lounge', 'Banter'],
    hero: {
      src: '/img/tours/speakeasy-night-1440.webp',
      srcset: '/img/tours/speakeasy-night-960.webp 960w, /img/tours/speakeasy-night-1440.webp 1440w',
      width: 1440,
      height: 1080,
      alt: 'Downtown Wilmington historic district at night',
      credit: 'Photo: Geakins, <a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="noopener license">CC BY-SA 4.0</a>, via <a href="https://commons.wikimedia.org/wiki/File:Downtown_Wilmington_Historic_District.jpg" rel="noopener">Wikimedia Commons</a>',
    },
  },
  {
    id: 'cbt-mural',
    slug: 'carolina-beach-mural-tour',
    title: 'Carolina Beach History & Mural Walking Tour',
    h1: 'Carolina Beach History and Mural Tour',
    town: 'beach',
    places: ['Carolina Beach, North Carolina'],
    hero: {
      src: '/img/tours/mural-boardwalk-1440.webp',
      srcset: '/img/tours/mural-boardwalk-960.webp 960w, /img/tours/mural-boardwalk-1440.webp 1440w',
      width: 1440,
      height: 960,
      alt: 'The Carolina Beach Boardwalk, with a painted mural on a green shop wall',
      credit: 'Photo: DiscoA340, <a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="noopener license">CC BY-SA 4.0</a>, via <a href="https://commons.wikimedia.org/wiki/File:Carolina_Beach_Boardwalk_(4_November_2023)_08.jpg" rel="noopener">Wikimedia Commons</a>',
    },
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
    hero: {
      src: '/img/tours/divebar-boardwalk-1440.webp',
      srcset: '/img/tours/divebar-boardwalk-960.webp 960w, /img/tours/divebar-boardwalk-1440.webp 1440w',
      width: 1440,
      height: 960,
      alt: 'Boardwalk buildings and street lamps on the Carolina Beach Boardwalk',
      credit: 'Photo: DiscoA340, <a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="noopener license">CC BY-SA 4.0</a>, via <a href="https://commons.wikimedia.org/wiki/File:Carolina_Beach_Boardwalk_(4_November_2023)_14.jpg" rel="noopener">Wikimedia Commons</a>',
    },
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

  const bookable = next.length > 0;
  const future = upcoming(tour);
  const taxCents = Math.round(tour.priceCents * 0.07);
  const total = ((tour.priceCents + taxCents) / 100).toFixed(2);
  const nextLabel = bookable ? nice(next[0].date) + ', ' + next[0].slot : '';
  const dateRows = next.length
    ? next.map((d) => '<li><time datetime="' + slotIso(d.date, d.slot) + '">' + esc(nice(d.date)) + ', ' + esc(d.slot) + '</time></li>').join('')
    : '<li>No upcoming date is listed.</li>';
  const april = !bookable
    ? '<p class="tour-april" role="status">' + (spec.returnsApril ? 'Returns in April. ' : 'No date is open right now. ') + '<a class="tour-book" href="/waitlist">Join the waitlist</a>' + (spec.id === 'wwt-candlelight' ? '. The history walk is running: <a href="/tours/history-architecture-walking-tour">History and Architecture Walking Tour</a>.' : '.') + '</p>'
    : '';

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
  const offerAvailability = bookable ? 'https://schema.org/InStock' : (future.length ? 'https://schema.org/PreOrder' : '');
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

  const faqLd = {
    '@type': 'FAQPage',
    mainEntity: faqs(spec, tour, dur, price, age, family, ((tour.priceCents + Math.round(tour.priceCents * 0.07)) / 100).toFixed(2)).map((pair) => ({
      '@type': 'Question',
      name: pair[0],
      acceptedAnswer: { '@type': 'Answer', text: pair[1].replace(/<[^>]+>/g, '') },
    })),
  };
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
        ...(offerAvailability ? { offers: { '@type': 'Offer', price: price.toFixed(2), priceCurrency: 'USD', availability: offerAvailability, url } } : {}),
        seller: { '@type': 'Organization', '@id': 'https://shorelist.net/#org', name: 'ShoreList', url: 'https://shorelist.net/' },
      },
      ...series,
      faqLd,
      {
        '@type': 'Organization',
        '@id': 'https://shorelist.net/#org',
        name: 'ShoreList',
        url: 'https://shorelist.net/',
        sameAs: ['https://www.instagram.com/shorelist', 'https://www.tiktok.com/@shorelist'],
      },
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

  const miles = /1\.5/.test(tour.description + ' ' + (tour.tags || []).join(' ')) ? 'About 1.5 miles' : '';
  const drinks = /drink/i.test(tour.note + ' ' + tour.description);
  const included = ['The guided walk'];
  if (/LED candle/i.test(tour.note)) included.push('LED candles');
  if (/\$5/.test(tour.note + tour.description)) included.push('A $5 donation to the Carolina Beach Mural Project');
  const notIncluded = [];
  if (drinks) notIncluded.push('Drinks');
  notIncluded.push('Parking');
  const guideLinks = spec.town === 'beach'
    ? '<a href="/guides#guide-beach-day-field-guide">The Beach Day Field Guide</a>'
    : '<a href="/guides#guide-wilmington-in-three-days">Wilmington in Three Days</a> and <a href="/guides#guide-wilmington-on-screen">Wilmington on Screen</a>';
  const faqItems = faqs(spec, tour, dur, price, age, family, total);
  const body = `
<section class="tour-book-panel" id="tour-book" aria-labelledby="tour-book-h">
  <h2 id="tour-book-h">${bookable ? 'Check dates and book' : 'Join the waitlist'}</h2>
  <p class="tour-price">$${price} per person</p>
  <p class="tour-total">$${total} total with 7% NC sales tax</p>
  <p class="tour-next">${bookable ? 'Next date: ' + esc(nextLabel) : 'No date is open right now.'}</p>
  ${bookable ? '<button type="button" class="tour-book" data-tour-book>Check dates and book</button><div id="tour-book-form"></div>' : april}
</section>
<p class="tour-sum">${esc(tour.description)}</p>
<ul class="tour-facts">
  <li>Duration: ${esc(dur ? cap(dur) : 'Listed with each date')}</li>
  ${miles ? '<li>Distance: ' + miles + '</li>' : ''}
  <li>Group size: up to ${esc(String(tour.capacity || 20))} guests</li>
  <li>Minimum age: ${age ? esc(age) : (family ? 'Family friendly. No minimum age is listed.' : 'No minimum age is listed.')}</li>
  <li>Meeting point: ${esc(meeting(tour))}</li>
  <li>What to bring: comfortable shoes, water in warm months, and sun protection. This walk is outdoors.</li>
  <li>Cancellation: ${esc(tour.note)}</li>
</ul>
<h2>Next dates</h2>
<p>Checked ${esc(nice(TODAY))}. The calendar below uses the same checkout as the walking tours page.</p>
<ul class="tour-dates">${dateRows}</ul>
${moreDates ? '<p>Later times include ' + esc(moreDates) + '.</p>' : ''}
<h2>The route</h2>
<p>Places named for this walk: ${spec.places.map((p) => esc(p)).join('; ')}.</p>
<h2>Included</h2>
<ul>${included.map((x) => '<li>' + esc(x) + '</li>').join('')}</ul>
<h2>Not included</h2>
<ul>${notIncluded.map((x) => '<li>' + esc(x) + '</li>').join('')}</ul>
${extra(spec, tour, price, dur)}
<h2>About your guide</h2>
<p>Amanda Leese hosts this walk. ShoreList lists her as a Founding Partner. Downtown walks are run as Wilmington Walking Tours. Carolina Beach walks are run as Carolina Beach Tours. ${providerUrl ? 'The operator site is <a href="' + providerUrl + '" rel="noopener">wilmington-tours.com</a>.' : 'Carolina Beach Tours is booked on ShoreList.'} You book on ShoreList.</p>
<h2>Questions</h2>
${faqItems.map((pair) => '<details class="tour-faq"><summary>' + esc(pair[0]) + '</summary><p>' + pair[1] + '</p></details>').join('')}
<h2>Keep exploring on your own</h2>
<p>${guideLinks}.</p>
<h2>Related</h2>
<p>More walks, and the town page for ${townLink}.${xmas}</p>
<ul>${related}</ul>
<p class="tour-check">Checked ${esc(nice(TODAY))}.</p>`;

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
<link rel="preload" as="font" type="font/woff2" href="/fonts/libre-caslon-display-400-latin.woff2" crossorigin/>
<link rel="preload" as="font" type="font/woff2" href="/fonts/dm-sans-400-latin.woff2" crossorigin/>
<style id="sl-fonts">@font-face{font-family:"DM Sans";font-style:normal;font-weight:400;font-display:swap;src:url("/fonts/dm-sans-400-latin.woff2") format("woff2")}@font-face{font-family:"DM Sans";font-style:normal;font-weight:500;font-display:swap;src:url("/fonts/dm-sans-500-latin.woff2") format("woff2")}@font-face{font-family:"Libre Caslon Display";font-style:normal;font-weight:400;font-display:swap;src:url("/fonts/libre-caslon-display-400-latin.woff2") format("woff2")}@font-face{font-family:"Libre Caslon Text";font-style:normal;font-weight:400;font-display:swap;src:url("/fonts/libre-caslon-text-400-latin.woff2") format("woff2")}</style>
<link rel="stylesheet" href="/events.css"/>
<link rel="stylesheet" href="/luxe.css"/>
<link rel="stylesheet" href="/tokens.css"/>
<link rel="stylesheet" href="/tours.css"/>
<link rel="stylesheet" href="/ocean-chrome.css"/>
<script src="/site-header.js" data-sl-src="/site-header.js" defer></script>
<script type="application/ld+json">${JSON.stringify(graph).replace(/</g, '\\u003c')}</script>
</head>
<body class="ev-page"${bookable ? ' data-tour-page="' + spec.id + '"' : ''}>
<a class="skip-link" href="#main">Skip to content</a>
<nav class="ev-nav" aria-label="Primary"><a class="nav-logo" href="/" aria-label="ShoreList home">Shore<span>List</span></a><div class="nav-right"><a href="/things-to-do">Things to do</a><a href="/things-to-do/walking-tours">Walking tours</a><a href="/events/this-weekend">This weekend</a><a href="/events">Events</a></div></nav>
<main id="main">
<header class="ev-hero ev-hero-sub"><img class="ev-hero-img" src="${spec.hero.src}" srcset="${spec.hero.srcset}" sizes="100vw" width="${spec.hero.width}" height="${spec.hero.height}" alt="${esc(spec.hero.alt)}" fetchpriority="high" decoding="async"/><div class="ev-wrap">
<p class="ev-eye"><i></i>${esc(brand)}</p>
<h1>${esc(spec.h1)}</h1>
<p class="ev-lede">${esc(tour.description.split('. ')[0])}.</p>
<p class="hero-credit">${spec.hero.credit}</p>
</div></header>
<div class="ev-wrap tour-body">
<p class="tour-crumb"><a href="/">Home</a> / <a href="/things-to-do">Things to Do</a> / <a href="/things-to-do/walking-tours">Walking Tours</a> / ${esc(tour.name)}</p>
${body}
</div>
${shopStrip(spec)}
</main>
<footer class="ev-foot"><div>&copy; 2026 ShoreList LLC</div><div><a href="/events">Events</a><a href="/events/this-weekend">This weekend</a><a href="/things-to-do/walking-tours">Walking tours</a><a href="/wilmington-nc-parking">Parking</a><a href="/legal">Privacy &amp; Terms</a></div></footer>
${bookable ? '<div class="tour-book-bar" id="tour-book-bar" hidden><span>$' + price + ' per person</span><button type="button" class="tour-book" data-tour-book>Check dates and book</button></div><script>window.__CAT="walking-tours";</script><script src="/attrib.js" defer></script><script src="/category-app.js" defer></script>' : ''}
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
    return '<p>This is the same 1.5 mile stroll as the History and Architecture walk, with a start, a middle, and a finish at local watering holes. The bars are not named in advance. It is about 2 hours and 15 minutes, $' + price + ' per person, for ages 21 and over. Drinks are not included. The group minimum is 4 people, and the capacity is ' + tour.capacity + '. A cancellation outside of 72 hours is refundable.</p>';
  }
  if (spec.id === 'cbt-divebar') {
    return '<p>This is a seasonal walk. Dates start in April: April 2, April 9, and April 16, 2027, each at 6:00 PM. Until then the walk returns in April. It is about 2 hours and 15 minutes, $' + price + ' per person, ages 21 and over, capacity ' + tour.capacity + '. Drinks are not included. The meeting point is confirmed with the booking. The places named are the Silver Dollar and The Fat Pelican, and stops can vary. A cancellation up to 24 hours before is refundable. The group minimum is 4 people.</p>';
  }
  return '<p>The price is $' + price + ' per person. ' + (dur ? 'The walk runs ' + esc(dur) + '.' : 'The length is listed with each date.') + ' Capacity is ' + tour.capacity + '.</p>';
}
function meeting(tour) {
  const n = tour.note || '';
  const m = n.match(/Meet[^.]+/i) || n.match(/Meeting place[^.]+/i) || n.match(/Meeting point[^.]+/i);
  return m ? m[0].replace(/\.$/, '') : 'The meeting point is confirmed with your booking.';
}
function see(tour, spec) {
  const bits = tour.description.split(/(?<=\.)\s+/).filter(Boolean).map((s) => '<p>' + esc(s) + '</p>').join('');
  const stops = spec.places.map((p) => esc(p)).join('; ');
  return bits + '<p>Places named on this record: ' + stops + '. A place is listed only when the tour description or the meeting note names it.</p>';
}
function weatherAnswer(tour) {
  const note = tour.note || '';
  if (/drizzle|storm|weather|temperature/i.test(note)) {
    const hit = note.split(/(?<=\.)\s+/).find((s) => /drizzle|storm|weather|temperature/i.test(s));
    return (hit || note).replace(/\.$/, '') + '.';
  }
  return 'This walk does not list a separate weather rule. Check the booking note before you go, and confirm the meeting point with your booking.';
}
function faqs(spec, tour, dur, price, age, family, total) {
  const route = /1\.5 miles|1\.5-mile/i.test(tour.description + ' ' + (tour.tags || []).join(' ')) ? 'The route is about 1.5 miles.' : '';
  return [
    ['What if the weather turns?', esc(weatherAnswer(tour))],
    ['How long is it?', (dur ? 'It runs ' + dur + '.' : 'The length is listed with each date.') + (route ? ' ' + route : '') + ' The price is $' + price + ' per person, $' + total + ' total with 7% NC sales tax.'],
    ['Where do I park?', 'ShoreList does not assign a lot to this walk. Downtown decks and the beach town lots are on the <a href="/wilmington-nc-parking">Wilmington parking guide</a>. Each town sets its own hours and rates, so check that guide before you leave the car.'],
    ['Can kids come?', age ? 'This tour is ' + age + '.' + (/drink/i.test(tour.note) ? ' Drinks are not included.' : '') : (family ? 'This walk is marked family friendly. No minimum age is listed. It is outdoors for the length listed above.' : 'No minimum age is listed. It is an outdoor walk, so use the duration and the weather note to decide.')],
    ['What is not included?', /drink/i.test(tour.note + tour.description) ? 'Drinks are not included. The ticket is the guided walk at $' + price + ' per person. The total with 7% NC sales tax is $' + total + '.' : 'The ticket is the guided walk at $' + price + ' per person. Gear, food, and drinks are not listed as included. The total with 7% NC sales tax is $' + total + '.'],
  ];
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
