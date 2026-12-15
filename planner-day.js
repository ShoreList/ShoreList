/* ShoreList day builder. Rules-based, with no paid service.
   It builds one day from data the site already publishes:
   live tour times (operators-public.json, same slot rules as category-app.js getSlots),
   events listed for the chosen date (events-data.json), a short list of places
   described on ShoreList guides, and a sunset time calculated for Wilmington.
   window.ShoreDay.build(opts) -> Promise<{title, narrative, items, date}> */
(function () {
  'use strict';
  var AREA = { downtown: 'Downtown', wrightsville: 'Wrightsville Beach', carolina: 'Carolina Beach', kure: 'Kure Beach' };
  var EV = { 'Downtown': 'downtown', 'Wrightsville Beach': 'wrightsville', 'Carolina Beach': 'carolina', 'Kure Beach': 'kure', 'Wilmington': 'city', 'Greater Wilmington': 'city' };
  var NEXT = { carolina: 'kure', kure: 'carolina' };
  var TOUR_AREA = { wwt: 'downtown', cbt: 'carolina' };
  /* Map points, latitude and longitude to four places, for the day's route sketch. Area points stand in
     for tours and events that list only a town; an event that lists only Wilmington gets no point. */
  var LL = { riverwalk: [34.2357, -77.9496], riverfront: [34.2411, -77.95], kidsmuseum: [34.2335, -77.947], rail: [34.2405, -77.9482], battleship: [34.2364, -77.9541],
    cam: [34.1965, -77.923], greenfield: [34.2155, -77.935], airlie: [34.2158, -77.8293], wb: [34.2085, -77.7964], jmp: [34.2134, -77.7865], loop: [34.213, -77.7995],
    cb: [34.035, -77.8936], boardwalk: [34.0352, -77.8927], flytrap: [34.048, -77.919], sugarloaf: [34.0505, -77.9205], kb: [33.959, -77.918], fisher: [33.9714, -77.9178], kpier: [33.9985, -77.907], kbt: [33.9972, -77.9066],
    frontinn: [34.2331, -77.9487], ffwalk: [33.959, -77.918], capefear: [34.2399, -77.9458], bellamy: [34.2368, -77.9427], burgwin: [34.2356, -77.9455], halyburton: [34.1888, -77.9197],
    thalian: [34.2366, -77.9441], wilson: [34.2446, -77.946], ballast: [34.2378, -77.95], lakepark: [34.0335, -77.8965], kenan: [34.2265, -77.8725], filmwalk: [34.2362, -77.9486], cove: [34.2207, -77.8838] };
  /* An event pins to its venue when the venue is a place we know; any other event keeps the town ring. */
  var VENUE = [[/railroad museum/i, 'rail'], [/cameron art/i, 'cam'], [/battleship/i, 'battleship'], [/airlie/i, 'airlie'], [/children.s museum/i, 'kidsmuseum'],
    [/carolina beach state park/i, 'flytrap'], [/fort fisher state historic/i, 'fisher'], [/kure beach pavilion|ocean front park/i, 'kpier'], [/thalian hall/i, 'thalian'],
    [/wilson center/i, 'wilson'], [/hotel ballast/i, 'ballast'], [/carolina beach lake park/i, 'lakepark'], [/kenan auditorium/i, 'kenan']];
  /* A tour pins to its meeting point only where the tour record names one. The others confirm the
     meeting point at booking, so they stay off the map rather than sit on a guessed town centre. */
  var MEET = { 'wwt-original': ['frontinn', 'It meets outside the Front Street Inn at 215 S Front Street.'] };
  var AT = { downtown: [34.2357, -77.9478], wrightsville: [34.2085, -77.7964], carolina: [34.0352, -77.8927], kure: [33.9985, -77.907] };
  /* Every fact below is copied from a ShoreList page (linked). cost 'free' only where that page says so.
     w = windows the stop suits, in: indoors, car: needs a car from downtown, k: likes it matches. */
  var PLACES = [
    { id: 'riverwalk', a: 'downtown', w: 'am pm sun', ex: 'riverfront', src: 'Riverwalk length: Wilmington and Beaches visitors bureau', k: 'history relaxed food water active', pub: 1, n: 'Walk the Riverwalk', d: 'Nearly two miles along the Cape Fear River, from Nun Street to the Isabella Holmes Bridge.', l: ['/downtown', 'Downtown guide'] },
    { id: 'riverfront', short: 1, a: 'downtown', w: 'am pm sun', pub: 1, ex: 'riverwalk', kid: 1, src: 'Riverfront Park and Conlon Pier: Wilmington and Beaches visitors bureau', k: 'water relaxed nature', n: 'Riverfront Park and Conlon Pier', d: 'Riverfront Park, a 6.63 acre waterfront park, anchors the north end of the Riverwalk. Conlon Pier is the only place along the Riverwalk where fishing is allowed.', l: ['/downtown', 'Downtown guide'] },
    { id: 'filmwalk', a: 'downtown', w: 'am pm', pub: 1, ex: 'riverwalk', src: 'Film history: ShoreList film and TV location tours guide and map', kid: 1, k: 'film history active', n: 'Walk downtown\u2019s film locations on your own', d: 'Wilmington is home to EUE/Screen Gems Studios, and One Tree Hill, Iron Man 3, Dawson\u2019s Creek and Safe Haven were all filmed here. Many exterior locations are public streets, parks and the Riverwalk, in walking distance of each other downtown. Front Street is an easy place to start.', l: ['/things-to-do/film-tours', 'Film and TV guide'] },
    { id: 'kidsmuseum', a: 'downtown', w: 'am pm', h: [[780, 1020], [540, 1020], [540, 1020], [540, 1020], [540, 1020], [540, 1020], [540, 1020]], hw: [[780, 1020], null, [540, 1020], [540, 1020], [540, 1020], [540, 1020], [540, 1020]], off: '11-tg 12-24 12-25', src: 'Hours: ShoreList things to do guide, checked December 3, 2026', fee: 1, inn: 1, kid: 1, only: 'kids', k: 'relaxed active', n: 'Children\u2019s Museum of Wilmington', d: 'At 116 Orange Street downtown, built for younger kids who need to touch and play. Open Tuesday to Saturday 9 AM to 5 PM and Sunday 1 PM to 5 PM, and Mondays too in summer.', l: ['/things-to-do/museums', 'Museums guide'] },
    { id: 'rail', a: 'downtown', np: 1, w: 'am pm', h: [[780, 1020], [600, 1020], [600, 1020], [600, 1020], [600, 1020], [600, 1020], [600, 1020]], hw: [null, [600, 960], [600, 960], [600, 960], [600, 960], [600, 960], [600, 960]], off: '01-01 07-04 11-tg 12-24 12-25 12-31', src: 'Hours and holiday closures: Wilmington Railroad Museum site, checked December 14, 2026', inn: 1, kid: 1, pc: 1200, k: 'history', n: 'Wilmington Railroad Museum', d: 'Climb aboard a real 1911 steam locomotive and watch 20+ model trains run on a 1,600 square foot layout. Indoors in any weather. Adult admission is $12, children 2 to 12 are $8.', l: ['/wilmington-railroad-museum', 'Railroad Museum guide'] },
    { id: 'battleship', a: 'downtown', car: 1, io: 1, w: 'am pm', h: [[480, 1020], [480, 1020], [480, 1020], [480, 1020], [480, 1020], [480, 1020], [480, 1020]], off: '12-25', src: 'Hours: ShoreList things to do guide, checked December 3, 2026', fee: 1, kid: 1, k: 'history', n: 'Battleship North Carolina', d: 'The World War II battleship is moored at 1 Battleship Road, across the river from downtown, and is open daily for self-guided tours, 8 AM to 5 PM. Tickets are on its own site.', d25: ' On Christmas Day it opens at noon.', l: ['/things-to-do/museums', 'Museums guide'] },
    { id: 'cove', a: 'city', car: 1, kd: 1, w: 'am pm', h: [[720, 1080], [600, 1200], [600, 1200], [600, 1200], [600, 1200], [600, 1200], [600, 1200]], hol: 1, inn: 1, cost: 'free', src: 'Discovery Bay: NC Department of Natural and Cultural Resources press releases, May 28 and July 8, 2026', kid: 1, k: 'nature water relaxed', n: 'NC Aquariums Discovery Bay at Independence Mall', d: 'The NC Aquarium at Fort Fisher closed on May 26, 2026 for about 30 months of construction. Its free mini aquarium, Discovery Bay, is in the JCPenney wing of Independence Mall, across from the arcade. Open Monday to Saturday 10 AM to 8 PM and Sunday noon to 6 PM.', l: ['/things-to-do', 'Things to do'] },
    { id: 'cam', a: 'city', car: 1, w: 'am pm', h: [[600, 1020], null, [600, 1020], [600, 1260], [600, 1260], [600, 1020], [600, 1020]], off: '01-01 07-04 11-tg 12-24 12-25', src: 'Hours: ShoreList things to do guide, checked December 3, 2026', fee: 1, inn: 1, k: 'relaxed', n: 'Cameron Art Museum', d: 'An art museum at 3201 South 17th Street, open Tuesday to Sunday 10 AM to 5 PM, and until 9 PM on Wednesdays and Thursdays.', dr: ' A calm indoor choice on a wet day.', l: ['/things-to-do/museums', 'Museums guide'] },
    { id: 'capefear', a: 'downtown', np: 1, w: 'am pm', h: [[780, 1020], [540, 1020], [540, 1020], [540, 1020], [540, 1020], [540, 1020], [540, 1020]], off: '01-01 11-tg 12-24 12-25', src: 'Hours: ShoreList things to do guide, checked December 3, 2026', fee: 1, inn: 1, kid: 1, k: 'history relaxed', n: 'Cape Fear Museum of History and Science', d: 'The county museum of local history and science at 230 Grace Street downtown. Open Monday to Saturday 9 AM to 5 PM and Sunday 1 PM to 5 PM. Indoors in any weather.', l: ['/guide/things-to-do', 'Things to do guide'] },
    { id: 'bellamy', a: 'downtown', np: 2, last: 960, w: 'am pm', h: [[600, 1020], [600, 1020], [600, 1020], [600, 1020], [600, 1020], [600, 1020], [600, 1020]], src: 'Hours: ShoreList things to do guide, checked December 3, 2026', hol: 1, fee: 1, inn: 1, k: 'history relaxed', n: 'Bellamy Mansion Museum', d: 'A historic house museum at 503 Market Street. Tickets and tours run 10 AM to 4 PM daily, and a self-guided tour has to start by 4 PM.', l: ['/guide/things-to-do', 'Things to do guide'] },
    { id: 'burgwin', a: 'downtown', np: 2, last: 900, w: 'am pm', top: 1, h: [null, [600, 960], [600, 960], [600, 960], [600, 960], [600, 960], [600, 960]], off: '01-01 07-04 11-tg 12-24 12-25 12-26', src: 'Hours: ShoreList things to do guide, checked December 3, 2026', fee: 1, inn: 1, k: 'history relaxed', n: 'Burgwin-Wright House and Gardens', d: 'A historic house museum at 224 Market Street, inside the district most walking tours cover. Guided house tours start on the hour, Monday to Saturday, and the last one is at 3 PM.', l: ['/things-to-do/walking-tours', 'Walking tours guide'] },
    { id: 'halyburton', cost: 'free', a: 'city', np: 1, car: 1, io: 1, w: 'am pm', djf: [660, 960], hol: 1, h: [null, [540, 1020], [540, 1020], [540, 1020], [540, 1020], [540, 1020], [540, 1020]], src: 'Hours: ShoreList things to do guide, checked December 3, 2026', kid: 1, k: 'nature relaxed active', n: 'Halyburton Park Nature Center', d: 'A city nature park at 4099 South 17th Street with a nature center. The center is open Monday to Saturday, 9 AM to 5 PM from March to November and 11 AM to 4 PM from December to February.', l: ['/guide/things-to-do', 'Things to do guide'] },
    { id: 'wb', a: 'wrightsville', w: 'am pm', beach: 1, ph: 'wb-golden', cost: 'free', src: 'Wrightsville Beach access: Wilmington and Beaches visitors bureau', kid: 1, k: 'beach water active', n: 'Beach time at Wrightsville Beach', d: 'Beach access has no charge. Check surf, tides and the flag on the live conditions page before you go.', dc: 'Beach access has no charge. In the cooler months the beach is quiet and good for a long walk at the water, so dress for the wind.', l: ['/wrightsville-beach', 'Wrightsville Beach guide'], l2: ['/wilmington-weather', 'Live conditions'] },
    { id: 'jmp', a: 'wrightsville', w: 'am pm', h: [[360, 1380], [360, 1380], [360, 1380], [360, 1380], [360, 1380], [360, 1440], [360, 1440]], src: 'Hours: ShoreList things to do guide, checked December 3, 2026', fee: 1, kid: 1, k: 'water relaxed history', n: 'Johnnie Mercer\u2019s Pier', d: 'The fishing pier on the ocean side of Wrightsville Beach, at 23 E Salisbury St. The pier calls itself the first concrete fishing pier in North Carolina, reaching more than 1,200 feet into the Atlantic. The pier is open 6 AM to 11 PM, and to midnight on Fridays and Saturdays. Fees are on its own site.', l: ['/johnnie-mercers-pier', 'The Loop, in our pier guide'] },
    { id: 'loop', a: 'wrightsville', w: 'am pm sun', pub: 1, kid: 1, k: 'active relaxed water', n: 'Walk The Loop', d: 'The Loop crosses Banks Channel and passes Wrightsville Beach Park. It is the flat way around the middle of the island on foot.', l: ['/johnnie-mercers-pier', 'The Loop, in our pier guide'] },
    { id: 'greenfield', a: 'city', car: 1, w: 'am pm', pub: 1, kid: 1, k: 'nature active relaxed', n: 'Walk around Greenfield Lake', d: 'A paved loop circles Greenfield Lake in Wilmington, past cypress trees. It is an easy walk with shade and water.', l: ['/things-to-do/nature-walks', 'Nature walks'] },
    { id: 'airlie', a: 'city', car: 1, w: 'am pm', h: [[540, 1020], [540, 1020], [540, 1020], [540, 1020], [540, 1020], [540, 1020], [540, 1020]], off: '01-01 11-tg 12-24 12-25 12-26 12-27', jf: 1, dec: 960, src: 'Hours: ShoreList things to do guide, checked December 3, 2026', fee: 1, k: 'nature relaxed', n: 'Airlie Gardens', d: 'A public garden at 300 Airlie Road, a calm place to walk among old trees and plantings. Its azaleas typically bloom from mid-March to mid-April. Open daily 9 AM to 5 PM, with last entry at 4:30 PM.', l: ['/things-to-do/nature-walks', 'Nature walks'] },
    { id: 'cb', a: 'carolina', w: 'am pm', beach: 1, ph: 'cb-dunes', cost: 'free', src: 'Carolina Beach access: Wilmington and Beaches visitors bureau', kid: 1, k: 'beach water', n: 'Beach time at Carolina Beach', d: 'Beach access has no charge here; parking is separate. Check the flag and surf before you go.', dc: 'Beach access has no charge here; parking is separate. In the cooler months the beach is quiet and good for a walk at the water, so dress for the wind.', l: ['/carolina-beach', 'Carolina Beach guide'], l2: ['/wilmington-weather', 'Live conditions'] },
    { id: 'boardwalk', pub: 1, a: 'carolina', w: 'pm sun', kid: 1, k: 'food relaxed', n: 'Carolina Beach Boardwalk', d: 'Walk the historic wooden boardwalk and the Boardwalk Business District behind the beach.', l: ['/carolina-beach-boardwalk', 'Boardwalk guide'] },
    { id: 'flytrap', a: 'carolina', cost: 'free', w: 'am', mo: [4, 10], kid: 1, k: 'nature active', n: 'Look for wild Venus flytraps', d: 'The Wilmington area is one of the few places where Venus flytraps grow wild, and Carolina Beach State Park has a trail where you can see them.', l: ['/things-to-do/nature-walks', 'Nature walks'] },
    { id: 'sugarloaf', a: 'carolina', cost: 'free', off: '12-25', src: 'Hours: NC State Parks, open every day but Christmas Day, checked December 14, 2026', w: 'am pm', mo: [11, 3], ex: 'flytrap', kid: 1, k: 'nature active', n: 'Walk to Sugarloaf Dune', dk: ' With young kids, you can walk out to the dune and back the same way instead of finishing the loop.', d: 'In Carolina Beach State Park, the Sugarloaf Trail loops about three miles through pine woods and along the Cape Fear River to Sugarloaf Dune, a tall sand dune sailors once used as a landmark. The Venus flytraps on the park\u2019s Flytrap Trail are dormant in winter.', l: ['/things-to-do/nature-walks', 'Nature walks'] },
    { id: 'kb', a: 'kure', w: 'am pm', beach: 1, cost: 'free', kid: 1, k: 'beach water', n: 'Beach time at Fort Fisher State Recreation Area', d: 'Four miles of wild, undeveloped Atlantic beach at the southern tip of Pleasure Island, with no houses, hotels or boardwalk along this stretch. Beach access is free; driving on the sand needs four-wheel drive and a per-vehicle fee.', l: ['/kure-beach', 'Kure Beach guide'], l2: ['/wilmington-weather', 'Live conditions'] },
    { id: 'kbt', a: 'kure', wk: 1, w: 'am pm', beach: 1, cost: 'free', kid: 1, k: 'beach water', n: 'Beach time at Kure Beach', d: 'The town beach runs along both sides of the Kure Beach Pier, a short walk from the shops and places to eat. Beach access has no charge here; parking is separate. Check the flag and surf before you go.', dc: 'The town beach runs along both sides of the Kure Beach Pier. Beach access has no charge here; parking is separate. In the cooler months it is quiet and good for a walk at the water, so dress for the wind.', l: ['/kure-beach', 'Kure Beach guide'], l2: ['/wilmington-weather', 'Live conditions'] },
    { id: 'ffwalk', a: 'kure', w: 'am', cool: 1, ex: 'kb', h: [[480, 1080], [480, 1080], [480, 1080], [480, 1080], [480, 1080], [480, 1080], [480, 1080]], off: '12-25', src: 'Hours: ShoreList kids and families guide, checked December 3, 2026', cost: 'free', kid: 1, k: 'nature beach relaxed active', n: 'Morning walk on the Fort Fisher beach', d: 'Four miles of wild, undeveloped beach at the southern tip of Pleasure Island. The pedestrian beach is open all year, and from December to February the park gate opens at 8 AM. Wear layers: it is breezy on the sand in the cooler months.', l: ['/kure-beach', 'Kure Beach guide'], l2: ['/wilmington-weather', 'Live conditions'] },
    { id: 'fisher', a: 'kure', w: 'am pm', off: '01-01 07-04 11-11 11-tg 12-24 12-25 12-26', h: [null, null, [540, 1020], [540, 1020], [540, 1020], [540, 1020], [540, 1020]], ph: 'ff-oaks', cost: 'free', kid: 1, k: 'history nature', n: 'Fort Fisher State Historic Site', d: 'The Civil War earthwork fort just south of Kure Beach. General admission is free, guided tours cost extra, and it is open Tuesday to Saturday, 9 AM to 5 PM.', l: ['/kure-beach', 'Kure Beach guide'] },
    { id: 'kpier', a: 'kure', w: 'pm sun', cost: 'free', kid: 1, k: 'water relaxed', n: 'Kure Beach Pier and Ocean Front Park', d: 'Billed by the town as the oldest fishing pier on the East Coast. The pier is free to walk on and sits next to Ocean Front Park at 105 Atlantic Avenue.', l: ['/things-to-do/fishing-charters', 'Fishing guide'], l2: ['/kure-beach', 'Kure Beach guide'] }
  ];
  /* h: opening hours by weekday (Sunday first) in minutes, copied from the linked ShoreList page
     (Railroad Museum: summer Mo-Sa 10-5, Su 1-5, hw = winter Mo-Sa 10-4, closed Su; Fort Fisher: Tu-Sa 9-5, closed Su and Mo). 'ask': our pages
     give no hours, so the stop is only offered from 10:30 AM to 3:30 PM and says to check hours. Most stops now carry the hours from our things to do guide (checked December 3, 2026), with holiday closures in off and seasonal changes in hw, djf, dec and x25.
     beach: not offered before noon from November to March. ph: credited photo (see PHOTO). */
  var PHOTO = {
    'wb-golden': ['NCSU16', 'CC BY-SA 3.0', 'https://commons.wikimedia.org/wiki/File:Wrightsville_Beach_2.JPG'],
    'cb-dunes': ['Mx. Granger', 'CC0 1.0', 'https://commons.wikimedia.org/wiki/File:Carolina_Beach_1.jpg'],
    'cb-umbrellas2': ['Sergiy Galyonkin', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:Carolina_Beach_-_Flickr_-_Sergiy_Galyonkin_(1).jpg'],
    'ff-oaks': ['Staniulis', 'CC0 1.0', 'https://commons.wikimedia.org/wiki/File:Fort_Fisher_State_Historic_Site_(13_April_2025).jpg'],
  };
  /* One photo for the whole plan, by the area it centres on (downtown has none: the page hero already shows it). */
  var BANNER = { wrightsville: 'wb-golden', carolina: 'cb-dunes', kure: 'ff-oaks' };
  var TITLE = { downtown: 'downtown Wilmington', wrightsville: 'Wrightsville Beach', carolina: 'Carolina Beach', kure: 'Kure Beach' };
  var GUIDE = { downtown: ['/downtown', 'Downtown guide'], wrightsville: ['/wrightsville-beach', 'Wrightsville Beach guide'], carolina: ['/carolina-beach', 'Carolina Beach guide'], kure: ['/kure-beach', 'Kure Beach guide'] };
  /* Two named places to eat per area, lunch first and dinner second, copied from Shore Picks (/shore-picks). */
  var EAT = {
    downtown: ['The Basics at 319 N Front St, Southern comfort cooking in the heart of downtown', 'Seabird, on Front Street, where chef Dean Neff cooks NC oysters and a seafood tower'],
    wrightsville: ['Tower 7 Baja Mexican Grill, a surf-culture taco spot with Baja plates near the beach', 'Oceanic at Crystal Pier, 703 S Lumina Ave, an oceanfront restaurant on a pier with history back to 1939'],
    carolina: ['Crush & Grind at 7 Harper Ave, half a block off the boardwalk, with coffee by day and wine by night', 'Salt Fish Restaurant & Bar, a polished but barefoot dinner pick'],
    kure: ['Jack Mackerel\u2019s Island Grill, Caribbean-style seafood a short walk from the Kure Beach boardwalk', 'Big Daddy\u2019s, serving the island since 1970, with seafood, beach burgers and a deck built for long dinners']
  };
  /* One bar per area for each group that gets an evening out, copied from Shore Picks (/shore-picks#drinks). */
  var BAR = {
    downtown: { party: 'The Rooftop Bar, five floors up on Front Street, with river views and DJs on Friday and Saturday nights', friends: 'Dram Yard, with craft cocktails and small plates in a downtown courtyard', couple: 'aView, the rooftop bar at Aloft Wilmington, with river views at Coastline Center' },
    wrightsville: { party: 'The Palm Room, the island bar since 1955, with live music, pool and skeeball', friends: 'Poe\u2019s Tavern at 212 Causeway Dr, an Edgar Allan Poe-themed tavern by the beach', couple: 'The Palm Room, the island bar since 1955, with live music, pool and skeeball' },
    carolina: { party: 'Hurricane Alley\u2019s, the boardwalk\u2019s big rooftop deck over the ocean, with live music every summer weekend', friends: 'Silver Dollar and The Top Dollar Rooftop at 3 Cape Fear Blvd, the island bar since 1957', couple: 'Ocean Grill & Tiki Bar, a tiki bar on the pier' },
    kure: { party: 'Big Daddy\u2019s Fantasy Island Tiki Bar near the pier, with live music on weekends', friends: 'Big Daddy\u2019s Fantasy Island Tiki Bar near the pier, with live music on weekends', couple: 'Big Daddy\u2019s Fantasy Island Tiki Bar, then a walk out on the pier to watch the night fishermen' }
  };
  var EAT_NEXT = { carolina: 'kure', kure: 'carolina', wrightsville: 'downtown', downtown: '' };
  /* A pick is matched directly (+2) or by a close cousin (+1). With picks made, a guide stop must match one way or the other, except on a rain plan. */
  var NEAR = { water: 'beach', beach: 'water', nature: 'active', active: 'nature', film: 'history', food: '', relaxed: 'food', history: '' };
  function photoSrc(k) { return 'https://cdn.shopify.com/s/files/1/0686/5213/8580/files/shorelist-hero-' + k + '_480x360_crop_center.jpg'; }
  /* Events a rain plan leaves out: outdoor categories, and titles or venues that say outdoors. */
  var WET = /lantern|floating|garden|park\b|riverwalk|cruise|boat|river\b|water|beach|airlie|marathon|\brun\b|race|5k|parade|market|outdoor|pier|boardwalk|trail|festival of lights|lights at/i;
  function nowNY() {
    try { var p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()), h = 0, m = 0;
      p.forEach(function (x) { if (x.type === 'hour') h = +x.value; if (x.type === 'minute') m = +x.value; }); return h * 60 + m; } catch (e) { var t = new Date(); return t.getHours() * 60 + t.getMinutes(); }
  }
  function head2(x) { return String(x).replace(/[^A-Za-z\u2019 ]/g, '').split(' ').slice(0, 2).join(' '); }
  var WALKS = /^(riverwalk|filmwalk|riverfront|greenfield|loop|sugarloaf|ffwalk|flytrap)$/;
  var KIDEV = /explorers|story ?time|for kids|children|toddler|\btots\b|santa|kids@|\bkids\b|young people/i;
  var LIKE = { 'time on the water': 'water', 'beach time': 'beach', 'history and ghost stories': 'history', 'film and TV locations': 'film', 'nature and wildlife': 'nature', 'good food and drink': 'food', 'active, high-energy things': 'active', 'a relaxed, easygoing pace': 'relaxed' };
  var EVK = { History: 'history', Outdoors: 'nature active', Markets: 'food', Music: 'relaxed food', Sports: 'active', Holiday: 'relaxed food history' };
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var cache = {};

  function getJSON(u) { return cache[u] || (cache[u] = fetch(u, { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error(u); return r.json(); })); }
  function pad(n) { return ('0' + n).slice(-2); }
  /* Today's date in Wilmington, whatever the visitor's clock says. */
  function todayISO() {
    try { var p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); if (/^\d{4}-\d{2}-\d{2}$/.test(p)) return p; } catch (e) {}
    var t = new Date(); return t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate());
  }
  function addDays(iso, n) { var t = new Date(iso + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }
  function dow(iso) { return new Date(iso + 'T12:00:00Z').getUTCDay(); }
  /* Memorial Day (last Monday of May) to Labor Day (first Monday of September). */
  function summer(iso) {
    var y = +iso.slice(0, 4), md = iso.slice(5);
    var mem = 31 - (new Date(Date.UTC(y, 4, 31)).getUTCDay() + 6) % 7, lab = 1 + (8 - new Date(Date.UTC(y, 8, 1)).getUTCDay()) % 7;
    return md >= '05-' + pad(mem) && md <= '09-' + pad(lab);
  }
  var MONTH_RE = new RegExp('^(' + ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].join('|') + ')\\s+\\d{4}\\s+');
  function pickDate(day, chosen) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(chosen || '')) return chosen;
    var t = todayISO(), w = dow(t);
    if (day === 'tomorrow') return addDays(t, 1);
    if (day === 'this weekend') return w === 6 || w === 0 ? t : addDays(t, 6 - w);
    if (day === 'on a future trip') return '';
    return t;
  }
  function label(iso) { var t = new Date(iso + 'T12:00:00Z'); return DAYS[t.getUTCDay()] + ', ' + MONTHS[t.getUTCMonth()] + ' ' + t.getUTCDate(); }
  function toMin(s) { var m = /^(\d{1,2}):(\d{2})\s*([AP])M$/i.exec(String(s || '').trim()); if (!m) return null; var h = +m[1] % 12 + (m[3].toUpperCase() === 'P' ? 12 : 0); return h * 60 + +m[2]; }
  function clock(min) { var h = Math.floor(min / 60), m = min % 60; return (h % 12 || 12) + ':' + pad(m) + (h < 12 ? ' AM' : ' PM'); }

  /* Sunset for Wilmington (34.2257 N, 77.9447 W), NOAA general solar position formula.
     US Eastern time: daylight time from the second Sunday of March to the first Sunday of November. */
  function sunset(iso) {
    var y = +iso.slice(0, 4), t = new Date(iso + 'T12:00:00Z'), n = Math.round((t - Date.UTC(y, 0, 1, 12)) / 864e5) + 1;
    var g = 2 * Math.PI / ((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 366 : 365) * (n - 1);
    var eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    var dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    var r = Math.PI / 180, lat = 34.2257 * r, lng = -77.9447;
    var ha = Math.acos(Math.cos(90.833 * r) / (Math.cos(lat) * Math.cos(dec)) - Math.tan(lat) * Math.tan(dec)) / r;
    var mar = 8 + (7 - new Date(Date.UTC(y, 2, 8)).getUTCDay()) % 7, nov = 1 + (7 - new Date(Date.UTC(y, 10, 1)).getUTCDay()) % 7;
    var md = iso.slice(5), dst = md >= '03-' + pad(mar) && md < '11-' + pad(nov);
    return Math.round(720 - 4 * (lng - ha) - eq + (dst ? -240 : -300));
  }

  function slotsFor(s, iso) {
    if (s.months && s.months.indexOf(+iso.slice(5, 7) - 1) < 0) return [];
    if (s.days && s.days.indexOf(dow(iso)) < 0) return [];
    var rules = s.rules || [];
    for (var i = 0; i < rules.length; i++) {
      var r = rules[i];
      if (r.mdFrom && r.mdUntil) { var md = iso.slice(5); if (r.mdFrom <= r.mdUntil ? md >= r.mdFrom && md <= r.mdUntil : md >= r.mdFrom || md <= r.mdUntil) return r.slots; }
      else if (!(r.from && iso < r.from) && !(r.until && iso > r.until)) return r.slots;
    }
    return s.slots || [];
  }
  /* Opening hours for one date: the weekday's hours, then the closures and changes our guide lists. */
  function hoursOn(p, iso, wd, hot) {
    var oh = (!hot && p.hw ? p.hw : p.h)[wd], md = iso.slice(5), mo = +iso.slice(5, 7) - 1, y = +iso.slice(0, 4);
    if (!oh) return null;
    var tg = '11-' + pad(22 + (11 - new Date(Date.UTC(y, 10, 1)).getUTCDay()) % 7); /* Thanksgiving, the fourth Thursday of November */
    if (p.hol && (md === '12-24' || md === '12-25' || md === '12-31' || md === '01-01' || md === tg)) return null; /* holiday hours not confirmed by the place */
    if (p.off && (' ' + p.off + ' ').replace(' 11-tg ', ' ' + tg + ' ').indexOf(' ' + md + ' ') > -1) return null;
    if (p.jf && wd === 1 && mo <= 1) return null; /* closed Mondays in January and February */
    if (p.djf && (mo === 11 || mo <= 1)) oh = p.djf;
    if (p.dec && mo === 11 && +iso.slice(8) <= 21) oh = [oh[0], Math.min(oh[1], p.dec)];
    if (p.x25 && md === '12-25') oh = [Math.max(oh[0], p.x25), oh[1]];
    return oh;
  }
  function cents(t) { return t.priceCents != null ? t.priceCents : Math.round(parseFloat(String(t.price || '').replace(/[^0-9.]/g, '')) * 100) || 0; }

  function build(o) {
    o = o || {};
    var iso = pickDate(o.day, o.date);
    if (!iso) return Promise.reject(new Error('no-date'));
    var kids = o.who === 'a family with kids', party = /bachelor|friends/.test(o.who || ''), work = /work team/.test(o.who || ''), walking = o.move === 'walking', budget = o.budget || 'any';
    var rain = o.mode === 'rain' || (iso === todayISO() && o.wxCode != null && o.wxCode >= 51);
    var part = o.part || 'a full day';
    var win = part === 'the morning only' ? [540, 750] : part === 'the afternoon and evening' ? [780, 1290] : [540, 1290];
    if (party && win[1] === 1290 && (dow(iso) === 5 || dow(iso) === 6 || iso.slice(5) === '12-31')) win = [win[0], 1380]; /* a group night out runs to 11 PM on Fridays, Saturdays and New Year\u2019s Eve */
    var today = iso === todayISO(), late = false;
    if (today) { var nw = Math.ceil((nowNY() + 30) / 15) * 15; if (nw > win[0]) win = [nw, win[1]]; if (win[0] > win[1] - 60) late = true; }
    var month = +iso.slice(5, 7) - 1, cold = month >= 10 || month <= 2, wd = dow(iso), hot = summer(iso);
    var yy = +iso.slice(0, 4), tgd = '11-' + pad(22 + (11 - new Date(Date.UTC(yy, 10, 1)).getUTCDay()) % 7);
    var HOL = { '12-24': 'Christmas Eve', '12-25': 'Christmas Day', '12-31': 'New Year\u2019s Eve', '01-01': 'New Year\u2019s Day', '07-04': 'the Fourth of July' }; HOL[tgd] = 'Thanksgiving'; HOL['05-' + pad(31 - (new Date(Date.UTC(yy, 4, 31)).getUTCDay() + 6) % 7)] = 'Memorial Day'; HOL['09-' + pad(1 + (8 - new Date(Date.UTC(yy, 8, 1)).getUTCDay()) % 7)] = 'Labor Day';
    var hn = HOL[iso.slice(5)], shut = hn === 'Christmas Day' || hn === 'Thanksgiving', hol = hn ? (shut ? ' Most restaurants close on ' + hn + ', and stops keep holiday hours, so check each one before you go.' : ' Some restaurants and stops keep holiday hours on ' + hn + ', so check each one before you go.') : '';
    var likes = (o.like || []).map(function (x) { return LIKE[x]; }).filter(Boolean), relaxed = likes.indexOf('relaxed') > -1;
    var area = AREA[o.area] ? o.area : walking || rain ? 'downtown' : likes.indexOf('beach') > -1 ? 'carolina' : likes.indexOf('water') > -1 && cold ? 'downtown' : likes.indexOf('beach') > -1 || likes.indexOf('water') > -1 ? 'wrightsville' : likes.indexOf('nature') > -1 ? 'carolina' : 'downtown';
    /* Winter beach plans stay south all day: the beach itself waits for the afternoon, and the
       flytrap trail and Fort Fisher fill the morning. Kure Beach counts as next door to Carolina Beach. */
    /* Picks that live in town (history, film, food, an easy pace) keep a downtown day downtown
       instead of sending it to the beach for the afternoon. */
    var townish = likes.length && !likes.some(function (l) { return /beach|water|nature|active/.test(l); });
    var later = walking || AREA[o.area] || rain || (townish && area === 'downtown') || area === 'carolina' && likes.indexOf('beach') > -1 ? area : area === 'downtown' ? 'wrightsville' : 'downtown';
    var south = area === 'carolina' && later === 'carolina';
    var areas = walking ? [area] : south ? ['carolina', 'kure'] : [area, 'city', later];
    var sun = sunset(iso), items = [], untimed = [];
    if (AREA[o.area]) areas = area === 'kure' ? ['kure', 'carolina'] : [area]; /* an area they picked keeps the plan there; Kure Beach shares its island with Carolina Beach */
    var maxCents = budget === 'free' ? 1 : budget === 'under25' ? 2500 : budget === 'under75' ? 7500 : 1e9; /* a tour is left out at or above this */

    if (late) return Promise.resolve({ date: iso, rain: rain, count: 0, late: true, title: label(iso) + ' in Wilmington', narrative: 'The rest of today is too short to plan well. Pick tomorrow or a date and the planner will build the whole day.', items: [], sunset: sun, win: win });
    return Promise.all([getJSON('/operators-public.json').catch(function () { return {}; }), getJSON('/events-data.json').catch(function () { return {}; })]).then(function (res) {
      var cats = (res[0] && res[0].categories) || {}, tourLast = '';
      Object.keys(cats).forEach(function (slug) {
        (Array.isArray(cats[slug]) ? cats[slug] : (cats[slug] && cats[slug].tours) || []).forEach(function (t) {
          if (!t.live || !t.schedule || rain) return; /* every live tour is an outdoor walk */
          var ta = TOUR_AREA[String(t.id).split('-')[0]] || 'downtown', tags = (t.tags || []).join(' '), hr = /(\d+(?:\.\d+)?)\s*(?:Hours?|Hrs?)\b(?:\s*(\d+)\s*Min)?/i.exec(tags);
          if (areas.indexOf(ta) < 0 || ((kids || work) && /21\+/.test(tags)) || cents(t) >= maxCents) return;
          (t.schedule.rules || []).forEach(function (r) { if (r.until && r.until > tourLast) tourLast = r.until; });
          slotsFor(t.schedule, iso).forEach(function (s) {
            var m = toMin(s), td = hr ? Math.round(+hr[1] * 60 + (+hr[2] || 0)) : 90; if (m == null || m < win[0] || m > win[1] || (part !== 'a full day' && m + td > win[1] + 30)) return; /* a morning or evening tour ends near the end of that part of the day */
            var mp = MEET[t.id], meet = mp ? ' ' + mp[1] : /meeting (point|place)/i.test(t.note || '') ? ' The meeting point is confirmed when you book.' : '';
            items.push({ m: m, a: ta, pid: mp ? mp[0] : '', nopin: !mp, fixed: 1, tid: t.id, adult: /21\+/.test(tags), fam: /family|kid/i.test(tags + ' ' + (t.name || '')), dur: td, k: 'history' + (/21\+/.test(tags) ? ' food' : ''), time: s, name: t.business || t.name || 'Walking tour', tour: 1,
              description: (t.desc || '').split('. ').slice(0, 2).join('. ').replace(/\.?$/, '.').replace(/'/g, '\u2019') + meet + (/every other/i.test(tags) ? ' This one runs every other Friday, so check that your date is on the booking page.' : hn && !/Eve$/.test(hn) && !(t.schedule.rules || []).some(function (r) { return r.from === iso && r.until === iso; }) ? ' Tours often pause on ' + hn + ', so check that your date is on the booking page.' : ''),
              tags: [AREA[ta] || '', t.price ? t.price + ' per person' : '', /21\+/.test(tags) ? '21 and over' : '', /Ages (\d+)\+/i.test(tags) ? 'Ages ' + /Ages (\d+)\+/i.exec(tags)[1] + ' and up' : ''].filter(Boolean), main: ['/things-to-do/' + slug, 'See times and book'] });
          });
        });
      });
      var evLast = ((res[1] && res[1].events) || []).reduce(function (x, e) { var d = e.end || e.start || ''; return d > x ? d : x; }, '');
      ((res[1] && res[1].events) || []).forEach(function (e) {
        if (!e.start || e.start > iso || (e.end || e.start) < iso) return;
        var ea = EV[e.area] || 'city'; if (areas.indexOf(ea) < 0 && !(ea === 'city' && !walking && !south && !AREA[o.area])) return;
        var tk = String(e.tickets || ''), price = /\$\s*(\d+(?:\.\d+)?)/.exec(tk), isFree = /^free\b|no charge/i.test(tk) && !/admission\b(?! is free)/i.test(tk);
        if (/sold out/i.test(tk) || (!kids && (e.cat === 'Family' || KIDEV.test(e.title || ''))) || /\byoga\b|\bclass(es)?\b|workshop|lesson|boot ?camp|fitness|meditation|connections monday/i.test(e.title || '')) return; /* classes and support programs are not a day out */
        if (budget !== 'any' && !isFree && (budget === 'free' || (price ? +price[1] * 100 >= maxCents : 0))) return;
        if (rain && (/^(Outdoors|Sports|Markets)$/.test(e.cat || '') || WET.test((e.title || '') + ' ' + (e.venue || '')))) return;
        var m = toMin(e.time), href = /^https:\/\//.test(e.url || '') ? e.url : '', home = !!href && /^https:\/\/[^/]+\/?$/.test(href); /* a bare home page is the organizer's site, not the event's page */
        var desc = [e.venue ? 'At ' + e.venue.replace(/\s*\([^)]*\)/g, '').replace(/\.$/, '').replace(/'/g, '\u2019') + '.' : '', /^tickets required\.?$/i.test(e.tickets || '') && !isFree ? 'Tickets required, per the listing.' : '', e.via ? 'Listed on the ' + e.via.replace(/\.$/, '') + ' for this date.' : '', isFree ? 'Free, per the listing.' : budget !== 'any' && !price ? 'The listing gives no price, so check it against your budget.' : '', m == null ? 'The listing gives no time, so check ' + (href && !home ? 'the event page.' : 'with the organizer.') : ''].filter(Boolean).join(' ');
        var vn = VENUE.filter(function (v) { return v[0].test(e.venue || ''); })[0];
        var it = { m: m, a: ea, pid: vn ? vn[1] : '', fixed: 1, k: (EVK[e.cat] || '') + (/cruise|boat|kayak|paddle|sail/i.test(e.title || '') ? ' water' : ''), fam: e.cat === 'Family' || KIDEV.test(e.title || ''), elen: /gala|concert|symphony|theat|musical|\bplay\b|opera|ballet|nutcracker/i.test(e.title || '') || e.cat === 'Music' || /Wilson Center|Thalian Hall/i.test(e.venue || '') ? 150 : 90, time: e.time || '', name: String(e.title || '').replace(MONTH_RE, '').replace(/'/g, '\u2019') + (/^\s*(public|guided|docent|gallery) tours?\s*$/i.test(e.title || '') && e.venue ? ' at ' + e.venue.replace(/\s*\([^)]*\)/g, '').replace(/\.$/, '').replace(/'/g, '\u2019') : ''), description: desc, tags: [e.cat || 'Event', e.area || '', isFree ? 'Free' : price ? '$' + price[1] : ''].filter(Boolean), links: [['/events', 'Events calendar']].concat(href ? [[href, home ? 'Organizer site' : 'Event page']] : []), ext: href };
        if (m == null) { var eve = it.elen || /^(Arts|Music|Nightlife|Comedy|Theater)$/.test(e.cat || '') || /comedy|show\b|tour\b|live\b|night|wilson center|thalian/i.test((e.title || '') + ' ' + (e.venue || '')), early = /marathon|half ?marathon|\brace\b|\b\d+k\b|\brun\b|parade|market|brunch|breakfast/i.test(e.title || ''); /* with no time listed, a show is an evening and a race or market is a morning */ if ((Date.parse(e.end || e.start) - Date.parse(e.start)) / 864e5 <= 3 && !(eve && win[1] < 1020) && !(early && win[0] >= 720)) { it.time = 'Time not listed'; untimed.push(it); } } else if (m >= win[0] && m <= win[1]) items.push(it);
      });
      /* What they said they like comes first: a tour or event that matches a pick is placed before
         the guide stops, and one that matches nothing only fills a gap the guide stops leave. */
      items.forEach(function (it) { it.s = likes.length ? likes.filter(function (l) { return it.k.indexOf(l) > -1; }).length * 2 + (kids && it.fam ? 2 : 0) + (party && it.adult ? 2 : 0) : 1 + (party && it.adult ? 2 : 0); });
      var cand = items.slice().sort(function (a, b) { return b.s - a.s || a.m - b.m; });
      function len(it) { return it.dur || it.elen || 90; }
      /* On foot, Pleasure Island stops stay in one cluster: the north end, Kure Beach town or Fort Fisher are miles apart. */
      function isleLat(x) { return x.a && zone(x.a) === 'carolina' ? LL[x.pid] || AT[x.a] || null : null; }
      /* On foot, two island stops more than about a mile and a quarter apart are too far to walk between. */
      function mi(p, q) { return Math.sqrt(Math.pow((p[0] - q[0]) * 69, 2) + Math.pow((p[1] - q[1]) * 57.4, 2)); }
      function farWalk(it) { var la = isleLat(it); return walking && la != null && (zone(area) === 'carolina' && mi(la, AT[area]) > 1.3 || items.some(function (x) { var lb = x !== it && !x.meal && isleLat(x); return lb && mi(la, lb) > 1.3; })); }
      /* Two fixed things never overlap, with time to get from one to the other, and a day holds one family or history walking tour. */
      function clash(it, list) { return list.some(function (p) { var gap = drive(zone(p.a, p.pid), zone(it.a, it.pid)) + 15; return p.name === it.name || (it.tour && !it.adult && p.tour && !p.adult) || (/^wwt-(original|happyhour|speakeasy|candlelight)$/.test(it.tid || '') && /^wwt-(original|happyhour|speakeasy|candlelight)$/.test(p.tid || '')) || (it.m < p.m + len(p) + gap && p.m < it.m + len(it) + gap); }); }
      items = [];
      var fullDay = win[0] <= 720 && win[1] >= 780;
      cand.forEach(function (it) { if (it.s > 0 && items.length < 3 && !clash(it, items) && !farWalk(it) && !(fullDay && it.s < 2 && it.m < 780 && it.m + (it.dur || 90) > 720)) items.push(it); }); /* only a pick may take the lunch hour */

      var dinner = kids ? 1065 : sun > 1170 || rain ? 1095 : Math.ceil(Math.max(sun + 30, 1080) / 15) * 15, used = {}, slots = [[540, 'am'], [630, 'am'], [780, 'pm'], [870, 'pm'], [990, 'pm'], [Math.round((sun - 90) / 15) * 15, 'sun']];
      if (relaxed && part === 'a full day') slots = [[600, 'am'], [600, 'am'], [810, 'pm'], [810, 'pm'], [960, 'pm'], slots[5]];
      items.forEach(function (it) { if (it.pid) used[it.pid] = 1; }); /* a tour or event already at a place means no second visit there */
      function near(m, gap) { return items.some(function (it) { return Math.abs(it.m - m) < gap; }); }
      /* A tour runs about 90 minutes, so nothing starts until it ends. */
      function busy(m, gap, near) { return items.some(function (it) { return it.dur || it.fixed ? m > it.m - gap && m < it.m + len(it) + (!near && (it.tour || (it.a && zone(it.a, it.pid) !== zone(area))) ? 15 : 0) : Math.abs(it.m - m) < gap; }); }
      /* Driving between areas takes time, and a lunch hour between two stops adds to the gap they need. */
      function zone(a, id) { return id === 'battleship' ? 'across' : !a ? 'downtown' : a === 'kure' ? 'carolina' : a; }
      function drive(x, y) { return x === y ? 0 : { 'carolina|downtown': 30, 'downtown|wrightsville': 25, 'carolina|wrightsville': 40, 'across|downtown': 10, 'city|downtown': 15, 'across|city': 20, 'city|wrightsville': 20, 'across|wrightsville': 30, 'carolina|city': 25, 'across|carolina': 35 }[[x, y].sort().join('|')] || 30; }
      function roomFor(m, d, z, pid) {
        if ((z === 'city' || z === 'across') && (lunchM != null ? (m >= lunchM + 60 && m < lunchM + 60 + drive('downtown', z)) || (m < lunchM && m + d > lunchM - drive(z, 'downtown')) : part === 'the morning only' && m + d + drive(z, 'downtown') > win[1])) return false; /* lunch for these is downtown, so the drive out or back needs its own time */
        return !items.some(function (it) {
          if (it.meal || it.sun || !it.a) return false;
          var t = drive(zone(it.a, it.pid), z), q0 = LL[it.pid] || AT[it.a], q1 = LL[pid]; if (!t && z === 'carolina' && q0 && q1 && Math.abs(q0[0] - q1[0]) > 0.03) t = 15; if (!t && z === 'city' && it.pid !== pid) t = 15; if (!t) return false;
          var e = it.m + (it.dur || 90), a0 = it.m < m ? e : m + d, a1 = it.m < m ? m : it.m;
          var inL = lunchM != null && lunchM >= a0 - 15 && lunchM < a1; /* lunch sits at one end of the drive, so the drive fits before or after it */
          var ez = it.m < m ? zone(it.a, it.pid) : z, lz = it.m < m ? z : zone(it.a, it.pid);
          if (inL) { var LZ = function (x) { return x === 'city' || x === 'across' ? 'downtown' : x; }, opts = [LZ(ez), LZ(lz)]; if (opts.some(function (L) { return lunchM - a0 >= drive(ez, L) && a1 - lunchM - 60 >= drive(L, lz); })) return false; if (!opts.some(function (L) { return lunchM - a0 >= drive(ez, L); })) return it.m < m ? a1 - lunchM - 60 < drive(LZ(ez), lz) + 15 : lunchM - a0 < drive(ez, LZ(lz)); return true; } /* lunch is eaten in the town before or after it, so each drive needs its own time */
          var dg = a1 - Math.max(a0, dinner); if (win[1] >= 1140 && a0 <= dinner + 90 && dg >= 75 && dg < 75 + t) return true; /* dinner is in the town of the stop before it, so the drive comes after dinner */
          return inL ? lunchM - a0 < t && a1 - lunchM - 60 < t : a1 - a0 < t;
        });
      }
      /* On Pleasure Island the day runs one way along the island, north to south or south to north. */
      function half(t) { return t >= dinner ? 1 : 0; } /* the island runs one way until dinner, which may turn back */
      function isleBack(m, p) {
        if (zone(p.a) !== 'carolina' || !LL[p.id]) return false;
        var seq = items.filter(function (x) { return !x.meal && zone(x.a) === 'carolina' && LL[x.pid] && (fullDay || half(x.m) === half(m)); }).map(function (x) { return [x.m, LL[x.pid][0]]; }).concat([[m, LL[p.id][0]]]).sort(function (a, b) { return a[0] - b[0]; }), dir = 0;
        var turns = 0; seq.forEach(function (q, i) { var d = i ? q[1] - seq[i - 1][1] : 0; if (Math.abs(d) < 0.01) return; var sg = d > 0 ? 1 : -1; if (dir && sg !== dir) turns++; dir = sg; }); return turns > (fullDay ? 2 : isleOk); /* the island runs one way; the order is put right after the day is filled */
      }
      /* A stop of length d fits at m when it ends before the next thing starts and starts after the last one ends. */
      /* A full day keeps an hour for lunch: noon if it is free, else the first open hour after a picked tour. */
      function preFix(m) { return items.some(function (it) { return it.fixed && it.m >= m + 60 && it.m < m + 60 + drive(zone(area), zone(it.a, it.pid)); }); } /* lunch leaves time to drive to an event across town */
      var lunchM = fullDay ? [720, 705, 735, 750, 765, 780, 795, 810, 690, 675].concat(items.filter(function (it) { return it.fixed && it.m >= 600 && it.m <= 780; }).map(function (it) { return Math.ceil((it.m + len(it) + (it.tour ? 15 : 0)) / 15) * 15; })).filter(function (m) { return m <= 840; }).filter(function (m) { return !busy(m, 60) && !preFix(m); })[0] : null;
      function noon(m, d) { return !lunchM || m + d <= lunchM || m >= lunchM + 60; }
      /* The day moves from one area to the next and never doubles back. */
      function zig(m, a, pid) { var seq = items.filter(function (x) { return x.a && !x.meal; }).concat([{ m: m, a: a, pid: pid }]).sort(function (x, y) { return x.m - y.m; }); return [1].every(function (isle) { var run = []; seq.forEach(function (x) { var z = x.pid === 'battleship' ? 'across' : x.pid === 'airlie' ? 'wrightsville' : x.a === 'city' ? (walking ? 'downtown' : 'city') : isle && x.a === 'kure' ? 'carolina' : x.a; if (run[run.length - 1] !== z) run.push(z); }); return run.some(function (z, k) { return (run.indexOf(z) < k && !(z === 'downtown' && (run[k - 1] === 'across' || run[k - 1] === 'city') && run[k - 2] === 'downtown' && run.indexOf('downtown') === k - 2)) || (z === 'across' && ((k > 0 && run[k - 1] !== 'downtown') || (k < run.length - 1 && run[k + 1] !== 'downtown'))); }); }); } /* the Battleship sits across the river from downtown, so it goes next to the downtown part of a day, or between two downtown stops, and a day goes out to the rest of Wilmington and back to downtown once at most; Carolina and Kure Beach count as one stretch of island */
      function free(m, d) { d = d || 90; return !items.some(function (it) { var pad = it.fixed ? 15 : 0; return m < it.m + len(it) + pad && it.m < m + d + pad; }) && (win[1] < 1140 || !dinCand().some(function (t) { return !busy(t, 75); }) || dinCand().some(function (t) { return (t + 75 <= m || t >= m + d + 15) && !busy(t, 75); })); }
      /* Dinner goes near its usual hour, or right after an evening tour when the tour fills that hour. */
      function dinCand() { var c = [0, 15, 30, 45, 60, 75, 90, -15, -30, -45].map(function (x) { return dinner + x; }).filter(function (t) { return t >= 1050; }); items.forEach(function (it) { if (it.fixed && it.m >= 1020) c.push(Math.ceil((it.m + len(it) + 15) / 15) * 15, Math.floor((it.m - 75) / 15) * 15); }); return c.filter(function (t) { return t >= (kids ? 1020 : 1050) && t <= Math.min(win[1], kids ? 1185 : 1260); }); } /* a stop never takes the last hour that dinner could use */
      var capL = 0, filled = 0, away = 0, bdur = cold ? 60 : part === 'a full day' ? (hot ? 240 : 180) : 120; /* a summer full day gives the beach the whole afternoon */
      /* A slot can slide up to an hour later or half an hour earlier to fit around tours and events. */
      function place(s0, i, loose) {
        var ok = [0, 15, 30, 45, 60, 75, -15, -30].some(function (off) { var s = [s0[0] + off, s0[1]]; return try1(s, i, loose); });
        return ok;
      }
      function try1(s, i, loose) {
        /* With kids along, four stops make a full day. */
        if (kids && items.filter(function (x) { return x.a && !x.meal && !x.fixed; }).length >= 4) return false;
        /* An easy pace means three stops at most, with half an hour clear on each side. */
        if (relaxed && items.filter(function (x) { return x.a && !x.meal; }).length >= (part === 'a full day' ? 3 : 2)) return false;
        if (s[0] < win[0] || s[0] > win[1] - 30 || !free(s[0], 45) || !noon(s[0], 45)) return false;
        var a = i < 2 ? area : later;
        var best = null, score = -9, bfar = false, bL = 90;
        PLACES.forEach(function (p) {
          if (onlyBeach && !p.beach) return;
          if (p.beach && cold && (s[0] < 720 || s[0] > sun - 75)) return;
          var fits = function (d) { return free(s[0], d) && noon(s[0], d) && s[0] + d <= win[1]; }, L = p.beach ? (walking && !fits(bdur) && fits(120) ? 120 : bdur) : !capL && !p.short && fits(90) ? 90 : fits(60) || !WALKS.test(p.id) ? 60 : 45; /* a shorter visit fills a tight gap, and a walk can be just 45 minutes */
          if (s[0] + L > win[1] && !(p.beach && part === 'a full day')) return;
          if (p.id === 'sugarloaf' && L < 90) return; /* the three-mile loop needs the full hour and a half */
          if (WALKS.test(p.id) && items.filter(function (x) { return WALKS.test(x.pid || '') || (x.tour && /walk|stroll/i.test(x.name + ' ' + (x.description || ''))); }).length >= 2) return; /* two long walks a day at most, walking tours included */
          if (relaxed && !(p.beach && walking) && !free(s[0] - 30, L + 60)) return; /* a beach stretch on foot is already an easy pace */
          if (farWalk({ a: p.a, pid: p.id })) return; /* on foot, island stops stay within a short walk of each other */
          if (items.some(function (it) { return it.tour && it.a !== p.a && s[0] < it.m + len(it) + 15 && it.m < s[0] + L + 15; })) return; /* time to reach a tour in the next town */
          if (!free(s[0], L) || !noon(s[0], L) || zig(s[0], p.a, p.id) || !roomFor(s[0], L, zone(p.a, p.id), p.id) || isleBack(s[0], p)) return;
          if (p.mo && (p.mo[0] <= p.mo[1] ? month + 1 < p.mo[0] || month + 1 > p.mo[1] : month + 1 < p.mo[0] && month + 1 > p.mo[1])) return; /* flytraps are dormant from November to March, when the dune walk takes their place */
          if (p.h === 'ask' && (s[0] < 630 || s[0] > 930)) return;
          if (p.last && s[0] > p.last) return; /* the last tour or entry of the day */
          if (Array.isArray(p.h)) { var oh = hoursOn(p, iso, wd, hot); if (!oh || s[0] < oh[0] || s[0] + 60 > oh[1]) return; }
          if (p.off && !Array.isArray(p.h) && (' ' + p.off + ' ').indexOf(' ' + iso.slice(5) + ' ') > -1) return;
          if (p.a === 'city' && s[0] >= 900 && items.some(function (x) { return x.a && !x.meal && x.m < s[0] && /carolina|kure|wrightsville/.test(x.a) && !items.some(function (y) { return y.a && !y.meal && y.m > x.m && y.m < s[0] && !/carolina|kure|wrightsville/.test(y.a); }); })) return; /* a beach afternoon does not drive back inland for one more stop */
          if (p.top && s[0] % 60) return;
          if (p.cool && !cold) return; /* a winter walk; in warm months the beach itself is offered */ /* guided tours start on the hour */
          if (used[p.id] || (p.ex && p.ex.split(' ').some(function (x) { return used[x]; })) || PLACES.some(function (q) { return q.ex && q.ex.split(' ').indexOf(p.id) > -1 && used[q.id]; }) || (p.beach && used.beach) || (p.only === 'kids' && !kids) || (p.kd && !kids && !rain) || (south && !rain && p.a === 'city') || (p.np && !rain && (party ? p.np === 2 || !loose : work && p.np === 1 && !loose)) || (!p.inn && s[0] < sun && s[0] + L > sun && !(s[1] === 'sun' && p.w.indexOf('sun') > -1 && s[0] + 90 <= sun + 15)) || (!p.inn && s[0] >= sun - 15) || p.w.indexOf(s[1]) < 0 || (walking && p.car) || (!walking && p.wk) || (rain && !p.inn) || (budget === 'free' && p.cost !== 'free' && !p.pub) || (p.pc && p.pc >= maxCents)) return;
          var far = p.a !== a && p.a !== area && !(!walking && !AREA[o.area] && NEXT[a] === p.a) && !(p.a === 'city' && !walking && !AREA[o.area]) && !(rain && !walking && !AREA[o.area]);
          if (far && !(loose && !walking && (rain || p.a === later || (!AREA[o.area] && s[0] >= 720 && s[0] < 1080 && p.a === 'wrightsville' && !items.some(function (x) { return /carolina|kure/.test(x.a || ''); })) || NEXT[area] === p.a || (p.a === 'city' && area === 'downtown') || (p.id === 'airlie' && area === 'wrightsville')))) return;
          var fit = 0;
          likes.forEach(function (l) { if (p.k.indexOf(l) > -1) fit += 2; else if (NEAR[l] && p.k.indexOf(NEAR[l]) > -1) fit += 1; });
          if (likes.length && !fit && !rain && !loose) return; /* on a rain plan, or to fill a thin day, any open stop beats an empty slot */
          /* A place that matches the picks directly beats one that matches everything, and a walking tour is not followed by a long walk. */
          var sc = likes.filter(function (l) { return p.k.indexOf(l) > -1 && !items.some(function (x) { return !x.meal && String(x.k || '').indexOf(l) > -1; }); }).length + (p.a === a ? 3 : NEXT[a] === p.a ? 2 : far ? -2 : 1) + (kids && p.kid ? 1 : 0) + (party && !likes.length && /food|active|water/.test(p.k) ? 1 : 0) + fit - (p.k.split(' ').length > 3 ? 1 : 0) - (WALKS.test(p.id) && items.some(function (x) { return x.a && !x.meal && Math.abs(x.m - s[0]) <= 210 && (WALKS.test(x.pid || '') || (x.tour && !x.adult)); }) ? 3 : 0);
          if (sc > score) { best = p; score = sc; bfar = far; bL = L; }
        });
        if (!best) return false;
        var dd = bL, bh = Array.isArray(best.h) && hoursOn(best, iso, wd, hot);
        if (bh && s[0] + dd > bh[1]) dd = 60; /* near closing, an hour's visit */
        used[best.id] = 1; if (best.beach) used.beach = 1; if (bfar) away++;
        var bf = likes.length && !likes.some(function (l) { return best.k.indexOf(l) > -1; });
        if (bf) filled++;
        items.push({ m: s[0], a: best.a, pid: best.id, dur: dd, k: best.k, time: clock(s[0]), name: best.n,
          description: (cold && best.dc ? best.dc : best.d).replace(walking ? /; parking is separate\./ : /^$/, '.').replace(month === 11 || month <= 1 ? /^$/ : /, and from December to February the park gate opens at 8 AM/, '').replace(month === 2 || month === 10 ? /dormant in winter/ : /^$/, 'dormant until spring') + (kids && best.dk ? best.dk : '') + (best.d25 && iso.slice(5) === '12-25' ? best.d25 : '') + (rain && best.dr ? best.dr : '') + (best.h === 'ask' && !/hours/i.test(best.d) ? ' Check its opening hours before you go.' : '') + '' + (budget !== 'any' && best.fee && !/\$\d|no charge|is free|free to|own site/i.test(best.d) ? ' Admission is not on our guide, so check it against your budget.' : ''),
          src: /^Hours/.test(best.src || '') ? best.n + ' ' + best.src.charAt(0).toLowerCase() + best.src.slice(1) : best.src || '', tags: [best.id === 'battleship' ? 'Across the river' : AREA[best.a] || 'Wilmington', best.cost === 'free' || best.pub ? 'Free' : best.inn ? 'Indoors' : best.io ? 'Indoors and outdoors' : 'Outdoors'].concat(best.cost === 'free' && best.inn ? ['Indoors'] : []), gp: bf ? 1 : 0, links: [best.l].concat(best.l2 ? [best.l2] : []) });
        return true;
      }
      /* A summer full day at the beach towns keeps the afternoon for the beach, then fills the morning backward so the stop nearest the beach comes just before it. */
      var onlyBeach = 0, isleOk = 0, order = [0, 1, 2, 3, 4, 5];
      if (!cold && fullDay && !rain && !walking && (likes.indexOf('beach') > -1 || /wrightsville|carolina|kure/.test(o.area || ''))) { onlyBeach = 1; if (place([780, 'pm'], 2, true)) order = [1, 0, 2, 3, 4, 5]; onlyBeach = 0; }
      order.forEach(function (i) { place(slots[i], i, false); });
      /* Too little matches the picks: fill open slots with the best stops nearby, and say so. */
      if (items.filter(function (it) { return !it.meal; }).length < (part === 'a full day' ? 4 : 3)) order.forEach(function (i) { place(slots[i], i, true); });
      /* Two hours or more with nothing on is filled with the best stop nearby that fits. */
      function fillGaps() {
        if (relaxed) return; isleOk = 1;
        var stopAt = win[1] >= 1140 ? Math.min(win[1], dinCand()[0] || dinner) - 60 : win[1] - 60;
        for (var t = win[0], n = 0; t <= stopAt && n < 3; t += 15) {
          var hold = items.filter(function (x) { return x.a || x.fixed; }).map(function (x) { return [x.m, x.m + len(x)]; }).concat(lunchM ? [[lunchM, lunchM + 60]] : []).concat(win[1] >= 1140 ? [[dinCand()[0] || dinner, (dinCand()[0] || dinner) + 75]] : []);
          var prevEnd = Math.max.apply(null, [win[0]].concat(hold.filter(function (h) { return h[0] <= t; }).map(function (h) { return h[1]; })));
          var nextStart = Math.min.apply(null, [win[1]].concat(hold.filter(function (h) { return h[0] > t; }).map(function (h) { return h[0]; })));
          if (t < prevEnd || nextStart - prevEnd < 90) continue;
          if (place([t, t < 720 ? 'am' : 'pm'], t < 720 ? 0 : 2, true)) { n++; t = win[0] - 15; }
        }
      }
      fillGaps();
      /* A morning that opens late, like a rainy Sunday, tries again with two shorter visits once the museums open. */
      if (part === 'the morning only' && !items.some(function (it) { return it.fixed; }) && items.filter(function (it) { return it.pid; }).length < 2) {
        var keep = { items: items, used: used, filled: filled, away: away };
        items = items.filter(function (it) { return !it.pid; }); used = {}; filled = away = 0; capL = 1;
        [[600, 'am'], [675, 'am']].forEach(function (s) { place(s, 0, true); });
        capL = 0;
        if (items.filter(function (it) { return it.pid; }).length < 2) { items = keep.items; used = keep.used; filled = keep.filled; away = keep.away; }
      }
      /* On the island the stops are put in one direction, north to south or south to north, keeping their times when each still fits. */
      function isleOrder() {
        function turnsOf() { var seq = items.filter(function (x) { return x.a && !x.meal && zone(x.a) === 'carolina' && LL[x.pid]; }).sort(function (a, b) { return a.m - b.m; }), dir = 0, n = 0; seq.forEach(function (q, i) { var d = i ? LL[q.pid][0] - LL[seq[i - 1].pid][0] : 0; if (Math.abs(d) < 0.01) return; var sg = d > 0 ? 1 : -1; if (dir && sg !== dir) n++; dir = sg; }); return n; }
        var t0 = turnsOf(); if (!t0) return;
        function gapMax() { var e = win[0], g = 0; items.filter(function (x) { return x.m != null && x.m > -999 && (x.a || x.fixed); }).map(function (x) { return [x.m, x.m + len(x)]; }).concat(lunchM ? [[lunchM, lunchM + 60]] : []).sort(function (a, b) { return a[0] - b[0]; }).forEach(function (q) { if (q[0] - e > g) g = q[0] - e; e = Math.max(e, q[1]); }); return g; }
        var g0 = Math.max(gapMax(), 115);
        var isl = items.filter(function (x) { return x.a && !x.meal && !x.fixed && zone(x.a) === 'carolina' && LL[x.pid]; }).sort(function (a, b) { return a.m - b.m; });
        if (isl.length < 2) return;
        var keep = isl.map(function (x) { return [x.m, x.time, x.dur]; }), slots = isl.map(function (x) { return x.m; });
        function okAt(it, t, L) { var p = PLACES.filter(function (q) { return q.id === it.pid; })[0]; if (!p) return false;
          if (p.beach && cold && (t < 720 || t > sun - 75)) return false;
          if (p.h === 'ask' && (t < 630 || t > 930)) return false; if (p.last && t > p.last) return false;
          if (Array.isArray(p.h)) { var oh = hoursOn(p, iso, wd, hot); if (!oh || t < oh[0] || t + Math.min(L, 60) > oh[1]) return false; }
          if (!p.inn && t < sun && t + L > sun && !(p.w.indexOf('sun') > -1 && t + 90 <= sun + 15)) return false; if (!p.inn && t >= sun - 15) return false;
          if (p.w.indexOf(t < 720 ? 'am' : 'pm') < 0 && p.w.indexOf('sun') < 0) return false;
          return free(t, L) && noon(t, L) && roomFor(t, L, zone(it.a, it.pid), it.pid); }
        var best = null, bt = t0, bs = 1e9;
        function perms(a) { return a.length < 2 ? [a] : a.reduce(function (r, x, i) { return r.concat(perms(a.slice(0, i).concat(a.slice(i + 1))).map(function (q) { return [x].concat(q); })); }, []); }
        if (isl.length <= 5) perms(isl).forEach(function (ord) {
          isl.forEach(function (x) { x.m = -9999; });
          var sh = 0, budgetN = 2000; function dfs(k) { if (k === ord.length) return true; var x = ord[k], o0 = keep[isl.indexOf(x)], pe = k ? Math.ceil((ord[k - 1].m + (ord[k - 1].dur || 90)) / 15) * 15 : 0, ts = [0, 15, 30, 45, -15].map(function (off) { return slots[k] + off; }).concat(k ? [pe, pe + 15, pe + 30, lunchM ? lunchM + 60 : pe] : [win[0], win[0] + 15]).filter(function (t, i, a) { return a.indexOf(t) === i; }); var ls = !hot && PLACES.some(function (q) { return q.id === x.pid && q.beach; }) ? [o0[2], 120, 90].filter(function (v, i, a) { return v && a.indexOf(v) === i && v <= o0[2]; }) : [o0[2] || 90]; return ls.some(function (L) { return ts.some(function (t) { if (--budgetN < 0) return false; if (k && t < ord[k - 1].m + 30) return false; if (!okAt(x, t, L)) return false; x.m = t; x.dur = L; if (dfs(k + 1)) { sh += Math.abs(t - o0[0]) + (o0[2] - L); return true; } x.m = -9999; x.dur = o0[2]; return false; }); }); } var ok = dfs(0);
          var n = ok && gapMax() <= g0 ? turnsOf() : 99;
          if (ok && (n < bt || (n === bt && best && sh < bs))) { bt = n; bs = sh; best = ord.map(function (x) { return x.m; }); best.d = ord.map(function (x) { return x.dur; }); best.ord = ord; }
          isl.forEach(function (x, k) { x.m = keep[k][0]; x.dur = keep[k][2]; });
        });
        if (best) best.ord.forEach(function (x, k) { x.m = best[k]; x.dur = best.d[k]; x.time = clock(best[k]); });
      }
      isleOrder(); fillGaps(); isleOrder();
      /* A walk that suits sunset ends at sunset: the last outdoor stop before it moves later when the time is free. */
      (function () {
        if (rain) return;
        var g = items.filter(function (it) { return it.a && !it.meal && !it.fixed && it.m < sun; }).sort(function (a, b) { return b.m - a.m; })[0];
        var pl = g && PLACES.filter(function (p) { return p.id === g.pid; })[0];
        if (!pl || pl.w.indexOf('sun') < 0 || items.some(function (it) { return it.a && !it.meal && it.m < sun && it.m + (it.dur || 90) > sun; })) return;
        var t = Math.floor((sun - g.dur + 15) / 15) * 15, gm = g.m;
        if (t <= gm || t + g.dur > win[1] || items.some(function (it) { return it !== g && it.m > gm && it.m < t + g.dur; }) || (t - Math.max.apply(null, [win[0]].concat(items.filter(function (it) { return it !== g && it.m < t; }).map(function (it) { return it.m + (it.meal ? 60 : len(it)); }))) >= 120 && Math.min.apply(null, [win[1] >= 1140 ? (dinCand()[0] || dinner) : win[1]].concat(items.filter(function (it) { return it !== g && it.m > gm; }).map(function (it) { return it.m; }))) - (gm + g.dur) < 120)) return;
        if (t - Math.max.apply(null, [win[0]].concat(items.filter(function (it) { return it !== g && it.m < t; }).map(function (it) { return it.m + (it.meal ? 60 : len(it)); }))) >= 180) return; /* moving to sunset never opens a three hour hole */
        g.m = -9999;
        if (free(t, g.dur) && roomFor(t, g.dur, zone(g.a, g.pid), g.pid)) { g.m = t; g.time = clock(t); g.description += ' Stay for sunset at ' + clock(sun) + '.'; } else g.m = gm;
      })();
      cand.sort(function (a, b) { return a.m - b.m; }).forEach(function (it) {
        if (!likes.length && items.filter(function (x) { return x.fixed; }).length < 3 && !clash(it, items) && !farWalk(it) && free(it.m) && noon(it.m, it.dur || 90)) items.push(it);
      });
      var ate = [], lastTown = '', farEat = 0;
      function eatAt(m, fb, ahead) {
        var prev = items.filter(function (x) { return x.m < m && x.a && !x.meal; }).sort(function (a, b) { return b.m - a.m; })[0];
        var next = ahead && items.filter(function (x) { return x.m > m && x.a && !x.meal; }).sort(function (a, b) { return a.m - b.m; })[0];
        if (next && (!prev || (zone(prev.a, prev.pid) !== zone(next.a, next.pid) && m >= prev.m + len(prev) + drive(zone(prev.a, prev.pid), zone(next.a, next.pid))))) prev = next; /* lunch waits for the next town, so the drive comes first */
        var a = prev ? (prev.pid === 'airlie' && area === 'wrightsville' ? 'wrightsville' : prev.a === 'city' ? 'downtown' : prev.a) : fb;
        if (walking && prev && LL[prev.pid] && AT[a] && Math.abs(LL[prev.pid][0] - AT[a][0]) > 0.02) { if (m >= 900) farEat = 1; return m < 900 ? ' No place to eat on our lists is a short walk from here, so pack a lunch.' : ' No place to eat on our lists is a short walk from here, so plan dinner near where you stay.'; }
        if (budget === 'free') return ' Meals cost extra and are not part of a free plan.';
        if (shut) { if (ate.indexOf('shut') > -1) return ''; ate.push('shut'); return ' We name no restaurant today: choose one that says it is open and book ahead.'; }
        if (!EAT[a]) a = 'downtown';
        /* Lunch and dinner never name the same place: try the other pick here, then the next town over. */
        var pick = [[a, m > 900 ? 1 : 0], [a, m > 900 ? 0 : 1], [EAT_NEXT[a], 0]].filter(function (c) { var t = c[0] && EAT[c[0]][c[1]]; return t && ate.indexOf(t) < 0; })[0];
        var tail = budget !== 'any' ? ' Meals are not counted in your budget.' : '';
        if (!pick) return tail;
        ate.push(EAT[pick[0]][pick[1]]); lastTown = pick[0];
        return ' One Shore Pick in ' + TITLE[pick[0]] + ': ' + EAT[pick[0]][pick[1]] + '.' + tail;
      }
      var lunchC = (lunchM ? [lunchM] : []).concat([720, 705, 735, 690, 750, 765, 780, 795, 810, 675, 660]).filter(function (m) { return m >= win[0] && m <= win[1]; }), lunch = lunchC.filter(function (m) { return !busy(m, 60) && !preFix(m); })[0] || lunchC.filter(function (m) { return !busy(m, 60); })[0] || lunchC.filter(function (m) { return !busy(m, 60, 1); })[0]; /* time to drive back for lunch when the day allows it */
      /* Between two towns, lunch moves late enough to eat in the next one, so the drive comes first. */
      if (lunch) (function () { var pv = items.filter(function (x) { return x.m < lunch && x.a && !x.meal; }).sort(function (a, b) { return b.m - a.m; })[0], nx = items.filter(function (x) { return x.m > lunch && x.a && !x.meal; }).sort(function (a, b) { return a.m - b.m; })[0]; if (!pv || !nx) return; var pz = zone(pv.a, pv.pid), nz = zone(nx.a, nx.pid), pe = pv.m + len(pv), LZ = function (x) { return x === 'city' || x === 'across' ? 'downtown' : x; }; if (LZ(pz) === LZ(nz) || LZ(nz) === 'downtown' || lunch >= pe + drive(pz, nz)) return; var l2 = Math.ceil((pe + drive(pz, nz)) / 15) * 15; if (l2 + 60 <= nx.m && l2 <= 810 && !busy(l2, 60)) lunch = l2; })();
      if (win[0] <= 720 && win[1] >= 750 && lunch) items.push({ m: lunch, time: clock(lunch), name: 'Lunch', description: 'Shore Picks lists local places to eat.' + eatAt(lunch, area, 1), meal: 1, a: '', k: 'food', tags: ['Meal'], links: [['/shore-picks#eat', 'Shore Picks: eat']] });
      dinner = dinCand().filter(function (m) { var eve = items.some(function (it) { return it.fixed && !it.dur && it.m >= 1080; }); return m >= (eve || kids ? 1020 : 1050) && m <= win[1] && !busy(m, 75) && !items.some(function (it) { return it.fixed && !it.dur && m > it.m - 75 && m < it.m + len(it); }); })[0] || 0;
      /* An evening event at dinner time: eat once it ends. */
      if (!dinner) items.filter(function (it) { return it.fixed && !it.dur && it.m >= 1050; }).slice(0, 1).forEach(function (it) { var m = Math.ceil((it.m + len(it) + 15) / 15) * 15; if (m <= win[1] - 30) dinner = m; });
      /* After a long empty afternoon, dinner comes earlier rather than at the end of three idle hours. */
      if (dinner) (function () { var le = Math.max.apply(null, [win[0]].concat(items.filter(function (x) { return x.a && !x.meal && x.m < dinner; }).map(function (x) { return x.m + len(x); }))); if (dinner - le < 180) return; for (var c = Math.max(kids ? 1020 : 1050, Math.ceil((le + 30) / 15) * 15); c < dinner; c += 15) if (!busy(c, 75) && !items.some(function (it) { return it.fixed && !it.dur && c > it.m - 75 && c < it.m + len(it); })) { dinner = c; return; } })();
      var dTxt = win[1] >= 1140 && dinner ? eatAt(dinner, later) : '';
      if (win[1] >= 1140 && dinner) items.push({ m: dinner, meal: 1, time: clock(dinner), name: 'Dinner', description: 'Shore Picks lists local places to eat' + (farEat ? '.' : ' and drink.') + dTxt + (iso.slice(5) === '02-14' ? ' On Valentine\u2019s Day, book a table ahead.' : ''), k: 'food', tags: ['Meal'], links: [['/shore-picks#eat', 'Shore Picks: eat']].concat(kids || farEat ? [] : [['/shore-picks#drinks', 'Drinks']]) });
      /* Friends, a party or a couple get one bar from Shore Picks after dinner, in the town where the day ends, when the evening has room. */
      var dm = dinner && [0, 15, 30, 45, 60, 75, 90, 105, 120].map(function (x) { return Math.ceil((dinner + 90) / 15) * 15 + x; }).filter(function (x) { return !items.some(function (it) { return (it.fixed || (it.a && !it.meal)) && it.m != null && x > it.m - 60 && x < it.m + (it.dur || (it.fixed ? Math.max(120, len(it)) : 90)); }); })[0];
      var dz = items.filter(function (x) { return x.m < (dm || dinner) && x.a && !x.meal; }).sort(function (a, b) { return b.m - a.m; })[0];
      var bz = dz ? (dz.pid === 'airlie' && area === 'wrightsville' ? 'wrightsville' : dz.a === 'city' || dz.pid === 'battleship' ? 'downtown' : dz.a) : later === 'city' ? 'downtown' : later;
      var bar = BAR[bz] && BAR[bz][o.who === 'a bachelor or bachelorette party' ? 'party' : o.who === 'a group of friends' ? 'friends' : o.who === 'a couple' ? 'couple' : ''];
      if (bar && ate.some(function (x) { return head2(x) === head2(bar); })) { var bz2 = EAT_NEXT[bz], b2 = bz2 && BAR[bz2] && BAR[bz2][o.who === 'a bachelor or bachelorette party' ? 'party' : o.who === 'a group of friends' ? 'friends' : 'couple']; if (b2 && !walking && !ate.some(function (x) { return head2(x) === head2(b2); })) { bz = bz2; bar = b2; } else bar = ''; } /* dinner and drinks are two places, and on foot they stay in the same town */
      if (items.some(function (it) { return it.tour && it.adult; }) || farEat) bar = ''; /* a 21+ tour already goes round the bars */
      if (bar && dinner && win[1] >= 1140 && dm <= win[1] && budget !== 'free' && !shut) items.push({ m: dm, meal: 1, time: clock(dm), name: 'Drinks', description: 'Shore Picks lists bars in ' + TITLE[bz] + ', all 21 and over. One Shore Pick: ' + bar + '.' + (!walking && lastTown && lastTown !== bz ? ' It is a short drive from dinner.' : '') + (budget !== 'any' ? ' Drinks are not counted in your budget.' : ''), k: 'food', tags: ['Drinks', '21 and over'], links: [['/shore-picks#drinks', 'Shore Picks: drinks']] });
      var during = items.filter(function (it) { return it.fixed && it.m <= sun && it.m + len(it) > sun; })[0];
      if (during) during.description += ' Sunset is at ' + clock(sun) + ', during this ' + (during.tour ? 'tour.' : 'event.');
      if (!rain && win[1] >= sun && !during) items.push({ m: sun, time: clock(sun), name: 'Sunset', description: 'Calculated for Wilmington on this date.', tags: [], sun: 1, links: [['/wilmington-weather', 'Sky and forecast']] });
      items.sort(function (a, b) { return a.m - b.m || (b.sun ? 1 : 0) - (a.sun ? 1 : 0); });
      var extra = untimed.filter(function (it) { return !likes.length || likes.some(function (l) { return it.k.indexOf(l) > -1; }); }).slice(0, 2);
      var stops = items.filter(function (it) { return !it.meal && !it.sun; });

      /* Holidays: restaurants and museums often close or keep short hours. */
      /* A plan needs at least two real stops. Fewer than that is not a day, so say so plainly. */
      var noInn = rain && AREA[o.area] && !PLACES.some(function (p) { return p.a === area && p.inn; });
      var wintam = !rain && cold && part === 'the morning only' && area !== 'downtown';
      /* On foot on Pleasure Island, a full day with a three hour hole is not a day: say so and offer a car. */
      /* On foot in a beach town, a long empty afternoon after a morning on the sand goes back to the beach. */
      var amBeach = 0;
      if (!rain && walking && fullDay && /carolina|kure|wrightsville/.test(area)) (function () {
        var tm = items.filter(function (x) { return x.m != null && !x.sun; }).sort(function (a, b) { return a.m - b.m; });
        var bi = tm.filter(function (x) { return x.m < 720 && PLACES.some(function (p) { return p.id === x.pid && p.beach; }); })[0];
        if (!bi) return;
        for (var k = 0; k + 1 < tm.length; k++) {
          var a = tm[k], b = tm[k + 1], e = a.m + (a.meal ? 60 : len(a)), g = b.m - e;
          if (e < 720 || g < 150 || e + 60 > sun) continue;
          var pm = {}; for (var q in bi) pm[q] = bi[q];
          pm.m = e + 15; pm.time = clock(pm.m); pm.dur = Math.min(150, g - 45);
          pm.name = 'Back on the sand at ' + TITLE[bi.a];
          pm.description = cold ? 'Back to the beach for a walk at the water before dinner. Dress for the wind.' : (month >= 5 && month <= 8 ? 'Back to the beach for the warm part of the afternoon, with a swim or a nap before dinner.' : 'Back to the beach for the warm part of the afternoon, for a walk at the water or a rest in the sun before dinner.');
          items.push(pm); amBeach = 1; items.sort(function (a, b) { return a.m - b.m || (b.sun ? 1 : 0) - (a.sun ? 1 : 0); }); return;
        }
      })();
      var isleWalk = !rain && !wintam && walking && /carolina|kure/.test(area);
      var walkIsle = isleWalk && fullDay && (function () { var e = null, g = 0, xs = items.filter(function (x) { return !x.sun && x.m != null; }).sort(function (a, b) { return a.m - b.m; }); xs.forEach(function (x) { if (e != null && x.m - e > g) g = x.m - e; e = Math.max(e == null ? x.m : e, x.m + (x.meal ? 60 : len(x))); }); return g >= 180 || !xs.length || xs[0].m - win[0] > 300; })();
      var beachAm = isleWalk && part === 'the morning only' && stops.length === 1 && PLACES.some(function (p) { return p.id === stops[0].pid && p.beach; }); /* a beach morning in town is a real morning on foot */
      if (stops.length + (rain ? 0 : extra.length) < (beachAm ? 1 : 2) || walkIsle) { var th = { date: iso, rain: rain, count: 0, thin: true, sunset: sun, win: win, today: today,
        title: label(iso) + ' in ' + (AREA[o.area] ? TITLE[area] : 'Wilmington'),
        alt: isleWalk && fullDay ? 'morning' : null,
        reason: isleWalk ? 'walk-isle' : rain && budget === 'free' ? 'free-rain' : rain && walking ? 'walk-rain' : noInn ? 'area-rain' : wintam ? 'winter-morning' : 'date',
        narrative: isleWalk ? 'On foot, the stops on Pleasure Island are miles apart, so too little is within a walk of ' + TITLE[area] + (fullDay ? ' for a full day. Try it with a car, or plan the morning only.' : part === 'the morning only' ? ' for a morning. Try it with a car.' : ' for an afternoon and evening. Try it with a car.') : rain && budget === 'free' ? (PLACES.some(function (p) { return p.id === 'cove' && hoursOn(p, iso, wd, hot); }) ? 'Only one indoor stop on our lists is free, Discovery Bay at Independence Mall, which is not enough for a day.' : 'None of the indoor stops on our lists are free and open on this date.') + ' Try a wider budget, or plan a dry day.' : rain && walking ? 'On foot in the rain, ' + TITLE[area] + ' has too few indoor stops on our lists for a real day. Try it by car, or plan a dry day.' : noInn ? TITLE[area].charAt(0).toUpperCase() + TITLE[area].slice(1) + ' has no indoor stops on our lists, so there is no rain plan to build there. Try ' + (area === 'downtown' ? 'a dry day.' : 'downtown Wilmington, or plan a dry day.') : wintam ? 'From November to March beach time starts at noon, so a winter morning around ' + TITLE[area] + ' has too few open stops on our lists. Try the afternoon or a full day' + (budget !== 'any' ? ', or a wider budget.' : '.') : rain ? 'Few indoor stops on our lists are open ' + (today ? 'for the rest of today' : hn ? 'on ' + hn : 'on this date') + ', so there is not enough for a rain plan' + (AREA[o.area] ? ' around ' + TITLE[area] : '') + '. Try ' + (AREA[o.area] && area !== 'downtown' ? 'downtown Wilmington, ' : '') + (today ? 'tomorrow' : 'another date') + ', or plan a dry day.' : (area === 'kure' && (wd === 0 || wd === 1) ? 'Fort Fisher is closed on Sundays and Mondays. ' : '') + (today ? 'There is not enough left on today' : 'There is not enough on for this date') + (AREA[o.area] ? ' in ' + TITLE[area] : '') + (likes.length ? ' to fit everything you picked' : budget !== 'any' || AREA[o.area] || walking ? ' with these choices' : ' for a full plan') + '. Try ' + [budget !== 'any' ? 'a wider budget' : '', AREA[o.area] ? 'another area' : '', walking ? 'a car' : '', likes.length > 1 ? 'fewer picks' : '', today ? 'tomorrow' : 'another date'].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' or $1') + '.',
        items: [] };
        return th.alt ? build(Object.assign({}, o, { part: 'the morning only' })).then(function (r) { if (r.thin) { th.alt = null; th.narrative = th.narrative.replace(', or plan the morning only.', '.'); } return th; }) : th; }

      /* Where the plan actually goes, from the stops it kept. */
      var went = [];
      stops.concat(extra).forEach(function (it) { var x = it.a === 'city' ? 'city' : it.a; if (x && went.indexOf(x) < 0) went.push(x); });
      var shoreA = went.filter(function (x) { return x !== 'downtown' && x !== 'city'; }), town = shoreA.length < went.length;
      var pair = shoreA.length === 2 && shoreA.indexOf('carolina') > -1 && shoreA.indexOf('kure') > -1;
      var where = !shoreA.length ? (went.length === 1 && went[0] === 'downtown' ? 'downtown Wilmington' : 'Wilmington') : !town ? (shoreA.length === 1 ? TITLE[shoreA[0]] : pair ? 'Carolina Beach and Kure Beach' : 'Wilmington and the beaches') : 'Wilmington and ' + (shoreA.length === 1 ? TITLE[shoreA[0]] : 'the beaches');
      var photo = shoreA.length && !town ? (AREA[o.area] && shoreA.indexOf(area) > -1 ? area : shoreA.indexOf('carolina') > -1 ? 'carolina' : shoreA[0]) : null;
      var bnr = photo === 'carolina' && !cold ? 'cb-umbrellas2' : BANNER[photo];
      if (photo && !bnr || photo === 'kure' && !items.some(function (it) { return /^(fisher|ffwalk|kb)$/.test(it.pid || ''); })) photo = null; /* the Kure Beach photo is of Fort Fisher, so it shows only when the plan goes there */

      /* A beach stop runs on into a long empty stretch after it, up to three hours in all. */
      items.forEach(function (it, k) { var nx = items[k + 1]; if (!nx || !PLACES.some(function (p) { return p.id === it.pid && p.beach; })) return; var g = nx.m - it.m - len(it); if (g >= 120 || walking && part === 'the morning only' && g >= 45) it.dur = Math.min(len(it) + g - 30, cold ? 120 : 180); });
      /* On foot in a beach town, a full day that would open with an empty morning starts on the sand instead, and the afternoon block comes back to it. */
      (function () {
        if (!walking || !fullDay || !/carolina|kure/.test(area)) return;
        var tm = items.filter(function (x) { return x.m != null && !x.meal && !x.sun; }).sort(function (a, b) { return a.m - b.m; });
        var bi = tm.filter(function (x) { return PLACES.some(function (p) { return p.id === x.pid && p.beach; }); })[0];
        var endAm = (lunchM || 720) - 30;
        if (!bi || !tm.length || tm[0].m < 690 || endAm - win[0] < 90 || (cold && win[0] < 720)) return;
        var am = {}; for (var k in bi) am[k] = bi[k];
        am.m = win[0]; am.time = clock(win[0]); am.dur = Math.min(150, endAm - win[0]);
        am.name = 'Morning on the beach at ' + TITLE[bi.a];
        am.description = 'Start the day on the sand while it is cool and quiet. The afternoon brings you back for a longer stretch.';
        if (len(bi) > 180) bi.dur = 180;
        items.unshift(am); amBeach = 1;
      })();
      /* Long empty stretches are named, not hidden: two hours or more with nothing on. */
      var timed = items.slice(), open = [];
      /* A full day whose first stop starts late says so at the top, so the morning does not read as missing. */
      if (timed.length && win[0] <= 600 && timed[0].m >= 630) open.push({ m: win[0], time: clock(win[0]), name: (timed[0].m <= 750 ? 'Free morning until ' : 'Free until ') + clock(timed[0].m), open: 1, description: cold && walking && /carolina|kure/.test(area) ? 'From November to March, the plan puts beach time after noon, when it is warmest, and the island\u2019s other stops are too far to walk to, so start slow with breakfast or coffee near where you stay.' : 'The first stop is at ' + clock(timed[0].m) + ', so start slow with breakfast or coffee near where you stay.', tags: ['Free time'], links: [] });
      for (var i = 0; i + 1 < timed.length; i++) {
        var p0 = timed[i], p1 = timed[i + 1], start = Math.ceil(Math.max.apply(null, timed.slice(0, i + 1).map(function (q) { return q.m + (q.sun ? 0 : q.meal ? 60 : len(q)); })) / 15) * 15;
        if (p1.m - start < 60 || (dinner && start >= dinner && (p1.sun || p1.meal || p1.m - start < 120))) continue; /* the evening after dinner needs no break row */
        if (p1.m - start < 120) { open.push({ m: start, time: clock(start), name: 'Break until ' + clock(p1.m), open: 1, description: 'Time to rest, change or linger before ' + (p1.meal ? p1.name.toLowerCase() : p1.sun ? 'sunset' : 'the next stop') + '.', tags: ['Free time'], links: [] }); continue; }
        var here = timed.slice(0, i + 1).filter(function (q) { return q.a && !q.meal; }).pop() || p1; var ga = here.a === 'city' && here.pid !== 'airlie' ? ['/things-to-do/', 'Things to do guide'] : GUIDE[here.pid === 'battleship' || here.pid === 'airlie' ? (here.pid === 'airlie' ? 'wrightsville' : 'downtown') : here.a] || GUIDE[p1.a] || GUIDE[went[0]] || GUIDE.downtown;
        open.push({ m: start, time: clock(start), name: 'Free time until ' + clock(p1.m), open: 1,
          description: (relaxed ? 'Open time for an easy pace, to linger or rest before ' + (p1.meal ? p1.name.toLowerCase() : p1.sun ? 'sunset' : 'the next stop') + '.' : (hn && hn !== 'the Fourth of July' ? 'Many stops on our lists close or keep short hours on ' + hn + ', so nothing else fits until ' + clock(p1.m) : 'Nothing on our lists fits here until ' + clock(p1.m)) + (rain || hn ? '.' : ', so this is time to wander.')) + ' The ' + ga[1].replace(/ guide$/, '') + ' guide has more nearby.',
          tags: ['Free time'], links: [ga] });
      }
      items = items.concat(open).sort(function (a, b) { return a.m - b.m; }).concat(extra);

      /* When some stops match the picks, the ones that do not are marked; when none match, the note under the stops says so instead. */
      if (items.some(function (it) { return it.a && !it.meal && !it.gp; })) items.forEach(function (it) { if (it.gp) it.tags = it.tags.concat(['General pick']); });
      var hasTour = items.some(function (it) { return it.tour; }), hasEvent = items.some(function (it) { return it.fixed && !it.tour; });
      var shore = !shoreA.length ? 'the river' : town ? 'the river and the ocean' : 'the ocean';
      var MISS = { history: (tourLast && iso > tourLast ? 'Walking tour times are listed through ' + label(tourLast).replace(/^[A-Za-z]+, /, '') + ' so far, so for now ' : 'No ghost or history walking tour fits this plan, so ') + (function () { var hs = items.filter(function (it) { return it.pid && it.pid !== 'filmwalk' && /history/.test(it.k || ''); }); return hs.length > 1 ? 'the history comes from the museums and historic sites in this plan.' : hs.length ? 'the history comes from ' + ({ riverwalk: 'the Riverwalk along the old port', jmp: 'Johnnie Mercer\u2019s Pier' }[hs[0].pid] || hs[0].name) + '.' : 'the day is built from other stops nearby instead.'; })(), active: 'Paddle, surf and bike outings are not bookable on ShoreList yet, so the active part of the day is ' + (items.some(function (it) { return PLACES.some(function (p) { return p.id === it.pid && (p.beach || p.id === 'ffwalk'); }); }) ? 'on foot and on the sand.' : 'on foot.'), water: 'No boat or paddle trip fits this plan, so the day keeps you close to ' + shore + '.', beach: walking && !/wrightsville|carolina|kure/.test(area) && !items.some(function (it) { return it.pid && /beach/.test(it.k || ''); }) ? 'The beaches are a drive from downtown, so a plan on foot keeps to town and the river.' : '', film: 'No film location tour fits this plan, so the day is built from other stops nearby instead.' };
      var miss = likes.filter(function (l) { return MISS[l] && !items.some(function (it) { return (it.tour || it.fixed || (l === 'film' && it.pid === 'filmwalk')) && String(it.k || '').indexOf(l) > -1; }); }).map(function (l) { return ' ' + MISS[l]; });
      var lead = part === 'the morning only' && stops.length === 1 && PLACES.some(function (p) { return p.id === stops[0].pid && (p.beach || p.id === 'ffwalk'); }) ? 'A beach morning in ' + where + ', on the sand until lunch.' : amBeach ? (function () { var nb = stops.filter(function (it) { return !PLACES.some(function (p) { return p.id === it.pid && p.beach; }); }).map(function (it) { return it.name; }).slice(0, 2); return 'A beach day in ' + where + ', on the sand in the morning and again in the afternoon' + (nb.length ? ', plus ' + nb.join(' and ') : '') + '.' + (items.some(function (it) { return it.sun; }) ? ' Sunset is at ' + clock(sun) + '.' : ''); })() : (part === 'the morning only' ? 'A morning' : part === 'the afternoon and evening' ? 'An afternoon and evening' : 'A day') + ' in ' + where + ' with ' + stops.length + (stops.length === 1 ? ' stop' : ' stops') + (items.some(function (it) { return it.sun; }) ? ' and sunset at ' + clock(sun) + '.' : '.');
      var basis = hasTour && hasEvent ? ' Tour times come from the live schedule on ShoreList and events from the listings for this date.' : hasTour ? ' Tour times come from the live schedule on ShoreList.' : hasEvent ? ' Events come from the listings for this date.' : '';
      return {
        date: iso, rain: rain, count: items.length, sunset: sun, win: win, today: today,
        photo: photo ? { alt: { wrightsville: 'Wrightsville Beach', carolina: bnr === 'cb-umbrellas2' ? 'Beach chairs and umbrellas at Carolina Beach, with the boardwalk Ferris wheel behind' : 'Carolina Beach', kure: 'Fort Fisher State Historic Site' }[photo], src: photoSrc(bnr).replace('_480x360_', '_1200x600_'), by: PHOTO[bnr][0], lic: PHOTO[bnr][1], url: PHOTO[bnr][2] } : null,
        title: label(iso).replace(/^([A-Za-z]+),/, '$1' + (part === 'the morning only' ? ' morning,' : part === 'the afternoon and evening' ? ' afternoon and evening,' : ',')) + ' in ' + where,
        narrative: (lead + basis + hol).trim(),
        note: ([(rain && AREA[o.area] && o.area !== 'downtown' && !shoreA.length && items.some(function (it) { return it.a && !it.meal && zone(it.a, it.pid) !== zone(area); }) ? ' No indoor stop in ' + TITLE[area] + ' fits this rainy day, so the plan moves inland to Wilmington' + (walking ? '.' : ', a short drive away.') : ''), (rain ? ' Rain plans keep to indoor stops and leave out walking tours' + (items.some(function (it) { return it.fixed; }) ? ', but check each event page in case it is outside.' : '.') : ''), (likes.indexOf('beach') > -1 && cold && !items.some(function (it) { return it.pid && /beach/.test(it.k || '') && it.m < 720; }) && win[0] < 720 && items.some(function (it) { return /beach/.test(it.k || '') && it.pid && PLACES.some(function (p) { return p.id === it.pid && p.beach; }); }) ? ' From November to March, the plan puts beach time after noon, when it is warmest' + (items.some(function (it) { return it.a && !it.meal && !it.open && it.m < 720; }) ? ', so the morning uses stops nearby instead.' : '.') : ''), (area === 'kure' && (wd === 0 || wd === 1) ? ' Fort Fisher State Historic Site is closed on Sundays and Mondays, so ' + (away ? 'the plan adds ' + (away === 1 ? 'a stop' : 'stops') + ' a short drive away in Carolina Beach.' : 'it is not in this plan.') : ''), (shut && stops.length < (fullDay ? 4 : 3) ? ' Many stops close on ' + hn + ', so the plan is shorter.' : ''), (walking && /carolina|kure/.test(area) && stops.length < (fullDay ? 4 : 3) ? ' On foot, the plan keeps to one end of Pleasure Island, so it has fewer stops.' : ''), miss[0], (stops.length < (part === 'a full day' ? 4 : 3) && budget === 'free' && !shut ? ' A free plan keeps to free stops, so it is shorter.' : ''), miss[1], (relaxed && part === 'a full day' ? ' An easy pace keeps the day to three stops at most, with time to linger between them.' : ''),  (filled ? ' ' + (filled >= stops.filter(function (it) { return !it.fixed; }).length && !stops.some(function (it) { return it.fixed && it.s > 0; }) ? 'None of the stops match your picks for this date, so the plan uses general stops instead.' : filled === 1 ? 'One stop is a general pick, since few on our lists match yours for this date.' : 'Some stops are general picks, since few on our lists match yours for this date.') : ''), (away && AREA[o.area] && !(area === 'kure' && (wd === 0 || wd === 1)) && stops.filter(function (it) { return it.a && it.a !== area && !(it.pid === 'airlie' && area === 'wrightsville'); }).length * 2 >= stops.length ? ' Little in ' + TITLE[area] + ' fits this date, so the plan adds ' + (away === 1 ? 'a stop' : 'stops') + ' a short drive away.' : ''), (stops.length < 4 && evLast && iso > evLast.slice(0, 10) ? ' Events for this date are not listed yet, so check the events calendar closer to the day.' : '')].filter(Boolean).slice(0, 2).join('') || '').trim(), /* one sentence: the main reason the plan looks the way it does */
        items: items.map(function (it) { var at = it.meal || it.sun || it.nopin ? null : LL[it.pid] || AT[it.a]; if (at) it.at = at; if (at && !LL[it.pid]) it.near = 1; if (it.nopin) it.bk = 1; if (it.dur && !it.meal) it.len = it.dur; else if (it.elen && it.fixed) it.hold = it.elen; /* an event's time held in the calendar, not shown as an end time */ delete it.m; delete it.a; delete it.fixed; delete it.k; delete it.s; delete it.fam; delete it.tour; delete it.tid; delete it.meal; delete it.open; delete it.dur; delete it.pid; delete it.nopin; return it; })
      };
    });
  }
  window.ShoreDay = { build: build, sunset: sunset, slotsFor: slotsFor, pickDate: pickDate, clock: clock };
})();
