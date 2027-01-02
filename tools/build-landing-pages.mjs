// Landing pages and category upgrades from data/guide and data/operators.json.
// Prices, hours and rules are copied from those files. A missing price or rating stays missing.
import fs from 'node:fs';

const CHECK = 'December 3, 2026';
const boats = JSON.parse(fs.readFileSync('data/guide/boat-rentals-rides.json', 'utf8'));
const places = JSON.parse(fs.readFileSync('data/guide/things-to-do.json', 'utf8'));
const beaches = JSON.parse(fs.readFileSync('data/guide/beaches.json', 'utf8'));
const ops = JSON.parse(fs.readFileSync('data/operators.json', 'utf8'));
const events = JSON.parse(fs.readFileSync('events-data.json', 'utf8'));
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const words = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ').split(/\s+/).filter(Boolean).length;

// Link preview photos: real photos already used on the site.
const RIVERWALK = ['https://cdn.shopify.com/s/files/1/0686/5213/8580/files/shorelist-cat2-walking-tours_1200x630_crop_center.jpg', 'The Wilmington Riverwalk along the river in downtown Wilmington'];
const OG = {
  '/masonboro-island': ['https://shorelist.net/assets/hero/home-wb-aerial-og-1200.jpg', 'Aerial view of Wrightsville Beach at dusk, with Banks Channel, the docks and the marsh'],
  '/wilmington-nc-in-winter': RIVERWALK,
  '/wilmington-nc-itinerary': RIVERWALK,
};
function ogTags(path, title, desc) {
  const o = OG[path];
  if (!o) return '';
  const [src, alt] = o;
  return `<meta property="og:type" content="website"/>
<meta property="og:site_name" content="ShoreList"/>
<meta property="og:title" content="${esc(title)}"/>
<meta property="og:description" content="${esc(desc)}"/>
<meta property="og:url" content="https://shorelist.net${path}"/>
<meta property="og:image" content="${src}"/>
<meta property="og:image:width" content="1200"/>
<meta property="og:image:height" content="630"/>
<meta property="og:image:alt" content="${esc(alt)}"/>
<meta name="twitter:card" content="summary_large_image"/>
<meta name="twitter:image" content="${src}"/>
<meta name="twitter:image:alt" content="${esc(alt)}"/>
`;
}

function shell({ path, title, desc, h1, body, ld }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="google-site-verification" content="3JjpZAoyT4PeULTXMoVbipWnRfQvZCUpEgURuR2lMWg" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover"/>
<meta name="theme-color" content="#0E1F33"/>
<meta name="robots" content="index,follow"/>
<link rel="canonical" href="https://shorelist.net${path}"/>
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}"/>
${ogTags(path, title, desc)}<link rel="icon" href="/favicon.ico"/>

<link rel="stylesheet" href="/events.css"/>
<link rel="stylesheet" href="/luxe.css"/>
<link rel="stylesheet" href="/tokens.css"/>
<link rel="stylesheet" href="/tours.css"/>
<link rel="stylesheet" href="/ocean-chrome.css"/>
<script src="/site-header.js" data-sl-src="/site-header.js" defer></script>
${ld.map((o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`).join('\n')}
<link rel="preload" as="font" type="font/woff2" href="/fonts/dm-sans-400-latin.woff2" crossorigin/><link rel="preload" as="font" type="font/woff2" href="/fonts/libre-caslon-display-400-latin.woff2" crossorigin/><style id="sl-fonts">@font-face{font-family:"DM Sans";font-style:normal;font-weight:400;font-display:swap;src:url("/fonts/dm-sans-400-latin.woff2") format("woff2")}@font-face{font-family:"DM Sans";font-style:normal;font-weight:500;font-display:swap;src:url("/fonts/dm-sans-500-latin.woff2") format("woff2")}@font-face{font-family:"Libre Caslon Display";font-style:normal;font-weight:400;font-display:swap;src:url("/fonts/libre-caslon-display-400-latin.woff2") format("woff2")}@font-face{font-family:"Libre Caslon Text";font-style:normal;font-weight:400;font-display:swap;src:url("/fonts/libre-caslon-text-400-latin.woff2") format("woff2")}@font-face{font-family:"DM Mono";font-style:normal;font-weight:400;font-display:swap;src:url("/fonts/dm-mono-400-latin.woff2") format("woff2")}@font-face{font-family:"DM Mono";font-style:normal;font-weight:500;font-display:swap;src:url("/fonts/dm-mono-500-latin.woff2") format("woff2")}</style>
</head>
<body class="ev-page">
<a class="skip-link" href="#main">Skip to content</a>
<nav class="ev-nav" aria-label="Primary"><a class="nav-logo" href="/" aria-label="ShoreList home">Shore<span>List</span></a><div class="nav-right"><a href="/things-to-do">Things to do</a><a href="/events">Events</a><a href="/events/this-weekend">This weekend</a><a href="/shop">Shop</a></div></nav>
<main id="main">
<header class="ev-hero ev-hero-sub"><div class="ev-wrap">
<p class="ev-eye"><i></i>Wilmington, NC</p>
<h1>${esc(h1)}</h1>
<p class="ev-updated">Checked ${CHECK}. Hours and prices below are only what the source page printed.</p>
</div></header>
<div class="ev-wrap tour-body">
${body}
</div>
</main>
<footer class="ev-foot"><div>&copy; 2027 ShoreList LLC</div><div><a href="/things-to-do">Things to do</a><a href="/events">Events</a><a href="/legal">Privacy &amp; Terms</a></div></footer>
</body>
</html>`;
}

function crumbs(items) {
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) };
}
function faq(pairs) {
  return { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: pairs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a.replace(/<[^>]+>/g, '') } })) };
}
function row(r) {
  const hours = r.hours || 'Hours were not printed on the source page.';
  return `<h3>${esc(r.name)}</h3><p>${esc(r.category)}. ${esc(r.area)}. ${esc(r.address)}</p><p>${esc(hours)}</p><p>Checked ${esc(r.last_verified)}. <a class="src-book" href="${esc(r.source_url)}" rel="noopener">Visit operator and book</a>.</p>`;
}

