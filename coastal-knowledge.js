/* Shared Wilmington answers for the hero deck and the coastal pal.
   Browser: window.CoastalKnowledge. Node: module.exports.
   Prices below are the shop-catalog.json snapshot. The function overwrites them from the catalog file. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CoastalKnowledge = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  var PRODUCTS = {
    sloop: { id: 'the-sloop-embroidered-crewneck-wrightsville-beach', name: 'Wrightsville Beach Crewneck, Sloop Embroidery', price: 92, from: true, alt: 'Studio photo of the Wrightsville Beach Crewneck, Sloop Embroidery.', img: 'https://cdn.shopify.com/s/files/1/0686/5213/8580/files/180126218099143496_2048_1200x.jpg?v=1795318122' },
    crab: { id: 'the-blue-crab-embroidered-crewneck-kure-beach', name: 'Kure Beach Blue Crab Embroidered Crewneck', price: 92, from: true, alt: 'Studio photo of the Kure Beach Blue Crab Embroidered Crewneck.', img: 'https://cdn.shopify.com/s/files/1/0686/5213/8580/files/17367446352125890490_2048.jpg?v=1795668925' },
    oak: { id: 'airlie-oak-framed-art-print-wrightsville-beach-and-wilmington', name: 'Airlie Oak Art Print, Wilmington NC', price: 84, from: true, alt: 'Studio photo of the Airlie Oak Art Print, Wilmington NC.', img: 'https://cdn.shopify.com/s/files/1/0686/5213/8580/files/18372799870615515575_2048.jpg' },
    guard: { id: 'carolina-beach-lifeguard-stand-embroidered-crewneck-sweatshirt', name: 'Carolina Beach Lifeguard Stand Embroidered Crewneck Sweatshirt', price: 92, from: true, alt: 'Studio photo of the Carolina Beach Lifeguard Stand Embroidered Crewneck Sweatshirt.', img: 'https://cdn.shopify.com/s/files/1/0686/5213/8580/files/13000623743151575142_2048.jpg' },
    turtle: { id: 'kure-beach-sea-turtle-framed-art-print', name: 'Kure Beach Sea Turtle Framed Art Print', price: 84, from: true, alt: 'Studio photo of the Kure Beach Sea Turtle Framed Art Print.', img: 'https://cdn.shopify.com/s/files/1/0686/5213/8580/files/865118314705992598_2048.jpg' },
    azalea: { id: 'azalea-wilmington-printed-garment-dyed-tee', name: 'Azalea Wilmington Printed Garment-Dyed Tee', price: 48, from: false, alt: 'Studio photo of the Azalea Wilmington Printed Garment-Dyed Tee.', img: 'https://cdn.shopify.com/s/files/1/0686/5213/8580/files/16341958443817143553_2048.jpg' }
  };

  var SPOTS = {
    downtown: { title: 'Downtown Wilmington', text: 'Riverwalk, restaurants and the historic district, on the river rather than the ocean beach.', url: '/downtown', guide: 'Wilmington Riverwalk guide', guideUrl: '/guides/wilmington-riverwalk' },
    wrightsville: { title: 'Wrightsville Beach', text: 'The closest ocean beach to downtown, with the Wrightsville Beach fishing pier and Banks Channel.', url: '/wrightsville-beach', guide: 'Surf lessons', guideUrl: '/things-to-do/surf-lessons' },
    carolina: { title: 'Carolina Beach', text: 'Boardwalk, the lake and the Pleasure Island strand, south of Wilmington.', url: '/carolina-beach', guide: 'Carolina Beach boardwalk guide', guideUrl: '/carolina-beach-boardwalk' },
    kure: { title: 'Kure Beach', text: 'The quieter end of Pleasure Island, with the pier and the marsh creeks.', url: '/kure-beach', guide: 'Crabbing near Kure and Carolina Beach', guideUrl: '/guides/crabbing-kure-beach-carolina-beach-nc' },
    masonboro: { title: 'Masonboro Island', text: 'A barrier island reached by boat. There is no road and no lifeguard stand.', url: '/masonboro-island', guide: 'Masonboro Island visitor guide', guideUrl: '/guides/masonboro-island-visitor-guide' }
  };

  function thumb(url) {
    var s = String(url || '');
    if (/_\d+x\./i.test(s)) return s;
    return s.replace(/(\.[a-z0-9]+)(\?.*)?$/i, '_1200x.webp$2');
  }
  function money(n, from) {
    if (n == null || n === '') return '';
    var s = String(n);
    if (/^\d+(\.\d+)?$/.test(s)) s = Number(s).toFixed(2).replace(/\.00$/, '');
    return (from ? 'From $' : '$') + s;
  }
  function clean(s) {
    return String(s || '')
      .replace(/\u2014|\u2013/g, ', ')
      .replace(/cape fear coast/ig, 'Wilmington and the beaches')
      .replace(/\s+/g, ' ')
      .trim();
  }
  function stripSpeak(s) {
    return clean(s)
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/https?:\/\/\S+/g, '')
      .replace(/[#*_`>]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }
  function twoSentences(s) {
    var t = stripSpeak(s);
    if (!t) return '';
    var m = t.match(/[^.!?]+[.!?]+/g);
    if (!m) return /[.!?]$/.test(t) ? t : t + '.';
    return m.slice(0, 2).join(' ').replace(/\s+/g, ' ').trim();
  }
  function intentOf(q) {
    var s = String(q || '').toLowerCase();
    var has = function (re) { return re.test(s); };
    if (has(/build my day|plan my day|day in wilmington|build a day|build my wilmington day/)) return 'day';
    if (has(/\bhistory\b|historic|fort fisher|battleship|uss north|1898|gullah|geechee|lumina|cornwallis|moores creek|blockade|screen gems|hollywood|airlie|greenfield/)) return 'history';
    if (has(/\b(kid|kids|child|children|family|families)\b/)) return 'kids';
    if (has(/\b(date|romantic|dinner|anniversary)\b/) || has(/date night/)) return 'date';
    if (has(/\b(rain|rainy|indoor|museum|storm)\b/)) return 'rain';
    if (has(/\b(crab|crabbing)\b/)) return 'crab';
    if (has(/\b(fish|fishing|charter|pier)\b/)) return 'fish';
    if (has(/\b(park|parking)\b/)) return 'park';
    if (has(/\b(eat|food|restaurant|hungry|coffee|oyster|dinner)\b/)) return 'eat';
    if (has(/\b(gift|shop|souvenir|shirt|crewneck|hoodie)\b/)) return 'shop';
    if (has(/\b(tonight|event|events|weekend)\b/)) return 'tonight';
    if (has(/\b(tour|tours|kayak|ghost|cruise|walk|book)\b/)) return 'tour';
    if (has(/masonboro/)) return 'masonboro';
    if (has(/\bkure\b/)) return 'kure';
    if (has(/carolina beach|boardwalk/)) return 'carolina';
    if (has(/\b(tide|tides|weather|forecast)\b/) || has(/water temp|water temperature/) || (has(/\bsurf\b/) && !has(/lesson|school|class/)) || has(/\bwater\b/)) return 'conditions';
    if (has(/wrightsville|\bbeach\b/)) return 'beach';
    if (has(/downtown|riverwalk/)) return 'downtown';
    return 'general';
  }

  function catalogItem(catalog, id) {
    var items = catalog && (catalog.items || catalog);
    if (!items || !items.length) return null;
    for (var i = 0; i < items.length; i++) if (items[i] && items[i].id === id) return items[i];
    return null;
  }
  function productCard(key, catalog) {
    var snap = PRODUCTS[key] || PRODUCTS.sloop;
    var item = catalogItem(catalog, snap.id);
    var name = item && item.name ? item.name : snap.name;
    var price = item && item.price != null ? item.price : snap.price;
    var from = item ? !!item.from : snap.from;
    var src = snap.img && /_\d+x\./i.test(snap.img) ? snap.img : ((item && (item.img || item.studio)) || snap.img);
    var img = thumb(src);
    var alt = (item && item.alt) || snap.alt;
    var label = money(price, from);
    return { kind: 'shop', title: name, text: label + ' in the ShoreList shop.', url: '/shop/products/' + (item && item.id ? item.id : snap.id), img: img, alt: alt, price: label };
  }
  function placeCard(spot, extra) {
    return { kind: 'spot', title: spot.title, text: extra || spot.text, url: spot.url, img: '', alt: '', price: '' };
  }
  function expCard(title, text, url) {
    return { kind: 'experience', title: title, text: text, url: url, img: '', alt: '', price: '' };
  }

  function liveLine(t) {
    if (!t) return '';
    var bits = [];
    if (t.air) bits.push('air ' + clean(t.air));
    if (t.water) bits.push('water ' + clean(t.water));
    if (t.surf) bits.push('surf ' + clean(t.surf));
    if (t.tide) bits.push('tide ' + clean(t.tide));
    if (!bits.length) return '';
    return 'The Wrightsville reading on this page is ' + bits.join(', ') + '. That is an estimate, not a lifeguard flag.';
  }
  function deg(v) {
    var s = clean(v);
    if (!s) return '';
    if (/°\s*f$/i.test(s)) return s.replace(/\s+/g, '');
    if (/°/.test(s)) return s.replace(/\s+/g, '') + 'F';
    return s;
  }
  function formatLive(raw) {
    if (!raw) return '';
    var air = deg(raw.air), water = deg(raw.water), surf = clean(raw.surf), tide = clean(raw.tide);
    if (!air && !water && !surf && !tide) return '';
    var bits = [];
    if (air) bits.push('air ' + air);
    if (water) bits.push('water ' + water);
    if (surf) bits.push('surf ' + surf);
    if (tide) bits.push('next tide ' + tide);
    return 'Right now at Wrightsville Beach: ' + bits.join(', ') + '. That reading is an estimate, not a lifeguard flag.';
  }

  function historyAnswer(q) {
    var s = String(q || '').toLowerCase();
    var topic = 'overview';
    if (/fort fisher|civil war|blockade/.test(s)) topic = 'fisher';
    else if (/battleship|uss north|15 battle|world war/.test(s)) topic = 'ship';
    else if (/1898|massacre|coup/.test(s)) topic = '1898';
    else if (/gullah|geechee/.test(s)) topic = 'gullah';
    else if (/wrightsville|lumina|trolley|johnnie mercer|mercer/.test(s)) topic = 'wb';
    else if (/carolina beach|kure|freeman|ferry|pleasure island|boardwalk/.test(s)) topic = 'island';
    else if (/airlie|greenfield|film|hollywood|screen gems|dawson|one tree hill/.test(s)) topic = 'culture';
    else if (/revolution|moores creek|cornwallis|colonial/.test(s)) topic = 'revolution';
    var stories = {
      fisher: {
        lead: 'Fort Fisher guarded the inlet for blockade runners, and Wilmington was the last major Confederate seaport still open late in the Civil War. The fort fell on January 15, 1865. Fort Fisher State Historic Site is at Kure Beach. The Pleasure Island guide says general admission is free, Tuesday to Saturday, 9 a.m. to 5 p.m., and that less than ten percent of the original earthworks remain. The aquarium there closed on May 26, 2026 for construction.',
        spot: placeCard({ title: 'Fort Fisher and Kure Beach', text: 'Historic site, pier, and the closed aquarium, on the Kure Beach guide.', url: '/kure-beach' }),
        exp: expCard('Pleasure Island guide', 'Ferry, Freeman Park permit rules, and Fort Fisher hours as published.', '/pleasure-island'),
        shop: 'crab'
      },
      ship: {
        lead: 'USS North Carolina is the World War II battleship moored at 1 Battleship Road, across the river from downtown Wilmington. The ship\'s published record lists 15 battle stars from the Pacific. ShoreList\'s museum page says to plan a morning for a self-guided tour, and the December 3, 2026 check listed hours of 8 a.m. to 5 p.m. Confirm hours on the ship\'s own site before you go.',
        spot: placeCard({ title: 'Battleship North Carolina', text: 'Moored across the river. Hours and the visit notes are on the museums page.', url: '/things-to-do/museums' }),
        exp: expCard('Downtown Wilmington', 'The Riverwalk faces the ship. Walking tours start in the historic district.', '/downtown'),
        shop: 'oak'
      },
      '1898': {
        lead: 'On November 10, 1898, a white supremacist mob overthrew Wilmington\'s elected biracial government. It is remembered as the only successful coup against an elected city government in the United States, and Black residents were killed. Historians do not agree on one death toll, so this guide will not invent one. Start with the museums list and read the longer histories, not a short chat.',
        spot: placeCard({ title: 'Museums', text: 'Indoor history in Wilmington. Hours belong to each museum.', url: '/things-to-do/museums' }),
        exp: expCard('Walking tours', 'Historic district walks you can book on ShoreList.', '/things-to-do/walking-tours'),
        shop: 'oak'
      },
      gullah: {
        lead: 'Gullah Geechee heritage is the coastal African American culture of this Atlantic shore, tied to maritime work, food, and language, running south from this region. ShoreList does not invent a festival around it. Cameron Art Museum is showing Rooted in Memory: The Gullah Geechee Vision of Jonathan Green through January 24, 2027, listed on the events guide with museum admission.',
        spot: placeCard({ title: 'Gullah Geechee exhibition', text: 'Cameron Art Museum, through January 24, 2027. Confirm hours with the museum.', url: '/events/rooted-in-memory-the-gullah-geechee-visi-2026-06-19' }),
        exp: expCard('Museums', 'Cameron Art Museum and the other indoor listings.', '/things-to-do/museums'),
        shop: 'azalea'
      },
      wb: {
        lead: 'Wrightsville Beach was a trolley resort. The beach car from Wilmington ended at Lumina Pavilion, a dance hall that opened in 1905 and was taken down in 1973, so the pavilion is not there to visit. What you can visit now is the beach, Wrightsville Beach fishing pier, and the live pier cams.',
        spot: placeCard({ title: 'Wrightsville Beach', text: 'About 20 minutes east of downtown, with the pier and Masonboro nearby.', url: '/wrightsville-beach' }),
        exp: expCard('Pier cams', 'Wrightsville Beach fishing pier live cameras, click to play.', '/cams'),
        shop: 'sloop'
      },
      island: {
        lead: 'Carolina Beach and Kure Beach share Pleasure Island. Carolina Beach has the boardwalk. Kure Beach leads to Fort Fisher. The Fort Fisher to Southport ferry is an NCDOT boat, about 35 minutes, and the schedule changes by season. Freeman Park allows four-wheel-drive on the sand with a paid town permit. Read the Pleasure Island guide before you go.',
        spot: placeCard({ title: 'Pleasure Island', text: 'Carolina Beach, Kure Beach, Fort Fisher, the ferry, and Freeman Park rules.', url: '/pleasure-island' }),
        exp: expCard('Carolina Beach boardwalk', 'The boardwalk guide: access, dogs, parking, and fireworks as published.', '/carolina-beach-boardwalk'),
        shop: 'guard'
      },
      culture: {
        lead: 'Airlie Gardens and the Airlie Oak are on the garden guide, and Greenfield Lake has a paved loop, cypress, and an amphitheater. Wilmington has been a working film town since the 1980s. The film page names One Tree Hill and Dawson\'s Creek, shot at the local studio and on downtown streets. The homepage calls that era Hollywood South.',
        spot: placeCard({ title: 'Airlie Gardens', text: 'The garden and the Airlie Oak, on the ShoreList guide.', url: '/guides/airlie-gardens-airlie-oak-wilmington-nc' }),
        exp: expCard('Film and TV tours', 'Downtown streets, the Riverwalk, and the studio era.', '/things-to-do/film-tours'),
        shop: 'oak'
      },
      revolution: {
        lead: 'Wilmington grew as a colonial port. On February 27, 1776, Patriot militia defeated Loyalists at Moores Creek Bridge, now a national battlefield northwest of the city. In April 1781, after Guilford Courthouse, Cornwallis occupied Wilmington before marching north to Virginia. ShoreList does not run a battlefield tour. Downtown walking tours and the museum list are the visits you can plan here.',
        spot: placeCard({ title: 'Downtown Wilmington', text: 'The historic district and the Riverwalk.', url: '/downtown' }),
        exp: expCard('Walking tours', 'History walks in the district and on Pleasure Island.', '/things-to-do/walking-tours'),
        shop: 'oak'
      },
      overview: {
        lead: 'Wilmington grew as a colonial port. Patriots won at Moores Creek Bridge in 1776, and Cornwallis occupied the town in April 1781. In the Civil War it was the last major Confederate seaport still taking blockade runners until Fort Fisher fell on January 15, 1865. The World War II battleship North Carolina, with 15 battle stars on the ship\'s record, is moored across the river. For 1898, use the museums list: a white supremacist coup overthrew the elected government on November 10, 1898, and this guide will not invent a death toll. What is on this season is only what the events guide lists.',
        spot: placeCard({ title: 'Museums and the battleship', text: 'Battleship North Carolina, house museums, and rainy-day rooms.', url: '/things-to-do/museums' }),
        exp: expCard('Events guide', 'Dated listings only. ShoreList does not invent breaking news.', '/events'),
        shop: 'oak'
      }
    };
    return stories[topic] || stories.overview;
  }

  function dayAnswer() {
    return {
      lead: 'A fair day in Wilmington is a morning on the battleship, an afternoon at Airlie Gardens, and an evening on the Riverwalk. Swap the morning for Wrightsville Beach when the live report is calm. Tonight\'s dated listings are only on the events guide.',
      cards: [
        placeCard({ title: 'Morning', text: 'Battleship North Carolina at 1 Battleship Road. The museum page says to give it a morning.', url: '/things-to-do/museums' }),
        placeCard({ title: 'Afternoon', text: 'Airlie Gardens and the Airlie Oak. The boardwalk is the island option.', url: '/guides/airlie-gardens-airlie-oak-wilmington-nc' }),
        placeCard({ title: 'Evening', text: 'The Riverwalk after dark. Confirm tonight on the events guide.', url: '/downtown' }),
        null
      ],
      shop: 'oak'
    };
  }

  function pack(intent) {
    var P = SPOTS;
    if (intent === 'kids') return { lead: 'For kids today, start with the family guide: museums and programs around Wilmington, with the aquarium noted when it is closed.', spot: placeCard({ title: 'Kids and families', text: 'Museums and programs. Hours stay blank when a source did not publish them.', url: '/guide/kids-families' }), exp: expCard('Nature walks', 'A slower outdoor hour on a marked ShoreList tour page.', '/things-to-do/nature-walks'), shop: 'azalea' };
    if (intent === 'date') return { lead: 'For a date night, walk the Riverwalk and book a river cruise if you want an hour on the water.', spot: placeCard(P.downtown), exp: expCard('River cruises', 'Local boat hours on the published river cruise page.', '/things-to-do/river-cruises'), shop: 'oak' };
    if (intent === 'rain') return { lead: 'On a rainy day, use the museum list and keep the beach for a clearer hour.', spot: placeCard({ title: 'Museums', text: 'Indoor listings when the beach is wet.', url: '/things-to-do/museums' }), exp: expCard('Ghost tours', 'A downtown walk that does not depend on sunshine.', '/things-to-do/ghost-tours'), shop: 'oak' };
    if (intent === 'crab') return { lead: 'Recreational crabbing near Kure Beach and Carolina Beach is on the crabbing guide, from the state rules ShoreList already published.', spot: placeCard(P.kure), exp: expCard('Crabbing guide', 'Size, daily limits and the March closure, from the state guide ShoreList cites.', '/guides/crabbing-kure-beach-carolina-beach-nc'), shop: 'crab' };
    if (intent === 'fish') return { lead: 'Fishing charters and the piers are listed under things to do. Confirm the boat\'s own schedule before you go.', spot: placeCard(P.wrightsville, 'Wrightsville Beach fishing pier is on Wrightsville Beach. Charter pages are separate from the pier.'), exp: expCard('Fishing charters', 'Published charter listings. Prices stay on the operator page.', '/things-to-do/fishing-charters'), shop: 'sloop' };
    if (intent === 'park') return { lead: 'Beach parking is set by each town, usually by app or kiosk in season. The parking guide collects the rules ShoreList has checked.', spot: placeCard({ title: 'Beach parking', text: 'Wrightsville, Carolina and Kure each set their own hours and rates.', url: '/wilmington-nc-parking' }), exp: expCard('Beaches', 'Town pages for Wrightsville, Carolina and Kure.', '/beaches'), shop: 'sloop' };
    if (intent === 'eat') return { lead: 'Where to eat is the Shore Picks list: restaurants, coffee and nightlife ShoreList has written up.', spot: placeCard({ title: 'Where to eat', text: 'Restaurants, coffee and nightlife on the Shore Picks page.', url: '/shore-picks' }), exp: expCard('Downtown Wilmington', 'The riverfront is the easiest dinner walk.', '/downtown'), shop: 'oak' };
    if (intent === 'shop') return { lead: 'The ShoreList shop is coastal apparel and beach goods made for Wilmington and the beaches. A gift card is on the shop page if you want them to choose.', spot: placeCard({ title: 'ShoreList Shop', text: 'Goods from Wilmington\'s coast.', url: '/shop' }), exp: expCard('Gift card', 'Choose an amount. It arrives by email.', '/shop#gift-card'), shop: 'sloop' };
    if (intent === 'tonight') return { lead: 'Tonight\'s dated listings are in the events guide. Times can change, so confirm with the organizer.', spot: placeCard({ title: 'Tonight in Wilmington', text: 'Evening listings from the events guide.', url: '/events' }), exp: expCard('This weekend', 'Friday through Sunday on the weekend page.', '/events/this-weekend'), shop: 'azalea' };
    if (intent === 'tour') return { lead: 'Bookable tours and listed experiences are on the things to do page, with walking tours downtown and on Carolina Beach.', spot: placeCard({ title: 'Things to do', text: 'Tours, rentals and time outdoors.', url: '/things-to-do' }), exp: expCard('Walking tours', 'Historic district and Pleasure Island walks.', '/things-to-do/walking-tours'), shop: 'azalea' };
    if (intent === 'masonboro') return { lead: 'Masonboro Island is a boat-in barrier island. Pack out what you pack in, and read the visitor guide before you go.', spot: placeCard(P.masonboro), exp: expCard('Masonboro visitor guide', 'Access, packing out, and what the island is.', '/guides/masonboro-island-visitor-guide'), shop: 'turtle' };
    if (intent === 'kure') return { lead: 'Kure Beach is the south end of Pleasure Island, just past Carolina Beach.', spot: placeCard(P.kure), exp: expCard('Kure Beach guide', 'The pier, the strand and the marsh.', '/kure-beach'), shop: 'crab' };
    if (intent === 'carolina') return { lead: 'Carolina Beach has the boardwalk and the lake, about half an hour south of downtown.', spot: placeCard(P.carolina), exp: expCard('Boardwalk guide', 'Fireworks, parking, dogs and access, as published on the guide.', '/carolina-beach-boardwalk'), shop: 'guard' };
    if (intent === 'downtown') return { lead: 'Downtown Wilmington is the riverfront and the historic district, a short drive from Wrightsville Beach.', spot: placeCard(P.downtown), exp: expCard('Walking tours', 'History walks you can book on ShoreList.', '/things-to-do/walking-tours'), shop: 'oak' };
    if (intent === 'beach') return { lead: 'Wrightsville Beach is the closest ocean beach. Carolina Beach and Kure Beach are south, on Pleasure Island. Check the live report before you pick one.', spot: placeCard(P.wrightsville), exp: expCard('Live beach report', 'Air, water, surf and tide. The flag line is an estimate, not a lifeguard flag.', '/wilmington-weather'), shop: 'sloop' };
    return { lead: 'ShoreList covers Wilmington and the beaches: live conditions, tours, tonight\'s events and the shop.', spot: placeCard({ title: 'Wilmington and the beaches', text: 'The local guide for downtown, Wrightsville, Carolina and Kure.', url: '/guide' }), exp: expCard('Plan your visit', 'Tours, events, weather and where to stay.', '/planner'), shop: 'sloop' };
  }

  function answer(q, ctx) {
    ctx = ctx || {};
    var intent = intentOf(q);
    var liveObj = ctx.live || ctx.telemetry;
    var measured = formatLive(liveObj);
    var p = intent === 'history' ? historyAnswer(q) : intent === 'day' ? dayAnswer() : pack(intent);
    if (intent === 'conditions') {
      p = {
        lead: measured || 'The live air, water, surf and tide show on the beach report when the feed answers. This guide will not invent those numbers.',
        spot: placeCard({ title: 'Live beach report', text: 'Air, water, surf and the next tide. The flag line is an estimate, not a lifeguard flag.', url: '/wilmington-weather' }),
        exp: expCard('Wrightsville Beach', 'The closest ocean beach. Obey the flags posted on the sand.', '/wrightsville-beach'),
        shop: 'sloop'
      };
    }
    var shop = productCard(p.shop, ctx.catalog);
    var cards = p.cards ? p.cards.map(function (c) { return c || shop; }) : [p.spot, p.exp, shop];
    if (intent === 'day' && cards.length === 4) cards[3] = shop;
    var live = intent === 'conditions' ? '' : liveLine(ctx.telemetry);
    var lead = clean(p.lead);
    var reply = live ? (lead + ' ' + live) : lead;
    if (ctx.voiceMode) reply = twoSentences(live ? (lead + ' ' + live) : lead);
    else reply = clean(reply);
    return {
      reply: reply,
      speak: twoSentences(reply),
      cards: cards,
      intent: intent,
      note: 'Answers use ShoreList pages and the live beach report.',
      source: 'listings'
    };
  }

  function allowUrls(catalog) {
    var urls = {};
    function add(u) { if (u) urls[u.split('#')[0]] = 1; urls[u] = 1; }
    ['/downtown', '/wrightsville-beach', '/carolina-beach', '/kure-beach', '/masonboro-island', '/beaches', '/guide', '/guide/kids-families', '/planner', '/events', '/events/this-weekend', '/shop', '/shop#gift-card', '/wilmington-weather', '/wilmington-nc-parking', '/wilmington-nc-faq', '/shore-picks', '/things-to-do', '/things-to-do/surf-lessons', '/things-to-do/walking-tours', '/things-to-do/ghost-tours', '/things-to-do/fishing-charters', '/things-to-do/kayak-tours', '/things-to-do/river-cruises', '/things-to-do/museums', '/things-to-do/nature-walks', '/guides/wilmington-riverwalk', '/carolina-beach-boardwalk', '/guides/crabbing-kure-beach-carolina-beach-nc', '/guides/masonboro-island-visitor-guide', '/pleasure-island', '/guides/airlie-gardens-airlie-oak-wilmington-nc', '/cams', '/things-to-do/film-tours', '/things-to-do/wildlife-tours', '/events/rooted-in-memory-the-gullah-geechee-visi-2026-06-19'].forEach(add);
    Object.keys(PRODUCTS).forEach(function (k) { add('/shop/products/' + PRODUCTS[k].id); });
    var items = catalog && (catalog.items || catalog);
    if (items) for (var i = 0; i < items.length; i++) if (items[i] && items[i].id) add('/shop/products/' + items[i].id);
    return urls;
  }

  return { PRODUCTS: PRODUCTS, SPOTS: SPOTS, thumb: thumb, money: money, clean: clean, stripSpeak: stripSpeak, twoSentences: twoSentences, formatLive: formatLive, intentOf: intentOf, answer: answer, allowUrls: allowUrls, productCard: productCard };
});
