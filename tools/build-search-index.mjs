// Regenerates search-index.json from the live data in category-app.js (CAT_DATA + OPS) plus the static page list.
// Run after editing operators/tours:  node tools/build-search-index.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import { loadOperators, toPublic } from './operators-lib.mjs';
const html = fs.readFileSync(new URL('../category-app.js', import.meta.url), 'utf8');
const a = html.indexOf('var CAT_DATA=');
const o = html.indexOf('var OPS={');
const rest = html.slice(o + 5);
const m = rest.search(/\n(var |function |const |let )/);
const ctx = {}; vm.createContext(ctx);
vm.runInContext(html.slice(a, o + 5 + m) + ';this.CAT_DATA=CAT_DATA;this.OPS=OPS;', ctx);
ctx.OPS = toPublic(loadOperators()).categories; // operators now live in data/operators.json
const strip = (s) => String(s || '').replace(/<[^>]*>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&amp;/g, '&').replace(/&mdash;/g, ', ').replace(/&ndash;/g, ', ').replace(/[\u2014\u2013]/g, ', ').replace(/\s+/g, ' ').trim();

const items = [];
for (const [slug, c] of Object.entries(ctx.CAT_DATA)) {
  const ops = (ctx.OPS[slug] || []);
  const live = ops.filter((x) => x.live);
  items.push({ t: 'cat', title: strip(c.title), sub: strip(c.sub), url: '/things-to-do/' + slug, live: live.length, slug });
}
for (const [slug, arr] of Object.entries(ctx.OPS)) {
  for (const x of arr) {
    if (!x.live) continue;
    items.push({
      t: 'tour', title: strip(x.business), sub: strip(x.operator) + (x.title ? ' · ' + strip(x.title) : ''),
      url: '/things-to-do/' + slug, price: x.price || '', per: x.priceLabel || '',
      tags: (x.tags || []).map(strip), slug,
    });
  }
}
const pages = [
  ['Things to do in Wilmington, NC', 'Every tour, activity and rental category for Wilmington and the beaches', '/things-to-do', 'things to do activities tours attractions what to do'],
  ['Wilmington beach bars', 'Shore Picks drinks cards for Wrightsville, Carolina Beach and Kure Beach', '/wilmington-beach-bars', 'beach bars wilmington wrightsville carolina kure drinks'],
  ['Wilmington work trip', 'What to do after work in downtown Wilmington', '/wilmington-nc-work-trip', 'work trip business travel after work downtown'],
  ['Wilmington vacation', 'A 3-day Wilmington vacation plan', '/wilmington-nc-vacation', 'vacation itinerary beaches trip'],
  ['Things to do in Wilmington for locals', 'Local events, free walks, dogs, running and biking', '/wilmington-nc-for-locals', 'locals residents dog running biking'],
  ['ShoreList for locals', 'This weekend, Shore Picks, dog rules, and the local map', '/locals', 'locals residents weekend shore picks map'],
  ['Visit Wilmington and the beaches', 'Tours, places to stay, parking, weather, and this weekend', '/visit', 'visit visitors trip beaches tours parking weather'],
  ['ShoreList for business owners', 'Advertising, a business spotlight, and listing an experience', '/for-business', 'business owners advertising spotlight listing'],
  ['Things to do in Wilmington with kids', 'Family museums, parks and beach facilities', '/things-to-do-with-kids', 'kids family children museum beach'],
  ['Date night in Wilmington', 'Couples evenings, Shore Picks, cruises and ghost tours', '/date-night-wilmington-nc', 'date night couples romantic dinner'],
  ['Where to stay in Wilmington, NC', 'Choosing between downtown, Wrightsville Beach, Carolina Beach, Kure Beach and midtown', '/where-to-stay', 'hotels lodging stay resort rental inn bed breakfast oceanfront riverfront accommodation'],
  ['Wilmington events this weekend', 'What is on this Friday to Sunday', '/events/this-weekend', 'weekend events tonight saturday sunday friday'],
  ['Wrightsville Beach events', 'Upcoming events on the island', '/events/wrightsville-beach', 'wrightsville events flotilla'],
  ['Carolina Beach events', 'Boardwalk, lake and seasonal events', '/events/carolina-beach', 'carolina beach events boardwalk'],
  ['Kure Beach events', 'Markets and community events', '/events/kure-beach', 'kure beach events'],
  ['Downtown Wilmington events', 'Concerts, theater, markets and parades', '/events/downtown-wilmington', 'downtown events concerts theater'],
  ['Wilmington, NC weather', 'Live conditions, hourly and 7-day forecast, beach, surf and tide report', '/wilmington-weather', 'weather forecast rain temperature surf tide water temp wind beach conditions today'],
  ['Live beach cams in Wilmington, NC', 'Official Wrightsville Beach fishing pier cams, plus links to other local cameras', '/cams', 'live cam webcam pier wrightsville beach southport surfchex'],
  ['ShoreList Live', 'Watch ShoreList Live, meet the coastal hosts, play Wilmington trivia and copy live chat commands', '/live', 'shorelist live broadcast hosts trivia wilmington beaches youtube instagram'],
  ['ShoreList Surf', 'Live surf check for Wrightsville, Carolina and Kure Beach, lessons, paddling and beginner guides', '/surf', 'surf surfing waves swell surf report surf check lessons paddle beginner board'],
  ['Choosing a first surfboard', 'Soft-top or hard board, how size works and what a first setup involves', '/surf/first-surfboard', 'surfboard first board beginner soft top foam longboard size buy'],
  ['Paddleboards and kayaks: inflatable or hard', 'How they compare, carrying and storing them, and where each fits on local water', '/surf/paddleboard-and-kayak', 'paddleboard sup kayak inflatable hard buy storage transport'],
  ['Know before you go: water safety and rules', 'Beach flags, rip current basics and life jacket rules for paddlers, with official links', '/surf/know-before-you-go', 'safety rip current life jacket pfd rules flags lifeguard whistle registration'],
  ['Parking in Wilmington, NC', 'Downtown deck locations, meter hours and the paid season at Wrightsville, Carolina and Kure Beach', '/wilmington-nc-parking', 'parking park deck meter lot paid free beach access downtown garage'],
  ['Wilmington, NC events by month', 'Upcoming events grouped by month, December onward, from the daily events feed', '/events/by-month', 'events month december january february march april calendar festivals concerts holiday'],
  ['Wilmington, NC events in March 2027', 'Events listed for March 2027 in Wilmington and the beaches, from the daily events feed', '/events/march-2027', 'march 2027 events wilmington calendar concerts'],
  ['Wilmington, NC events in April 2027', 'Events listed for April 2027 in Wilmington and the beaches, from the daily events feed', '/events/april-2027', 'april 2027 events wilmington calendar concerts'],
  ['Beaches near Wilmington, NC', 'Wrightsville, Carolina and Kure Beach compared: drive times, parking seasons, dog rules and what each is known for', '/beaches', 'beaches beach near wilmington wrightsville carolina kure compare closest best dogs parking lifeguards'],
  ['Dog-Friendly Wilmington and the Beaches', 'Breweries, patios, coffee, beaches, parks and stays that welcome dogs, with seasonal beach rules', '/dog-friendly-wilmington', 'dog friendly brewery bar patio coffee pup cup beach park hotel stay wilmington wrightsville carolina kure'],
  ['Pleasure Island, NC guide', 'Carolina Beach, Kure Beach and Fort Fisher: beach and dog rules, state parks, the ferry and what is open', '/pleasure-island', 'pleasure island carolina beach kure beach fort fisher ferry state park freeman park dogs'],
  ['Wilmington, NC visitor FAQ', 'Short answers about beaches, parking, kids, nightlife, festivals and getting around', '/wilmington-nc-faq', 'faq questions parking dogs kids free festivals ferry film sunset'],
  ['The Shore Report newsletter', 'Free weekly events, itinerary and beach conditions', '/weekly', 'newsletter weekly email shore report subscribe'],
  ['Plan your trip to Wilmington, NC', 'When to go, where to stay, how far the beaches are and a three-day itinerary', '/plan-your-trip', 'plan trip visit vacation when to go where to stay airport itinerary guide'],
  ['Events', 'Concerts, festivals, holiday events and things to do', '/events', 'event events concert festival holiday show music tonight weekend'],
  ['Wilmington Christmas Events 2026', 'Archive of Christmas 2026 listings. Festival of Trees and Boardwalk on Ice run through Jan 3.', '/wilmington-christmas-events-2026', 'christmas events holiday drone shows nutcracker thalian wonderful life lights'],
  ["New Year's Eve in Wilmington, NC 2026", 'Archive of Dec 31 listings. The Wrightsville Plunge was Jan 1. Boardwalk on Ice and the Festival of Trees run through Jan 3.', '/wilmington-new-years-eve-2026', 'new years eve day plunge countdown ball drop carolina beach wrightsville'],
  ['How we verify events', 'Where event listings come from, how often they refresh and how to report a correction', '/how-we-verify', 'verify verification sources correction accuracy events calendar'],
  ['Shore Picks 2026', 'Places rated 4.5 or higher on Google with 100+ reviews, dated Dec 4, 2026, with a public method', '/shore-picks-2026', 'shore picks 2026 method rated google reviews wilmington picks badge'],
  ['Breakfast and coffee in Wilmington, Shore Picks 2026', 'Nine breakfast and coffee spots with hours and a checked detail', '/shore-picks-2026/breakfast-coffee-wilmington', 'breakfast brunch coffee cafe diner crepes espresso roaster wilmington'],
  ['Wrightsville Beach restaurants and cafes, Shore Picks 2026', 'Nine island spots with hours and a checked detail', '/shore-picks-2026/wrightsville-beach-restaurants', 'wrightsville beach restaurants seafood cafe burrito ice cream coffee'],
  ['Family activities in Wilmington, Shore Picks 2026', 'Nine family activities with hours, prices and a checked detail', '/shore-picks-2026/family-activities-wilmington', 'family kids battleship museum park trampoline laser tag railroad'],
  ['January in Wilmington & the Beaches: Shore Picks 2027', 'Ice skating in Carolina Beach through January 3, oceanfront igloos at Wrightsville Beach, Jonathan Green at CAM and the MLK Day Parade', '/shore-picks/january', 'january shore picks ice skating carolina beach igloos wrightsville cameron art museum thalian hall mlk parade farmers market'],
  ['Shore Picks', 'Restaurants, coffee and drinks that locals pick', '/shore-picks', 'eat food restaurant coffee cafe bar drinks brunch dinner lunch'],
  ['Plan my day', 'Build a coastal itinerary', '/planner', 'plan planner itinerary day trip schedule'],
  ['Map', 'Explore Wilmington and the beaches on a map', '/map', 'map where directions location'],
  ['Downtown Wilmington', 'Riverwalk, history and nightlife', '/downtown', 'downtown riverwalk historic district'],
  ['Wrightsville Beach', 'Surf, paddle and island life', '/wrightsville-beach', 'wrightsville beach surf paddle'],
  ['Carolina Beach', 'Boardwalk, fishing and beach days', '/carolina-beach', 'carolina beach boardwalk fishing'],
  ['Carolina Beach boardwalk', 'Boardwalk notes from the Carolina Beach and Pleasure Island guides', '/carolina-beach-boardwalk', 'carolina beach boardwalk fireworks dogs parking'],
  ['Kure Beach', 'Quiet beach town and Fort Fisher', '/kure-beach', 'kure beach fort fisher'],
  ['List your business', 'Join ShoreList as a local operator', '/join', 'operator join list business partner vendor sell'],
  ['ShoreList Business', 'Local search, Google profile care, video placements and the Spotlight pilot. Packages are $199, $399, $499 a month and $899 a month, with a written scope before payment', '/business', 'business marketing spotlight pilot sponsored video placements content website brand local search workflow wilmington'],
  ['ShoreList services and advertising', 'Social placements, the $199 Spotlight pilot, local search packages at $399, $499 a month and $899 a month, plus content, websites and tools. Written scope before payment', '/advertise', 'advertise advertising sponsor sponsored video pilot placements rates reel story instagram tiktok campaign content graphics website logo branding search workflow directory'],
  ['Why ShoreList', 'Compare the Spotlight pilot with five sourced marketing options, including publisher placements, account management and paid advertising', '/why-shorelist', 'why shorelist compare marketing business spotlight pilot pricing scope sources'],
  ['Wilmington web design enquiries', 'Describe a website project. Availability, scope, price and timing require written confirmation before new work is booked', '/wilmington-nc-web-design', 'web design website developer wilmington small business project enquiry'],
  ['Wilmington logo design enquiries', 'Describe a logo, brand kit or merch project. Availability, scope, price and timing require written confirmation before new work is booked', '/wilmington-nc-logo-design', 'logo design brand kit branding merch project enquiry'],
  ['Join the waitlist', 'Get updates when new experiences go live', '/waitlist', 'waitlist signup notify email updates'],
  ['Legal and policies', 'Terms, privacy and refund policy', '/legal', 'terms privacy refund cancellation policy legal'],
  ['Gift finder', 'Ask Wrighty for ShoreList gifts under $25, $35 or $50', '/gift-guide', 'gift finder wrighty presents under 25 35 50 for him for her for the home'],
  ['Holiday gift guide', 'Wrightsville Beach holiday gifts under $25, $35 and $50', '/gift-guide', 'holiday christmas gift guide ornament wrightsville'],
  ['Gear and Home: beach house decor picked by ShoreList', 'The second ShoreList store: unbranded throws, pillows, a rattan lamp, baskets, Turkish towels and beach totes from independent makers', '/shop/home-decor', 'gear and home beach house home decor coastal decor alpaca throw blanket pillow lamp rope basket seagrass basket turkish towel beach towel beach tote surf poncho bottle opener'],
  ['ShoreList Books', 'Digital history books and coastal guides ready after checkout, and paperback editions in production. Wilmington and the beaches history, almanacs and holiday guides.', '/shop/books', 'books book ebook epub pdf paperback digital edition pirate history wilmington beaches coastal guide almanac christmas new year collectible'],
];
// Shop category pages: one entry per live category (tools/shop-categories.mjs), so search never points at an empty one.
const { liveCategories } = await import('./shop-categories.mjs');
for (const c of liveCategories()) pages.push([`Shop ${c.name}`, `${c.items.length} pieces: ${c.desc.replace(/\.$/, '')}`, `/shop/${c.id}`, `${c.name} ${c.short} category shop ${[...new Set(c.items.map((i) => i.kind))].join(' ')}`.toLowerCase()]);
pages.push(['Gifts under $50', 'Tees, caps, beanies, a tote and towels from Wilmington and Wrightsville Beach, priced under $50', '/shop/collections/gifts-under-50', 'gifts under 50 tee cap beanie tote towel']);
for (const [title, sub, url, kw] of pages) items.push({ t: 'page', title, sub, url, kw });

