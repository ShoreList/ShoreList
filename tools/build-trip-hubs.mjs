#!/usr/bin/env node
// Writes the five trip-type hubs from facts already published on ShoreList pages.
import fs from 'node:fs';

const hubs = [
  ['/wilmington-nc-work-trip', 'Work trip'],
  ['/wilmington-nc-vacation', 'Vacation'],
  ['/wilmington-nc-for-locals', 'Locals'],
  ['/things-to-do-with-kids', 'Family'],
  ['/date-night-wilmington-nc', 'Date night'],
];

const cross = hubs.map(([href, label]) => `<a href="${href}">${label}</a>`).join('');

function page({ file, path, title, desc, h1, lede, body, faqs, items }) {
  const faqLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  };
  const crumbs = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'ShoreList', item: 'https://shorelist.net/' },
      { '@type': 'ListItem', position: 2, name: 'Things to Do', item: 'https://shorelist.net/things-to-do' },
      { '@type': 'ListItem', position: 3, name: title, item: 'https://shorelist.net' + path },
    ],
  };
  const list = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: title,
    itemListElement: items.map((name, i) => ({ '@type': 'ListItem', position: i + 1, name })),
  };
  const faqHtml = faqs.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('');
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta name="google-site-verification" content="3JjpZAoyT4PeULTXMoVbipWnRfQvZCUpEgURuR2lMWg" />
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<meta name="theme-color" content="#0E1F33"/>
<meta name="robots" content="index,follow"/>
<link rel="canonical" href="https://shorelist.net${path}"/>
<title>${title}</title>
<meta name="description" content="${desc}"/>
<meta property="og:title" content="${title}"/>
<meta property="og:description" content="${desc}"/>
<meta property="og:url" content="https://shorelist.net${path}"/>
<meta property="og:type" content="website"/>
<meta property="og:image" content="https://shorelist.net/assets/hero/home-wb-aerial-og-1200.jpg"/>
<link rel="icon" href="/favicon.ico"/>
<link rel="stylesheet" href="/trip-hub.css"/>
<link rel="stylesheet" href="/tokens.css"/>
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'CollectionPage', name: title, url: 'https://shorelist.net' + path, dateModified: '2026-12-29' })}</script>
<script type="application/ld+json">${JSON.stringify(list)}</script>
<script type="application/ld+json">${JSON.stringify(crumbs)}</script>
<script type="application/ld+json">${JSON.stringify(faqLd)}</script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<nav class="hub-nav" aria-label="Primary"><a class="hub-logo" href="/">Shore<span>List</span></a><a href="/things-to-do">Things to do</a></nav>
<header class="hub-hero"><div class="hub-hero-in">
<p class="hub-kicker">Wilmington and the beaches</p>
<h1>${h1}</h1>
<p class="hub-lede">${lede}</p>
<p class="hub-updated">Updated December 29, 2026. Hours and prices change, so check the linked page before you go.</p>
</div></header>
<main id="main" class="hub-main">
${body}
<h2>Other ways to visit</h2>
<p class="hub-links">${cross}<a href="/things-to-do">All things to do</a><a href="/shore-picks">Shore Picks</a><a href="/shop">Shop</a></p>
<h2>Questions</h2>
<div class="hub-faq">${faqHtml}</div>
</main>
<footer class="hub-foot"><a href="/things-to-do">Things to do</a><a href="/events/this-weekend">This weekend</a><a href="/where-to-stay">Where to stay</a><a href="/legal">Privacy and terms</a></footer>
</body>
</html>
`;
  if (/[\u2013\u2014]/.test(html)) throw new Error('dash in ' + file);
  if (/Cape Fear coast/i.test(html)) throw new Error('banned phrase in ' + file);
  const words = html.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
  if (words < 1000) throw new Error(file + ' has ' + words + ' words');
  fs.writeFileSync(file, html);
  console.log(file, words);
}

page({
  file: 'wilmington-nc-work-trip.html',
  path: '/wilmington-nc-work-trip',
  title: 'Wilmington NC Work Trip: Things to Do After Work',
  desc: 'What to do in Wilmington, NC after a work day: a free evening downtown, dinner and drinks from Shore Picks, parking, and where to stay.',
  h1: 'In Wilmington for work? What to do after hours',
  lede: 'A work trip still leaves an evening. Downtown is the practical base: the Riverwalk, the historic district, and restaurants are close together, and the beaches are a drive away when the day is done.',
  items: ['Wilmington Riverwalk', 'History and Architecture Walking Tour', 'Caprice Bistro', 'Cloud 9 Rooftop Bar', 'Where to stay downtown'],
  faqs: [
    ['Where should I stay for a work trip in Wilmington?', 'Where to Stay says downtown is the easiest base for walking, restaurants, history, and a first visit. Hotel Ballast and Embassy Suites by Hilton Wilmington Riverfront are named there as riverfront examples, not rankings.'],
    ['What can I do downtown without a ticket?', 'The Riverwalk runs along the Cape Fear River. The historic district sits a block inland. Hours for the Riverwalk were not listed on the city page checked December 3, 2026.'],
    ['Is there a short guided walk?', 'The History and Architecture Walking Tour is listed at $25, about 1 hour 40 minutes, and about 1.5 miles. It meets outside the Front Street Inn when a date is open.'],
    ['Where do I park downtown?', 'The where to stay page says city decks, and street meters Monday to Saturday, 9 a.m. to 6:30 p.m., free on Sundays. The parking guide has the current town rules.'],
    ['What if the evening is rainy?', 'Museums and historic houses are the indoor stops already listed on Things to Do. The North Carolina Aquarium at Fort Fisher is closed for renovation and is not an option.'],
    ['Does ShoreList book hotels?', 'No. Where to Stay says to book lodging directly with the hotel or host. ShoreList books local tours and experiences.'],
  ],
  body: `
