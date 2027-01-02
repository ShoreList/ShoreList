/* ShoreList home page behaviour below the hero: verified events list, experiences carousel,
   planner prompt demo and the live notes on the "Plan your visit" tiles.
   Everything here is progressive: the page reads fine if this file never loads. */
(function () {
  'use strict';
  var d = document, w = window;
  var reduce = w.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function track(n, p) { try { if (typeof w.gtag === 'function') w.gtag('event', n, p || {}); } catch (e) {} }

  /* ---------- dates, always in Wilmington time ---------- */
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function todayNY() {
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
    catch (e) { var n = new Date(); return n.getFullYear() + '-' + ('0' + (n.getMonth() + 1)).slice(-2) + '-' + ('0' + n.getDate()).slice(-2); }
  }
  function utc(s) { var p = s.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])); }
  function plus(s, n) { return new Date(utc(s).getTime() + n * 864e5).toISOString().slice(0, 10); }
  function short(s) { var x = utc(s); return MON[x.getUTCMonth()] + ' ' + x.getUTCDate(); }

  /* ---------- what's on: next six events from the verified feed ---------- */
  function evening(e) {
    var m = /^(\d+):(\d\d)\s*([AP])M$/i.exec(e.time || '');
    if (!m) return false;
    var mins = ((+m[1] % 12) + (/p/i.test(m[3]) ? 12 : 0)) * 60 + +m[2];
    return mins >= 16 * 60;
  }
  /* An event has its own page only when its source was checked (same rule as tools/build-events-pages.mjs). */
  function checked(e) { return !!e.verified || e.source !== 'curated'; }
  /* Visible venue text: drop editor notes such as "(exact location not stated on source)"; the event page keeps the detail. */
  function place(v) { v = String(v || '').replace(/\s*\([^)]*\b(source|stated|confirm|tbd|tba)\b[^)]*\)/gi, '').trim(); return /^[A-Z]{2}$/.test(v) ? '' : v; }
  /* One row style for all three lists. mode: true = tonight, false = this weekend, 'up' = Coming up (dated, may link out). */
  function railCard(e, today, mode) {
    var night = mode === true, up = mode === 'up', own = !up || checked(e);
    var page = own ? '/events/' + String(e.id).toLowerCase() : e.url, multi = e.end !== e.start, k, v;
    var t = /^(\d+:\d\d)\s*([AP]M)$/i.exec(e.time || '');
    if (night) { k = t ? t[1] : 'Tonight'; v = t ? t[2].toUpperCase() : ''; }
    else if (multi) { k = e.start <= today ? 'Through' : short(e.start); v = e.start <= today ? short(e.end) : 'to ' + short(e.end); }
    else if (up) { k = short(e.start); v = DOW[utc(e.start).getUTCDay()]; }
    else { k = DOW[utc(e.start).getUTCDay()]; v = e.time || short(e.start); }
    var venue = place(e.venue), meta = [e.cat, e.area].filter(Boolean).join(' · ');
    var at = venue + (multi && night ? ' · through ' + short(e.end) : '');
    if (up && !multi && e.time) at += (at ? ' · ' : '') + e.time;
    var times = (e.sched || '').toLowerCase().match(/\d{1,2}(?::\d\d)? ?[ap]m/g) || [];
    /* Skip "from 7:30 PM" when the schedule has shows at different times (a Sunday matinee, say). */
    if (!night && multi && e.time && times.filter(function (t, i) { return times.indexOf(t) === i; }).length < 2) at += (at ? ' · ' : '') + 'from ' + e.time;
    return '<li><a class="tn-row" href="' + esc(page) + '"' + (own ? '' : ' target="_blank" rel="noopener"') + ' data-id="' + esc(e.id) + '"><span class="tn-when"><b>' + esc(k) + '</b>' + (v ? ' <small>' + esc(v) + '</small>' : '') + '</span> ' +
      '<span class="tn-what">' + (meta ? '<small>' + esc(meta) + '</small> ' : '') + '<b>' + esc(e.title) + '</b>' + (at ? '<span>' + esc(at) + '</span>' : '') + '</span>' +
      '<svg class="tn-go" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a></li>';
  }
  /* Sunset for Wilmington, NC from the standard solar equations (NOAA approximation, within a minute or two). */
  function sunset(day) {
    var rad = Math.PI / 180, lat = 34.2257, lon = -77.9447;
    var n = utc(day).getTime() / 864e5 + 2440587.5 - 2451545 + 0.0008 + 0.5, js = n - lon / 360;
    var M = (357.5291 + 0.98560028 * js) % 360, C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad);
    var L = (M + C + 180 + 102.9372) % 360, jt = 2451545 + js + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * L * rad);
    var dec = Math.asin(Math.sin(L * rad) * Math.sin(23.4397 * rad));
    var cw = (Math.sin(-0.833 * rad) - Math.sin(lat * rad) * Math.sin(dec)) / (Math.cos(lat * rad) * Math.cos(dec));
    if (cw < -1 || cw > 1) return '';
    var set = new Date((jt + Math.acos(cw) / rad / 360 - 2440587.5) * 864e5);
    try { return new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' }).format(set); } catch (x) { return ''; }
  }
  /* Multi-day listings: read the schedule text. It fails open: wording we cannot read counts as running, so a listing is never hidden by a phrase.
     For tonight (night = true) the answer is the evening start time it found, true when it runs but the text gives no evening time, or false. */
  var DAYS = 'Sun|Mon|Tue|Wed|Thu|Fri|Sat', MONS = MON.join('|'), DASH = '\\s*[-\\u2013\\u2014]\\s*';
  var DATES = new RegExp('\\b(' + MONS + ')\\.? (\\d{1,2})((?:\\s*(?:,? and|,|&|or|to|through|' + DASH + ')\\s*\\d{1,2}(?![\\d:]|\\s*[ap]\\.?m))*)(?:,\\s*\\d{4})?', 'g');
  function eve(txt) {
    txt = String(txt || '').replace(/\bnoon\b/gi, '12 pm').replace(DATES, ' ');
    var t, tr = /(?:^|[^\d:])(\d{1,2})(?::(\d\d))?\s*(?:([ap])\.?m\b)?(?:\s*(?:to|until|[-–—])\s*(\d{1,2})(?::\d\d)?\s*(?:([ap])\.?m\b)?)?/gi, any = false;
    while ((t = tr.exec(txt))) {
      var h = +t[1], ap = t[3];
      if (h < 1 || h > 12) continue;
      if (!ap && t[5]) ap = +t[4] < h && h !== 12 ? 'a' : t[5];
      if (!ap) ap = (/([ap])\.?m\b/i.exec(txt.slice(t.index + t[0].length)) || [])[1];
      if (!ap) continue;
      any = true;
      if (/p/i.test(ap) && h % 12 >= 4) return h + ':' + (t[2] || '00') + ' PM';
    }
    return !any;
  }
  function inDays(g, x) {
    var a = DOW.indexOf(g[1]), b = g[2] ? DOW.indexOf(g[2]) : a;
    return g[2] ? (a <= b ? x >= a && x <= b : x >= a || x <= b) : [g[1]].concat((g[3] || '').match(/\w{3}/g) || []).indexOf(DOW[x]) >= 0;
  }
  function runsOn(e, day, night) {
    if (e.start === e.end) return true;
    var s = (e.sched || '').replace(/\b(Sun|Mon|Tue|Wed|Thu|Fri|Sat)(?:s|days?|nesdays?|sdays?|rsdays?|urdays?|rs)?\.?(?=\W|$)/g, '$1');
    var d = utc(day), mon = MON[d.getUTCMonth()], dd = +d.getUTCDate(), x = d.getUTCDay(), m, n, re;
    var not = /\((?:not|no shows?|closed) ([^)]*)\)/i.exec(s);
    if (not) { DATES.lastIndex = 0; while ((m = DATES.exec(not[1]))) if (hasDate(m)) return false; s = s.replace(not[0], ''); }
    function hasDate(c) {
      if (c[1] !== mon) return false;
      var nums = [+c[2]], ops = [], r2 = /\s*(,? and|,|&|or|to|through|[-–—])\s*(\d{1,2})/g;
      while ((n = r2.exec(c[3] || ''))) { ops.push(/^(to|through|[-–—])$/.test(n[1].trim()) ? 'r' : 'l'); nums.push(+n[2]); }
      for (var i = 0; i < nums.length; i++) { if (nums[i] === dd) return true; if (ops[i] === 'r' && dd > nums[i] && dd < nums[i + 1]) return true; }
      return false;
    }
    /* Dated listings: "Dec 11, 12 and 13; 6:30 pm", "Dec 11 and 12 at 7 pm, Dec 13 at 2 pm", "extra shows Sat Dec 12 2 pm". */
    var lead = new RegExp('^(?:' + DAYS + ')?,?\\s*(?:' + MONS + ')\\.? \\d').test(s), dated = false;
    DATES.lastIndex = 0;
    while ((m = DATES.exec(s))) {
      if (/(?:through|until|thru|by)\s*$/i.test(s.slice(0, m.index))) continue;
      dated = true;
      if (!hasDate(m)) continue;
      if (!night) return true;
      DATES.lastIndex = m.index + m[0].length;
      var next = DATES.exec(s), seg = s.slice(m.index + m[0].length, next ? next.index : s.length);
      var ev = eve(seg);
      if (ev) return ev;
      DATES.lastIndex = next ? next.index : s.length;
    }
    var body = s.replace(DATES, ' ');
    if (lead || (dated && !new RegExp('\\b(?:' + DAYS + '|Daily|Nightly)\\b').test(body))) return false;
    /* Day groups, each with its own times: "Fri and Sat 7:30 pm, Sun 2 pm", "Every Thu to Sat at 8 pm". */
    body = body.replace(new RegExp('^[A-Za-z ]*?\\b(?=(?:' + DAYS + ')\\b)'), '');
    if (new RegExp('^(?:' + DAYS + ')\\b').test(body)) {
      re = new RegExp('\\b(' + DAYS + ')(?:(?: to | through |' + DASH + ')(' + DAYS + ')|((?:(?:,| and| &) (?:' + DAYS + '))*))\\b([^;]*?)(?=(?:,|;)?\\s*\\b(?:' + DAYS + ')\\b|;|$)', 'g');
      while ((m = re.exec(body))) if (inDays(m, x)) { var r = night ? eve(m[4]) : true; if (r) return r; }
      return false;
    }
    var rg = new RegExp('\\b(' + DAYS + ')(?: to | through |' + DASH + ')(' + DAYS + ')\\b').exec(s);
    if (rg && !inDays(rg, x)) return false;
    return night ? eve(body) || true : true;
  }
  function fillRails(all, today) {
    var tn = d.getElementById('tn-list'), we = d.getElementById('we-list');
    if (!tn || !we) return null;
    var dow = utc(today).getUTCDay();
    var fri = plus(today, (5 - dow + 7) % 7), sun = plus(fri, 2);
    if (dow === 5) fri = today;
    if (dow === 6) { fri = plus(today, -1); sun = plus(today, 1); }
    if (dow === 0) { fri = plus(today, -2); sun = today; }
    var src = all.filter(checked);
    var tonight = [];
    src.forEach(function (e) {
      if (e.start > today || e.end < today) return;
      var r = runsOn(e, today, true), t = typeof r === 'string' ? r : e.time;
      if (!r || !evening({ time: t })) return;
      if (t !== e.time) { var c = {}; for (var k in e) c[k] = e[k]; c.time = t; e = c; }
      tonight.push(e);
    });
    tonight.sort(function (a, b) { return clockMin(a.time) - clockMin(b.time); });
    var seen = {}, from = today > fri ? today : fri;
    if (today >= fri) tonight.slice(0, 4).forEach(function (e) { seen[e.id] = 1; seen.any = 1; });
    var weekend = src.filter(function (e) {
      if (e.start > sun || e.end < from || seen[e.id]) return false;
      for (var dd = from; dd <= sun; dd = plus(dd, 1)) if (e.start <= dd && e.end >= dd && runsOn(e, dd)) return true;
      return false;
    });
    weekend.sort(function (a, b) {
      var am = a.start < fri && a.end !== a.start ? 1 : 0, bm = b.start < fri && b.end !== b.start ? 1 : 0;
      if (am !== bm) return am - bm;
      if (am && a.end !== b.end) return a.end < b.end ? -1 : 1;
      if (a.start !== b.start) return a.start < b.start ? -1 : 1;
      if (!!a.time !== !!b.time) return a.time ? -1 : 1;
      return clockMin(a.time) - clockMin(b.time);
    });
    var x = utc(today), dl = d.querySelector('[data-tn="date"]'), wl = d.querySelector('[data-tn="weekend"]'), sl = d.querySelector('[data-tn="sun"]');
    if (dl) dl.textContent = DOW[x.getUTCDay()] + ', ' + short(today);
    if (wl) wl.textContent = from === sun ? short(sun) : short(from) + ' to ' + (from.slice(5, 7) === sun.slice(5, 7) ? String(utc(sun).getUTCDate()) : short(sun));
    var ss = sunset(today);
    if (sl && ss) { sl.lastChild.textContent = 'Sunset ' + ss; sl.title = 'Calculated for Wilmington, NC'; sl.hidden = false; }
    tn.innerHTML = tonight.length ? tonight.slice(0, 4).map(function (e) { return railCard(e, today, true); }).join('') : '<li class="tn-note">Nothing timed is on the calendar for this evening yet.</li>';
    /* Spread the six rows across the weekend: at most two a day first, then fill, so Saturday and Sunday are not crowded out by a busy Friday. */
    var dayOf = function (e) { var d = String(e.start).slice(0, 10), f = String(from).slice(0, 10); return d > f ? d : f; }, perDay = {}, pick = [], rest = [];
    weekend.forEach(function (e) { var k = dayOf(e); perDay[k] = (perDay[k] || 0) + 1; (perDay[k] <= 2 ? pick : rest).push(e); });
    pick = pick.concat(rest).slice(0, 6);
    weekend = weekend.filter(function (e) { return pick.indexOf(e) >= 0; }).concat(weekend.filter(function (e) { return pick.indexOf(e) < 0; }));
    we.innerHTML = weekend.length ? weekend.slice(0, 6).map(function (e) { return railCard(e, today, false); }).join('') : '<li class="tn-note">' + (seen.any ? 'The rest of this weekend is in the Tonight list. ' : 'No weekend listings are on the calendar yet. ') + '<a href="/events">Open the events guide</a>.</li>';
    tn.removeAttribute('aria-busy');
    we.removeAttribute('aria-busy');
    return { sun: sun, count: weekend.length + (today >= fri ? Math.min(tonight.length, 4) : 0) };
  }
  function clockMin(t) { var m = /^(\d+):(\d\d)\s*([AP])M$/i.exec(t || ''); return m ? ((+m[1] % 12) + (/p/i.test(m[3]) ? 12 : 0)) * 60 + +m[2] : 1440; }
  function loadEvents(list) {
    var today = todayNY(), dow = utc(today).getUTCDay();
    var sat = dow === 0 ? today : plus(today, 6 - dow), sun = dow === 0 ? today : plus(sat, 1);
    function fail() {
      list.innerHTML = '<li class="tn-note">The live list did not load just now. The full calendar is on the <a href="/events">events guide</a>.</li>';
      ['tn-list', 'we-list'].forEach(function (id) {
        var el = d.getElementById(id);
        if (!el) return;
        el.innerHTML = '<li class="tn-note">The live list did not load just now. <a href="/events">Open the events guide</a>.</li>';
        el.removeAttribute('aria-busy');
      });
    }
    function clock(t) { var m = /^(\d+):(\d\d)\s*([AP])M$/i.exec(t || ''); return m ? ((+m[1] % 12) + (/p/i.test(m[3]) ? 12 : 0)) * 60 + +m[2] : 1440; }
    fetch('/events-data.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (data) {
      var all = (data.events || []).filter(function (e) { return e && e.title && e.url && /^\d{4}-\d\d-\d\d$/.test(e.start || '') && /^https?:\/\//.test(e.url) && (e.end || (e.end = e.start)) >= today; });
      all.sort(function (x, y) {
        var a = x.start < today ? today : x.start, b = y.start < today ? today : y.start;
        if (a !== b) return a < b ? -1 : 1;
        var mx = x.end !== x.start, my = y.end !== y.start;
        if (mx !== my) return mx ? 1 : -1;
        if (x.start !== y.start) return x.start > y.start ? -1 : 1;
        return clock(x.time) - clock(y.time);
      });
      if (!all.length) { fail(); return; }
      var rails = fillRails(all, today);
      /* Coming up starts after the weekend the rails already cover, so no event shows twice. */
      var next = rails ? all.filter(function (e) { return e.start > rails.sun; }) : all;
      list.innerHTML = (next.length ? next : all).slice(0, 6).map(function (e) { return railCard(e, today, 'up'); }).join('');
      list.removeAttribute('aria-busy');
      var wk = all.filter(function (e) { return e.start <= sun && e.end >= sat; }).length, t = d.querySelector('[data-plan="weekend"]');
      if (t && wk) { t.textContent = wk + (wk === 1 ? ' event listed' : ' events listed') + (dow === 0 ? ' today' : ' this weekend'); t.classList.add('live'); }
    }).catch(fail);
    list.addEventListener('click', function (ev) { var a = ev.target.closest && ev.target.closest('a.tn-row'); if (a) track('home_event_click', { id: a.getAttribute('data-id') }); });
  }

  var eventList = d.getElementById('hx-events');
  if (eventList && w.fetch) {
    if ('IntersectionObserver' in w) {
      var eventObserver = new IntersectionObserver(function (entries) {
        if (!entries.some(function (en) { return en.isIntersecting; })) return;
        eventObserver.disconnect();
        loadEvents(eventList);
      }, { rootMargin: '500px' });
      eventObserver.observe(eventList);
      var rails = d.getElementById('tonight-rails');
      if (rails) eventObserver.observe(rails);
    } else loadEvents(eventList);
  }

  /* ---------- Ask ShoreList: hero bar and chips open the concierge palette with the question filled in ---------- */
  function ask(e) {
    var a = e.target.closest && e.target.closest('[data-ask]');
    if (!a || !w.ShorePlus) return;
    if (e.type === 'keydown' && e.key !== ' ' && e.key !== 'Spacebar') return;
    e.preventDefault();
    w.ShorePlus.open('hero');
    var q = a.getAttribute('data-ask'), inp = d.getElementById('sp-input');
    if (q && inp) { inp.value = q; inp.dispatchEvent(new Event('input', { bubbles: true })); }
  }
  d.addEventListener('click', ask);
  d.addEventListener('keydown', ask);
  /* With the palette ready these open a dialog, so announce them as buttons; without it they stay links to the planner. */
  if (w.ShorePlus) [].forEach.call(d.querySelectorAll('[data-ask]'), function (a) { a.setAttribute('role', 'button'); a.setAttribute('aria-haspopup', 'dialog'); });
  /* ---------- live conditions: hero HUD, Plan your visit readout and weather note (shared ShoreWX feed, Wrightsville) ---------- */
  (function () {
    var note = d.querySelector('[data-plan="weather"]'), hud = d.querySelector('.hero-hud'), card = d.querySelector('.pv-wx');
    if (!note && !hud && !card) return;
    function set(root, attr, key, txt) { if (!root) return; var el = root.querySelector('[' + attr + '="' + key + '"]'); if (el) el.textContent = txt; }
    function tm(ms) { var d = new Date(ms), h = d.getHours(), m = d.getMinutes(), ap = h >= 12 ? 'PM' : 'AM'; h = h % 12; if (!h) h = 12; return h + ':' + (m < 10 ? '0' : '') + m + ' ' + ap; }
    /* Keep the last real reading on screen. A missing live field must not blank the cell or write -- or ~. */
    function paint(v) {
      if (!hud) return;
      ['air', 'water', 'surf', 'tide'].forEach(function (k) {
        var b = hud.querySelector('[data-hud="' + k + '"]');
        if (!b || !v[k] || v[k] === '--' || String(v[k]).indexOf('~') >= 0) return;
        b.textContent = v[k];
        b.parentNode.hidden = false;
      });
      hud.classList.add('is-live');
    }
    function go() {
      w.ShoreWX.get(0).then(function (x) {
        if (!x || x.temp == null) return;
        var noaaWater = x.waterF != null && x.waterSrc !== 'model estimate', air = Math.round(x.temp) + '\u00b0',
          water = noaaWater ? Math.round(x.waterF) + '\u00b0' : null,
          surf = x.waveFt != null ? x.waveFt.toFixed(1) + ' ft' : null, t = x.tide && x.tide.next,
          tide = t ? (x.tide.rising ? 'High ' : 'Low ') + tm(t.t) : null;
        if (!water && x.waterF != null && hud) {
          var held = hud.querySelector('[data-hud="water"]');
          if (!held || !/^\d+\u00b0$/.test(String(held.textContent || '').trim())) water = Math.round(x.waterF) + '\u00b0';
        }
        var shownWater = water || (hud && hud.querySelector('[data-hud="water"]') && hud.querySelector('[data-hud="water"]').textContent) || null;
        var shownTide = tide || (hud && hud.querySelector('[data-hud="tide"]') && hud.querySelector('[data-hud="tide"]').textContent) || null;
        var v = { air: air, water: shownWater, surf: surf, tide: shownTide, tideAt: t ? +new Date(t.t) : 0, at: Date.now() };
        paint(v);
        try { w.localStorage.setItem('sl-hud', JSON.stringify(v)); } catch (e) {}
        set(card, 'data-pv', 'air', air);
        if (note) {
          note.textContent = 'Now ' + Math.round(x.temp) + '\u00b0F' + (surf ? ', surf ' + surf : '') + (t ? ', tide ' + (x.tide.rising ? 'rising' : 'falling') : '') + ' at Wrightsville.';
          note.classList.add('live');
        }
      }).catch(function () {});
    }
    (function wait(n) { if (w.ShoreWX && w.ShoreWX.get) go(); else if (n < 50) setTimeout(function () { wait(n + 1); }, 400); })(0);
  })();

  /* ---------- plan your visit: staggered reveal ---------- */
  (function () {
    var band = d.querySelector('.hx-plan-band'), items = band ? [].slice.call(band.querySelectorAll('.pv-grid > li')) : [];
    if (!items.length) return;
    if (!reduce && 'IntersectionObserver' in w) {
      band.classList.add('pv-reveal');
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          var i = items.indexOf(en.target);
          en.target.style.transitionDelay = (Math.max(0, i) % 4) * 70 + 'ms';
          en.target.classList.add('pv-in');
          io.unobserve(en.target);
        });
      }, { rootMargin: '0px 0px -8% 0px' });
      items.forEach(function (li) { io.observe(li); });
      setTimeout(function () { items.forEach(function (li) { li.classList.add('pv-in'); }); }, 4000);
    }
  })();

  /* ---------- experiences carousel: arrows, dots, optional slow auto-advance with a pause control ---------- */
  (function () {
    var track_ = d.getElementById('wkTrack'), dotsBox = d.getElementById('wkDots');
    if (!track_ || !dotsBox) return;
    var cards = [].slice.call(track_.children);
    if (!cards.length) return;
    var idx = 0, timer = null, hold = false, playing = !reduce;
    var prev = d.getElementById('wkPrev'), next = d.getElementById('wkNext'), play = d.getElementById('wkPlay');
    var dots = cards.map(function (c, i) {
      var b = d.createElement('button');
      b.type = 'button'; b.className = 'hx-dot';
      b.setAttribute('aria-label', 'Show experience ' + (i + 1) + ' of ' + cards.length);
      b.addEventListener('click', function () { go(i); restart(); });
      dotsBox.appendChild(b); return b;
    });
    function mark() { dots.forEach(function (b, i) { b.setAttribute('aria-current', i === idx ? 'true' : 'false'); }); }
    function go(i) {
      idx = (i + cards.length) % cards.length;
      var x = cards[idx].offsetLeft - track_.offsetLeft;
      if (x > track_.scrollWidth - track_.clientWidth) x = track_.scrollWidth - track_.clientWidth;
      try { track_.scrollTo({ left: x, behavior: reduce ? 'auto' : 'smooth' }); } catch (e) { track_.scrollLeft = x; }
      mark();
    }
    function tick() { if (!hold && !d.hidden) go(idx + 1); }
    function restart() { if (timer) clearInterval(timer); timer = playing ? setInterval(tick, 6000) : null; }
    function setPlay(v) {
      playing = v; restart();
      if (play) { play.setAttribute('aria-pressed', String(!v)); play.setAttribute('aria-label', v ? 'Pause the carousel' : 'Play the carousel'); play.classList.toggle('paused', !v); }
    }
    if (prev) prev.addEventListener('click', function () { go(idx - 1); restart(); });
    if (next) next.addEventListener('click', function () { go(idx + 1); restart(); });
    if (play) { if (reduce) play.hidden = true; play.addEventListener('click', function () { setPlay(!playing); }); }
    ['mouseenter', 'touchstart', 'focusin'].forEach(function (e) { track_.addEventListener(e, function () { hold = true; }, { passive: true }); });
    ['mouseleave', 'focusout'].forEach(function (e) { track_.addEventListener(e, function () { hold = false; }); });
    var st = null;
    track_.addEventListener('scroll', function () {
      if (st) clearTimeout(st);
      st = setTimeout(function () {
        var best = 0, bd = Infinity, end = track_.scrollLeft >= track_.scrollWidth - track_.clientWidth - 2;
        cards.forEach(function (c, i) { var q = Math.abs((c.offsetLeft - track_.offsetLeft) - track_.scrollLeft); if (q < bd) { bd = q; best = i; } });
        if (end && idx > best) best = idx;
        idx = best; mark();
      }, 120);
    }, { passive: true });
    mark(); setPlay(playing);
    /* only run the timer while the carousel is on screen */
    if ('IntersectionObserver' in w) new IntersectionObserver(function (es) { hold = !es[0].isIntersecting; }, { threshold: .25 }).observe(track_);
  })();

  /* ---------- planner prompt demo ---------- */
  (function () {
    var el = d.getElementById('typewriter-text');
    if (!el) return;
    var P = ['Romantic weekend for 2. We love sunsets and the water...', 'Family trip with kids: adventure, nature, and fun...', 'Bachelor party for 6. Max adrenaline. Flexible budget...', 'Solo traveler, one day, show me the real Wilmington...'];
    var txt = d.createElement('span'), cur = d.createElement('span');
    cur.className = 'pc-cursor'; cur.setAttribute('aria-hidden', 'true');
    el.textContent = ''; el.appendChild(txt); el.appendChild(cur);
    if (reduce) { txt.textContent = P[0]; cur.remove(); return; }
    var pi = 0, n = 0, del = false, on = false, t = null;
    function step() {
      var p = P[pi];
      if (!on) { t = null; return; }
      if (!del) { n++; txt.textContent = p.slice(0, n); if (n === p.length) { del = true; t = setTimeout(step, 2200); return; } }
      else { n--; txt.textContent = p.slice(0, n); if (n === 0) { del = false; pi = (pi + 1) % P.length; t = setTimeout(step, 400); return; } }
      t = setTimeout(step, del ? 25 : 50);
    }
    if ('IntersectionObserver' in w) new IntersectionObserver(function (es) { on = es[0].isIntersecting; if (on && !t) step(); }, { threshold: .2 }).observe(el);
    else { on = true; step(); }
  })();
})();