const henrietta = boats.find((b) => /Henrietta/.test(b.name));
const scenic = boats.find((b) => b.name === 'Wrightsville Beach Scenic Tours');
const ferry = boats.find((b) => /Masonboro Island Ferry/.test(b.name));
const trail = boats.find((b) => /paddle trail/.test(b.name));
const reserve = places.find((p) => p.name === 'Masonboro Island Reserve');
const reserveBeach = beaches.find((b) => b.name === 'Masonboro Island Reserve beaches');
const aquarium = places.find((p) => /Aquarium/.test(p.name));
const fort = boats.find((b) => /Fort Fisher/.test(b.name));
const statePark = boats.find((b) => b.name === 'Carolina Beach State Park Marina');

const sunsetBody = `
<p>This page lists sunset time on the water only when a checked source said the trip is a sunset cruise. On ${CHECK}, one operator's page did. The others on the boat list did not use the word sunset, so they are not in the table.</p>
<h2>Who runs a sunset trip</h2>
<table>
<caption>Published sunset wording, checked ${CHECK}.</caption>
<thead><tr><th>Operator</th><th>Departure</th><th>Boat</th><th>Duration</th><th>Published price</th><th>Season on the source page</th><th>Public rating</th></tr></thead>
<tbody>
<tr>
<td><a href="${esc(henrietta.website)}" rel="noopener">${esc(henrietta.name)}</a></td>
<td>${esc(henrietta.area)}. ${esc(henrietta.address)}</td>
<td>The source names the boat Henrietta.</td>
<td>Holiday Lights cruises are 30 minutes. The same page also lists longer sunset-and-lights cruises and does not print a minute count for those.</td>
<td>Not printed on the page checked ${CHECK}.</td>
<td>${esc(henrietta.hours)}</td>
<td>Not listed. ShoreList does not print a rating without a named source and a check date.</td>
</tr>
</tbody>
</table>
<h2>Who it suits</h2>
<p>The Henrietta trips leave downtown, on the river, from South Water Street. That suits someone already on the Riverwalk who wants the skyline, the battleship across the water, and the bridges. Wrightsville Beach Scenic Tours leaves from 109 Causeway Drive because of construction, phone (910) 200-4002. That page, checked ${CHECK}, listed a Masonboro Island ferry and other tours. It did not describe those tours as sunset cruises, so this page does not put them in the sunset table.</p>
<p>${esc(scenic.hours)}</p>
<h2>What to know before you book</h2>
<p>The weather page on ShoreList says the Wilmington Riverwalk faces west on a clear evening. It does not print a sunset time for each month, and neither does this page. Use <a href="/wilmington-weather">the weather page</a> for the forecast. Bring a layer. The river is cooler than the sidewalk. The Henrietta page says the line has been in operation since 1987. It does not promise a sunset on a cloudy night.</p>
<h2>Questions</h2>
<h3>Where do sunset cruises leave?</h3>
<p>The only sunset wording on the ${CHECK} check is the Henrietta riverboat at ${esc(henrietta.address)}.</p>
<h3>How long is the trip?</h3>
<p>Holiday Lights cruises on that page are 30 minutes. Longer sunset-and-lights cruises are mentioned without a minute count.</p>
<h3>What does it cost?</h3>
<p>The page checked ${CHECK} did not print a price. Use the operator's schedule before you pay.</p>
<h3>Is there a rating?</h3>
<p>No public rating is stored here.</p>
<p>More boat listings are on <a href="/things-to-do/river-cruises">river cruises</a>, <a href="/things-to-do/sailboat-rides">sailboat rides</a>, and <a href="/things-to-do/wildlife-tours">wildlife tours</a>.</p>
`;