<h2>One free evening downtown</h2>
<p>If the work day ends with an hour or two of light, start on the Riverwalk. The things to do page describes it as the boardwalk along the Cape Fear River, past restaurants, shops, and rooftop bars, with the battleship across the water. The city listing checked on December 3, 2026 places it from the foot of Nun Street to the Isabel Holmes Bridge. That page did not publish hours, so treat the walk as a public riverfront route and confirm any closure before you go.</p>
<p>A block inland is the historic district. The same things to do page calls it one of the largest historic districts in the state. You do not need a ticket to walk the streets. If you want a guide, the History and Architecture Walking Tour is the short option already on the itinerary page: about 1 hour 40 minutes, about 1.5 miles, $25 a person, meeting outside the Front Street Inn, with free cancellation up to 24 hours before. Book only if a date is open.</p>
<p>Battleship North Carolina sits across the river at 1 Battleship Road. The December 3 check lists it open daily 8:00 a.m. to 5:00 p.m., including federal holidays, and opening at noon on Christmas Day. A work evening may be too late for the ship. Use the morning or a half day instead, and plan two hours or more if you go aboard.</p>
<h2>Dinner near downtown hotels</h2>
<p>Shore Picks is the editorial list. It is not a booking, and a featured placement is labeled when a business pays for one. Downtown date night cards already on that page include Caprice Bistro at 10 Market Street, Seabird on Front Street, Opa by Giorgios at 14 Harnett Street, Steam Restaurant and Bar, and Ruth's Chris Steak House. Those names are the picks ShoreList has already published. Confirm the kitchen is open before you walk over.</p>
<p>Caprice Bistro is the featured Shore Pick on the current Shore Picks page, described there as French-Belgian cooking on Market Street. Seabird is listed for NC oysters and a seafood tower. Opa by Giorgios is listed on the Wilmington marina. Use Shore Picks for the current note on each place rather than treating this page as a second review.</p>
<h2>Drinks and rooftops</h2>
<p>The drinks section of Shore Picks names downtown rooftops and bars, including Cloud 9 Rooftop Bar, aView at Aloft Wilmington, The Rooftop Bar, Dram Yard, and The Blue Post. The section is marked 21+. This page does not add hours or prices, because those were not copied onto this hub from a fresh check. Open Shore Picks and the venue before you go.</p>
<h2>A 2-hour plan</h2>
<p>Walk the Riverwalk, step into the historic district, and eat at a downtown Shore Pick if the kitchen is open. That uses places already named on ShoreList and does not depend on a beach drive. If you want a guide and a tour date is open, swap the unguided historic walk for the History and Architecture Walking Tour.</p>
<h2>A half-day plan</h2>
<p>Use a free morning or afternoon for Battleship North Carolina if the published hours fit, then return downtown for the Riverwalk and dinner. Airlie Gardens is another half-day stop on the things to do list. The December 3 check lists gardens open 9:00 a.m. to 5:00 p.m., last admission 4:30 p.m., closed Mondays in January and February, and closed December 24 to 27. Enchanted Airlie ended December 21, 2026. Do not plan that light walk now.</p>
<h2>Getting around and parking</h2>
<p>Downtown is the walkable base on the where to stay page. Wrightsville Beach is about 20 minutes east. Carolina Beach is about 30 minutes south, and Kure Beach is just past it. Those drive times are the typical figures on that page, without summer traffic.</p>
<p>Parking is not the same in every town. Downtown uses city decks, with street meters Monday to Saturday, 9 a.m. to 6:30 p.m., and free Sundays, as printed on Where to Stay and checked against city and town schedules on November 22, 2026. Wrightsville and Carolina Beach paid parking runs March 1 to October 31. Kure Beach paid parking runs March 15 to September 30. Read the sign at the space. The full rules are on the parking guide.</p>
<p>Lee's Cut bridge on The Loop at Wrightsville Beach is closed for construction. Do not plan to walk, run, or ride the full Loop until it reopens.</p>
<h2>If the evening turns rainy</h2>
<p>Things to Do already points rainy days to museums and historic houses. Cape Fear Museum of History and Science, Bellamy Mansion, and the Burgwin-Wright House are on the December 3 check, with the hours those pages published. Cameron Art Museum is in south Wilmington, not downtown. The North Carolina Aquarium at Fort Fisher closed May 26, 2026 for a multi-year renovation and is not open to visitors.</p>
<h2>Where to stay for work</h2>
<p>Where to Stay says downtown is best for walkability, restaurants, nightlife, history, and a first visit. It names Hotel Ballast and Embassy Suites by Hilton Wilmington Riverfront as riverfront examples, plus boutique inns and bed and breakfasts in the historic district. Those names are examples, not rankings or endorsements. Midtown and the airport area are listed for value, road trips, and easier parking if the work site is not downtown. ShoreList does not book lodging.</p>
<p>For the wider list of tours, start at <a href="/things-to-do">Things to do</a>. For tonight's public events, use <a href="/events">the events guide</a>. For food, use <a href="/shore-picks">Shore Picks</a>.</p>
`,
});

page({
  file: 'wilmington-nc-vacation.html',
  path: '/wilmington-nc-vacation',
  title: 'Wilmington NC Vacation: Things to Do and a 3-Day Plan',
  desc: 'A Wilmington, NC vacation plan using the published 3-day itinerary, the three beaches, local tours, where to stay, and the weather page.',
  h1: 'A Wilmington vacation, planned from the local guides',
  lede: 'Wilmington is a river city with Wrightsville Beach, Carolina Beach, and Kure Beach within a short drive. This page follows the 3-day itinerary and the beach comparison already on ShoreList.',
  items: ['3-day itinerary', 'Wrightsville Beach', 'Carolina Beach', 'Kure Beach', 'Where to stay'],
  faqs: [
    ['How many days do I need in Wilmington?', 'The published itinerary uses three days: downtown, Wrightsville Beach, then Carolina Beach and Kure Beach. It is an order of places, not a timed reservation.'],
    ['Which beach is closest to downtown?', 'Where to Stay says Wrightsville Beach is about 20 minutes east. Carolina Beach is about 30 minutes south, and Kure Beach is just past Carolina Beach.'],
    ['Can I walk the Loop at Wrightsville Beach?', 'No. Where to Stay says Lee\'s Cut bridge on The Loop is closed for construction. Do not plan to walk or ride the full Loop until it reopens.'],
    ['Is the aquarium open?', 'No. The North Carolina Aquarium at Fort Fisher closed May 26, 2026 for a multi-year renovation and is not currently visitable.'],
    ['Where should a first visit stay?', 'Where to Stay says downtown is the easiest base for a first visit. Stay at a beach if the sand is the whole point of the trip.'],
    ['Where do I check tides and weather?', 'Use the Wilmington weather page for the forecast, tides, and water temperature. Those readings are estimates, not lifeguard flags.'],
  ],
  body: `