const events = JSON.parse(fs.readFileSync(new URL('../events-data.json', import.meta.url), 'utf8')).events || [];
for (const e of events) {
  if (!e || !e.id || !e.title || !e.start) continue;
  const slug = String(e.id).toLowerCase();
  const page = '/events/' + slug;
  if (!fs.existsSync(new URL('../events/' + slug + '.html', import.meta.url))) continue;
  items.push({
    t: 'event',
    id: e.id,
    title: strip(e.title),
    sub: [e.time, e.area, e.venue].filter(Boolean).join(' · '),
    url: page,
    kw: [e.cat, e.area, e.time, e.tickets, 'event'].filter(Boolean).join(' ').toLowerCase(),
    start: e.start,
    end: e.end || e.start,
    time: e.time || '',
    area: strip(e.area || ''),
    cat: strip(e.cat || ''),
    tickets: strip(e.tickets || '').slice(0, 120),
    verified: !!e.verified,
  });
}

const catalog = JSON.parse(fs.readFileSync(new URL('../shop-catalog.json', import.meta.url), 'utf8'));
const houseBook = JSON.parse(fs.readFileSync(new URL('../shop-beach-house.json', import.meta.url), 'utf8'));
for (const p of catalog.items || []) {
  if (!p || !p.name || !p.url) continue;
  const handle = String(p.url).split('/products/')[1] || '';
  const local = handle ? '/shop/products/' + handle.split('?')[0] + '.html' : '';
  const url = local && fs.existsSync(new URL('../' + local, import.meta.url)) ? local : p.url;
  items.push({
    t: 'shop',
    title: strip(p.name),
    sub: [p.town, p.price != null ? '$' + p.price : ''].filter(Boolean).join(' · '),
    url,
    kw: [p.town, p.type, p.color, 'shop gift'].filter(Boolean).join(' ').toLowerCase(),
    price: p.price != null ? String(p.price) : '',
    town: strip(p.town || ''),
  });
}

// Gear and Home supplier pieces (shop-beach-house.json), on their own product pages
for (const p of houseBook.items || []) {
  if (!p || !p.name || !p.url) continue;
  const handle = String(p.url).split('/products/')[1] || '';
  const local = handle ? '/shop/products/' + handle.split('?')[0] + '.html' : '';
  items.push({
    t: 'shop',
    title: strip(p.name),
    sub: ['Gear and Home', p.price != null ? '$' + p.price : ''].filter(Boolean).join(' · '),
    url: local && fs.existsSync(new URL('../' + local, import.meta.url)) ? local : p.url,
    kw: ['gear and home beach house home decor', p.room ? p.room.replace(/-/g, ' ') : '', 'shop gift'].filter(Boolean).join(' ').toLowerCase(),
    price: p.price != null ? String(p.price) : '',
    town: 'Gear and Home',
  });
}

const out = { v: 2, built: new Date().toISOString().slice(0, 10), items };
fs.writeFileSync(new URL('../search-index.json', import.meta.url), JSON.stringify(out));
console.log('search-index.json:', items.length, 'items',
  '(' + items.filter((i) => i.t === 'cat').length + ' categories, ' + items.filter((i) => i.t === 'tour').length + ' live tours)');