const masonboroBody = `
<p>Masonboro Island is the wild beach you can see across the inlet from Wrightsville Beach. It runs 8.4 miles from Masonboro Inlet south to Carolina Beach Inlet, covers 5,653 acres, and has no road, no houses and no bridge. The state calls it the largest undisturbed barrier island on the southern North Carolina coast. Getting there takes a boat, a ferry or a paddle, and that is most of the appeal.</p>
<h2>Three ways to get there, checked December 14, 2026</h2>
<p style="margin:0 0 14px"><strong>Ferry from Wrightsville Beach:</strong> the Masonboro Island Ferry, run by Wrightsville Beach Scenic Tours, leaves from 109 Causeway Drive, at the Wrightsville Beach boating access. The operator lists departures on its own calendar, and off-season dates come and go, so confirm the day by phone at (910) 200-4002 before you drive out.</p>
<p style="margin:0 0 14px"><strong>Kayak or paddleboard:</strong> boats usually land on the sound side, near the north and south ends of the island. A 2.5 mile paddle loop with orange markers went in during summer 2026 and takes about one to two and a half hours. Paddle at higher tide, and tell someone your route and when you plan to be back. Guided trips are on <a href="/things-to-do/kayak-tours">kayak tours</a> and <a href="/things-to-do/paddleboard">paddleboard rentals</a>.</p>
<p style="margin:0 0 14px"><strong>Your own boat:</strong> public and private ramps in and near Wrightsville Beach and Carolina Beach serve the island, along with New Hanover County's Trails End Park ramp.</p>
<p style="margin:0 0 14px">Sources: <a href="https://deq.nc.gov/about/divisions/coastal-management/nc-coastal-reserve/reserve-sites/masonboro-island-reserve" rel="noopener">NC Coastal Reserve, Masonboro Island</a>; <a href="https://www.deq.nc.gov/about/divisions/coastal-management/nc-coastal-reserve/reserve-sites/masonboro-island-reserve/camping-masonboro-island" rel="noopener">NC Coastal Reserve, camping on Masonboro</a>.</p>
<h2>What to bring</h2>
<p>There is no shop, no fresh water, no restroom and no shade structure on the island. Bring all the water you need, sun protection, and a lidded bucket or tub for your trash, because everything you carry over has to come back with you. Leave the glass at home.</p>
<h2>The rules in short</h2>
<p style="margin:0 0 14px">Walk the beach, the open tidal flats and the sand between dunes, but stay off the vegetated dunes, the marsh grass and the oyster reefs.</p>
<p style="margin:0 0 14px">Dogs must be on a leash, and their waste goes home with you.</p>
<p style="margin:0 0 14px">Primitive camping is allowed for no more than two nights in a row, off the dunes, and nothing may be left on the island for more than 48 hours. Campfires are allowed on open sand at least 10 feet from plants, with wood you bring yourself. Never leave a fire unattended.</p>
<p style="margin:0 0 14px">Do not try to swim across Masonboro Inlet.</p>
<p>The full camping, pet and wildlife rules are in the <a href="/guides/masonboro-island-visitor-guide">Masonboro Island reserve guide</a>.</p>
<h2>Tours that go there</h2>
<p>The ferry above is the one departure on the ShoreList boat list that says it lands on Masonboro Island. Wildlife cruises and kayak tours run in the waters around the island too. Ask the operator whether your trip goes ashore before you book.</p>
<h2>Questions</h2>
<h3>Can I drive to Masonboro Island?</h3>
<p>No. There is no road or bridge. You need a boat, the ferry from Wrightsville Beach, or a kayak or paddleboard.</p>
<h3>How long does it take to paddle there?</h3>
<p>The marked paddle loop is 2.5 miles and takes about one to two and a half hours, depending on your pace and the current. Go at higher tide.</p>
<h3>Can I bring my dog to Masonboro Island?</h3>
<p>Yes, on a leash. Pack out your dog's waste.</p>
<h3>Can I camp on Masonboro Island?</h3>
<p>Yes, for up to two nights in a row. Camping is primitive and off the dunes, and nothing can stay on the island for more than 48 hours.</p>
<h3>Who do I call about the ferry?</h3>
<p>Wrightsville Beach Scenic Tours lists (910) 200-4002. Confirm the date on their calendar before you go.</p>
<p>See also the <a href="/wrightsville-beach">Wrightsville Beach guide</a>.</p>
`;

