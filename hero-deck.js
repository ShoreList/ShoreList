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
    telem('water', x.waterF != null ? Math.round(x.waterF) + '\u00b0' : '');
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
  function clock(t) { var m = /^(\d+):(\d\d)\s*([AP])M$/i.exec(t || ''); return m ? ((+m[1] % 12) + (/p/i.test(m[3]) ? 12 : 0)) * 60 + +m[2] : 2400; }
  var tnTitle = d.getElementById('deck-tn-title');
  var tnText = d.getElementById('deck-tn-text');
  fetch('/events-data.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (data) {
    var today = todayET();
    var all = (data.events || []).filter(function (e) { return e && e.title && e.end >= today && e.start; });
    var liveToday = all.filter(function (e) { return e.start <= today; });
    var timed = liveToday.filter(function (e) { return e.time; });
    var pool = timed.length ? timed : (liveToday.length ? liveToday : all);
    pool.sort(function (a, b) { return clock(a.time) - clock(b.time) || String(a.start).localeCompare(String(b.start)); });
    var e = pool[0];
    if (!e || !tnTitle) return;
    tnTitle.textContent = e.title;
    var tonightBadge = d.querySelector('[data-launch="tonight"]');
    if (tonightBadge) tonightBadge.textContent = e.time || 'On tonight';
    var bits = [];
    if (e.venue) bits.push(e.venue);
    if (e.time) bits.push(e.time);
    if (e.tickets && /sold out/i.test(e.tickets)) bits.push('Listing marked sold out.');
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
  var input = d.getElementById('deck-q');
  var results = d.getElementById('deck-results');
  var answers = d.getElementById('deck-answers');
  function card(c) {
    var art = d.createElement('article');
    art.className = 'res-card';
    if (c.img) {
      var img = d.createElement('img');
      img.src = c.img; img.alt = c.alt || c.title; img.width = 320; img.height = 200; img.decoding = 'async';
      art.appendChild(img);
    }
    var h = d.createElement('h3'); h.textContent = c.title; art.appendChild(h);
    var p = d.createElement('p'); p.textContent = c.price ? (c.text) : c.text; art.appendChild(p);
    var a = d.createElement('a'); a.href = c.url; a.textContent = c.kind === 'shop' ? 'View in the shop' : 'Open'; art.appendChild(a);
    return art;
  }
  function showAsk(q) {
    var pack = K.answer(q, { voiceMode: false, telemetry: telemetry() });
    if (!results || !answers) return;
    results.textContent = '';
    pack.cards.forEach(function (c) { results.appendChild(card(c)); });
    answers.hidden = false;
    deck.classList.add('is-ask');
    if (!reduce) answers.style.animation = 'none';
    var back = d.getElementById('deck-back');
    if (back) back.focus();
  }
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
  if (form) form.addEventListener('submit', function (e) {
    e.preventDefault();
    var q = input && input.value.trim();
    if (q) showAsk(q);
  });
  d.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-deck]');
    if (!a) return;
    e.preventDefault();
    var q = a.getAttribute('data-deck');
    if (input) input.value = q;
    showAsk(q);
  });
  var back = d.getElementById('deck-back');
  if (back) back.addEventListener('click', function () {
    deck.classList.remove('is-ask');
    if (answers) answers.hidden = true;
    var pin = deck.querySelector('.pin.is-on');
    if (pin) pin.focus();
  });
  window.ShoreDeck = { telemetry: telemetry, showAsk: showAsk };
})();