<h2>Use the 3-day itinerary</h2>
<p>The itinerary page is the vacation spine. It is a three-day order of places ShoreList already guides, not a timed reservation. Day 1 is downtown. Day 2 is Wrightsville Beach. Day 3 is Carolina Beach and Kure Beach. Book a walking tour only if you want a guide. The other stops on that page are public places.</p>
<p>Day 1 starts with the History and Architecture Walking Tour if a date is open. The tour record says it meets outside the Front Street Inn, lasts about 1 hour 40 minutes, covers about 1.5 miles, and costs $25 a person, with free cancellation up to 24 hours before. After that, the itinerary sends you to the Riverwalk, along the Cape Fear River, with the battleship across the water. Dinner is your choice. Shore Picks is the editorial list, not a booking.</p>
<p>In December, the itinerary also names Holiday Victorians by Candlelight, $20, with a reschedule or credit up to 24 hours before, not a refund. That walk is a December evening, not a year-round plan.</p>
<h2>Day 2 at Wrightsville Beach</h2>
<p>Wrightsville Beach is about 20 minutes east of downtown. The itinerary names the Wrightsville Beach fishing pier and Banks Channel as the landmarks on the Wrightsville pages. The things to do page describes clean water, surf breaks near the pier, and calmer sound-side paddling on Banks Channel. Masonboro Island is boat-only. The ferry and the paddle trail are on the Masonboro Island page.</p>
<p>Parking rules differ from downtown. Use the parking guide. The where to stay page says Wrightsville paid parking runs March 1 to October 31, 9 a.m. to 7 p.m., with some meters to 8 p.m. Lodging on the island is limited and books early for summer and holiday weekends. Lee's Cut bridge on The Loop is closed, so do not plan the full Loop.</p>
<h2>Day 3 on Pleasure Island</h2>
<p>Carolina Beach is about 30 minutes south of downtown. The itinerary and the things to do page describe the boardwalk, with arcades, fudge, and doughnuts, and summer fireworks and concerts. Carolina Beach is listed as livelier and more family-focused than Wrightsville. The town also has a lake park, a state park with trails, a marina, and fishing charters.</p>
<p>Kure Beach is the next town. Where to Stay calls it the quietest of the three beach towns, with a fishing pier, a small oceanfront park, and Fort Fisher State Historic Site nearby. The itinerary says the aquarium at Fort Fisher is closed. The December 3 check says the aquarium closed May 26, 2026 for a multi-year renovation and is not currently visitable. Do not put it on an open list.</p>
<p>The Carolina Beach mural tour has winter dates at $30, and $5 of that ticket is the donation named on the tour record. The dive bar tour returns in April.</p>
<h2>Beaches, compared without a ranking</h2>
<p>The things to do FAQ says Wrightsville Beach is closest and popular for surfing and paddleboarding. Carolina Beach has the boardwalk, a state park, and a family atmosphere. Kure Beach is the quietest, with a fishing pier and Fort Fisher nearby. The itinerary says it does not rank the beaches. This page follows that. Compare them on the beaches page before you pick a day.</p>
<h2>Tours worth booking</h2>
<p>Besides the history walk, ShoreList lists ghost tours, river cruises, sunset sails, surf lessons, kayak tours, and fishing charters on the things to do hub. A category page says whether that experience can be booked yet. Ghost tours are described as lantern-lit walks after dark through downtown houses, cemeteries, and riverfront stories. Check the tour page for the current date and price before you pay.</p>
<h2>Where to stay</h2>
<p>Where to Stay splits the trip into five areas: downtown, Wrightsville Beach, Carolina Beach, Kure Beach, and midtown. Downtown is the walkable first-visit base. Wrightsville suits surfing and the closest beach. Carolina Beach suits families and the boardwalk. Kure Beach suits a quiet stay. Midtown suits value and easier parking. Named hotels on that page are examples, not rankings. ShoreList does not book lodging.</p>
<h2>Weather, tides, and water</h2>
<p>Check the Wilmington weather page before a beach day. It carries the forecast, tides, and water temperature. Treat those numbers as estimates with a source and a time, not as official lifeguard flags. Follow posted beach flags and operator guidance. The live page is <a href="/wilmington-weather">Wilmington weather</a>.</p>
<p>Winter visitors should also read <a href="/wilmington-nc-in-winter">Wilmington in winter</a>. January and February keep the history walk, the mural tour, and indoor events. Summer is when the beach towns enforce paid parking.</p>
<p>Start the wider list at <a href="/things-to-do">Things to do</a>, and see what is on during your dates at <a href="/events/this-weekend">this weekend</a>.</p>
`,
});

page({
  file: 'wilmington-nc-for-locals.html',
  path: '/wilmington-nc-for-locals',
  title: 'Things to Do in Wilmington NC for Locals',
  desc: 'Things to do in Wilmington, NC for people who live here: this week\'s events, free walks, dog-friendly stops, running and biking guides, and Shore Picks.',
  h1: 'Things to do in Wilmington for people who live here',
  lede: 'A local week does not need a visitor script. Use the events list, the free downtown walk, the dog guide, and the running and biking pages, then check what is actually open.',
  items: ['Events this weekend', 'Wilmington Riverwalk', 'Dog-friendly Wilmington', 'Running guide', 'Biking guide'],
  faqs: [
    ['Where do locals see what is on this week?', 'The events guide lists concerts, festivals, and other dated events from organizer pages. This weekend has its own page.'],
    ['What is a free evening downtown?', 'The Riverwalk and the historic district are the free downtown walks already named on Things to Do. Riverwalk hours were not listed on the city page checked December 3, 2026.'],
    ['Where are the dog rules?', 'The dog-friendly page covers seasonal beach rules, breweries, patios, coffee, parks, and stays. Read the current town rule before you bring a dog to the sand.'],
    ['Can I run or ride the Loop at Wrightsville Beach?', 'No. The Loop is not a recommended route while Lee\'s Cut bridge is closed for construction.'],
    ['Where is the food list?', 'Shore Picks is the editorial list of restaurants, coffee, and drinks. It is not a booking.'],
    ['What is closed right now?', 'The North Carolina Aquarium at Fort Fisher is closed for renovation. Greenfield Lake path closures are noted on the December 28 update of the things to do check.'],
  ],
  body: `