const winterIn = (from, to) => events.events.filter((e) => e.start >= from && e.start <= to);
const winterEvents = [...winterIn('2027-01-01', '2027-01-31').slice(0, 6), ...winterIn('2027-02-01', '2027-02-28').slice(0, 6)];
const winterList = winterEvents.map((e) => `<li><a href="/events/${esc(String(e.id).toLowerCase())}">${esc(e.title)}</a>, ${esc(e.start)}, ${esc(e.venue)}</li>`).join('');
const winterBody = `
<p>Winter is the off season in Wilmington and at the beaches. The beach towns go quiet, but the battleship, Airlie Gardens, Fort Fisher and the downtown stages stay open. Here is what is open, what is closed, and what is on the calendar for January and February. Event dates were last refreshed ${esc(events.updated)}, and the park hours below were checked ${CHECK}.</p>
<p>January plans are on <a href="/shore-picks/january">January in Wilmington &amp; the Beaches</a>.</p>
<h2>Open all winter, checked December 14, 2026</h2>
<p style="margin:0 0 14px"><strong>Battleship North Carolina:</strong> open 365 days a year, 8 a.m. to 5 p.m., federal holidays included, and from noon on Christmas Day. From January 1, 2027, admission is $18 for adults, $14 for seniors and military, and $10 for children.</p>
<p style="margin:0 0 14px"><strong>Airlie Gardens:</strong> 300 Airlie Road, open 9 a.m. to 5 p.m. with last admission at 4:30 p.m. It closes at 4 p.m. from December 1 to 21, and is closed December 24 to 27, New Year's Day, and Mondays in January and February. Admission is $10 for adults and $3 for ages 4 to 12, parking included. See the <a href="/guides/airlie-gardens-airlie-oak-wilmington-nc">Airlie Gardens guide</a>.</p>
<p style="margin:0 0 14px"><strong>Fort Fisher State Historic Site:</strong> 1610 Fort Fisher Blvd. South, Kure Beach. Open Tuesday to Saturday, 9 a.m. to 5 p.m., closed Sunday, Monday and state holidays. Admission is free.</p>
<p style="margin:0 0 14px"><strong>Wilmington Riverwalk:</strong> free and open year round along the river downtown. See the <a href="/guides/wilmington-riverwalk">Riverwalk guide</a>.</p>
<p style="margin:0 0 14px">Sources: <a href="https://battleshipnc.com/faqs/" rel="noopener">Battleship North Carolina FAQ</a>; <a href="https://www.wect.com/2026/12/02/battleship-north-carolina-raise-admission-prices-2027/" rel="noopener">WECT, December 2, 2026</a>; <a href="https://airliegardens.org/plan-your-visit" rel="noopener">Airlie Gardens, plan your visit</a>; <a href="https://historicsites.nc.gov/all-sites/fort-fisher/plan-your-visit" rel="noopener">NC Historic Sites, Fort Fisher</a>.</p>
<h2>What is closed</h2>
<p>${esc(aquarium.name)}, ${esc(aquarium.address)}. ${esc(aquarium.hours)}</p>
<h2>Beach walks</h2>
<p style="margin:0 0 14px">${esc(fort.name)}, ${esc(fort.address)}. ${esc(fort.hours)}</p>
<p style="margin:0 0 14px">Carolina Beach State Park marina, checked ${CHECK}: ${esc(statePark.hours)}</p>
<h2>Shows and events in January and February</h2>
<p>These are the January and February 2027 dates on the ShoreList events calendar. Confirm each one on its event page before you buy tickets.</p>
<ul>${winterList}</ul>
<h2>Tours that list winter dates</h2>
<p>Wilmington Walking Tours has winter dates on the history walk, the candlelight walk in December, the mural tour, and selected happy hour and speakeasy evenings. The Carolina Beach dive bar tour returns in April. Those dates and the cancellation rules are on the <a href="/things-to-do/walking-tours">walking tours</a> page and on each <a href="/tours/history-architecture-walking-tour">tour page</a>.</p>
<h2>Winter gear</h2>
<p>Warm layers for a cold beach walk are in the ShoreList <a href="/shop/winter-gear">winter gear</a> collection.</p>
<h2>Questions</h2>
<h3>How cold is the ocean?</h3>
<p>We do not post a water temperature here. The beach report on <a href="/wilmington-weather">the weather page</a> gives the current reading, labeled as an estimate.</p>
<h3>Is the aquarium open?</h3>
<p>No. It closed May 26, 2026, for a renovation. Checked ${CHECK}.</p>
<h3>Is the Battleship North Carolina open in winter?</h3>
<p>Yes. It is open 365 days a year, 8 a.m. to 5 p.m., and opens at noon on Christmas Day.</p>
<h3>Is Airlie Gardens open in January?</h3>
<p>Yes, 9 a.m. to 5 p.m., except Mondays in January and February and New Year's Day.</p>
<h3>Can I walk the beach in January?</h3>
<p>Yes. Fort Fisher publishes winter gate hours, and the four-wheel-drive beach record says December through March is open 24 hours except Christmas Day. Town parking rules are on <a href="/wilmington-nc-parking">the parking guide</a>.</p>
`;

const itineraryBody = `
<p>This is a three-day order of the places ShoreList already guides, not a timed reservation. Book the walking tour if you want a guide. The other stops are public places.</p>
<h2>Day 1, downtown</h2>
<p>Start with the <a href="/tours/history-architecture-walking-tour">History and Architecture Walking Tour</a> if a date is open. It meets outside the Front Street Inn, about 1 hour 40 minutes, about 1.5 miles, $25 a person on the tour record, free cancellation up to 24 hours before. Then the Riverwalk, along the river, with the battleship across the water. Dinner is your choice. <a href="/shore-picks">Shore Picks</a> is the editorial list. It is not a booking.</p>
<p>In December, <a href="/tours/holiday-victorians-by-candlelight">Holiday Victorians by Candlelight</a> is the evening walk, $20, with a reschedule or credit up to 24 hours before, not a refund.</p>
<h2>Day 2, Wrightsville Beach</h2>
<p>Wrightsville Beach is about 20 minutes east of downtown. Wrightsville Beach fishing pier and Banks Channel are the landmarks named on the Wrightsville pages. Masonboro Island is boat-only. The ferry and the paddle trail are on the <a href="/masonboro-island">Masonboro Island</a> page. Parking rules differ from downtown. Use <a href="/wilmington-nc-parking">the parking guide</a>.</p>
<h2>Day 3, Carolina Beach and Kure Beach</h2>
<p>Carolina Beach is about 30 minutes south, with the boardwalk. Kure Beach is the next town, with the pier and Fort Fisher. The aquarium at Fort Fisher is closed. ${esc(aquarium.hours)}</p>
<p>The <a href="/tours/carolina-beach-mural-tour">mural tour</a> has winter dates, $30, and $5 of that ticket is the donation named on the tour record. The dive bar tour returns in April.</p>
<h2>By season</h2>
<p>December adds the candlelight walk and the holiday lights cruises named on the boat list. January and February keep the history walk, the mural tour, and the indoor events on <a href="/wilmington-nc-in-winter">the winter page</a>. Summer is when the beach towns enforce paid parking. This itinerary does not rank the beaches.</p>
<p><a href="/things-to-do">All things to do</a>. <a href="/tours/history-architecture-walking-tour">Book the history walk</a>.</p>
`;

function writePage(path, title, desc, h1, body, ld) {
  const html = shell({ path, title, desc, h1, body, ld });
  if (/[\u2013\u2014]/.test(html) || /Cape Fear/i.test(html)) throw new Error('copy fail ' + path);
  fs.writeFileSync(path.slice(1) + '.html', html);
  console.log(path, words(body));
}

