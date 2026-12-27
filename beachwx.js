/* ShoreList Beach Report: live conditions, tide chart and an automatic beach flag for
   Wrightsville, Carolina and Kure Beach.
   Data: NOAA CO-OPS (measured water temperature, tide predictions, station 8658163 Wrightsville Beach),
   open-meteo (weather, waves, wind). The flag is an ESTIMATE from those numbers and is not an
   official lifeguard flag: always obey the flags posted on the beach. */
(function () {
  'use strict';
  var B = [
    { id: 'wrightsville', name: 'Wrightsville Beach', lat: 34.2097, lon: -77.7964, sea: [34.19, -77.77] },
    { id: 'carolina', name: 'Carolina Beach', lat: 34.0345, lon: -77.8976, sea: [34.02, -77.87] },
    { id: 'kure', name: 'Kure Beach', lat: 33.994, lon: -77.9068, sea: [33.97, -77.89] }
  ];
  var STATION = '8658163', TTL = 10 * 60 * 1000, cache = {}, noaa = null, noaaAt = 0;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  /* One quiet retry: the free weather APIs drop the odd request, and a second try a moment later almost always lands. */
  function j(u, again) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(function (e) { if (again) throw e; return new Promise(function (ok) { setTimeout(ok, 1200); }).then(function () { return j(u, 1); }); }); }
  function ymd(d) { var p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d).replace(/-/g, ''); return p; }
  function parseNoaa(s) { var m = String(s).match(/(\d+)-(\d+)-(\d+) (\d+):(\d+)/); return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).getTime() : NaN; } // station-local, same wall clock as NY
  function nyNowMs() { var p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date()), o = {}; p.forEach(function (x) { o[x.type] = x.value; }); return new Date(+o.year, +o.month - 1, +o.day, +o.hour % 24, +o.minute).getTime(); }
  function compass(d) { return d == null ? '' : ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'][Math.round(d / 22.5) % 16]; }
  function nyIso(s) { var a = String(s).split(/[-T:]/); return new Date(+a[0], +a[1] - 1, +a[2], +a[3] || 0, +a[4] || 0).getTime(); }
  function t12(ms) { return new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); }

  function loadNoaa() {
    if (noaa && Date.now() - noaaAt < TTL) return Promise.resolve(noaa);
    var base = 'https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?application=shorelist&station=' + STATION + '&time_zone=lst_ldt&units=english&format=json';
    var d0 = new Date(Date.now() - 86400000), bd = ymd(d0);
    var temp = j(base + '&product=water_temperature&date=latest').catch(function () { return null; });
    var hilo = j(base + '&product=predictions&datum=MLLW&interval=hilo&begin_date=' + bd + '&range=72').catch(function () { return null; });
    var hr = j(base + '&product=predictions&datum=MLLW&interval=h&begin_date=' + bd + '&range=72').catch(function () { return null; });
    return Promise.all([temp, hilo, hr]).then(function (r) {
      noaa = {
        waterF: r[0] && r[0].data && r[0].data[0] ? parseFloat(r[0].data[0].v) : null,
        waterAt: r[0] && r[0].data && r[0].data[0] ? parseNoaa(r[0].data[0].t) : null,
        hilo: ((r[1] && r[1].predictions) || []).map(function (p) { return { t: parseNoaa(p.t), v: parseFloat(p.v), type: p.type }; }),
        hourly: ((r[2] && r[2].predictions) || []).map(function (p) { return { t: parseNoaa(p.t), v: parseFloat(p.v) }; })
      };
      noaaAt = Date.now(); return noaa;
    });
  }

  /* Official NWS alerts for the beach (api.weather.gov, free, no key). A High Surf Advisory or Rip Current
     Statement overrides the estimate, because those are the forecasters' own call. */
  /* The three beaches share one NWS coastal zone, so an alert at any of them counts for all three. */
  var alertsP = null, alertsAt = 0;
  function loadAlerts() {
    if (alertsP && Date.now() - alertsAt < TTL) return alertsP;
    alertsAt = Date.now();
    var all = Promise.all(B.map(function (b) {
      return fetch('https://api.weather.gov/alerts/active?point=' + b.lat + ',' + b.lon, { headers: { Accept: 'application/geo+json' } })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (x) { return (x.features || []).map(function (f) { return (f.properties || {}).event; }).filter(Boolean); })
        .catch(function () { return null; });
    })).then(function (lists) { if (lists.every(function (l) { return l == null; })) return null; var seen = {}, out = []; lists.forEach(function (l) { (l || []).forEach(function (e) { if (!seen[e]) { seen[e] = 1; out.push(e); } }); }); return out; });
    var cap = new Promise(function (ok) { setTimeout(function () { ok(null); }, 4000); });
    alertsP = Promise.race([all, cap]).then(function (v) { if (v == null) alertsAt = 0; return v; });
    return alertsP;
  }
  /* Official daily rip current risk from the NWS Wilmington surf zone forecast (issued about April to October).
     Read from the New Hanover beaches segment (NCZ108). Used only when issued in the last 30 hours, and it can
     only raise the estimate, never lower it. Any failure leaves the estimate as it is. */
  var srfP = null, srfAt = 0;
  function loadSrf() {
    if (srfP && Date.now() - srfAt < 60 * 60000) return srfP;
    srfAt = Date.now();
    var H = { headers: { Accept: 'application/ld+json' } };
    var p = fetch('https://api.weather.gov/products/types/SRF/locations/ILM', H).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (x) {
      var g = (x['@graph'] || [])[0]; if (!g || !g.id || !(Date.now() - Date.parse(g.issuanceTime) < 30 * 3600000)) return null;
      return fetch('https://api.weather.gov/products/' + encodeURIComponent(g.id), H).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (y) {
        var seg = String(y.productText || '').split('$$').filter(function (t) { return /NCZ108/.test(t); })[0];
        /* Read only the first forecast period (TODAY, or TONIGHT in a late issue), not tomorrow's */
        if (seg) { var hs = seg.split(/\n(?=\.[A-Z][A-Z .]*\.\.\.)/); if (hs.length > 1) seg = hs[1]; }
        var m = seg && seg.match(/Rip Current Risk\*?\.+\s*(Low|Moderate|High)\b/i);
        return m ? m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase() : null;
      });
    }).catch(function () { return null; });
    var cap = new Promise(function (ok) { setTimeout(function () { ok(null); }, 4000); });
    srfP = Promise.race([p, cap]); return srfP;
  }
  var RED_ALERT = /^(High Surf (Warning|Advisory)|Rip Current Statement|Tsunami (Warning|Advisory)|(Hurricane|Tropical Storm|Storm Surge|Tornado|Severe Thunderstorm|Extreme Wind) Warning)$/;
  var YELLOW_ALERT = /^(Beach Hazards Statement|Coastal Flood (Warning|Advisory)|Wind Advisory|High Wind Warning|Tsunami Watch|(Hurricane|Tropical Storm|Storm Surge|Tornado|Severe Thunderstorm) Watch)$/;

  // ---- flag logic (estimate) ----
  function flag(d) {
    var why = [], lvl = 0; // 0 green, 1 yellow, 2 red
    var ft = d.waveFt, g = d.gust != null ? d.gust : d.wind;
    function up(n, msg) { if (n > lvl) lvl = n; why.push(msg); }
    if (d.code >= 95) up(2, 'Thunderstorms nearby');
    if (ft != null) { if (ft >= 6) up(2, 'Surf ' + ft.toFixed(1) + ' ft and rough'); else if (ft >= 3.5) up(1, 'Surf ' + ft.toFixed(1) + ' ft'); }
    if (g != null) { if (g >= 35) up(2, 'Gusts ' + Math.round(g) + ' mph'); else if (g >= 22) up(1, 'Gusts ' + Math.round(g) + ' mph'); }
    if (d.period != null && ft != null && d.period >= 10 && ft >= 2.5) up(1, 'Long-period swell, strong currents likely');
    if (d.code >= 61 && d.code < 95) up(1, 'Rain');
    if (d.waterF != null && d.waterF < 60) up(1, 'Cold water ' + Math.round(d.waterF) + '\u00b0F');
    var off = offDuty(d), OFF = { dark: 'After dark, no lifeguards on duty', hours: 'Outside lifeguard hours, no lifeguards on duty', season: 'Outside the main lifeguard season' };
    if (off) up(1, OFF[off]);
    var risk = 'Low', ripSrc = 'estimated';
    if (ft != null && ((ft >= 3 && d.period >= 8) || ft >= 4.5)) risk = 'High'; else if (ft != null && (ft >= 2 || d.period >= 9)) risk = 'Moderate';
    var gaps = [];
    if (ft == null) { risk = 'Unknown'; ripSrc = 'no surf data'; gaps.push('surf'); why.unshift('Surf data unavailable'); }
    if (g == null) { gaps.push('wind'); why.push('Wind data unavailable'); }
    if (d.code == null) { gaps.push('weather'); why.push('Weather reading unavailable'); }
    /* Fail closed all year: a missing water reading counts as a gap, so the flag never shows green without it */
    if (d.waterF == null) { gaps.push('water'); why.push('Water temperature unavailable'); }
    if (gaps.length && lvl < 1) lvl = 1;
    var R = { Low: 0, Moderate: 1, High: 2 };
    if (d.srf && R[d.srf] != null && (risk === 'Unknown' || R[d.srf] >= R[risk])) { risk = d.srf; ripSrc = 'NWS surf zone forecast'; }
    if (risk === 'High') { lvl = 2; why.unshift('High rip current risk'); } else if (risk === 'Moderate') { if (lvl < 1) lvl = 1; why.push('Moderate rip current risk'); }
    var reds = (d.alerts || []).filter(function (e) { return RED_ALERT.test(e); }), nws = reds.filter(function (e) { return /Surf|Rip/.test(e); })[0] || reds[0], nwsY = (d.alerts || []).filter(function (e) { return YELLOW_ALERT.test(e); })[0];
    if (nws) { lvl = 2; why.unshift('NWS ' + nws + ' in effect'); if (/^Rip Current/.test(nws)) { risk = 'High'; ripSrc = 'NWS rip current statement'; } else if (/^(High Surf|Hurricane|Tropical|Storm Surge|Tsunami)/.test(nws)) { risk = 'High'; ripSrc = 'implied by NWS ' + nws.replace(/ (Warning|Advisory)$/, '').toLowerCase() + ' alert'; } }
    else if (nwsY) { if (lvl < 1) lvl = 1; why.unshift('NWS ' + nwsY + ' in effect'); if (/Beach Hazards/.test(nwsY) && (risk === 'Low' || risk === 'Unknown')) { risk = 'Moderate'; ripSrc = 'implied by NWS beach hazards alert'; } }
    if (risk === 'High' && why.indexOf('High rip current risk') < 0) why.splice(nws ? 1 : 0, 0, 'High rip current risk');
    else if (risk === 'Moderate' && why.indexOf('Moderate rip current risk') < 0) why.push('Moderate rip current risk');
    if (risk === 'High') why = why.filter(function (x) { return x !== 'Moderate rip current risk'; });
    if (d.alertsChecked === false) { why.push('Official NWS alerts not checked just now'); if (lvl < 1) lvl = 1; }
    if (!why.length) why.push('Calm, easy conditions');
    /* When the only reason for yellow is that no lifeguard is on duty, say that instead of calling it a moderate hazard */
    var onlyOff = lvl === 1 && off && why.length === 1;
    if (onlyOff) why.unshift(d.waterF != null && d.waterF < 65 ? 'Calm surf and wind' : 'Calm, easy conditions');
    return { level: ['green', 'yellow', 'red'][lvl], label: ['Green flag', 'Yellow flag', 'Red flag'][lvl], meaning: onlyOff ? (off === 'season' ? 'Outside lifeguard season' : 'No lifeguards on duty') : ['Low hazard', 'Moderate hazard', 'High hazard'][lvl], why: why, off: off, offWhy: off ? OFF[off] : null, onlyOff: !!onlyOff, rip: risk, ripSrc: ripSrc, alert: nws || nwsY || null, incomplete: gaps.length > 0 };
  }
  /* Between sunset and sunrise no lifeguards are on the stands. Without sun times, fall back to 6 PM to 7 AM so the check never turns off. */
  function isDark(d) {
    if (d.now == null) return false;
    if (d.sunrise && d.sunset) return d.now < nyIso(d.sunrise) || d.now > nyIso(d.sunset);
    var h = new Date(d.now).getHours(); return h < 7 || h >= 18;
  }
  /* Lifeguard stands are staffed from Memorial Day weekend through Labor Day weekend (Wilmington and Beaches CVB, Ocean Safety Tips):
     Wrightsville Beach and Kure Beach 10 AM to 5 PM daily; Carolina Beach 10 AM to 4:45 PM Monday to Thursday and to 6:45 PM Friday to Sunday and holidays.
     Returns why no lifeguard is on duty now ('dark', 'hours' or 'season'), or null when the stands should be staffed. */
  function offDuty(d) {
    if (d.now == null) return null;
    if (isDark(d)) return 'dark';
    var t = new Date(d.now), y = t.getFullYear(), md = new Date(y, 5, 0), ld = new Date(y, 8, 1);
    md.setDate(md.getDate() - (md.getDay() + 6) % 7); ld.setDate(1 + (8 - ld.getDay()) % 7);
    if (d.now < new Date(y, 4, md.getDate() - 2).getTime() || d.now >= new Date(y, 8, ld.getDate() + 1).getTime()) return 'season';
    var dow = t.getDay(), dd = t.getDate(), mo = t.getMonth(), hol = (mo === 4 && dd === md.getDate()) || (mo === 8 && dd === ld.getDate()) || (mo === 6 && (dd === 4 || (dd === 5 && dow === 1)));
    var close = d.beach && d.beach.id === 'carolina' ? (dow === 0 || dow >= 5 || hol ? 1125 : 1005) : 1020, mins = t.getHours() * 60 + t.getMinutes();
    return mins < 600 || mins >= close ? 'hours' : null;
  }
  function guardHours(b) { return b && b.id === 'carolina' ? '10 AM to 4:45 PM, or 6:45 PM Friday to Sunday and holidays' : '10 AM to 5 PM'; }
  function surfNote(d) {
    if (d.waveFt == null) return '';
    var offshore = d.windDir != null && (d.windDir >= 250 || d.windDir <= 20), w = d.wind || 0;
    var q = w < 5 ? 'glassy' : (offshore && w < 15) ? 'clean' : (!offshore && w > 12) ? 'choppy' : 'fair';
    return (d.period != null ? Math.round(d.period) + 's ' : '') + compass(d.waveDir) + ', ' + q;
  }
  function tideInfo(n, now) {
    if (!n || !n.hilo.length) return null;
    var prev = null, next = null;
    n.hilo.forEach(function (p) { if (p.t <= now) prev = p; else if (!next) next = p; });
    var out = { prev: prev, next: next, rising: next ? next.type === 'H' : null };
    if (prev && next) { var f = (now - prev.t) / (next.t - prev.t); out.height = prev.v + (next.v - prev.v) * (1 - Math.cos(Math.PI * f)) / 2; }
    return out;
  }

  function get(i) {
    var c = cache[i]; if (c && Date.now() - c.at < TTL) return Promise.resolve(c.d);
    var b = B[i], tz = '&timezone=America%2FNew_York';
    var wx = j('https://api.open-meteo.com/v1/forecast?latitude=' + b.lat + '&longitude=' + b.lon + '&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_gusts_10m,wind_direction_10m,uv_index&daily=sunrise,sunset&temperature_unit=fahrenheit&wind_speed_unit=mph&forecast_days=1' + tz);
    var mr = j('https://marine-api.open-meteo.com/v1/marine?latitude=' + b.sea[0] + '&longitude=' + b.sea[1] + '&current=wave_height,wave_period,wave_direction,sea_surface_temperature' + tz).catch(function () { return {}; });
    return Promise.all([wx, mr, loadNoaa(), loadAlerts(), loadSrf()]).then(function (r) {
      var c0 = r[0].current || {}, m = r[1].current || {}, n = r[2], now = nyNowMs();
      /* The same 3 hour rule for the air reading (an old one shows n/a and counts as missing), and for the NOAA water reading (an old one falls back to the labeled model value) */
      if (!c0.time || Math.abs(now - nyIso(c0.time)) > 3 * 3600000) c0 = {};
      if (n && (n.waterAt == null || !(Math.abs(now - n.waterAt) <= 3 * 3600000))) n = Object.assign({}, n, { waterF: null });
      /* Fail closed: a marine reading more than 3 hours from now is stale, so it counts as missing */
      if (!m.time || Math.abs(now - nyIso(m.time)) > 3 * 3600000 || typeof m.wave_height !== 'number') m = {};
      var d = { beach: b, temp: c0.temperature_2m, feels: c0.apparent_temperature, code: c0.weather_code, wind: c0.wind_speed_10m, gust: c0.wind_gusts_10m, windDir: c0.wind_direction_10m, uv: c0.uv_index,
        waveFt: m.wave_height != null ? m.wave_height * 3.281 : null, period: m.wave_period, waveDir: m.wave_direction,
        waterF: n && n.waterF != null ? n.waterF : (m.sea_surface_temperature != null ? m.sea_surface_temperature * 9 / 5 + 32 : null), waterSrc: n && n.waterF != null ? (b.id === 'wrightsville' ? 'NOAA station, Wrightsville Beach' : 'nearest NOAA station: Wrightsville Beach') : 'model estimate',
        sunrise: r[0].daily && r[0].daily.sunrise && r[0].daily.sunrise[0], sunset: r[0].daily && r[0].daily.sunset && r[0].daily.sunset[0], now: now, noaa: n, alerts: r[3] || [], tide: tideInfo(n, now), srf: r[4], at: nyNowMs() };
      d.alertsChecked = r[3] != null; d.flag = flag(d); d.surf = surfNote(d); cache[i] = { at: Date.now() - (d.alertsChecked ? 0 : TTL - 60000), d: d }; return d;
    });
  }
  function wxWord(c) { return c == null ? '' : c === 0 ? 'Clear' : c === 1 ? 'Mostly clear' : c === 2 ? 'Partly cloudy' : c === 3 ? 'Overcast' : c < 50 ? 'Fog' : c < 60 ? 'Drizzle' : c < 70 ? 'Rain' : c < 80 ? 'Snow' : c < 95 ? 'Showers' : 'Storms'; }
  function summary(d) { return d.beach.name + ': ' + Math.round(d.temp) + 'F ' + wxWord(d.code) + ', wind ' + Math.round(d.wind) + ' mph gusting ' + Math.round(d.gust || d.wind) + ', surf ' + (d.waveFt != null ? d.waveFt.toFixed(1) + ' ft at ' + Math.round(d.period || 0) + 's' : 'n/a') + ', water ' + (d.waterF != null ? Math.round(d.waterF) + 'F' : 'n/a') + ', tide ' + (d.tide && d.tide.next ? (d.tide.rising ? 'rising to high' : 'falling to low') + ' at ' + t12(d.tide.next.t) : 'n/a') + ', estimated ' + d.flag.label + ' (' + d.flag.why.join('; ') + ')'; }
  function template(d) {
    var lv = d.flag.level, i = Math.max(0, B.indexOf(d.beach)), ft = d.waveFt != null ? d.waveFt.toFixed(1) + ' ft' : 'low surf';
    var why = d.flag.alert ? 'a National Weather Service ' + d.flag.alert + ' is in effect' : (function (x) { return x.charAt(0).toLowerCase() + x.slice(1); })(d.flag.why.filter(function (x) { return x !== d.flag.offWhy; })[0] || d.flag.why[0] || ''), cold = d.waterF != null && d.waterF < 65, w = Math.round(d.wind || 0), wf = d.waterF != null ? Math.round(d.waterF) + '\u00b0F' : '';
    var off = d.flag.off, nm = d.beach.name;
    var g = off === 'season' ? ' Lifeguard stands here are fully staffed only from Memorial Day weekend through Labor Day weekend, with fewer or no guards after that, so do not count on a lifeguard now. Stay in shallow water and never swim alone.'
      : off === 'hours' ? ' No lifeguard is on duty right now (stands are staffed ' + guardHours(d.beach) + ' in season), so stay in shallow water and never swim alone.'
      : ' Swim only near a staffed lifeguard stand, and never alone.';
    /* When the only reason for yellow is no lifeguard on duty, describe the conditions and add the lifeguard line */
    if (d.flag.onlyOff && off !== 'dark') lv = 'green';
    /* After dark no lifeguards are on the stands, so the text never invites a swim at night */
    var dark = isDark(d);
    var cw = cold && wf ? ' The water is ' + wf + ', so wear a wetsuit if you go in.' : '';
    var alsoAlert = d.flag.alert ? ' A National Weather Service ' + d.flag.alert + ' is also in effect.' : '';
    if (dark && lv !== 'red') return 'It is dark at ' + nm + ' now and no lifeguards are on duty, so stay out of the water until morning.' + alsoAlert + (cold && wf ? ' The water is ' + wf + '.' : '');
    if (dark) return 'It is dark at ' + nm + ' and the water is rough (' + why + '), so stay out of it until morning and keep to the sand.' + (cold && wf ? ' The water is ' + wf + ' as well.' : '');
    if (d.flag.incomplete && lv !== 'red') return 'Some live readings are missing right now, so this is not a full estimate. Go by the flags posted on the beach and the National Weather Service Wilmington beach forecast.';
    if (d.alertsChecked === false && lv !== 'red' && d.flag.why.filter(function (x) { return x !== d.flag.offWhy; }).length === 1) return 'Official National Weather Service alerts could not be checked just now, so this is not a full estimate. Go by the flags posted on the beach.' + (off ? g : '');
    if (lv === 'red') return ['Stay out of the water today (' + why + '). Keep to the sand.', 'Not a swim day here (' + why + '). A walk along the strand is the better plan.', 'Rough at Kure today (' + why + '). Watch from the pier or the sand.'][i] + (cold && wf ? ' The water is ' + wf + ' as well.' : '');
    /* Below 60°F the water itself is the hazard, so the yellow text says so instead of inviting a swim */
    var cwhy = /^cold water/.test(why) ? '' : ' (' + why + ')';
    if (lv === 'yellow' && d.waterF != null && d.waterF < 60) return ['The water is ' + wf + ', too cold to swim without a wetsuit' + cwhy + '. A beach walk is the better plan.', 'At ' + wf + ' the water is too cold for a swim without a wetsuit' + cwhy + '. Good for a walk on the strand.', 'Water at ' + wf + ' is too cold for a swim without a wetsuit' + cwhy + '. The pier and the sand are the plan.'][i];
    if (lv === 'yellow') return ['Swim with care today (' + why + ') and stay close to shore.', 'Some caution here (' + why + '). Keep to waist depth.', 'Mixed at Kure (' + why + '). Shallow water only.'][i] + cw + g;
    if (cold && d.waveFt == null) return ['Wind ' + w + ' mph and the water is ' + wf + '. Wetsuit weather, or a beach walk.', 'A cold ' + wf + ' in the water today. Good for a long walk on the strand.', 'Water at ' + wf + ' today. A fine day for the pier and the sand.'][i] + (off ? g : '');
    if (cold) return ['Surf ' + ft + ' and wind ' + w + ' mph, but the water is ' + wf + '. Wetsuit weather, or a beach walk.', 'Quiet water at ' + ft + ', and a cold ' + wf + '. Good for a long walk on the strand.', 'Calm at ' + ft + ' with ' + wf + ' water. A fine day for the pier and the sand.'][i] + (off ? g : '');
    if (d.waveFt == null) return ['Light wind at ' + w + ' mph today.', 'Gentle conditions and ' + w + ' mph wind.', 'Calm conditions, with the pier close by.'][i] + g;
    return ['Easy surf at ' + ft + '.', 'Gentle conditions at ' + ft + ' and ' + w + ' mph wind.', 'Calm water at ' + ft + ', with the pier close by.'][i] + g;
  }
  var reports = {};
  function aiReport(d) {
    var k = d.beach.id; if (reports[k] && Date.now() - reports[k].at < TTL) return Promise.resolve(reports[k].t);
    return fetch('/.netlify/functions/concierge', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'report', context: summary(d) }) })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (x) { if (!x.text) throw 0; reports[k] = { at: Date.now(), t: x.text }; return x.text; }).catch(function () { return template(d); });
  }

  // ---- rendering ----
  function tideSvg(d, html) {
    var n = d.noaa; if (!n || n.hourly.length < 6) return '';
    var from = d.now - 6 * 3600000, to = d.now + 18 * 3600000, pts = n.hourly.filter(function (p) { return p.t >= from && p.t <= to; });
    if (pts.length < 4) return '';
    var vs = pts.map(function (p) { return p.v; }), mn = Math.min.apply(null, vs), mx = Math.max.apply(null, vs), W = 300, H = html ? 84 : 70, pad = 8;
    function X(t) { return (t - from) / (to - from) * W; } function Y(v) { return H - pad - (v - mn) / (mx - mn || 1) * (H - pad * 2); }
    /* Smooth curve through the hourly points (Catmull-Rom as cubic Beziers), so the tide reads as one wave, not a polyline */
    var P2 = pts.map(function (p) { return [X(p.t), Y(p.v)]; }), path = 'M' + P2[0][0].toFixed(1) + ' ' + P2[0][1].toFixed(1);
    for (var q = 0; q < P2.length - 1; q++) { var p0 = P2[q - 1] || P2[q], p1 = P2[q], p2 = P2[q + 1], p3 = P2[q + 2] || p2; path += ' C' + (p1[0] + (p2[0] - p0[0]) / 6).toFixed(1) + ' ' + (p1[1] + (p2[1] - p0[1]) / 6).toFixed(1) + ' ' + (p2[0] - (p3[0] - p1[0]) / 6).toFixed(1) + ' ' + (p2[1] - (p3[1] - p1[1]) / 6).toFixed(1) + ' ' + p2[0].toFixed(1) + ' ' + p2[1].toFixed(1); }
    var area = path + ' L' + X(pts[pts.length - 1].t).toFixed(1) + ' ' + H + ' L' + X(pts[0].t).toFixed(1) + ' ' + H + ' Z';
    var nowX = X(d.now), lab = '', hl = n.hilo.filter(function (p) { return p.t >= from && p.t <= to; });
    if (!html) hl.forEach(function (p) { lab += '<text x="' + Math.min(W - 34, Math.max(34, X(p.t))).toFixed(0) + '" y="' + (p.type === 'H' ? Math.max(9, Y(p.v) - 4) : Math.min(H - 2, Y(p.v) + 11)).toFixed(0) + '" text-anchor="middle">' + (p.type === 'H' ? 'H ' : 'L ') + t12(p.t).replace(':00', '').replace(' ', '') + '</text>'; });
    return '<svg class="tide-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Tide chart for the next 18 hours"><path class="ta" d="' + area + '"/><path class="tl" d="' + path + '"/><line class="tn" x1="' + nowX.toFixed(1) + '" x2="' + nowX.toFixed(1) + '" y1="0" y2="' + H + '"/><circle class="td" cx="' + nowX.toFixed(1) + '" cy="' + Y(d.tide && d.tide.height != null ? d.tide.height : vs[0]).toFixed(1) + '" r="4"/>' + lab + '</svg>' +
      (html && hl.length ? '<ol class="tide-hl">' + hl.map(function (p) { return '<li' + (p.t <= d.now ? ' class="past"' : '') + '><b>' + (p.type === 'H' ? 'High' : 'Low') + '</b> ' + t12(p.t) + '<span>' + p.v.toFixed(1) + ' ft</span></li>'; }).join('') + '</ol><p class="tide-key">Dashed line and dot: now. Chart runs from 6 hours ago to 18 hours ahead.</p>' : '');
  }
  function flagHtml(d) {
    var w = d.wind || 6, dur = Math.max(0.9, 3.2 - w * 0.09).toFixed(2);
    return '<div class="flagwrap" role="img" aria-label="' + esc(d.flag.label + ' estimate, ' + d.flag.meaning) + '"><div class="pole"></div><div class="flagcloth f-' + d.flag.level + '" style="--dur:' + dur + 's"></div></div>';
  }
  function tideBlock(d, html) {
    var t = d.tide, tideTxt = t && t.next ? (t.rising ? 'Rising' : 'Falling') + ', ' + (t.rising ? 'high' : 'low') + ' ' + t12(t.next.t) + ' (' + t.next.v.toFixed(1) + ' ft)' : 'n/a';
    return '<div class="bwt"><div class="tt"><b>Tide</b> ' + esc(tideTxt) + '</div>' + tideSvg(d, html) + '<small>' + (d.beach.id === 'wrightsville' ? 'NOAA tide station: Wrightsville Beach' : 'Tide from the nearest NOAA station: Wrightsville Beach') + '</small></div>';
  }
  function card(d, noTide, skip) {
    return '<article class="bwc" data-b="' + d.beach.id + '"><header><h3>' + esc(d.beach.name) + '</h3><span class="upd">Updated ' + t12(d.at) + '</span></header>' +
      '<div class="bwf">' + flagHtml(d) + '<div><b class="fl-' + d.flag.level + '">' + esc(d.flag.label) + '</b><span>' + esc(d.flag.meaning) + (d.flag.onlyOff ? '' : ' (estimate)') + '</span><ul>' + d.flag.why.filter(function (x) { return x !== skip; }).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div></div>' +
      '<p class="ai" data-ai>' + esc(template(d)) + '</p>' +
      '<dl class="bwg"><div><dt>Air</dt><dd>' + (d.temp != null ? Math.round(d.temp) + '&deg;F' : 'n/a') + '<small>' + esc(wxWord(d.code)) + '</small></dd></div>' +
      '<div><dt>Water</dt><dd>' + (d.waterF != null ? Math.round(d.waterF) + '&deg;F' : 'n/a') + '<small' + (d.waterSrc === 'model estimate' ? ' class="est"' : '') + '>' + (d.waterSrc === 'model estimate' ? 'model estimate' : (d.beach.id === 'wrightsville' ? 'NOAA pier' : 'Wrightsville pier') + (d.noaa && d.noaa.waterAt ? ', ' + t12(d.noaa.waterAt) : '')) + '</small></dd></div>' +
      '<div><dt>Surf</dt><dd>' + (d.waveFt != null ? d.waveFt.toFixed(1) + ' ft' : 'n/a') + '<small>' + esc(d.surf) + '</small></dd></div>' +
      '<div><dt>Wind</dt><dd>' + (d.wind != null ? Math.round(d.wind) + ' mph' : 'n/a') + '<small>' + esc(compass(d.windDir)) + (d.gust ? ', gusts ' + Math.round(d.gust) : '') + '</small></dd></div>' +
      '<div><dt>Rip risk</dt><dd>' + esc(d.flag.rip) + '<small>' + esc(d.flag.ripSrc || 'estimated') + '</small></dd></div>' +
      '<div><dt>UV now</dt><dd>' + (d.uv != null ? Math.round(d.uv) : 'n/a') + '<small>' + (d.sunset ? 'sunset ' + t12(new Date(d.sunset).getTime()) : '') + '</small></dd></div></dl>' +
      (noTide ? '' : tideBlock(d)) + '</article>';
  }
  function mount(el) {
    var ids = el.getAttribute('data-beachwx'), list = ids === 'all' || !ids ? [0, 1, 2] : [B.map(function (b) { return b.id; }).indexOf(ids)].filter(function (x) { return x > -1; });
    el.classList.add('bw-loading');
    Promise.all(list.map(get)).then(function (ds) {
      el.classList.remove('bw-loading');
      var ae = document.activeElement, refocus = ae && el.contains(ae) && ae.matches && ae.matches('.bw-tabs button') ? ae.getAttribute('data-b') : null;
      var once = ds.length > 1 && el.getAttribute('data-beachwx-tide') === 'once';
      /* One NWS coastal zone covers all three beaches, so a shared alert is said once above the cards, not three times */
      var a0 = ds[0].flag.alert, shared = once && a0 && ds.every(function (x) { return x.flag.alert === a0; }) ? 'NWS ' + a0 + ' in effect' : null;
      if (once && !el.getAttribute('data-bw-sel')) el.setAttribute('data-bw-sel', ds[0].beach.id);
      el.innerHTML = (shared ? '<p class="bw-shared fl-' + ds[0].flag.level + '"><b>National Weather Service ' + esc(a0) + '</b> in effect for all three beaches.</p>' : '') +
        (once ? '<div class="bw-tabs" role="group" aria-label="Choose a beach">' + ds.map(function (d) { return '<button type="button" data-b="' + d.beach.id + '" aria-pressed="' + (el.getAttribute('data-bw-sel') === d.beach.id) + '">' + esc(d.beach.name.replace(' Beach', '')) + '</button>'; }).join('') + '</div>' : '') +
        ds.map(function (d) { return card(d, once, shared); }).join('') + (once ? '<section class="bw-tide" aria-label="Tide for all three beaches"><h3>Tide, all three beaches</h3>' + tideBlock(ds[0], true) + '</section>' : '') + '<p class="bwn">Flags shown are ShoreList estimates from live wave, wind and weather data. They are not official lifeguard flags. Always follow the flags and instructions posted on the beach and never swim alone. Water temperature is measured at the NOAA station on Wrightsville Beach fishing pier unless marked model estimate. Surf height and period are forecast model values from Open-Meteo, not buoy readings. From April to October the National Weather Service also posts an official daily rip current risk in its <a href="https://forecast.weather.gov/product.php?site=ilm&amp;issuedby=ILM&amp;product=SRF">surf zone forecast</a>. See the water for yourself on the <a href="/cams">live beach cams</a>. ' + (ds.some(function (x) { return x.flag.incomplete; }) ? 'Some live readings are missing right now. Check the <a href="https://www.weather.gov/ilm/">National Weather Service Wilmington</a> beach and surf forecast. ' : '') + 'Data: NOAA, Open-Meteo, National Weather Service alerts' + (ds.some(function (x) { return !x.alertsChecked; }) ? ' (could not be reached just now, so official alerts are not counted in these flags)' : '') + '.</p>';
      if (refocus) { var fb = el.querySelector('.bw-tabs button[data-b="' + refocus + '"]'); if (fb) fb.focus(); }
      if (ds.some(function (x) { return !x.alertsChecked; })) { try { document.dispatchEvent(new Event('beachwx:alertsmissed')); } catch (e) {} }
      var live = ds[0];
      if (live) { window.__slSea = { wind: live.wind || 0, wave: live.waveFt || 0, tide: live.tide && live.tide.height, gust: live.gust, warn: ds.some(function (x) { return (x.alerts || []).some(function (e) { return /Warning$/.test(e); }); }), level: ds.reduce(function (a, x) { return ['green', 'yellow', 'red'].indexOf(x.flag.level) > ['green', 'yellow', 'red'].indexOf(a) ? x.flag.level : a; }, 'green'), waterF: live.waterF }; try { document.dispatchEvent(new Event('beachwx:ready')); } catch (e) {} }
      // The summary line is rule-based (template). No automatic AI calls on page view.
    }).catch(function () { el.classList.remove('bw-loading'); el.innerHTML = '<p class="bwn">Live conditions are unavailable right now. Follow the flags posted on the beach, and check the <a href="https://www.weather.gov/ilm/">National Weather Service Wilmington</a> forecast and, from April to October, its <a href="https://forecast.weather.gov/product.php?site=ilm&amp;issuedby=ILM&amp;product=SRF">surf zone forecast</a>.</p>'; });
  }
  window.ShoreWX = { get: get, beaches: B, summary: summary, flag: flag, template: template };
  function init() {
    var reports = Array.from(document.querySelectorAll('[data-beachwx]'));
    if (!reports.length) return;
    var mounted = [];
    function begin(el) { mounted.push(el); mount(el); }
    var observer = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        begin(entry.target);
      });
    }, { rootMargin: '320px' }) : null;
    reports.forEach(function (el) {
      if (observer && el.hasAttribute('data-beachwx-defer')) observer.observe(el);
      else begin(el);
    });
    function pick(el, id) { el.setAttribute('data-bw-sel', id); Array.prototype.forEach.call(el.querySelectorAll('.bw-tabs button'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-b') === id)); }); }
    reports.forEach(function (el) { el.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('.bw-tabs button'); if (b) pick(el, b.getAttribute('data-b')); }); });
    /* The hero location buttons on the weather page pick the same beach here */
    var hero = document.getElementById('wxTabs');
    if (hero) hero.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('button[data-i]'), i = b ? +b.getAttribute('data-i') - 1 : -1; if (B[i]) reports.forEach(function (el) { if (el.getAttribute('data-beachwx-tide') === 'once') pick(el, B[i].id); }); });
    var lastRun = Date.now();
    function refresh() { lastRun = Date.now(); mounted.forEach(mount); }
    setInterval(function () { if (!document.hidden) refresh(); }, TTL);
    /* A phone tab that comes back after a while gets fresh flags at once, not the old ones */
    document.addEventListener('visibilitychange', function () { if (!document.hidden && Date.now() - lastRun >= TTL) refresh(); });
    window.addEventListener('pageshow', function (e) { if (e.persisted) refresh(); });
    // When official alerts could not be reached, try again after a minute instead of waiting the full refresh.
    var retried = 0;
    document.addEventListener('beachwx:alertsmissed', function () { if (retried++ < 3) setTimeout(function () { if (!document.hidden) mounted.forEach(mount); }, 61000); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