<h2>This week, from the events list</h2>
<p>The events guide is the local calendar. It is rebuilt from organizer pages, and each listing points back to the source. This weekend has a separate page for Friday through Sunday. Month pages cover January and February. A listing can change, so confirm with the venue. ShoreList does not invent a show that is not on that list.</p>
<p>For a dated plan, open <a href="/events/this-weekend">this weekend</a> and <a href="/events">all events</a>. The weekend page also lists ShoreList walking tours that still have a departure in the Friday to Sunday window.</p>
<h2>Free and low-cost</h2>
<p>The Riverwalk is the free downtown walk named across the guide. The city listing checked December 3, 2026 gives the route from the foot of Nun Street to the Isabel Holmes Bridge and does not publish hours. The historic district is a block inland. Battleship North Carolina is a paid visit: the same check lists daily hours of 8:00 a.m. to 5:00 p.m., with a noon opening on Christmas Day. Fort Fisher State Historic Site is listed with free admission, Tuesday through Saturday, 9:00 a.m. to 5:00 p.m., closed Sunday, Monday, and designated state holidays.</p>
<p>Carolina Beach State Park is listed with no day-use entrance fee except for boat launches. December and January park hours on that check are 7:00 a.m. to 6:00 p.m. The visitor center is open daily 8:00 a.m. to 5:00 p.m., and the park is closed Christmas Day. The New Hanover County Arboretum gardens are listed as free and open daily 8:00 a.m. to 5:00 p.m.</p>
<p>The History and Architecture Walking Tour is the low-cost guided option already priced on the itinerary: $25, about 1 hour 40 minutes. It is not free. Book it only when a date is open.</p>
<h2>Dogs</h2>
<p>The dog-friendly guide is the local page for breweries, patios, coffee, beaches, parks, and stays that welcome dogs, with seasonal beach rules. Do not assume a beach allows dogs at midday in season. Read that page and the town rule before you go. This hub does not repeat every listing, because the dog guide is the checked file.</p>
<h2>Running and biking</h2>
<p>Use the running guide and the biking guide for routes those pages already describe. Do not use The Loop at Wrightsville Beach as a walking, running, or riding route while Lee's Cut bridge is closed for construction. The where to stay page states that closure. A route that depends on the full Loop should wait until the bridge reopens.</p>
<p>Bike tours, e-bike rentals, and regular bike options are listed on the things to do hub under wheels. Those pages say what the rental is for. They are not a claim that every street is a bike route.</p>
<h2>Local Shore Picks</h2>
<p>Shore Picks is the editorial food and drink list for downtown, Wrightsville Beach, Carolina Beach, and Kure Beach. Filters include Eat, Coffee, Drinks, Date Night, Family, Waterfront, and Dog-Friendly. A place becomes a pick under the method on that page: locals vouch for it, it has earned notice, it has character, and a paid featured placement is labeled. Open <a href="/shore-picks">Shore Picks</a> for the current cards.</p>
<h2>Seasonal notes</h2>
<p>December adds Holiday Victorians by Candlelight and the holiday events already on the Christmas events page. Boardwalk on Ice at Carolina Beach is listed with a published season of November 27, 2026 through January 3, 2027, and VisitNC listed $15 for a 45-minute skate rental. Session hours were not posted on that listing. Enchanted Airlie ended December 21, 2026.</p>
<p>January and February keep the history walk, the Carolina Beach mural tour, and indoor events. Airlie Gardens is closed Mondays in January and February. The winter page collects that colder-weather plan.</p>
<p>As of December 28, 2026, the things to do check says the walking path around Greenfield Lake, the sidewalk along Third Street, and the path across the dam are closed after storm damage, and Third Street is closed between Greenfield Street and Carolina Beach Road. Do not send a walk or a run onto those closed paths.</p>
<p>The North Carolina Aquarium at Fort Fisher remains closed for renovation. It is not a local outing until the aquarium says it has reopened.</p>
<h2>A simple local evening</h2>
<p>Check the events page, walk the Riverwalk if the riverfront is open, and pick dinner from Shore Picks. If you want a guide, look at the walking tour dates. If the weather turns, use the museum list. That is the same set of pages a visitor uses, without a beach day attached.</p>
`,
});

page({
  file: 'things-to-do-with-kids.html',
  path: '/things-to-do-with-kids',
  title: 'Things to Do in Wilmington NC with Kids',
  desc: 'Family things to do in Wilmington, NC, drawn from the kids and families guide: museums, parks, beach facilities, a rainy day plan, and the aquarium closure.',
  h1: 'Things to do in Wilmington with kids',
  lede: 'This page points to the family listings ShoreList already checked. It does not add a program that was not on those official pages.',
  items: ['Children\'s Museum of Wilmington', 'Battleship North Carolina', 'Carolina Beach State Park', 'Wrightsville Beach Park', 'Kids and families guide'],
  faqs: [
    ['Where is the full family listing?', 'The kids and families guide keeps the checked cards, hours, and source links. This page links there instead of copying every card.'],
    ['Is the aquarium open for kids?', 'No. The North Carolina Aquarium at Fort Fisher closed May 26, 2026 for a multi-year renovation and is not open to visitors.'],
    ['What works on a rainy day?', 'The kids guide includes the Children\'s Museum of Wilmington, Cape Fear Museum, Battleship North Carolina, and Cameron Art Museum, with the hours those pages published.'],
    ['Where are beach restrooms at Wrightsville?', 'The kids guide lists Wrightsville Beach Park restrooms open year-round, seven days a week, 7:00 a.m. to 9:00 p.m., and ADA accessible.'],
    ['Can we skate at Carolina Beach?', 'Boardwalk on Ice is listed with a season of November 27, 2026 through January 3, 2027. Session hours were not posted. VisitNC listed $15 for a 45-minute skate rental.'],
    ['Are there family events this weekend?', 'Use the weekend page. It says when no listing in that window is tagged Family, and it links back to the kids guide.'],
  ],
  body: `
