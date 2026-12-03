/* ShoreList day builder. Rules-based, no AI and no paid service.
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
  /* Every fact below is copied from a ShoreList page (linked). cost 'free' only where that page says so.
     w = windows the stop suits, in: indoors, car: needs a car from downtown, k: likes it matches. */
  var PLACES = [
    { id: 'riverwalk', a: 'downtown', w: 'am pm sun', cost: 'free', src: 'Riverwalk length: Wilmington and Beaches visitors bureau', k: 'history relaxed food water', n: 'Walk the Riverwalk', d: 'Nearly two miles along the Cape Fear River, from Nun Street to the Isabella Holmes Bridge.', l: ['/downtown', 'Downtown guide'] },
    { id: 'rail', a: 'downtown', w: 'am pm', h: [[780, 1020], [600, 1020], [600, 1020], [600, 1020], [600, 1020], [600, 1020], [600, 1020]], hw: [null, [600, 960], [600, 960], [600, 960], [600, 960], [600, 960], [600, 960]], inn: 1, kid: 1, k: 'history', n: 'Wilmington Railroad Museum', d: 'Climb aboard a real 1911 steam locomotive and watch more than 20 model trains run on a 1,600 square foot layout. Indoors in any weather.', l: ['/wilmington-railroad-museum', 'Railroad Museum guide'] },
    { id: 'battleship', a: 'downtown', car: 1, w: 'am pm', h: 'ask', kid: 1, k: 'history', n: 'Battleship North Carolina', d: 'The World War II battleship is moored at 1 Battleship Road, across the river from downtown, and is open for self-guided tours. Check hours and tickets on its own site.', l: ['/things-to-do/museums', 'Museums guide'] },
    { id: 'cam', a: 'city', car: 1, w: 'am pm', h: 'ask', inn: 1, k: 'relaxed', n: 'Cameron Art Museum', d: 'An art museum at 3201 South 17th Street.', dr: ' A calm indoor choice on a wet day.', l: ['/things-to-do/museums', 'Museums guide'] },
    { id: 'wb', a: 'wrightsville', w: 'am pm', beach: 1, ph: 'wb-golden', kid: 1, k: 'beach water active', n: 'Beach time at Wrightsville Beach', d: 'About 20 minutes from downtown. Check surf, tides and the flag on the live conditions page before you go.', l: ['/wrightsville-beach', 'Wrightsville Beach guide'], l2: ['/wilmington-weather', 'Live conditions'] },
    { id: 'cb', a: 'carolina', w: 'am pm', beach: 1, ph: 'cb-dunes', cost: 'free', src: 'Carolina Beach access: Wilmington and Beaches visitors bureau', kid: 1, k: 'beach water', n: 'Beach time at Carolina Beach', d: 'Beach access has no charge here; parking is separate. Check the flag and surf before you go.', l: ['/carolina-beach', 'Carolina Beach guide'], l2: ['/wilmington-weather', 'Live conditions'] },
    { id: 'boardwalk', a: 'carolina', w: 'pm sun', kid: 1, k: 'food relaxed', n: 'Carolina Beach Boardwalk', d: 'Walk the historic wooden boardwalk and the Boardwalk Business District behind the beach.', l: ['/carolina-beach-boardwalk', 'Boardwalk guide'] },
    { id: 'flytrap', a: 'carolina', w: 'am', kid: 1, k: 'nature active', n: 'Look for wild Venus flytraps', d: 'Venus flytraps grow wild only in a small part of the coastal Carolinas, and the trails at Carolina Beach State Park run through it.', l: ['/things-to-do/nature-walks', 'Nature walks'] },
    { id: 'fisher', a: 'kure', w: 'am pm', h: [null, null, [540, 1020], [540, 1020], [540, 1020], [540, 1020], [540, 1020]], ph: 'ff-oaks', cost: 'free', kid: 1, k: 'history nature', n: 'Fort Fisher State Historic Site', d: 'The Civil War earthwork fort just south of Kure Beach. General admission is free, guided tours cost extra, and it is open Tuesday to Saturday, 9 AM to 5 PM.', l: ['/kure-beach', 'Kure Beach guide'] },
    { id: 'kpier', a: 'kure', w: 'pm sun', ph: 'kure-dawn2', cost: 'free', kid: 1, k: 'water relaxed', n: 'Kure Beach Pier and Ocean Front Park', d: 'Billed by the town as the oldest fishing pier on the East Coast. The pier is free to walk on and sits next to Ocean Front Park at 105 Atlantic Avenue.', l: ['/kure-beach', 'Kure Beach guide'] }
  ];
  /* h: opening hours by weekday (Sunday first) in minutes, copied from the linked ShoreList page
     (Railroad Museum: summer Mo-Sa 10-5, Su 1-5, hw = winter Mo-Sa 10-4, closed Su; Fort Fisher: Tu-Sa 9-5, closed Su and Mo). 'ask': our pages
     give no hours, so the stop is only offered from 10:30 AM to 3:30 PM and says to check hours.
     beach: not offered before noon from November to March. ph: credited photo (see PHOTO). */
  var PHOTO = {
    'wb-golden': ['NCSU16', 'CC BY-SA 3.0', 'https://commons.wikimedia.org/wiki/File:Wrightsville_Beach_2.JPG'],
    'cb-dunes': ['Mx. Granger', 'CC0 1.0', 'https://commons.wikimedia.org/wiki/File:Carolina_Beach_1.jpg'],
    'ff-oaks': ['Staniulis', 'CC0 1.0', 'https://commons.wikimedia.org/wiki/File:Fort_Fisher_State_Historic_Site_(13_April_2025).jpg'],
    'kure-dawn2': ['Staniulis', 'CC0 1.0', 'https://commons.wikimedia.org/wiki/File:Kure_Beach_(13_April_2025).jpg']
  };
  function photoSrc(k) { return 'https://cdn.shopify.com/s/files/1/0686/5213/8580/files/shorelist-hero-' + k + '_480x360_crop_center.jpg'; }
  /* Events a rain plan leaves out: outdoor categories, and titles or venues that say outdoors. */
  var WET = /lantern|floating|garden|park\b|riverwalk|cruise|boat|river\b|water|beach|airlie|marathon|\brun\b|race|5k|parade|market|outdoor|pier|boardwalk|trail|festival of lights|lights at/i;
  function nowNY() {
    try { var p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()), h = 0, m = 0;
      p.forEach(function (x) { if (x.type === 'hour') h = +x.value; if (x.type === 'minute') m = +x.value; }); return h * 60 + m; } catch (e) { var t = new Date(); return t.getHours() * 60 + t.getMinutes(); }
  }
  var LIKE = { 'time on the water': 'water', 'beach time': 'beach', 'history and ghost stories': 'history', 'film and TV locations': 'film', 'nature and wildlife': 'nature', 'good food and drink': 'food', 'active, high-energy things': 'active', 'a relaxed, easygoing pace': 'relaxed' };
  var EVK = { History: 'history', Outdoors: 'nature active', Markets: 'food', Music: 'relaxed food', Sports: 'active' };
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
  function cents(t) { return t.priceCents != null ? t.priceCents : Math.round(parseFloat(String(t.price || '').replace(/[^0-9.]/g, '')) * 100) || 0; }

  function build(o) {
    o = o || {};
    var iso = pickDate(o.day, o.date);
    if (!iso) return Promise.reject(new Error('no-date'));
    var kids = o.who === 'a family with kids', walking = o.move === 'walking', budget = o.budget || 'any';
    var rain = o.mode === 'rain' || (iso === todayISO() && o.wxCode != null && o.wxCode >= 51);
    var part = o.mode === 'tonight' ? 'the afternoon and evening' : o.part || 'a full day';
    var win = part === 'the morning only' ? [540, 750] : part === 'the afternoon and evening' ? [780, 1290] : [540, 1290];
    var today = iso === todayISO(), late = false;
    if (today) { var nw = Math.ceil((nowNY() + 30) / 15) * 15; if (nw > win[0]) win = [nw, win[1]]; if (win[0] > win[1] - 60) late = true; }
    var month = +iso.slice(5, 7) - 1, cold = month >= 10 || month <= 2, wd = dow(iso), hot = summer(iso);
    var likes = (o.like || []).map(function (x) { return LIKE[x]; }).filter(Boolean);
    var area = AREA[o.area] ? o.area : walking || rain ? 'downtown' : likes.indexOf('beach') > -1 && cold ? 'carolina' : likes.indexOf('water') > -1 && cold ? 'downtown' : likes.indexOf('beach') > -1 || likes.indexOf('water') > -1 ? 'wrightsville' : likes.indexOf('nature') > -1 ? 'carolina' : 'downtown';
    /* Winter beach plans stay south all day: the beach itself waits for the afternoon, and the
       flytrap trail and Fort Fisher fill the morning. Kure Beach counts as next door to Carolina Beach. */
    var later = walking || AREA[o.area] || rain || area === 'carolina' && likes.indexOf('beach') > -1 ? area : area === 'downtown' ? 'wrightsville' : 'downtown';
    var south = area === 'carolina' && later === 'carolina';
    var areas = walking ? [area] : south ? ['carolina', 'kure'] : [area, 'city', later];
    var sun = sunset(iso), items = [], untimed = [];
    var maxCents = budget === 'free' ? 0 : budget === 'under25' ? 2500 : budget === 'under75' ? 7500 : 1e9;

    if (late) return Promise.resolve({ date: iso, rain: rain, count: 0, late: true, title: label(iso) + ' in Wilmington', narrative: 'The rest of today is too short to plan well. Pick tomorrow or a date and the planner will build the whole day.', items: [], sunset: sun, win: win });
    return Promise.all([getJSON('/operators-public.json').catch(function () { return {}; }), getJSON('/events-data.json').catch(function () { return {}; })]).then(function (res) {
      var cats = (res[0] && res[0].categories) || {};
      Object.keys(cats).forEach(function (slug) {
        (Array.isArray(cats[slug]) ? cats[slug] : (cats[slug] && cats[slug].tours) || []).forEach(function (t) {
          if (!t.live || !t.schedule || rain) return; /* every live tour is an outdoor walk */
          var ta = TOUR_AREA[String(t.id).split('-')[0]] || 'downtown', tags = (t.tags || []).join(' ');
          if (areas.indexOf(ta) < 0 || (kids && /21\+/.test(tags)) || cents(t) > maxCents) return;
          slotsFor(t.schedule, iso).forEach(function (s) {
            var m = toMin(s); if (m == null || m < win[0] || m > win[1]) return;
            items.push({ m: m, fixed: 1, k: 'history' + (/21\+/.test(tags) ? ' food' : ''), time: s, name: t.business || t.name || 'Walking tour', tour: 1,
              description: (t.desc || '').split('. ').slice(0, 2).join('. ').replace(/\.?$/, '.') + (/every other/i.test(tags) ? ' This one runs every other Friday, so check that your date is on the booking page.' : ''),
              tags: [t.price ? t.price + ' per person' : '', AREA[ta] || ''].filter(Boolean), main: ['/things-to-do/' + slug, 'See times and book'] });
          });
        });
      });
      ((res[1] && res[1].events) || []).forEach(function (e) {
        if (!e.start || e.start > iso || (e.end || e.start) < iso) return;
        var ea = EV[e.area] || 'city'; if (areas.indexOf(ea) < 0 && !(ea === 'city' && !walking && !south && !AREA[o.area])) return;
        if (rain && (/^(Outdoors|Sports|Markets)$/.test(e.cat || '') || WET.test((e.title || '') + ' ' + (e.venue || '')))) return;
        var m = toMin(e.time), href = /^https:\/\//.test(e.url || '') ? e.url : '';
        var desc = [e.venue ? 'At ' + e.venue.replace(/\.$/, '') + '.' : '', e.via ? 'Listed on the ' + e.via.replace(/\.$/, '') + ' for this date.' : '', m == null ? 'The listing gives no time, so check the event page.' : ''].filter(Boolean).join(' ');
        var it = { m: m, fixed: 1, k: (EVK[e.cat] || '') + (/cruise|boat|kayak|paddle|sail/i.test(e.title || '') ? ' water' : ''), fam: e.cat === 'Family', time: e.time || '', name: String(e.title || '').replace(MONTH_RE, ''), description: desc, tags: [e.cat || 'Event', e.area || ''].filter(Boolean), links: [['/events', 'Events calendar']].concat(href ? [[href, 'Event page']] : []), ext: href };
        if (m == null) { if ((Date.parse(e.end || e.start) - Date.parse(e.start)) / 864e5 <= 3) { it.time = 'Time not listed'; untimed.push(it); } } else if (m >= win[0] && m <= win[1]) items.push(it);
      });
      /* What they said they like comes first: a tour or event that matches a pick is placed before
         the guide stops, and one that matches nothing only fills a gap the guide stops leave. */
      items.forEach(function (it) { it.s = likes.length ? likes.filter(function (l) { return it.k.indexOf(l) > -1; }).length * 2 + (kids && it.fam ? 2 : 0) : 1; });
      var cand = items.slice().sort(function (a, b) { return b.s - a.s || a.m - b.m; });
      function clash(it, list) { return list.some(function (p) { return p.name === it.name || Math.abs(p.m - it.m) < 75; }); }
      items = [];
      cand.forEach(function (it) { if (it.s > 0 && items.length < 3 && !clash(it, items)) items.push(it); });

      var dinner = sun > 1170 ? 1095 : Math.ceil(Math.max(sun + 60, 1080) / 15) * 15, used = {}, slots = [[540, 'am'], [630, 'am'], [870, 'pm'], [990, 'pm'], [sun - 75, 'sun']];
      function near(m, gap) { return items.some(function (it) { return Math.abs(it.m - m) < gap; }); }
      function free(m) { return !near(m, 90) && (win[1] < 1140 || Math.abs(dinner - m) >= 60 || near(dinner, 75)); }
      slots.forEach(function (s, i) {
        if (s[0] < win[0] || s[0] > win[1] || !free(s[0])) return;
        var a = i < 2 ? area : later;
        var best = null, score = -1;
        PLACES.forEach(function (p) {
          if (p.beach && cold && (s[0] < 720 || s[0] > sun - 75)) return;
          if (p.h === 'ask' && (s[0] < 630 || s[0] > 930)) return;
          if (Array.isArray(p.h)) { var oh = (!hot && p.hw ? p.hw : p.h)[wd]; if (!oh || s[0] < oh[0] || s[0] + 60 > oh[1]) return; }
          if (used[p.id] || p.w.indexOf(s[1]) < 0 || (walking && p.car) || (rain && !p.inn) || (budget === 'free' && p.cost !== 'free')) return;
          if (p.a !== a && p.a !== area && !(!walking && NEXT[a] === p.a) && !(p.a === 'city' && !walking && !AREA[o.area]) && !(rain && !walking && !AREA[o.area])) return;
          var sc = (p.a === a ? 3 : NEXT[a] === p.a ? 2 : 1) + (kids && p.kid ? 1 : 0);
          likes.forEach(function (l) { if (p.k.indexOf(l) > -1) sc += 2; });
          if (sc > score) { best = p; score = sc; }
        });
        if (!best) return;
        used[best.id] = 1;
        items.push({ m: s[0], k: best.k, time: clock(s[0]), name: best.n, description: best.d + (rain && best.dr ? best.dr : '') + (best.h === 'ask' ? ' Check its opening hours before you go.' : ''), src: best.src || '', photo: best.ph ? { src: photoSrc(best.ph), by: PHOTO[best.ph][0], lic: PHOTO[best.ph][1], url: PHOTO[best.ph][2] } : null, tags: [AREA[best.a] || 'Wilmington', best.cost === 'free' ? 'Free' : best.inn ? 'Indoors' : 'Outdoors'], links: [best.l].concat(best.l2 ? [best.l2] : []) });
      });
      cand.sort(function (a, b) { return a.m - b.m; }).forEach(function (it) {
        if (!likes.length && items.filter(function (x) { return x.fixed; }).length < 3 && !clash(it, items) && free(it.m)) items.push(it);
      });
      var lunch = [720, 705, 735, 690, 750, 765, 780].filter(function (m) { return m >= win[0] && m <= win[1] && !near(m, 60); })[0];
      if (win[0] <= 720 && win[1] >= 750 && lunch) items.push({ m: lunch, time: clock(lunch), name: 'Lunch near your stops', description: 'Shore Picks lists local places to eat. Pick one close to where your morning ends.', tags: ['Meal'], links: [['/shore-picks#eat', 'Shore Picks: eat']] });
      if (win[1] >= 1140 && !near(dinner, 75)) items.push({ m: dinner, time: clock(dinner), name: 'Dinner', description: 'Shore Picks lists local places to eat and drink near the evening stops.', tags: ['Meal'], links: [['/shore-picks#eat', 'Shore Picks: eat']].concat(kids ? [] : [['/shore-picks#drinks', 'Drinks']]) });
      var during = items.filter(function (it) { return it.tour && it.m <= sun && it.m > sun - 90; })[0];
      if (during) during.description += ' Sunset is at ' + clock(sun) + ', during this tour.';
      if (!rain && win[1] >= sun && !during) items.push({ m: sun, time: clock(sun), name: 'Sunset', description: 'Times are calculated for Wilmington. Over the water it can look a few minutes later.', tags: ['Sunset'], sun: 1, links: [['/wilmington-weather', 'Sky and forecast']] });
      items.sort(function (a, b) { return a.m - b.m; });
      items = items.concat(untimed.filter(function (it) { return !likes.length || likes.some(function (l) { return it.k.indexOf(l) > -1; }); }).slice(0, 2));

      var MISS = { water: 'No boat or paddle trips are listed for this date, so the day keeps you near the river and the ocean.', film: 'No film location tours are listed for this date, so the day follows your other picks.' };
      var miss = likes.filter(function (l) { return MISS[l] && !items.some(function (it) { return (it.tour || it.fixed) && String(it.k || '').indexOf(l) > -1; }); }).map(function (l) { return ' ' + MISS[l]; }).join('');
      var where = walking || o.area && AREA[o.area] ? AREA[area] : south ? 'Carolina Beach and Kure Beach' : 'Wilmington and the beaches';
      return {
        date: iso, rain: rain, count: items.length, sunset: sun, win: win, today: today,
        title: label(iso) + (part === 'the morning only' ? ' morning' : part === 'the afternoon and evening' ? ' afternoon and evening' : '') + ' in ' + where,
        narrative: 'Built from the live tour schedule on ShoreList, events listed for this date and places described in our guides' + (rain ? '. Because this is a rain plan, guide stops are indoors and outdoor events and walking tours are left out, but check each event page in case it is outside' : '') + '.' + miss,
        items: items.map(function (it) { delete it.m; delete it.fixed; delete it.k; delete it.s; delete it.fam; delete it.tour; return it; })
      };
    });
  }
  window.ShoreDay = { build: build, sunset: sunset, slotsFor: slotsFor, pickDate: pickDate, clock: clock };
})();
