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
  var answerTitle = d.getElementById('deck-answer-title');
  var reply = d.getElementById('deck-reply');
  var note = d.getElementById('deck-note');
  var status = d.getElementById('deck-status');
  var submit = form && form.querySelector('button[type="submit"]');
  var revealAnimation = null;

  function route(title, text, url, kind) {
    return { title: title, text: text, url: url, kind: kind || 'spot' };
  }
  function fallback() {
    return { intent: 'general', cards: [
      route('Local guides', 'Browse Wilmington and the beaches by place or interest.', '/guide'),
      route('Plan your visit', 'Open the existing trip planner.', '/planner'),
      route('ShoreList Shop', 'Compare the listed goods, prices and options.', '/shop', 'shop')
    ] };
  }
  function indoorOptions(q) {
    var family = /\b(?:kid|kids|child|children|family|families)\b/.test(q);
    return { intent: 'rain', cards: [
      route('Museums and visitor details', 'Compare visitor information and check which parts of a visit are indoors.', '/things-to-do/museums'),
      family ? route('Kids and families', 'Check the family guide for age suitability and current visitor details.', '/guide/kids-families') :
        route('Plan your visit', 'Build your plan after checking opening information and travel time.', '/planner')
    ] };
  }
  function discovery(q) {
    var s = q.toLowerCase();
    if (/\boperator\b|\b(?:list|submit|add|sell)\b.{0,40}\b(?:tour|tours|experience|experiences|activity|activities)\b/.test(s)) {
      return { intent: 'operator', cards: [
        route('List an experience', 'Start with the information for tour and experience operators.', '/join'),
        route('Current experiences', 'See how experience listings appear on ShoreList.', '/things-to-do')
      ] };
    }
    if (/\b(?:advertise|advertising|promote|marketing|sponsor|sponsored|sponsorship)\b|\b(?:my|our) business\b/.test(s)) {
      return { intent: 'business', cards: [
        route('ShoreList Spotlight', 'Read the current pilot scope and start an enquiry.', '/business'),
        route('Placement details', 'See what the existing placement service includes.', '/advertise'),
        route('Why ShoreList', 'Review the approach before choosing a service.', '/why-shorelist')
      ] };
    }
    if (/\b(?:gift|gifts|shop|souvenir|souvenirs|shirt|crewneck|hoodie)\b/.test(s) && /\b(?:under|below|less than|up to|max(?:imum)?|budget|for)\s*(?:of\s*)?\$?\s*\d|\$\s*\d/.test(s)) {
      return { intent: 'budget', cards: [
        route('Gift guide', 'Compare the listed gift ideas and check their current prices.', '/gift-guide', 'shop'),
        route('Shop all goods', 'Check price, options and delivery before buying.', '/shop', 'shop'),
        route('Gift cards', 'See the amounts currently offered in the shop.', '/shop#gift-card', 'shop')
      ] };
    }
    if (/\bindoor(?:s)?\b/.test(s) || (/\brain(?:y|ing)?\b/.test(s) && /\b(?:day|kids?|children|famil(?:y|ies)|things|activities|ideas|plans?|do)\b/.test(s))) return indoorOptions(s);
    var tourRoutes = [
      [/\b(?:ghost|haunted)\b/, 'Ghost tours', '/things-to-do/ghost-tours'],
      [/\b(?:cruise|cruises)\b/, 'River cruises', '/things-to-do/river-cruises'],
      [/\bkayak(?:ing|s)?\b/, 'Kayak tours', '/things-to-do/kayak-tours'],
      [/\bsurf\b.*\b(?:lesson|lessons|school|class)\b/, 'Surf lessons', '/things-to-do/surf-lessons'],
      [/\bwalking tour(?:s)?\b/, 'Walking tours', '/things-to-do/walking-tours']
    ];
    for (var i = 0; i < tourRoutes.length; i++) {
      if (tourRoutes[i][0].test(s)) return { intent: 'tour', cards: [
        route(tourRoutes[i][1], 'Check the published details, dates and booking options.', tourRoutes[i][2], 'experience'),
        route('More experiences', 'Browse other activities before deciding.', '/things-to-do', 'experience')
      ] };
    }
    var pack = K.answer(q, { voiceMode: false, telemetry: telemetry() });
    if (!pack || !Array.isArray(pack.cards)) return fallback();
    if (pack.intent === 'rain') return indoorOptions(s);
    // Keep the shared answer engine intact. A weather or parking question does
    // not need an unrelated product recommendation in this navigation panel.
    pack.cards = pack.cards.filter(function (c) { return c && (c.kind !== 'shop' || pack.intent === 'shop'); });
    return pack;
  }
  function summary(intent) {
    var copy = {
      operator: 'Start with the operator page to enquire about listing an experience. Acceptance and details need separate confirmation.',
      business: 'Explore the current Spotlight pilot for your business. An enquiry starts a review; availability and terms are confirmed separately.',
      budget: 'Start with the gift guide and current shop prices. Compare the item price, delivery and any tax with your budget before buying.',
      shop: 'Explore coastal goods and gift cards. Check current price, options and delivery in the shop before buying.',
      tour: 'Explore the experience you have in mind, then check the listed dates and booking options.',
      tonight: 'Use the dated events listings and confirm the details with the organizer before going.',
      conditions: 'Open the beach report for available readings and their sources. Follow the instructions posted at the beach.',
      park: 'Start with the parking guide, then check the linked rules for the town you are visiting.',
      kids: 'Explore family activities and check each destination for current hours and suitability.',
      rain: 'Start with indoor options and check current opening information before you go.',
      history: 'Explore the relevant local pages and follow their source links for the details.',
      day: 'Use these pages as starting points, then check travel time and availability in the trip planner.'
    };
    return copy[intent] || 'Here are relevant ShoreList pages to help you choose. You can refine your question or open a starting point below.';
  }
  function safeRoute(url) {
    return typeof url === 'string' && /^\/(?!\/)[^\s\\<>]*$/.test(url);
  }
  function action(c) {
    if (c.url === '/business') return 'Explore Spotlight';
    if (c.url === '/advertise') return 'See placement details';
    if (c.url === '/join') return 'View operator information';
    if (c.url === '/shop#gift-card') return 'View gift cards';
    if (c.url === '/shop') return 'Browse the shop';
    if (c.url === '/gift-guide') return 'Browse gift ideas';
    if (c.url.indexOf('/shop/products/') === 0) return 'View product';
    if (c.url.indexOf('/events') === 0) return 'View event listings';
    if (c.url === '/wilmington-weather') return 'Open beach report';
    if (c.kind === 'experience') return 'View experience details';
    return 'Explore ' + c.title;
  }
  function card(c) {
    var art = d.createElement('article');
    art.className = 'res-card';
    if (c.img) {
      var img = d.createElement('img');
      img.src = c.img; img.alt = c.alt || c.title; img.width = 320; img.height = 200; img.decoding = 'async';
      art.appendChild(img);
    }
    var h = d.createElement('h3'); h.textContent = c.title; art.appendChild(h);
    var p = d.createElement('p');
    p.textContent = c.kind === 'shop' && c.price ? 'Check current price, options and availability in the shop.' : c.text;
    art.appendChild(p);
    var a = d.createElement('a'); a.href = c.url; a.textContent = action(c);
    a.setAttribute('aria-label', action(c) + ': ' + c.title); art.appendChild(a);
    return art;
  }
  function showAsk(q) {
    if (!results || !answers) return;
    q = String(q || '').trim().slice(0, 300);
    if (!q) {
      if (status) status.textContent = 'Enter a place, activity, gift or business question to find a starting point.';
      if (input) input.focus();
      return;
    }
    var pack;
    try { pack = discovery(q); } catch (e) { pack = fallback(); }
    var cards = pack.cards.filter(function (c) { return c && c.title && safeRoute(c.url); }).slice(0, 4);
    if (!cards.length) { pack = fallback(); cards = pack.cards; }
    results.textContent = '';
    cards.forEach(function (c) { results.appendChild(card(c)); });
    if (reply) reply.textContent = summary(pack.intent);
    if (note) note.textContent = 'Based on ShoreList pages. Check current details before you book, buy or visit.';
    answers.hidden = false;
    deck.classList.add('is-ask');
    if (d.body) d.body.classList.add('home-answers-open');
    if (submit) submit.setAttribute('aria-expanded', 'true');
    if (status) status.textContent = cards.length + ' starting points found. Results are ready below.';
    // Native, brief motion only after interaction. Reading and focus never
    // depend on the animation API, and reduced-motion is checked each time.
    try {
      if (revealAnimation) revealAnimation.cancel();
      if (answers.animate && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
        revealAnimation = answers.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 160, easing: 'ease-out' });
      }
    } catch (e) {}
    if (answerTitle) answerTitle.focus();
    else if (d.getElementById('deck-back')) d.getElementById('deck-back').focus();
    if (answers.scrollIntoView) answers.scrollIntoView({ block: 'start', behavior: 'instant' });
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
    showAsk(q);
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
  function closeAsk() {
    deck.classList.remove('is-ask');
    if (d.body) d.body.classList.remove('home-answers-open');
    if (answers) answers.hidden = true;
    if (submit) submit.setAttribute('aria-expanded', 'false');
    if (status) status.textContent = 'Results closed. You can edit your question.';
    if (input) input.focus();
  }
  if (back) back.addEventListener('click', closeAsk);
  function closeOnEscape(e) {
    if (e.key === 'Escape' && answers && !answers.hidden) {
      e.preventDefault(); e.stopPropagation(); closeAsk();
    }
  }
  if (answers) answers.addEventListener('keydown', closeOnEscape);
  if (input) input.addEventListener('keydown', closeOnEscape);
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