<p class="hub-note">The North Carolina Aquarium at Fort Fisher is closed for a multi-year renovation and expansion. The aquarium closed May 26, 2026. It is not a family stop until the aquarium says it has reopened.</p>
<h2>Top family picks already checked</h2>
<p>The kids and families guide is the listing file. It includes museums, parks, and programs whose own pages were read on December 3, 2026. Hours appear only when that page published them. This hub names the stops a family is most likely to use and sends you to that guide for the full card.</p>
<p>The Children\'s Museum of Wilmington is at 116 Orange Street. From Labor Day to Memorial Day the guide lists Tuesday through Saturday 9:00 a.m. to 5:00 p.m. and Sunday 1:00 to 5:00 p.m., with Monday closed. From Memorial Day to Labor Day, Mondays are also open 9:00 a.m. to 5:00 p.m. It is closed Easter, Thanksgiving, Christmas Eve, and Christmas Day.</p>
<p>Battleship North Carolina is at 1 Battleship Road, open daily 8:00 a.m. to 5:00 p.m., including federal holidays, and open at noon on Christmas Day. The things to do page says to plan two hours or more. Cape Fear Museum of History and Science is at 230 Grace Street, Monday through Saturday 9:00 a.m. to 5:00 p.m. and Sunday 1:00 to 5:00 p.m., with the holiday closures named on the guide.</p>
<p>Cameron Art Museum is at 3201 South 17th Street. The guide says children of all ages are welcome and must be supervised by an adult, strollers are allowed, ages 5 and under are free, and ages 6 to 17 are $6 plus tax and service fee. Hours on that check are Tuesday through Sunday 10:00 a.m. to 5:00 p.m., with Wednesday and Thursday open until 9:00 p.m.</p>
<p>Airlie Gardens is at 300 Airlie Road. The guide lists 9:00 a.m. to 5:00 p.m., last admission 4:30 p.m., closed Mondays in January and February, and closed December 24 to 27. Buildings, restrooms, and most pathways are listed as wheelchair and stroller accessible. Pets are not permitted. The Shore Picks family activities page is a separate editorial list. Use it for the nine family activities published there, and do not treat this hub as a copy of those cards.</p>
<h2>Rainy day with kids</h2>
<p>On a wet day, start with the indoor cards: the Children\'s Museum, Cape Fear Museum, the battleship if the weather still allows the outdoor decks, and Cameron Art Museum. Halyburton Park and Nature Center is listed with December through February hours of Monday through Saturday 11:00 a.m. to 4:00 p.m. The guide also names programs there, including Little Explorers for ages 2 to 5 and Free Friday Bird Hikes for ages 6 and up. Confirm the current program on the park page.</p>
<p>The things to do FAQ already says museums, historic house tours, and film location tours work in bad weather. A film tour depends on the operator\'s schedule. Check that page before you promise a child a set visit.</p>
<h2>Beach day with kids and facilities</h2>
<p>Wrightsville Beach Park, at 9 Bob Sawyer Drive, is listed with public restrooms open year-round, seven days a week, 7:00 a.m. to 9:00 p.m., and ADA accessible. Carolina Beach Lake Park is at 400 Lake Park Boulevard South. The guide says hours were not listed. Kure Beach Ocean Front Park and Pavilion is at 105 Atlantic Avenue, and hours were not listed there either. Do not invent restroom hours for those two parks.</p>
<p>Carolina Beach State Park has hiking, picnicking, and a visitor center with exhibits. Fort Fisher State Recreation Area lists a pedestrian beach open year-round, 24 hours, with park gate hours that change by month. Pets are not permitted on the swim beach. Masonboro Island is boat access only and has no developed facilities.</p>
<p>Where to Stay calls Carolina Beach the family and boardwalk beach, and Kure Beach the quiet beach. Wrightsville is the closest beach to downtown. This page does not rank them. Paid beach parking is seasonal. Read the parking guide before a summer beach day.</p>
<h2>Winter with kids</h2>
<p>Boardwalk on Ice at the Carolina Beach Boardwalk is listed with a season of November 27, 2026 through January 3, 2027. Session hours were not posted on the VisitNC listing. That listing gave $15 for a 45-minute skate rental. After January 3, do not assume the rink is still up.</p>
<p>Airlie Gardens is closed Mondays in January and February. The winter page is the colder-weather plan for the rest of the visit. The weekend page says when no event in the current Friday to Sunday window is tagged Family.</p>
<h2>Parks with posted hours</h2>
<p>Ogden Park is listed 8:00 a.m. to 10:00 p.m. Long Leaf Park is listed 8:00 a.m. to 10:00 p.m., and the county park-features page lists an inclusive playground. Cape Fear Museum Park is listed dawn to dusk. The New Hanover County Arboretum says children under 16 must be accompanied by an adult, and leashed dogs are allowed. Greenfield Lake path closures from the December 28 update still apply, so do not plan a lake loop on the closed path.</p>
<p>The full cards, filters, and source links stay on <a href="/guide/kids-families">the kids and families guide</a>. The nine Shore Picks family activities stay on <a href="/shore-picks-2026/family-activities-wilmington">the family activities page</a>. This hub keeps both pages and links to them, because each one still has listings the other does not.</p>
`,
});

page({
  file: 'date-night-wilmington-nc.html',
  path: '/date-night-wilmington-nc',
  title: 'Date Night and Couples Things to Do in Wilmington NC',
  desc: 'Date night in Wilmington, NC: Shore Picks date night restaurants, downtown rooftops, sunset cruises, ghost tours, and the speakeasy walk.',
  h1: 'Date night in Wilmington and the beaches',
  lede: 'A couples evening here is usually downtown or on the river, with a beach sunset if you want the drive. This page uses Shore Picks date night cards and the tours already on ShoreList.',
  items: ['Caprice Bistro', 'Seabird', 'Cloud 9 Rooftop Bar', 'River cruises', 'Ghost tours'],
  faqs: [
    ['Where is the date night restaurant list?', 'Shore Picks has a Date Night filter. This page names cards already tagged there and does not add restaurants that are not on that list.'],
    ['Are the rooftops downtown?', 'Shore Picks lists Cloud 9 Rooftop Bar, aView at Aloft Wilmington, and The Rooftop Bar in the downtown drinks section. The drinks list is 21+.'],
    ['Can we do a sunset cruise?', 'River cruises and sailboat rides are categories on Things to Do. Check the category page for whether a date can be booked and what the operator requires.'],
    ['Is a ghost tour a date night?', 'Things to Do describes ghost tours as lantern-lit walks after dark. Check the ghost tour page for the current operator, date, and price.'],
    ['What about the speakeasy tour?', 'The weekend page has listed the Speakeasy and Historic Happy Hour Walking Tour at $30 when a Saturday departure is still ahead. Confirm the date on the tour page.'],
    ['Does ShoreList take the dinner reservation?', 'No. Shore Picks is an editorial list. Book the table with the restaurant.'],
  ],
  body: `
