/* Plan your coast: area and trip picker, host questions, and a live coast strip.
   Cards link only to existing ShoreList pages and feed rows. No invented places or prices. */
(function () {
  'use strict';
  var d = document, w = window;
  var AREAS = [
    { id: 'all', label: 'All' },
    { id: 'downtown', label: 'Downtown Wilmington' },
    { id: 'wrightsville', label: 'Wrightsville Beach' },
    { id: 'carolina', label: 'Carolina Beach' },
    { id: 'kure', label: 'Kure Beach' }
  ];
  var TRIPS = [
    { id: 'vacation', label: 'On vacation' },
    { id: 'work', label: 'Here for work' },
    { id: 'family', label: 'Visiting family' },
    { id: 'local', label: 'Local' },
    { id: 'kids', label: 'With kids' },
    { id: 'date', label: 'Date night' }
  ];
  var WX = {
    downtown: { n: 'Downtown Wilmington', lat: 34.2257, lon: -77.9447 },
    wrightsville: { n: 'Wrightsville Beach', lat: 34.2097, lon: -77.7964, sea: [34.19, -77.77] },
    carolina: { n: 'Carolina Beach', lat: 34.0345, lon: -77.8976, sea: [34.02, -77.87] },
    kure: { n: 'Kure Beach', lat: 33.994, lon: -77.9068, sea: [33.97, -77.89] }
  };
  var CARDS = [
    { kind: 'Guide', title: 'Downtown Wilmington', href: '/downtown', blurb: 'Riverwalk, historic streets and the compact downtown core.', areas: ['downtown', 'all'], trips: ['vacation', 'work', 'family', 'local', 'date'] },
    { kind: 'Guide', title: 'Wilmington Riverwalk', href: '/guides/wilmington-riverwalk', blurb: 'The free downtown riverfront walk.', areas: ['downtown', 'all'], trips: ['vacation', 'work', 'family', 'local', 'kids', 'date'] },
    { kind: 'Tour', title: 'History and architecture walk', href: '/tours/history-architecture-walking-tour', blurb: 'Bookable downtown walking tour. Price is on the tour page.', areas: ['downtown', 'all'], trips: ['vacation', 'family', 'local', 'date'] },
    { kind: 'Food', title: 'Shore Picks', href: '/shore-picks', blurb: 'Editorial restaurant, coffee and bar picks. Not paid placements.', areas: ['downtown', 'wrightsville', 'carolina', 'kure', 'all'], trips: ['vacation', 'work', 'family', 'local', 'date'] },
    { kind: 'Food', title: 'Breakfast and coffee', href: '/shore-picks-2026/breakfast-coffee-wilmington', blurb: 'Shore Picks 2026 breakfast and coffee list for Wilmington.', areas: ['downtown', 'all'], trips: ['work', 'vacation', 'local', 'family'] },
    { kind: 'Guide', title: 'Wrightsville Beach', href: '/wrightsville-beach', blurb: 'Closest beach to downtown, about 20 minutes east.', areas: ['wrightsville', 'all'], trips: ['vacation', 'family', 'local', 'kids'] },
    { kind: 'Water', title: 'Live surf check', href: '/surf', blurb: 'Wrightsville, Carolina and Kure surf estimates.', areas: ['wrightsville', 'carolina', 'kure', 'all'], trips: ['vacation', 'local', 'kids'] },
    { kind: 'Water', title: 'Surf lessons', href: '/things-to-do/surf-lessons', blurb: 'Lesson listings for the Wilmington beaches.', areas: ['wrightsville', 'carolina', 'all'], trips: ['vacation', 'kids', 'family'] },
    { kind: 'Water', title: 'Paddleboard', href: '/things-to-do/paddleboard', blurb: 'Paddle listings. Banks Channel is the calmer Wrightsville water.', areas: ['wrightsville', 'all'], trips: ['vacation', 'family', 'local'] },
    { kind: 'Guide', title: 'Wrightsville Beach fishing pier', href: '/wrightsville-beach-pier', blurb: 'Pier address, parking notes and the pier live cam link.', areas: ['wrightsville', 'all'], trips: ['vacation', 'family', 'kids', 'local'] },
    { kind: 'Food', title: 'Wrightsville Beach restaurants', href: '/shore-picks-2026/wrightsville-beach-restaurants', blurb: 'Shore Picks 2026 island restaurant list.', areas: ['wrightsville', 'all'], trips: ['vacation', 'family', 'date', 'local'] },
    { kind: 'Shop', title: 'Wrightsville Beach shop', href: '/shop/wrightsville-beach', blurb: 'Wrightsville pieces from the ShoreList shop.', areas: ['wrightsville', 'all'], trips: ['vacation', 'family', 'local'] },
    { kind: 'Guide', title: 'Carolina Beach', href: '/carolina-beach', blurb: 'About 30 minutes south of downtown.', areas: ['carolina', 'all'], trips: ['vacation', 'family', 'kids', 'local'] },
    { kind: 'Guide', title: 'Carolina Beach Boardwalk', href: '/carolina-beach-boardwalk', blurb: 'Boardwalk notes from the Carolina Beach guides.', areas: ['carolina', 'all'], trips: ['vacation', 'kids', 'family', 'date'] },
    { kind: 'Tour', title: 'Carolina Beach mural tour', href: '/tours/carolina-beach-mural-tour', blurb: 'Bookable Carolina Beach history and mural tour.', areas: ['carolina', 'all'], trips: ['vacation', 'family', 'local'] },
    { kind: 'Guide', title: 'Kure Beach', href: '/kure-beach', blurb: 'The quieter town just past Carolina Beach, with Fort Fisher nearby.', areas: ['kure', 'all'], trips: ['vacation', 'family', 'kids', 'local'] },
    { kind: 'Guide', title: 'Kure Beach sea turtle nesting', href: '/guides/kure-beach-sea-turtle-nesting', blurb: 'Nesting rules. Leave marked nests alone.', areas: ['kure', 'all'], trips: ['vacation', 'family', 'kids', 'local'] },
    { kind: 'Shop', title: 'Kure Beach shop', href: '/shop/kure-beach', blurb: 'Kure Beach pieces from the ShoreList shop.', areas: ['kure', 'all'], trips: ['vacation', 'family', 'local'] },
    { kind: 'Family', title: 'Family activities', href: '/shore-picks-2026/family-activities-wilmington', blurb: 'Shore Picks 2026 family list with checked details.', areas: ['downtown', 'all'], trips: ['kids', 'family', 'vacation'] },
    { kind: 'Family', title: 'Kids and families guide', href: '/guide/kids-families', blurb: 'ShoreList notes for visiting with children.', areas: ['downtown', 'wrightsville', 'carolina', 'kure', 'all'], trips: ['kids', 'family'] },
    { kind: 'Night', title: 'Ghost tours', href: '/things-to-do/ghost-tours', blurb: 'Downtown evening walk listings. Confirm whether a date is bookable.', areas: ['downtown', 'all'], trips: ['date', 'vacation', 'local'] },
    { kind: 'Work', title: 'Wilmington parking', href: '/wilmington-nc-parking', blurb: 'Downtown decks and the beach paid parking seasons.', areas: ['downtown', 'wrightsville', 'carolina', 'kure', 'all'], trips: ['work', 'vacation', 'family'] },
    { kind: 'Work', title: 'Visitor questions', href: '/wilmington-nc-faq', blurb: 'Short answers for a first visit or a work trip.', areas: ['all', 'downtown'], trips: ['work', 'vacation', 'family'] },
    { kind: 'Guide', title: 'Pleasure Island', href: '/pleasure-island', blurb: 'Carolina Beach, Kure Beach and Fort Fisher in one guide.', areas: ['carolina', 'kure', 'all'], trips: ['vacation', 'family', 'local'] },
    { kind: 'Guide', title: 'Masonboro Island', href: '/masonboro-island', blurb: 'Boat-only reserve. No road or bridge.', areas: ['wrightsville', 'carolina', 'all'], trips: ['vacation', 'local'] },
    { kind: 'Shop', title: 'Wilmington shop', href: '/shop/wilmington', blurb: 'Wilmington pieces, including the Airlie Oak print.', areas: ['downtown', 'all'], trips: ['vacation', 'family', 'local', 'work'] }
  ];
  var ASKS = {
    'downtown|work': ['Best lunch near the Riverwalk?', 'Something to do after 6pm?', 'Where should I park downtown?'],
    'downtown|date': ['Where should we walk after dinner downtown?', 'Is there a ghost walk tonight?', 'What is on at Thalian Hall?'],
    'downtown|kids': ['Indoor stop if the weather turns?', 'Is the Riverwalk easy with kids?', 'What family events are on this week?'],
    'downtown|vacation': ['What should we do first downtown?', 'How far is Wrightsville Beach from downtown?', 'Where is the Riverwalk guide?'],
    'downtown|family': ['Easy downtown walk with family?', 'What is open near the Riverwalk?', 'Any family events this week?'],
    'downtown|local': ['What is on downtown this week?', 'Any new Shore Picks?', 'Which walking tour can I book now?'],
    'wrightsville|vacation': ['Where to surf or paddleboard?', 'Is Banks Channel calmer than the ocean side?', 'What is the tide doing at Wrightsville?'],
    'wrightsville|kids': ['Calm water for kids at Wrightsville?', 'Can we walk the pier?', 'What should we skip while The Loop is closed?'],
    'wrightsville|family': ['Best first stop at Wrightsville Beach?', 'Where can we eat on the island?', 'Is the Loop open?'],
    'wrightsville|work': ['How long from downtown to Wrightsville?', 'Where do I park at the beach?', 'Quick beach walk after meetings?'],
    'wrightsville|date': ['Sunset spot at Wrightsville?', 'Dinner on the island?', 'Is the pier a good evening walk?'],
    'wrightsville|local': ['Surf check for Wrightsville?', 'Tide at the Wrightsville station?', 'Any island events this week?'],
    'carolina|kids': ['Rainy day with kids?', 'Is the boardwalk a good family stop?', 'What beach rules should we know?'],
    'carolina|vacation': ['Boardwalk or beach first?', 'How far is Carolina Beach from downtown?', 'Can we book the mural tour?'],
    'carolina|family': ['Easy Carolina Beach plan with family?', 'Boardwalk notes?', 'Kure Beach after Carolina?'],
    'carolina|work': ['Drive time from downtown to Carolina Beach?', 'Parking notes for Carolina Beach?', 'Quick boardwalk walk after work?'],
    'carolina|date': ['Evening on the Carolina Beach Boardwalk?', 'Quiet dinner nearby?', 'Walk the boardwalk after sunset?'],
    'carolina|local': ['Carolina Beach events this week?', 'Surf check for Carolina Beach?', 'Boardwalk guide?'],
    'kure|vacation': ['What is Kure Beach known for?', 'Fort Fisher after the beach?', 'Sea turtle nesting rules?'],
    'kure|kids': ['Quiet beach day at Kure?', 'Turtle nest rules for kids?', 'Fort Fisher with children?'],
    'kure|family': ['Kure Beach with family?', 'Is Kure quieter than Carolina Beach?', 'Where is the turtle guide?'],
    'kure|work': ['Drive time to Kure Beach?', 'Quiet place to reset after meetings?', 'Kure or Carolina after work?'],
    'kure|date': ['Quiet evening at Kure Beach?', 'Walk toward Fort Fisher?', 'Sunset on the quieter beach?'],
    'kure|local': ['Kure Beach events?', 'Surf check for Kure?', 'Any nesting notes this season?'],
    'all|vacation': ['Wrightsville, Carolina or Kure first?', 'What is on this week?', 'Where should we start downtown?'],
    'all|work': ['Best lunch downtown between meetings?', 'Something after 6pm?', 'Parking downtown?'],
    'all|family': ['Plan for visiting family?', 'Kid-friendly stop if it rains?', 'Beach or downtown today?'],
    'all|local': ['What is on around Wilmington this week?', 'Tonight on the coast?', 'Any bookable tours today?'],
    'all|kids': ['Rainy day with kids?', 'Easy beach for a first visit?', 'Family events this week?'],
    'all|date': ['Date night downtown or at the beach?', 'Riverwalk after dinner?', 'Ghost walk or boardwalk?']
  };

  var area = 'all', trip = 'vacation';
  var events = [], tours = [];

  function $(id) { return d.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function today() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date()); }
  function addDays(ymd, n) { var dt = new Date(ymd + 'T12:00:00'); dt.setDate(dt.getDate() + n); return dt.toISOString().slice(0, 10); }
  function labelWx(c) {
    if (c === 0) return 'Clear'; if (c <= 2) return 'Partly cloudy'; if (c === 3) return 'Overcast'; if (c <= 48) return 'Fog';
    if (c <= 67) return 'Rain'; if (c <= 77) return 'Snow'; if (c <= 82) return 'Showers'; return 'Storms';
  }
  function toast(msg) {
    var t = $('lvToast'); if (!t) return;
    t.hidden = false; t.textContent = msg;
    clearTimeout(toast.tid); toast.tid = setTimeout(function () { t.hidden = true; }, 1800);
  }
  function copy(text) {
    function done() { toast('Copied question for X chat'); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done).catch(fallback);
    else fallback();
    function fallback() {
      var i = d.createElement('textarea'); i.value = text; d.body.appendChild(i); i.select();
      try { d.execCommand('copy'); done(); } catch (e) { toast('Copy failed. Select the question and copy it.'); }
      i.remove();
    }
  }
  function readUrl() {
    var q = new URLSearchParams(location.search);
    var a = q.get('area'), t = q.get('trip');
    if (AREAS.some(function (x) { return x.id === a; })) area = a;
    if (TRIPS.some(function (x) { return x.id === t; })) trip = t;
  }
  function writeUrl() {
    var q = new URLSearchParams(location.search);
    q.set('area', area); q.set('trip', trip);
    history.replaceState(null, '', location.pathname + '?' + q.toString() + location.hash);
    var note = $('lvShareNote');
    if (note) note.textContent = 'Share this plan: ' + location.pathname + '?' + q.toString();
  }
  function paintChips(box, items, current, attr) {
    box.innerHTML = '';
    items.forEach(function (item) {
      var b = d.createElement('button');
      b.type = 'button';
      b.textContent = item.label;
      b.setAttribute(attr, item.id);
      b.setAttribute('aria-pressed', item.id === current ? 'true' : 'false');
      box.appendChild(b);
    });
  }
  function areaOfEvent(ev) {
    var a = String(ev.area || '');
    if (/Wrightsville/i.test(a)) return 'wrightsville';
    if (/Carolina/i.test(a)) return 'carolina';
    if (/Kure/i.test(a)) return 'kure';
    return 'downtown';
  }
  function liveEvent(ev) {
    var blob = [ev.title, ev.status, ev.note, ev.sched].join(' ');
    return !/cancel+ed|postponed/i.test(blob);
  }
  function score(card) {
    var s = 0;
    if (card.areas.indexOf(area) > -1) s += 4;
    else if (card.areas.indexOf('all') > -1) s += 1;
    if (card.trips.indexOf(trip) > -1) s += 3;
    if (area !== 'all' && card.areas.indexOf(area) > -1 && card.trips.indexOf(trip) > -1) s += 2;
    if (card.soon) s += 2;
    return s;
  }
  function eventCards() {
    var start = today(), end = addDays(start, 7);
    return events.filter(function (ev) {
      if (!liveEvent(ev)) return false;
      var last = ev.end || ev.start;
      return last >= start && ev.start <= end;
    }).map(function (ev) {
      var a = areaOfEvent(ev);
      return {
        kind: 'Event',
        title: ev.title,
        href: ev.id ? '/events/' + String(ev.id).toLowerCase() : '/events',
        blurb: (ev.venue || '') + (ev.start && ev.end && ev.end !== ev.start ? ' · through ' + ev.end : (ev.start ? ' · ' + ev.start : '')) + (ev.time ? ', ' + ev.time : ''),
        areas: [a, 'all'],
        trips: ['vacation', 'work', 'family', 'local', 'kids', 'date'],
        soon: ev.start >= today()
      };
    });
  }
  function tourCards() {
    return tours.map(function (t) {
      var carolina = /Carolina Beach/i.test(t.business || '');
      return {
        kind: 'Tour',
        title: t.business,
        href: carolina ? '/things-to-do/walking-tours' : '/things-to-do/walking-tours',
        blurb: (t.price || '') + (t.priceLabel ? ' ' + t.priceLabel : '') + '. Bookable on ShoreList.',
        areas: carolina ? ['carolina', 'all'] : ['downtown', 'all'],
        trips: ['vacation', 'family', 'local', 'date', 'work']
      };
    });
  }
  function renderPlan() {
    paintChips($('lvAreas'), AREAS, area, 'data-area');
    paintChips($('lvTrips'), TRIPS, trip, 'data-trip');
    var cards = CARDS.concat(eventCards()).concat(tourCards())
      .map(function (c) { return { c: c, s: score(c) }; })
      .filter(function (x) { return x.s > 0; })
      .sort(function (a, b) { return b.s - a.s; })
      .slice(0, 9)
      .map(function (x) { return x.c; });
    $('lvPlanCards').innerHTML = cards.map(function (c) {
      return '<a class="lv-card" href="' + esc(c.href) + '"><small>' + esc(c.kind) + '</small><b>' + esc(c.title) + '</b><span>' + esc(c.blurb) + '</span></a>';
    }).join('');
    var key = area + '|' + trip;
    var asks = ASKS[key] || ASKS['all|' + trip] || ASKS['all|vacation'];
    $('lvAskChips').innerHTML = '';
    asks.forEach(function (q) {
      var b = d.createElement('button');
      b.type = 'button';
      b.textContent = q;
      b.addEventListener('click', function () { copy(q); });
      $('lvAskChips').appendChild(b);
    });
    writeUrl();
  }
  function tonightEvent(areaId) {
    var day = today();
    var list = events.filter(function (ev) {
      if (!liveEvent(ev)) return false;
      if (areaOfEvent(ev) !== areaId) return false;
      return ev.start === day || (ev.start <= day && (ev.end || ev.start) >= day && ev.start === day);
    }).sort(function (a, b) { return String(a.time || '').localeCompare(String(b.time || '')); });
    var exact = events.filter(function (ev) { return liveEvent(ev) && areaOfEvent(ev) === areaId && ev.start === day; });
    return exact[0] || null;
  }
  function renderNow(state) {
    var ids = ['downtown', 'wrightsville', 'carolina', 'kure'];
    $('lvNow').innerHTML = ids.map(function (id) {
      var s = state[id] || {};
      var ev = tonightEvent(id);
      var evHtml = ev
        ? '<a href="/events/' + esc(String(ev.id).toLowerCase()) + '">' + esc(ev.title) + '</a>'
        : '<a href="/events">No dated listing tonight</a>';
      return '<article><h3>' + esc(WX[id].n) + '</h3>'
        + '<p>' + esc(s.wx || 'Weather reading unavailable') + '</p>'
        + '<p>' + esc(s.tide || 'Tide reading unavailable') + '</p>'
        + '<p>' + esc(s.surf || (id === 'downtown' ? 'Surf readings are on the beach cards' : 'Surf reading unavailable')) + '</p>'
        + '<p>' + evHtml + '</p></article>';
    }).join('');
  }
  function loadNow() {
    var state = {};
    var ids = ['downtown', 'wrightsville', 'carolina', 'kure'];
    var tideP = fetch('https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?application=shorelist&station=8658163&product=predictions&datum=MLLW&interval=hilo&date=today&time_zone=lst_ldt&units=english&format=json')
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
    function nyNowStamp() {
      var p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date()), o = {};
      p.forEach(function (x) { o[x.type] = x.value; });
      return o.year + '-' + o.month + '-' + o.day + ' ' + o.hour + ':' + o.minute;
    }
    Promise.all(ids.map(function (id) {
      var p = WX[id];
      var wx = fetch('https://api.open-meteo.com/v1/forecast?latitude=' + p.lat + '&longitude=' + p.lon + '&current=temperature_2m,weather_code,wind_speed_10m&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=America%2FNew_York')
        .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
      var surf = p.sea
        ? fetch('https://marine-api.open-meteo.com/v1/marine?latitude=' + p.sea[0] + '&longitude=' + p.sea[1] + '&current=wave_height,wave_period&timezone=America%2FNew_York')
          .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
        : Promise.resolve(null);
      return Promise.all([wx, surf]).then(function (pair) {
        var c = pair[0] && pair[0].current;
        var m = pair[1] && pair[1].current;
        state[id] = {
          wx: c ? Math.round(c.temperature_2m) + 'F ' + labelWx(c.weather_code) + ', wind ' + Math.round(c.wind_speed_10m) + ' mph' : '',
          surf: m && m.wave_height != null ? (m.wave_height * 3.28084).toFixed(1) + ' ft surf estimate' : ''
        };
      });
    })).then(function () { return tideP; }).then(function (tide) {
      var next = null, list = (tide && tide.predictions) || [], stamp = nyNowStamp();
      for (var i = 0; i < list.length; i++) {
        if (String(list[i].t) >= stamp) { next = list[i]; break; }
      }
      if (!next && list.length) next = list[list.length - 1];
      var tideTxt = '';
      if (next) {
        var hh = String(next.t).slice(11, 16).split(':');
        var hr = +hh[0];
        tideTxt = (next.type === 'H' ? 'High ' : 'Low ') + (hr % 12 || 12) + ':' + hh[1] + (hr < 12 ? ' AM' : ' PM') + ', Wrightsville station';
      }
      ids.forEach(function (id) {
        state[id] = state[id] || {};
        state[id].tide = tideTxt;
        if (id === 'downtown' && !state[id].surf) state[id].surf = 'Surf readings are on the beach cards';
      });
      renderNow(state);
    }).catch(function () { renderNow(state); });
  }
  function bind() {
    $('lvAreas').addEventListener('click', function (e) {
      var b = e.target.closest('[data-area]'); if (!b) return;
      area = b.getAttribute('data-area'); renderPlan();
    });
    $('lvTrips').addEventListener('click', function (e) {
      var b = e.target.closest('[data-trip]'); if (!b) return;
      trip = b.getAttribute('data-trip'); renderPlan();
    });
  }
  function boot() {
    if (!$('lvPlanCards')) return;
    readUrl();
    bind();
    renderPlan();
    Promise.all([
      fetch('/events-data.json').then(function (r) { return r.json(); }).catch(function () { return { events: [] }; }),
      fetch('/operators-public.json').then(function (r) { return r.json(); }).catch(function () { return {}; })
    ]).then(function (pair) {
      events = (pair[0] && pair[0].events) || [];
      var cats = (pair[1] && pair[1].categories) || {};
      tours = [];
      Object.keys(cats).forEach(function (k) {
        (cats[k] || []).forEach(function (t) { if (t.live) tours.push(t); });
      });
      renderPlan();
      loadNow();
    });
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