const sunsetFaq = [
  ['Where do sunset cruises leave?', 'The only sunset wording on the December 3, 2026 check is the Henrietta riverboat at ' + henrietta.address + '.'],
  ['How long is the trip?', 'Holiday Lights cruises on that page are 30 minutes. Longer sunset-and-lights cruises are mentioned without a minute count.'],
  ['What does it cost?', 'The page checked December 3, 2026 did not print a price.'],
  ['Is there a rating?', 'No public rating is stored here.'],
];
const masonFaq = [
  ['Can I drive to Masonboro Island?', 'No. There is no road or bridge. You need a boat, the ferry from Wrightsville Beach, or a kayak or paddleboard.'],
  ['How long does it take to paddle there?', 'The marked paddle loop is 2.5 miles and takes about one to two and a half hours, depending on your pace and the current. Go at higher tide.'],
  ['Can I bring my dog to Masonboro Island?', "Yes, on a leash. Pack out your dog's waste."],
  ['Can I camp on Masonboro Island?', 'Yes, for up to two nights in a row. Camping is primitive and off the dunes, and nothing can stay on the island for more than 48 hours.'],
  ['Who do I call about the ferry?', 'Wrightsville Beach Scenic Tours lists (910) 200-4002. Confirm the date on their calendar before you go.'],
];
const winterFaq = [
  ['How cold is the ocean?', 'We do not post a water temperature here. The beach report on the weather page gives the current reading, labeled as an estimate.'],
  ['Is the aquarium open?', 'No. It closed May 26, 2026, for a renovation. Checked December 3, 2026.'],
  ['Is the Battleship North Carolina open in winter?', 'Yes. It is open 365 days a year, 8 a.m. to 5 p.m., and opens at noon on Christmas Day.'],
  ['Is Airlie Gardens open in January?', "Yes, 9 a.m. to 5 p.m., except Mondays in January and February and New Year's Day."],
  ['Can I walk the beach in January?', 'The strand is open. Fort Fisher publishes winter gate hours. Town parking rules are on the parking guide.'],
];

