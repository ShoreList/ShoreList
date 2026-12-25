/* Wilmington Right Now deck: pins, tonight, shop, and instant Ask ShoreList cards. */
(function () {
  if (window.__heroDeck) return;
  window.__heroDeck = 1;
  var d = document;
  var deck = d.getElementById('coast-map') || d.getElementById('hero-deck') || d.getElementById('hero');
  if (!deck || !window.CoastalKnowledge) return;
  var K = window.CoastalKnowledge;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  var SPOTS = [
    { id: 'downtown', name: 'Downtown Wilmington', wx: null, vibe: 'Riverfront and the historic district. Ocean numbers on this page are the Wrightsville reading, not the river.', cta: 'Riverwalk guide', href: '/guides/wilmington-riverwalk' },
    { id: 'wrightsville', name: 'Wrightsville Beach', wx: 0, vibe: 'Closest ocean beach to downtown.', cta: 'Wrightsville Beach guide', href: '/wrightsville-beach' },
    { id: 'carolina', name: 'Carolina Beach', wx: 1, vibe: 'Boardwalk town on Pleasure Island.', cta: 'Boardwalk guide', href: '/carolina-beach-boardwalk' },
    { id: 'kure', name: 'Kure Beach', wx: 2, vibe: 'Quieter end of Pleasure Island.', cta: 'Crabbing guide', href: '/guides/crabbing-kure-beach-carolina-beach-nc' },
    { id: 'masonboro', name: 'Masonboro Island', wx: 0, vibe: 'Boat-in barrier island. The surf figure is the Wrightsville reading, the nearest live beach in this report.', cta: 'Masonboro guide', href: '/guides/masonboro-island-visitor-guide' }
  ];
  var byId = {};
  SPOTS.forEach(function (s) { byId[s.id] = s; });

  var spotGen = 0;
  var spotTitle = d.getElementById('spot-title');
  var spotText = d.getElementById('spot-text');
  var spotCta = d.getElementById('spot-cta');
  var verdict = d.querySelector('[data-hud="verdict"]');
  var live = null;

  function hourET() {
    try { return parseInt(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hour12: false, timeZone: 'America/New_York' }).format(new Date()), 10); }
    catch (e) { return new Date().getHours(); }
  }
  function partOfDay() {
    var h = hourET();
    if (h < 11) return 'Morning';
    if (h < 17) return 'Afternoon';
    if (h < 20) return 'Evening';
    return 'Tonight';
  }
  function tideClock(ms) {
    try { return new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' }); }
    catch (e) { return ''; }
  }
  function paintHud(x) {
    if (!x || x.temp == null) return;
    var hud = d.querySelector('.hero-hud');
    if (!hud) return;
    var est = x.waterSrc === 'model estimate';
    var next = x.tide && x.tide.next;
    var fields = {
      air: Math.round(x.temp) + '\u00b0',
      water: x.waterF != null ? (est ? '~' : '') + Math.round(x.waterF) + '\u00b0' : '',
      surf: x.waveFt != null ? x.waveFt.toFixed(1) + ' ft' : '',
      tide: next ? (x.tide.rising ? 'High ' : 'Low ') + tideClock(next.t) : '',
      verdict: verdictFor(x)
    };
    Object.keys(fields).forEach(function (k) {
      var b = hud.querySelector('[data-hud="' + k + '"]');
      if (b && fields[k]) b.textContent = fields[k];
    });
    hud.classList.add('is-live');
    live = x;
    function telem(k, v) { var el = d.querySelector('[data-telem="' + k + '"]'); if (el && v) el.textContent = v; }
    telem('air', Math.round(x.temp) + '\u00b0');
    telem('water', x.waterF != null ? (est ? '~' : '') + Math.round(x.waterF) + '\u00b0' : '');
    var launchPlace = d.querySelector('[data-telem-place]');
    if (launchPlace) launchPlace.setAttribute('data-loaded', '');
    telem('surf', x.waveFt != null ? x.waveFt.toFixed(1) + ' ft' : '');
    try { d.dispatchEvent(new CustomEvent('shore:hud', { detail: { air: Math.round(x.temp) } })); } catch (e) {}
  }
  function verdictFor(x) {
    if (!x || x.temp == null) return 'Reading the live beach feed.';
    var code = x.code || 0, ft = x.waveFt, temp = x.temp;
    var line;
    if (code >= 95) line = 'Storms nearby. Stay off the water.';
    else if (code >= 61) line = partOfDay() + ' rain. A good indoor hour.';
    else if (ft != null && ft >= 4) line = 'Surf is up. Read the beach report before you swim.';
    else if (ft != null && ft >= 2.5) line = partOfDay() + ' with a little surf on the sand.';
    else if (temp >= 85) line = 'Warm ' + partOfDay().toLowerCase() + '. Easy water hours if the report stays calm.';
    else if (temp < 50) line = 'Cold air. Dress for the walk.';
    else if (partOfDay() === 'Tonight' || partOfDay() === 'Evening') line = 'Quiet ' + partOfDay().toLowerCase() + ' on the coast.';
    else line = 'Fair ' + partOfDay().toLowerCase() + ' on the beaches.';
    var bits = [];
    bits.push('air ' + Math.round(temp) + '\u00b0');
    if (x.waterF != null) bits.push('water ' + Math.round(x.waterF) + '\u00b0');
    if (ft != null) bits.push('surf ' + ft.toFixed(1) + ' ft');
    if (x.tide && x.tide.next) bits.push(x.tide.rising ? 'tide rising' : 'tide falling');
    return line + ' ' + bits.join(', ') + '. Estimate, not a lifeguard flag.';
  }
  function lineFrom(x, nearest) {
    if (!x || x.temp == null) return 'Live beach numbers are still loading.';
    var t = Math.round(x.temp) + '\u00b0 air';
    if (x.waterF != null) t += ', water ' + Math.round(x.waterF) + '\u00b0';
    if (x.waveFt != null) t += ', surf ' + x.waveFt.toFixed(1) + ' ft';
    if (nearest) t += ' (Wrightsville reading)';
    return t + '. Estimate, not a lifeguard flag.';
  }
  function paintSpot(id) {
    var token = ++spotGen;
    var s = byId[id] || SPOTS[0];
    [].forEach.call(deck.querySelectorAll('.pin'), function (b) {
      var on = b.getAttribute('data-spot') === s.id;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (spotTitle) spotTitle.textContent = s.name;
    if (spotCta) { spotCta.textContent = s.cta; spotCta.href = s.href; }
    var idx = s.wx;
    if (idx == null || !window.ShoreWX) {
      if (spotText) spotText.textContent = s.vibe;
      return;
    }
    window.ShoreWX.get(idx).then(function (x) {
      if (token !== spotGen) return;
      live = x;
      if (spotText) spotText.textContent = s.vibe + ' ' + lineFrom(x, s.id === 'masonboro' || s.id === 'downtown');
      if (s.wx === 0) paintHud(x);
    }).catch(function () { if (spotText) spotText.textContent = s.vibe; });
  }
  deck.addEventListener('click', function (e) {
    var pin = e.target.closest && e.target.closest('.pin');
    if (!pin) return;
    paintSpot(pin.getAttribute('data-spot'));
  });
  deck.addEventListener('mouseover', function (e) {
    var pin = e.target.closest && e.target.closest('.pin');
    if (pin) paintSpot(pin.getAttribute('data-spot'));
  });
  paintSpot('wrightsville');
  (function wait(n) {
    if (window.ShoreWX && window.ShoreWX.get) {
      window.ShoreWX.get(0).then(function (x) { paintHud(x); paintSpot(deck.querySelector('.pin.is-on') ? deck.querySelector('.pin.is-on').getAttribute('data-spot') : 'wrightsville'); }).catch(function () {});
    } else if (n < 40) setTimeout(function () { wait(n + 1); }, 400);
  })(0);

  function todayET() {
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date()); }
    catch (e) { return ''; }
  }
  function nowMinET() {
    try {
      var p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
      var h = 0, m = 0;
      p.forEach(function (x) { if (x.type === 'hour') h = +x.value % 24; if (x.type === 'minute') m = +x.value; });
      return h * 60 + m;
    } catch (e) { return 0; }
  }
  function nextDay(iso) {
    var t = Date.parse(iso + 'T12:00:00Z');
    return isNaN(t) ? '' : new Date(t + 864e5).toISOString().slice(0, 10);
  }
  function clock(t) { var m = /^(\d+):(\d\d)\s*([AP])M$/i.exec(t || ''); return m ? ((+m[1] % 12) + (/p/i.test(m[3]) ? 12 : 0)) * 60 + +m[2] : 2400; }
  /* tonight-pick:start */
  // Picks what the Tonight card shows: an event still to come today, else tomorrow's first one.
  // A timed event counts as still on for 45 minutes after it starts; an untimed one until 8 PM.
  function pickTonight(events, today, tomorrow, nowMin) {
    function on(day) { return function (e) { return e && e.title && e.start && e.start <= day && (e.end || e.start) >= day; }; }
    function byClock(a, b) { return clock(a.time) - clock(b.time) || String(a.start).localeCompare(String(b.start)); }
    var list = (events || []).filter(function (e) { return e && !/sold out/i.test(e.tickets || ''); });
    var todays = list.filter(on(today));
    var ahead = todays.filter(function (e) { return e.time && clock(e.time) < 2400 && clock(e.time) + 45 >= nowMin; }).sort(byClock);
    if (ahead.length) return { e: ahead[0], when: 'today' };
    if (nowMin < 20 * 60) {
      var allDay = todays.filter(function (e) { return !e.time; }).sort(byClock);
      if (allDay.length) return { e: allDay[0], when: 'today' };
    }
    var tmr = list.filter(on(tomorrow)).sort(byClock);
    if (tmr.length) return { e: tmr[0], when: 'tomorrow' };
    return null;
  }
  /* tonight-pick:end */
  var tnTitle = d.getElementById('deck-tn-title');
  var tnText = d.getElementById('deck-tn-text');
  fetch('/events-data.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (data) {
    var today = todayET();
    var pick = pickTonight(data.events, today, nextDay(today), nowMinET());
    if (!pick || !tnTitle) return;
    var e = pick.e;
    var later = pick.when === 'tomorrow';
    tnTitle.textContent = e.title;
    var kicker = tnTitle.parentNode && tnTitle.parentNode.querySelector('.kicker');
    if (kicker && later) kicker.textContent = 'Tomorrow in Wilmington';
    var tnLink = d.getElementById('deck-tn-link');
    if (tnLink && later) tnLink.textContent = 'See what\u2019s on';
    var tonightBadge = d.querySelector('[data-launch="tonight"]');
    if (tonightBadge) tonightBadge.textContent = later ? (e.time ? 'Tomorrow, ' + e.time : 'Tomorrow') : (e.time || 'On today');
    var bits = [];
    if (e.venue) bits.push(e.venue);
    if (e.time) bits.push((later ? 'Tomorrow at ' : '') + e.time);
    if (tnText) tnText.textContent = bits.join('. ');
    if (/^https?:\/\//.test(e.url || '') && tnText && tnText.parentNode) {
      var ext = d.createElement('a');
      ext.href = e.url;
      ext.rel = 'noopener noreferrer';
      ext.textContent = 'Organizer page';
      tnText.parentNode.appendChild(d.createTextNode(' '));
      tnText.parentNode.appendChild(ext);
    }
  }).catch(function () {});

  var form = d.getElementById('deck-ask');
  var fallback = d.getElementById('deck-fallback');
  var input = d.getElementById('deck-q');
  var status = d.getElementById('deck-status');
  var submit = form && form.querySelector('button[type="submit"]');
  var loading = null, ready = false, waiting = false, requestId = 0;

  function say(message, visible) {
    if (!status) return;
    status.textContent = message;
    status.classList.toggle('sr', !visible);
  }
  function busy(on) {
    waiting = on;
    if (form) form.setAttribute('aria-busy', on ? 'true' : 'false');
    if (submit) submit.textContent = on ? 'Finding…' : 'Find';
  }
  function loadDiscovery() {
    if (ready) return Promise.resolve(window.ShoreDiscovery);
    if (loading) return loading;
    var task = new Promise(function (resolve, reject) {
      var css = d.createElement('link'), script = null;
      var styled = false, coded = !!window.ShoreDiscovery, settled = false;
      var timer = setTimeout(function () { finish(new Error('Search load timed out')); }, 8000);
      function finish(error) {
        if (settled || (!error && !(styled && coded))) return;
        settled = true;
        clearTimeout(timer);
        css.onload = css.onerror = null;
        if (script) script.onload = script.onerror = null;
        if (error) {
          if (css.parentNode) css.parentNode.removeChild(css);
          if (script && script.parentNode) script.parentNode.removeChild(script);
          reject(error);
        } else {
          ready = true;
          resolve(window.ShoreDiscovery);
        }
      }
      css.rel = 'stylesheet'; css.href = '/home-discovery.css';
      css.onload = function () { styled = true; finish(); };
      css.onerror = function () { finish(new Error('Search styles unavailable')); };
      try {
        d.head.appendChild(css);
        if (!coded) {
          script = d.createElement('script'); script.src = '/home-discovery.js'; script.async = true;
          script.onload = function () {
            coded = !!window.ShoreDiscovery;
            finish(coded ? null : new Error('Search unavailable'));
          };
          script.onerror = function () { finish(new Error('Search unavailable')); };
          d.head.appendChild(script);
        }
      } catch (error) { finish(error); }
    });
    loading = task;
    task.catch(function () { if (loading === task) loading = null; });
    return task;
  }
  function showAsk(q) {
    var ticket = ++requestId;
    q = String(q || '').trim().slice(0, 300);
    if (!q) {
      busy(false);
      say('Enter a place, activity, gift or business question to find a starting point.', true);
      if (input) input.focus();
      return;
    }
    if (ready) { busy(false); say('', false); window.ShoreDiscovery.showAsk(q); return; }
    busy(true);
    say('Loading search. Your question stays on this page.', true);
    loadDiscovery().then(function (api) {
      if (ticket !== requestId) return;
      busy(false); say('', false); api.showAsk(q);
    }).catch(function () {
      if (ticket !== requestId) return;
      busy(false);
      say('Search could not load. Try Find again, or ', true);
      if (status) {
        var link = d.createElement('a'); link.href = '/guide'; link.textContent = 'open local guides';
        status.appendChild(link);
        status.appendChild(d.createTextNode('.'));
      }
    });
  }
  if (input) {
    input.addEventListener('focus', function () { loadDiscovery().catch(function () {}); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && waiting) {
        e.preventDefault(); e.stopPropagation(); ++requestId; busy(false);
        say('Search cancelled. You can edit your question and try again.', true);
      }
    });
  }
  if (form && input) {
    form.addEventListener('submit', function (e) {
      e.preventDefault(); showAsk(input.value);
    });
    form.hidden = false;
    if (fallback) {
      var restoreFocus = d.activeElement === fallback;
      fallback.hidden = true;
      if (restoreFocus) input.focus();
    }
  }
  d.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-deck]');
    if (!a) return;
    e.preventDefault();
    var q = a.getAttribute('data-deck');
    if (input) input.value = q;
    showAsk(q);
  });
  function telemetry() {
    var hud = d.querySelector('.hero-hud');
    if (!hud || !hud.classList.contains('is-live')) return {};
    function t(k) {
      var b = hud.querySelector('[data-hud="' + k + '"]');
      var v = b ? b.textContent.replace(/\s+/g, ' ').trim() : '';
      if (!v || v.indexOf('--') === 0) return '';
      return v;
    }
    return { air: t('air'), water: t('water'), surf: t('surf'), tide: t('tide') };
  }
  // Let content use the mobile screen. Quiet the closed assistant only while
  // lower-page reading areas occupy the bottom of the viewport. Opened and
  // keyboard-focused assistants stay available through the page-local CSS.
  if (d.body && window.IntersectionObserver) {
    var reading = [];
    var observer = new window.IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var i = reading.indexOf(entry.target);
        var visible = entry.isIntersecting && entry.intersectionRatio >= 0.01;
        if (visible && i < 0) reading.push(entry.target);
        else if (!visible && i >= 0) reading.splice(i, 1);
      });
      d.body.classList.toggle('home-reading', reading.length > 0);
    }, { rootMargin: '-60% 0px 0px 0px', threshold: 0.01 });
    [].forEach.call(d.querySelectorAll('.band,.lx-foot'), function (el) { observer.observe(el); });
  } else if (d.body) d.body.classList.add('home-reading');
  window.ShoreDeck = { telemetry: telemetry, showAsk: showAsk };
})();