<h2>Start with the Date Night filter</h2>
<p>Shore Picks is the editorial list for restaurants, coffee, and drinks. The page says every pick clears the same tests: locals vouch for it, it has earned notice, it has character over chains, and a paid featured placement is labeled. The Date Night button is the couples filter. This hub names cards already on that page. It does not rank them, and it does not add a restaurant Shore Picks has not published.</p>
<p>Caprice Bistro is the featured Shore Pick, at 10 Market Street, tagged Date Night, French-Belgian, cozy, and downtown. The card says steak frites, mussels, and an upstairs sofa bar. Seabird on Front Street is tagged Raw Bar, Date Night, and Brunch, with NC oysters and a seafood tower. Opa by Giorgios at 14 Harnett Street is tagged Waterfront, Date Night, and Greek, on the Wilmington marina.</p>
<p>Other downtown cards tagged Date Night on the current Shore Picks page include Steam Restaurant and Bar and Ruth\'s Chris Steak House. Those names are enough to start. Open the card for the current note, and book with the restaurant. ShoreList does not hold the table.</p>
<h2>Drinks and rooftops</h2>
<p>The drinks section is marked 21+. Downtown cards include Cloud 9 Rooftop Bar, aView at Aloft Wilmington, The Rooftop Bar, Dram Yard, and The Blue Post. Wrightsville drinks cards include The Palm Room, Poe\'s Tavern, Banks Channel Pub and Grille, Red Dogs, and Jimmy\'s. Carolina Beach cards include Ocean Grill and Tiki Bar, The Fat Pelican, and Silver Dollar and The Top Dollar Rooftop. Kure Beach cards include Big Daddy\'s Fantasy Island Tiki Bar, Bud and Joe\'s Sandbar, and Jack Mackerel\'s Bar.</p>
<p>Where to Stay calls Kure Beach the quietest of the three beach towns. That is a lodging note, not a claim that every Kure bar is closed. If you want a rooftop, the downtown cards are the ones Shore Picks already groups together. Confirm hours on the venue page. This hub does not publish hours it has not rechecked.</p>
<h2>Sunset on the water</h2>
<p>The things to do hub lists river cruises and sailboat rides. A river cruise is the downtown way to see the battleship from the water, which the top 15 already suggests. Sailboat rides are the coastal option. Neither page is a promise that a sunset departure is open tonight. Open the category, read the operator note, and book only if the date is offered.</p>
<p>The itinerary says December adds holiday lights cruises named on the boat list. If your dates are outside that season, use the regular cruise and sail pages rather than a holiday departure.</p>
<h2>After dark downtown</h2>
<p>Ghost tours are on the things to do list as lantern-lit walks after dark, covering old houses, cemeteries, and riverfront stories. That is a couples option if you want a guided walk rather than a table. The ghost tour page is the place for the current operator and price.</p>
<p>The speakeasy walk is a separate tour. The weekend page has listed the Speakeasy and Historic Happy Hour Walking Tour at $30 when a Saturday departure was still ahead. The Historic Happy Hour Tour is also listed at $30. Both are 21+ style evenings on the walking tour list. Check the tour page for the next date before you plan the night around it.</p>
<p>The Riverwalk is the free part of the evening. The things to do page describes restaurants, shops, and rooftop bars along the river, with the battleship across the water. Walk it before or after dinner. Riverwalk hours were not listed on the city page checked December 3, 2026.</p>
<h2>A simple couples plan</h2>
<p>If you are staying downtown, walk the Riverwalk, eat at a Date Night Shore Pick, and add a rooftop if you want a drink. If a ghost tour or speakeasy date is open, use that instead of a second bar. If you want the water, check river cruises or sailboat rides for a departure that matches your evening.</p>
<p>If you are staying at Wrightsville, Carolina Beach, or Kure Beach, use the drinks cards for that town and decide whether the drive downtown is worth it. Wrightsville is about 20 minutes from downtown. Carolina Beach is about 30 minutes. Those are the typical drive times on Where to Stay, without summer traffic.</p>
<p>Lee\'s Cut bridge on The Loop at Wrightsville Beach is closed. Do not plan a Loop walk as the date. The beach strand and Banks Channel are the Wrightsville landmarks already named on the itinerary.</p>
<h2>What this page will not do</h2>
<p>It will not invent a prix fixe, a wait time, or a rating. It will not call a Shore Pick a paid ranking. Featured placement, when it exists, is labeled on Shore Picks. It will not send you to the closed aquarium. For the wider trip, go back to <a href="/things-to-do">Things to do</a>, and for the food list open <a href="/shore-picks">Shore Picks</a>.</p>
`,
});