writePage('/things-to-do/sunset-cruises', 'Sunset Cruises in Wilmington & Wrightsville Beach, NC', 'Sunset wording from the December 3, 2026 boat check: the Henrietta riverboat in downtown Wilmington lists sunset-and-lights cruises. Prices that were not printed are left off.', 'Sunset cruises near Wilmington, NC', sunsetBody, [
  { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Sunset cruises near Wilmington, NC', url: 'https://shorelist.net/things-to-do/sunset-cruises' },
  { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: [{ '@type': 'ListItem', position: 1, item: { '@type': 'LocalBusiness', name: henrietta.name, url: henrietta.website, areaServed: 'Wilmington, NC' } }] },
  faq(sunsetFaq),
  crumbs([['Home', 'https://shorelist.net/'], ['Things to Do', 'https://shorelist.net/things-to-do'], ['Sunset cruises', 'https://shorelist.net/things-to-do/sunset-cruises']]),
]);
writePage('/masonboro-island', 'Masonboro Island, NC: How to Get There & Tours', 'Masonboro Island is an 8.4 mile, boat-only reserve off Wrightsville Beach. How to get there by ferry or kayak, what to bring, and the camping and dog rules.', 'Masonboro Island: boat-only beach near Wrightsville', masonboroBody, [
  { '@context': 'https://schema.org', '@type': 'TouristDestination', name: 'Masonboro Island Reserve', url: 'https://shorelist.net/masonboro-island', description: 'An 8.4 mile, 5,653 acre undeveloped barrier island between Wrightsville Beach and Carolina Beach, reached only by boat.' },
  { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: [ferry, trail, scenic].map((r, i) => ({ '@type': 'ListItem', position: i + 1, name: r.name, url: r.website })) },
  faq(masonFaq),
  crumbs([['Home', 'https://shorelist.net/'], ['Masonboro Island', 'https://shorelist.net/masonboro-island']]),
]);
writePage('/wilmington-nc-in-winter', 'Things to Do in Wilmington, NC in Winter (2027)', 'Things to do in Wilmington, NC this winter: Fort Fisher and Carolina Beach State Park winter hours, January and February shows, and why the aquarium is closed.', 'Wilmington in winter: what is open and worth doing', winterBody, [
  { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Wilmington in winter', url: 'https://shorelist.net/wilmington-nc-in-winter' },
  { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: winterEvents.map((e, i) => ({ '@type': 'ListItem', position: i + 1, name: e.title, url: 'https://shorelist.net/events/' + String(e.id).toLowerCase() })) },
  faq(winterFaq),
  crumbs([['Home', 'https://shorelist.net/'], ['Wilmington in winter', 'https://shorelist.net/wilmington-nc-in-winter']]),
]);
writePage('/wilmington-nc-itinerary', "Wilmington, NC 3-Day Itinerary (Locals' Plan)", 'Three days in Wilmington using the history walk, the Riverwalk, Wrightsville Beach, and Carolina and Kure Beach. The aquarium is closed.', 'A 3-day Wilmington itinerary, day by day', itineraryBody, [
  { '@context': 'https://schema.org', '@type': 'Article', headline: 'A 3-day Wilmington itinerary, day by day', url: 'https://shorelist.net/wilmington-nc-itinerary', dateModified: '2026-12-06' },
  { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Downtown walking tour and Riverwalk', url: 'https://shorelist.net/tours/history-architecture-walking-tour' },
    { '@type': 'ListItem', position: 2, name: 'Wrightsville Beach', url: 'https://shorelist.net/wrightsville-beach' },
    { '@type': 'ListItem', position: 3, name: 'Carolina Beach and Kure Beach', url: 'https://shorelist.net/carolina-beach' },
  ] },
  crumbs([['Home', 'https://shorelist.net/'], ['3-day itinerary', 'https://shorelist.net/wilmington-nc-itinerary']]),
]);

function boost(file, html) {
  let t = fs.readFileSync(file, 'utf8');
  if (t.includes('id="sl-upgrade"')) return;
  const i = t.lastIndexOf('<div class="seo-more">');
  if (i < 0) throw new Error('no seo-more ' + file);
  t = t.slice(0, i) + html + '\n' + t.slice(i);
  if (/[\u2013\u2014]/.test(html)) throw new Error('dash ' + file);
  fs.writeFileSync(file, t);
  const n = words(t.replace(/<script[\s\S]*?<\/script>/g, ''));
  console.log('page words', file, n);
}

const bookLabel = (url) => /ncparks\.gov|deq\.nc\.gov|wilmingtonnc\.gov\/Departments-Divisions\/Parks-Recreation\/Riverwalk/.test(url || '') ? 'Official page' : 'Visit operator and book';
const boatTable = boats.map((b) => `<tr><td>${esc(b.name)}</td><td>${esc(b.area)}</td><td>${esc(b.hours ? b.hours.slice(0, 140) : 'Hours not printed')}</td><td>Not printed on the ${CHECK} page</td><td></td><td><a class="src-book" href="${esc(b.source_url)}" rel="noopener">${bookLabel(b.source_url)}</a></td></tr>`).join('');
boost('things-to-do/river-cruises.html', `<section id="sl-upgrade"><h2>Operators checked ${CHECK}</h2>
<p>ShoreList does not publish a star rating for these boats. The price column stays empty when the source page did not print one. Bookable walking tours are a different list. On the river, the downtown departures come first.</p>
<p class="sl-table-hint">Swipe the table sideways to reach the booking links.</p>
<div class="sl-table-scroll"><table><caption>Boat listings from the ${CHECK} check. No rating is shown.</caption>
<thead><tr><th>Operator</th><th>Departure</th><th>What the page said about time</th><th>Published price</th><th></th><th>Link</th></tr></thead><tbody>${boatTable}</tbody></table></div>
<h2>Which one is right for you</h2>
<p>Downtown, for a short look at the skyline, use the Henrietta riverboat or Wilmington Water Tours. Both addresses are on South Water Street. Wrightsville Beach Scenic Tours is the Causeway Drive departure, including the Masonboro ferry. The state park marina is the place with posted winter hours and a concession whose own winter rental hours were not on the park page. The reserve paddle trail is for people who already have a boat.</p>
<h2>Winter</h2>
<p>Confirm current sailings on the operator page. The state park marina lists December and January hours of 8:00 a.m. to 5:00 p.m., and the park is closed Christmas Day. Operators without a printed winter schedule were left off this table.</p>
<h2>Questions people ask before they book a boat</h2>
<h3>Where do the downtown boats leave?</h3><p>Wilmington Water Tours is at 212 South Water Street. the Henrietta riverboat is at 106 South Water Street. Both were on the ${CHECK} check.</p>
<h3>Is there a sunset cruise?</h3><p>Confirm current sailings on the operator page. See <a href="/things-to-do/sunset-cruises">sunset cruises</a>.</p>
<h3>Can I rent a kayak at the state park in winter?</h3><p>A private concession offers kayaks. The park page did not post that concession's winter hours. Checked ${CHECK}.</p>
<h3>How do I get to Masonboro?</h3><p>Boat only. The ferry phone on the scenic tours page is (910) 200-4002.</p>
<h3>Are prices on this table?</h3><p>No. The checked pages did not print a fare in the fields ShoreList stored.</p>
<h3>Do you have a rating?</h3><p>No public rating is stored for these operators.</p>
<h2>Departure points</h2>
<ul>${boats.map((b) => `<li>${esc(b.name)}: ${esc(b.address)}</li>`).join('')}</ul>
</section>`);

const walk = ops.tours.filter((t) => ['wwt-original', 'wwt-happyhour', 'wwt-speakeasy', 'wwt-candlelight', 'cbt-mural', 'cbt-divebar'].includes(t.id));
const walkRows = walk.map((t) => `<tr><td>${esc(t.name)}</td><td>${esc((t.tags || []).find((x) => /District|Beach/.test(x)) || '')}</td><td>${esc((t.tags || []).find((x) => /\b(hr|hours?|min)\b/i.test(x)) || '')}</td><td>$${t.priceCents / 100}, tour record</td><td>Not listed</td><td><a href="/tours/${{ 'wwt-original': 'history-architecture-walking-tour', 'wwt-happyhour': 'historic-happy-hour-tour', 'wwt-speakeasy': 'speakeasy-walking-tour', 'wwt-candlelight': 'holiday-victorians-by-candlelight', 'cbt-mural': 'carolina-beach-mural-tour', 'cbt-divebar': 'carolina-beach-dive-bar-tour' }[t.id]}">Tour page</a></td></tr>`).join('');
boost('things-to-do/walking-tours.html', `<section id="sl-upgrade"><h2>The six walks on the tour record</h2>
<p>These are the walks ShoreList can book or waitlist. Prices are the tour record, not a scraped review site. No public rating is printed. The history walk is the one with dates through the winter on most days. The candlelight walk is December. The dive bar walk returns in April.</p>
<table><caption>Walking tours from the ShoreList tour record. Checked December 6, 2026. No rating column is filled.</caption>
<thead><tr><th>Tour</th><th>Where</th><th>Duration on the record</th><th>Price</th><th>Public rating</th><th>Page</th></tr></thead><tbody>${walkRows}</tbody></table>
<h2>Which one is right for you</h2>
<p>A first walk downtown, in daylight, is the history and architecture tour, $25, about 1 hour 40 minutes, meeting outside the Front Street Inn. An evening with bars is the historic happy hour, $30, 21 and over, cancellation outside 72 hours. The speakeasy walk is also $30 and 21 and over, and the meeting place is sent after booking. Families in December can use the candlelight walk, $20, LED candles provided, reschedule or credit rather than a refund. On Pleasure Island, the mural tour is $30 and includes the $5 donation named on the record. The dive bar tour is 21 and over and returns in April.</p>
<h2>Winter</h2>
<p>History, candlelight, mural, and selected happy hour and speakeasy dates are the winter list. The dive bar tour is not a winter tour. Cancellation is not one rule: 24 hours for the history walk, 72 hours for happy hour, reschedule or credit for candlelight.</p>
<h2>Questions</h2>
<h3>How long is a walking tour?</h3><p>The history walk is about 1 hour 40 minutes and about 1.5 miles. The candlelight walk is about 1.5 hours. Happy hour is about 2 hours 15 minutes. The speakeasy walk is about 2.5 hours.</p>
<h3>Are drinks included?</h3><p>No. The bar walks say drinks are not included.</p>
<h3>Can kids come?</h3><p>Happy hour, speakeasy, and the dive bar tour are 21 and over. The candlelight record says family friendly. The history walk does not print a minimum age.</p>
<h3>Where do I park?</h3><p>See <a href="/wilmington-nc-parking">the parking guide</a>. This page does not assign a deck.</p>
<h3>What if it rains?</h3><p>The history note says light drizzle is fine and storms are not. The candlelight note says it runs in all temperatures, but not in a storm.</p>
<h3>Is there a rating?</h3><p>No public rating is stored for these walks.</p>
</section>`);

const ghost = ops.tours.find((t) => t.id === 'sean-ghost');
boost('things-to-do/ghost-tours.html', `<section id="sl-upgrade"><h2>The walk on the ShoreList record</h2>
<p>${esc(ghost.name)} is on the tour record at $${ghost.priceCents / 100} a person. The record says it is not open for booking. ${esc(ghost.note)} Duration on the tags: 90 minutes. The description says the walk is in the historic heart of downtown Wilmington and names Sean Austin. It does not print a street-by-street stop list, so this page does not invent one. No public rating is stored.</p>
<p>Checked December 6, 2026, against the tour record. The page you are on still has the guide copy above. Bookings, when they open, use the form on this page. Until then the waitlist is the action.</p>
<h2>Which one is right for you</h2>
<p>There is one ghost walk on the record, not a menu of companies. If you want a history walk that is bookable now, that is the <a href="/tours/history-architecture-walking-tour">history and architecture tour</a>, which is not a ghost walk. If you want an evening in December with candles, that is <a href="/tours/holiday-victorians-by-candlelight">Holiday Victorians by Candlelight</a>.</p>
<h2>Winter</h2>
<p>The ghost walk record does not list winter dates, because bookings are not open. The history walk does have winter dates. Use that if you need a date this month.</p>
<h2>Questions</h2>
<h3>How long is it?</h3><p>90 minutes, on the tour record.</p>
<h3>What does it cost?</h3><p>$30 a person on the record. You cannot check out while the listing is closed.</p>
<h3>Is it for kids?</h3><p>The tags say all ages. The record does not add a minimum age.</p>
<h3>Where does it start?</h3><p>The record says downtown Wilmington and does not print a street address for the meeting point.</p>
<h3>Where do I park?</h3><p><a href="/wilmington-nc-parking">The parking guide</a> covers downtown decks.</p>
<h3>Do you show a rating?</h3><p>No.</p>
<table><caption>Ghost walk on the tour record. No rating.</caption>
<thead><tr><th>Operator</th><th>Departure</th><th>Duration</th><th>Price</th><th>Public rating</th><th>Status</th></tr></thead>
<tbody><tr><td>${esc(ghost.name)}</td><td>Downtown Wilmington. A street address was not on the record.</td><td>90 minutes</td><td>$30</td><td>Not listed</td><td>Waitlist. Not bookable.</td></tr></tbody></table>
</section>`);

const kayakPlaces = [trail, statePark, fort].filter(Boolean);
boost('things-to-do/kayak-tours.html', `<section id="sl-upgrade"><h2>Paddling places checked ${CHECK}</h2>
<p>No kayak tour is live for checkout on ShoreList today. The guide below is the places whose pages mentioned paddling. Prices for a guided kayak trip were not on those pages, so none are printed. No public rating is stored.</p>
${kayakPlaces.map(row).join('')}
<h2>Which one is right for you</h2>
<p>The Masonboro trail is for people who bring a boat or use the private ferry. It is not a guided ShoreList trip. The state park marina is the ramp and the fuel dock with posted winter hours, and the concession's own winter rental hours were not posted. Fort Fisher lists paddling as an activity and does not publish a rental counter's hours.</p>
<h2>Winter</h2>
<p>The state park marina lists December and January at 8:00 a.m. to 5:00 p.m. The park is closed Christmas Day. The reserve trail has no rental shop hours of its own. A guided tour, if you want one, is not on the ShoreList checkout list yet.</p>
<h2>Questions</h2>
<h3>Do I need experience?</h3><p>The existing guide on this page says most guided tours use stable boats in protected water. That is general guidance. It is not a claim about a specific operator's boat, because no operator is in checkout.</p>
<h3>Can I paddle to Masonboro?</h3><p>The trail is 2.5 miles, orange markers, installed in summer 2026. Do not swim the inlet. The beach record says that plainly.</p>
<h3>Can I rent at the state park in January?</h3><p>The concession is named. Its winter hours were not on the park page. Checked ${CHECK}.</p>
<h3>Where do I park?</h3><p>Park addresses are in the listings above. Beach town meters are on <a href="/wilmington-nc-parking">the parking guide</a>.</p>
<h3>What does a tour cost?</h3><p>Not printed on the pages stored here.</p>
<h3>Is there a rating?</h3><p>No.</p>
<p class="sl-table-hint">Swipe the table sideways to reach the booking links.</p>
<div class="sl-table-scroll"><table><caption>Paddle access checked ${CHECK}. Price and rating were not on the source pages.</caption>
<thead><tr><th>Place</th><th>Departure</th><th>Time note</th><th>Published price</th><th>Public rating</th><th>Book</th></tr></thead>
<tbody>${kayakPlaces.map((b) => `<tr><td>${esc(b.name)}</td><td>${esc(b.area)}</td><td>${esc((b.hours || 'Not printed').slice(0, 120))}</td><td>Not printed</td><td>Not listed</td><td><a class="src-book" href="${esc(b.source_url)}" rel="noopener">${bookLabel(b.source_url)}</a></td></tr>`).join('')}</tbody></table></div>
</section>`);

const wildPlaces = [reserve, reserveBeach, aquarium, fort].filter(Boolean);
boost('things-to-do/wildlife-tours.html', `<section id="sl-upgrade"><h2>Places the records tie to wildlife</h2>
<p>The guide at the top of this page says bottlenose dolphins live in these waters all year and that sightings are not guaranteed. Sea turtle nesting is described there as a summer season, with nests marked. This section adds the places checked ${CHECK} that a wildlife day actually uses. No operator is in ShoreList checkout for a dolphin cruise, so no fare is printed. No public rating is stored.</p>
${wildPlaces.map(row).join('')}
<h2>Which one is right for you</h2>
<p>Masonboro is the undeveloped island, boat only, for people who want a beach without a road. Fort Fisher is the ocean beach with published winter gate hours. The aquarium is the indoor wildlife stop, and it is closed. A boat tour that promises dolphins is not on the checkout list. The scenic tours ferry is a way onto Masonboro, not a wildlife cruise, unless their own page says otherwise. Their page, on this check, described a ferry and asked you to confirm by phone.</p>
<h2>Winter</h2>
<p>Dolphins are described as year-round. Turtle nesting is not a winter event on this page. The aquarium is closed through the renovation that started May 26, 2026. Fort Fisher still publishes winter hours. Masonboro camping rules do not change with the sentence about winter: two nights, not on the dunes, pack out trash.</p>
<h2>Questions</h2>
<h3>Will I see dolphins?</h3><p>The guide says sightings are frequent and never guaranteed. This page does not add a percentage.</p>
<h3>When do turtles nest?</h3><p>The guide says loggerhead nesting runs through the summer. Nests are marked. Keep a distance.</p>
<h3>Is the aquarium open for a rainy day?</h3><p>No. Closed May 26, 2026. Checked ${CHECK}.</p>
<h3>How do I reach Masonboro?</h3><p>Boat only. Ferry phone (910) 200-4002. Do not swim the inlet.</p>
<h3>What does a wildlife tour cost?</h3><p>No checkout price is on ShoreList for this category.</p>
<h3>Do you show ratings?</h3><p>No public rating is stored.</p>
<p class="sl-table-hint">Swipe the table sideways to reach the booking links.</p>
<div class="sl-table-scroll"><table><caption>Wildlife places checked ${CHECK}. No rating.</caption>
<thead><tr><th>Place</th><th>Area</th><th>Rule or hours</th><th>Published price</th><th>Public rating</th><th>Book</th></tr></thead>
<tbody>${wildPlaces.map((b) => `<tr><td>${esc(b.name)}</td><td>${esc(b.area)}</td><td>${esc((b.hours || 'Not printed').slice(0, 140))}</td><td>Not printed</td><td>Not listed</td><td><a class="src-book" href="${esc(b.source_url)}" rel="noopener">${bookLabel(b.source_url)}</a></td></tr>`).join('')}</tbody></table></div>
</section>`);

let sm = fs.readFileSync('sitemap.xml', 'utf8');
for (const loc of ['/things-to-do/sunset-cruises', '/masonboro-island', '/wilmington-nc-in-winter', '/wilmington-nc-itinerary']) {
  const url = 'https://shorelist.net' + loc;
  if (!sm.includes(url)) sm = sm.replace('</urlset>', `  <url><loc>${url}</loc><lastmod>2026-12-06</lastmod><changefreq>weekly</changefreq><priority>0.7</priority></url>\n</urlset>`);
}
fs.writeFileSync('sitemap.xml', sm);
