/* ShoreList weather hub: live current conditions, hourly and 7-day forecast for Wilmington and the beaches.
   Data: Open-Meteo forecast API. Not an official forecast: links to the National Weather Service for warnings.
   Paints instantly from the last cached reading, then refreshes. Suggestions are simple transparent rules. */
(function () {
  'use strict';
  var d = document, w = window;
  var P = [
    { n: 'Wilmington', lat: 34.2257, lon: -77.9447 },
    { n: 'Wrightsville Beach', lat: 34.2097, lon: -77.7964 },
    { n: 'Carolina Beach', lat: 34.0345, lon: -77.8976 },
    { n: 'Kure Beach', lat: 33.994, lon: -77.9068 }
  ];
  var TTL = 10 * 60 * 1000, cur = 0, mem = {}, lastSug = null;
  function $(id) { return d.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function track(n, p) { try { if (typeof w.gtag === 'function') w.gtag('event', n, p || {}); } catch (e) {} }
  function store(k, v) { try { if (v === undefined) { var s = sessionStorage.getItem(k); return s ? JSON.parse(s) : null; } sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
  function compass(x) { return x == null ? '' : ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(x / 45) % 8]; }
  function label(c) {
    if (c === 0) return 'Clear'; if (c <= 2) return 'Partly cloudy'; if (c === 3) return 'Overcast'; if (c <= 48) return 'Fog';
    if (c <= 57) return 'Drizzle'; if (c <= 67) return 'Rain'; if (c <= 77) return 'Snow'; if (c <= 82) return 'Showers'; if (c <= 86) return 'Snow showers'; return 'Thunderstorms';
  }
  function kind(c) { return c === 0 ? 'sun' : c <= 2 ? 'part' : c <= 48 ? 'cloud' : c >= 95 ? 'storm' : 'rain'; }
  var ICON = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
    part: '<circle cx="8" cy="9" r="3"/><path d="M8 3v1.5M2.5 9H4M4.2 5.2l1 1M7 18h9a4 4 0 0 0 0-8 5 5 0 0 0-9.6 1.6A3.3 3.3 0 0 0 7 18z"/>',
    cloud: '<path d="M7 18h10a4.5 4.5 0 0 0 0-9 6 6 0 0 0-11.5 1.8A3.7 3.7 0 0 0 7 18z"/>',
    rain: '<path d="M7 15h10a4.5 4.5 0 0 0 0-9 6 6 0 0 0-11.5 1.8A3.7 3.7 0 0 0 7 15zM9 18l-1 3M13 18l-1 3M17 18l-1 3"/>',
    storm: '<path d="M7 14h10a4.5 4.5 0 0 0 0-9 6 6 0 0 0-11.5 1.8A3.7 3.7 0 0 0 7 14zM13 15l-3 4h3l-2 3"/>',
    moon: '<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/>',
    mpart: '<path d="M11.5 8.6A4 4 0 0 1 6.4 3.5a4 4 0 1 0 5.1 5.1zM7 19h9a4 4 0 0 0 0-8 5 5 0 0 0-9.6 1.6A3.3 3.3 0 0 0 7 19z"/>'
  };
  /* A drizzle or shower code with under a 20% rain chance reads as overcast, so the label never says rain when the odds say dry */
  function dry(c, p) { return p != null && p < 20 && ((c >= 51 && c <= 67) || (c >= 80 && c <= 82)) ? 3 : c; }
  /* Clear and partly cloudy hours after dark get a moon, so the strip never shows a sun before sunrise */
  function icon(c, night) { var k = kind(c); if (night && k === 'sun') k = 'moon'; else if (night && k === 'part') k = 'mpart'; return '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICON[k] + '</svg>'; }
  function hr12(iso) { var h = +iso.slice(11, 13); return (h % 12 || 12) + (h < 12 ? ' AM' : ' PM'); }
  function clock(iso) { var h = +iso.slice(11, 13), m = iso.slice(14, 16); return (h % 12 || 12) + ':' + m + (h < 12 ? ' AM' : ' PM'); }
  var DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  function url(p) {
    return 'https://api.open-meteo.com/v1/forecast?latitude=' + p.lat + '&longitude=' + p.lon +
      '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,wind_gusts_10m,wind_direction_10m,precipitation,is_day' +
      '&hourly=temperature_2m,precipitation_probability,weather_code,is_day' +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset,uv_index_max' +
      '&temperature_unit=fahrenheit&wind_speed_unit=mph&precipitation_unit=inch&timezone=America%2FNew_York&forecast_days=7';
  }
  function load(i) {
    var m = mem[i] || store('slwx' + i);
    if (m && Date.now() - m.at < TTL) { mem[i] = m; return Promise.resolve(m.data); }
    /* One quiet retry before the page says the weather is not loading: the free API drops the odd request. */
    function get(again) { return fetch(url(P[i])).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(function (e) { if (again) throw e; return new Promise(function (ok) { setTimeout(ok, 1200); }).then(function () { return get(1); }); }); }
    return get().then(function (data) {
      mem[i] = { at: Date.now(), data: data }; store('slwx' + i, mem[i]); return data;
    });
  }

  function suggest(c, rp) {
    var t = c.temperature_2m, wind = c.wind_speed_10m, code = c.weather_code, wet = code >= 51 || (rp != null && rp >= 35), day = c.is_day, out = [], hr = +String(c.time || '').slice(11, 13);
    function add(href, title, why) { out.push({ href: href, title: title, why: why }); }
    if (code >= 95) add('/things-to-do/museums', 'Head indoors', 'Thunderstorms nearby. Museums are the smart call.');
    if (wet) { add('/things-to-do/museums', 'Museums and history', 'A wet day is a good day for the Battleship, the railroad museum and galleries.'); add('/shore-picks', 'A long lunch', 'Rain passes faster over good food. See our Shore Picks.'); }
    /* Water picks follow the live beach report: no beach day under a red flag, no paddleboarding in cold water.
       Before the report loads, December to March counts as cold water (normal mid-month ocean 52 to 58\u00b0F). */
    var sea = w.__slSea || {}, mo = +String(c.time || '').slice(5, 7), red = sea.level === 'red', known = sea.level != null;
    /* Under a red flag or any NWS warning, only indoor picks. Gusts come from the beach report when it has loaded. */
    var gust = sea.gust != null ? sea.gust : c.wind_gusts_10m, rough = red || sea.warn || code >= 95 || (gust != null && gust >= 35);
    if (rough) { add('/things-to-do/museums', 'Museums and history', red || sea.warn ? 'Rough conditions at the coast today. The Battleship, the railroad museum and galleries are indoors.' : 'Strong gusts out there. The Battleship, the railroad museum and galleries are indoors.'); add('/shore-picks', 'A long lunch', 'Sit out the weather over good food. See our Shore Picks.'); add('/events', 'See what is on', 'Concerts, shows and markets happening this week.'); var s0 = {}; return out.filter(function (o) { if (s0[o.href]) return false; s0[o.href] = 1; return true; }).slice(0, 4); }
    var waterF = sea.waterF != null ? sea.waterF : null, cold = waterF != null ? waterF < 60 : (mo === 12 || mo <= 3);
    var wTxt = waterF != null ? 'The water is ' + Math.round(waterF) + '\u00b0F, so' : 'The water is cold this time of year, so';
    if (!wet && day && t >= 74 && known) add('/things-to-do/beach-chairs', 'Beach day', Math.round(t) + '°F and dry. Chairs and umbrellas, delivered.' + (sea.level === 'yellow' ? ' Check the beach flag before you swim.' : ''));
    if (!wet && day && wind < 10 && t >= 62 && !cold && known) add('/things-to-do/paddleboard', 'Paddleboarding', 'Light ' + Math.round(wind) + ' mph wind means flat, easy water.');
    if (!wet && day && wind >= 7 && wind <= 18 && t >= 58 && (gust == null || gust <= 25)) add('/things-to-do/sailboat-rides', 'A sailboat ride', 'A steady ' + Math.round(wind) + ' mph breeze fills the sails.');
    if (!wet && day && t >= 48 && t <= 88) add('/things-to-do/bike-tours', 'Bike or walking tour', Math.round(t) + '°F and dry is ideal for exploring downtown.');
    if (!wet && day && wind < 13 && t >= 52 && (gust == null || gust < 22)) add('/things-to-do/kayak-tours', 'Kayak the marsh', 'Calm enough for the creeks and Masonboro.' + (cold ? ' ' + wTxt + ' dress for the water or go with a guide.' : ''));
    /* Ghost tours run in the evening, so the pick shows only before 10 PM Wilmington time */
    if (!wet && !day && hr >= 16 && hr < 22) add('/things-to-do/ghost-tours', 'Ghost walk tonight', 'A dry evening downtown is made for a ghost tour.');
    if (!day && (hr >= 22 || hr < 5)) add('/planner', 'Plan tomorrow', 'Late now. Line up tomorrow\u2019s tours and tables tonight.');
    if (!wet && t < 50) add('/shore-picks', 'Cozy up downtown', 'Chilly out. Coffee, oysters and a warm table are close by.');
    add('/events', 'See what is on', 'Concerts, markets and festivals happening this week.');
    var seen = {}; return out.filter(function (o) { if (seen[o.href]) return false; seen[o.href] = 1; return true; }).slice(0, 4);
  }

  function sugHtml(c, rp) { return suggest(c, rp).map(function (s) { return '<a href="' + s.href + '" data-sug="' + esc(s.title) + '"><b>' + esc(s.title) + '</b><span>' + esc(s.why) + '</span><i>See options</i></a>'; }).join(''); }
  function paint(i, x, at) {
    var c = x.current, dly = x.daily, h = x.hourly;
    var T = $('wxT'), C = $('wxC'); T.hidden = false; $('wxHero').classList.remove('wx-off'); T.classList.remove('sk'); C.classList.remove('sk');
    T.innerHTML = Math.round(c.temperature_2m) + '<span class="deg">&deg;F</span>';
    C.textContent = label(c.weather_code) + ' in ' + P[i].n;
    $('wxF').textContent = 'Feels like ' + Math.round(c.apparent_temperature) + '°F. High ' + Math.round(dly.temperature_2m_max[0]) + '°F, low ' + Math.round(dly.temperature_2m_min[0]) + '°F.' + (at && Date.now() - at >= TTL ? ' As of ' + clock(c.time) + '.' : '');
    var stats = [
      ['Wind', Math.round(c.wind_speed_10m) + ' mph ' + compass(c.wind_direction_10m)],
      ['Humidity', Math.round(c.relative_humidity_2m) + '%'],
      ['Rain today', (dly.precipitation_probability_max[0] == null ? '--' : dly.precipitation_probability_max[0]) + '%'],
      ['UV peak today', dly.uv_index_max[0] == null ? '--' : Math.round(dly.uv_index_max[0])],
      ['Sunrise', clock(dly.sunrise[0])],
      ['Sunset', clock(dly.sunset[0])]
    ];
    $('wxStats').innerHTML = stats.map(function (s) { return '<div class="stat"><small>' + s[0] + '</small><b>' + esc(s[1]) + '</b></div>'; }).join('');
    var sky = c.weather_code >= 51 ? 'rain' : !c.is_day ? 'night' : c.weather_code <= 2 ? 'clear' : 'day';
    $('wxHero').setAttribute('data-sky', sky);
    var start = 0, nowKey = c.time.slice(0, 13);
    for (var k = 0; k < h.time.length; k++) { if (h.time[k].slice(0, 13) >= nowKey) { start = k; break; } }
    var hh = '';
    for (var a = start; a < Math.min(start + 24, h.time.length); a++) {
      /* The Now cell shows the same current reading as the top of the page, not the hourly model value */
      var nowCell = a === start;
      hh += '<div class="hr"><small>' + (nowCell ? 'Now' : hr12(h.time[a])) + '</small>' + icon(nowCell ? c.weather_code : dry(h.weather_code[a], h.precipitation_probability[a]), nowCell ? !c.is_day : (h.is_day && h.is_day[a] === 0)) + '<b>' + Math.round(nowCell ? c.temperature_2m : h.temperature_2m[a]) + '&deg;</b><i>' + (h.precipitation_probability[a] == null ? '' : h.precipitation_probability[a] + '%') + '</i></div>';
    }
    $('wxHours').innerHTML = hh;
    var wLo = Math.min.apply(null, dly.temperature_2m_min), wHi = Math.max.apply(null, dly.temperature_2m_max), wSpan = (wHi - wLo) || 1;
    $('wxDays').innerHTML = dly.time.map(function (day, n) {
      var dt = new Date(day + 'T12:00:00'), lo = dly.temperature_2m_min[n], hi = dly.temperature_2m_max[n];
      var bar = '<span class="bar" aria-hidden="true"><i style="left:' + ((lo - wLo) / wSpan * 100).toFixed(1) + '%;width:' + Math.max(4, (hi - lo) / wSpan * 100).toFixed(1) + '%"></i></span>';
      var dn = n === 0 ? 'Today' : DOW[dt.getDay()];
      return '<div class="day"><span class="n"><span class="dl">' + dn + '</span><span class="ds">' + (n === 0 ? 'Today' : dn.slice(0, 3)) + '</span></span>' + icon(dry(dly.weather_code[n], dly.precipitation_probability_max[n])) + '<span class="d">' + label(dry(dly.weather_code[n], dly.precipitation_probability_max[n])) + ' \u00b7 ' + (dly.precipitation_probability_max[n] == null ? 0 : dly.precipitation_probability_max[n]) + '%</span><span class="rg"><span class="lo"><span class="sl-sr">Low </span>' + Math.round(lo) + '&deg;</span>' + bar + '<span class="hi"><span class="sl-sr">High </span>' + Math.round(hi) + '&deg;</span></span></div>';
    }).join('');
    lastSug = [c, dly.precipitation_probability_max[0]]; $('wxSug').innerHTML = sugHtml(c, lastSug[1]);
    var u = $('wxUpd'); if (u && !u.querySelector('time')) u.insertAdjacentHTML('afterbegin', '<time></time>');
    if (u) u.querySelector('time').textContent = 'Updated ' + clock(c.time) + '.';
  }
  function fail() {
    var W = $('wxStats').parentNode; if (!W.style.minHeight) W.style.minHeight = W.offsetHeight + 'px';
    /* On phones the stats sit outside the hero, so also hold the hero's own reading block: the hero is anchored to the bottom, and a shorter block would move the heading and tabs */
    var N = $('wxT').parentNode; if (!N.style.minHeight) N.style.minHeight = N.offsetHeight + 'px';
    $('wxHero').classList.add('wx-off');
    var C = $('wxC'); C.classList.remove('sk'); $('wxT').classList.remove('sk'); $('wxT').innerHTML = ''; $('wxT').hidden = true;
    C.textContent = 'Live weather is not loading right now';
    $('wxF').innerHTML = 'Try again in a moment, or see the <a href="https://www.weather.gov/ilm/" target="_blank" rel="noopener" style="color:inherit">National Weather Service</a>.';
    $('wxStats').innerHTML = '';
  }
  function show(i) {
    cur = i;
    d.querySelectorAll('#wxTabs button').forEach(function (b) { b.setAttribute('aria-pressed', +b.getAttribute('data-i') === i ? 'true' : 'false'); });
    /* A saved reading is shown while the new one loads, but never one older than 3 hours (it could be yesterday's) */
    var stale = mem[i] || store('slwx' + i); if (stale && !(stale.at && Date.now() - stale.at < 3 * 3600000)) { stale = null; delete mem[i]; try { sessionStorage.removeItem('slwx' + i); } catch (e) {} }
    if (stale && stale.data) { try { paint(i, stale.data, stale.at); } catch (e) {} }
    load(i).then(function (x) { if (cur === i) paint(i, x, mem[i] && mem[i].at); }).catch(function () { if (cur === i && !(stale && stale.data)) fail(); });
  }
  function init() {
    if (!$('wxHero')) return;
    $('wxTabs').addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('button'); if (b) { show(+b.getAttribute('data-i')); track('weather_location', { place: P[+b.getAttribute('data-i')].n }); } });
    $('wxSug').addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a'); if (a) track('weather_suggestion_click', { pick: a.getAttribute('data-sug') }); });
    show(0);
    /* When the live beach report arrives, redo the picks so they match its flag and water temperature */
    d.addEventListener('beachwx:ready', function () { if (lastSug) $('wxSug').innerHTML = sugHtml(lastSug[0], lastSug[1]); });
    function fresh() { delete mem[cur]; try { sessionStorage.removeItem('slwx' + cur); } catch (e) {} show(cur); }
    setInterval(function () { if (!d.hidden) fresh(); }, TTL);
    /* A phone tab that comes back after a while gets a fresh reading at once */
    d.addEventListener('visibilitychange', function () { var m = mem[cur]; if (!d.hidden && (!m || Date.now() - m.at >= TTL)) fresh(); });
    w.addEventListener('pageshow', function (e) { var m = mem[cur]; if (e.persisted && (!m || Date.now() - m.at >= TTL)) fresh(); });
    // warm the other locations when idle so tab switches feel instant
    (w.requestIdleCallback || function (f) { setTimeout(f, 2500); })(function () { [1, 2, 3].forEach(function (i) { load(i).catch(function () {}); }); });
  }

  /* Tide charts come from the shared beach widget; give their high and low labels their own bands above and below the curve, with a spaced time */
  function tideTidy(root) {
    [].forEach.call(root.querySelectorAll('svg.tide-svg:not([data-tidy])'), function (s) {
      s.setAttribute('data-tidy', '1'); s.setAttribute('viewBox', '0 -14 300 98');
      [].forEach.call(s.querySelectorAll('text'), function (t) {
        var v = t.textContent, hi = v.charAt(0) === 'H';
        t.textContent = v.replace(/(\d)(AM|PM)$/, '$1 $2');
        t.setAttribute('y', hi ? '-4' : '82');
      });
    });
  }
  function watchTides() {
    var b = d.querySelector('[data-beachwx]'); if (!b || !w.MutationObserver) return;
    tideTidy(b); new MutationObserver(function () { tideTidy(b); }).observe(b, { childList: true, subtree: true });
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', function () { init(); watchTides(); }); else { init(); watchTides(); }
})();
