/* Homepage flagship: search drawer, destination rail, live hub, shop shelf. */
(function () {
  'use strict';
  var d = document;
  if (!d.body || !d.body.classList.contains('home')) return;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function money(n, from) {
    if (typeof n !== 'number' || !isFinite(n)) return '';
    var v = '$' + (Math.round(n * 100) % 100 === 0 ? n.toFixed(0) : n.toFixed(2));
    return from ? 'From ' + v : v;
  }
  function shopSrc(url, w) {
    if (!url) return '';
    return url + (url.indexOf('?') > -1 ? '&' : '?') + 'width=' + w;
  }
  function todayET() {
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date()); }
    catch (e) { return ''; }
  }
  function addDays(iso, n) {
    var t = Date.parse(iso + 'T12:00:00Z');
    return isNaN(t) ? '' : new Date(t + n * 864e5).toISOString().slice(0, 10);
  }
  function weekdayET(iso) {
    try { return new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'America/New_York' }).format(new Date(iso + 'T12:00:00')); }
    catch (e) { return ''; }
  }
  function stamp(iso) {
    if (!iso) return 'Update time unavailable';
    var dt = new Date(iso);
    if (isNaN(dt.getTime())) return 'Update time unavailable';
    return dt.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' }) + ' ET';
  }

  var searchOpen = d.getElementById('home-search-open');
  var searchBox = d.getElementById('home-search');
  var searchClose = d.getElementById('home-search-close');
  var searchInput = d.getElementById('deck-q');
  var searchPanel = searchBox && searchBox.querySelector('.home-search-panel');
  function searchIsOpen() {
    return !!(searchBox && searchBox.classList.contains('is-open'));
  }
  function searchFocusables() {
    if (!searchPanel) return [];
    return Array.prototype.filter.call(
      searchPanel.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'),
      function (el) {
        if (el.closest('[hidden]')) return false;
        return !!(el.offsetWidth || el.offsetHeight || el === d.activeElement);
      }
    );
  }
  function setPageInert(on) {
    Array.prototype.forEach.call(d.body.children, function (el) {
      if (el === searchBox) return;
      if (on) el.setAttribute('inert', '');
      else el.removeAttribute('inert');
    });
  }
  function trapSearchFocus(e) {
    if (!searchIsOpen() || e.key !== 'Tab') return;
    var nodes = searchFocusables();
    if (!nodes.length) return;
    var first = nodes[0];
    var last = nodes[nodes.length - 1];
    var index = nodes.indexOf(d.activeElement);
    if (e.shiftKey && (d.activeElement === first || index < 0)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (d.activeElement === last || index < 0)) {
      e.preventDefault();
      first.focus();
    }
  }
  function openSearch() {
    if (!searchBox) return;
    searchBox.hidden = false;
    searchBox.classList.add('is-open');
    if (searchOpen) searchOpen.setAttribute('aria-expanded', 'true');
    setPageInert(true);
    var drawerInput = d.getElementById('home-search-q');
    if (drawerInput) drawerInput.focus();
    else if (searchInput) searchInput.focus();
  }
  function closeSearch() {
    if (!searchBox) return;
    searchBox.classList.remove('is-open');
    searchBox.hidden = true;
    setPageInert(false);
    if (searchOpen) searchOpen.setAttribute('aria-expanded', 'false');
    if (searchOpen) searchOpen.focus();
  }
  if (searchOpen) searchOpen.addEventListener('click', openSearch);
  var drawerForm = d.getElementById('home-search-ask');
  if (drawerForm) {
    drawerForm.addEventListener('submit', function (e) {
      var drawerInput = d.getElementById('home-search-q');
      var heroForm = d.getElementById('deck-ask');
      if (!drawerInput || !searchInput || !heroForm) return;
      e.preventDefault();
      searchInput.value = drawerInput.value;
      if (typeof heroForm.requestSubmit === 'function') heroForm.requestSubmit();
      else heroForm.dispatchEvent(new Event('submit', { cancelable: true }));
    });
  }
  if (searchClose) searchClose.addEventListener('click', closeSearch);
  if (searchBox) {
    searchBox.addEventListener('click', function (e) { if (e.target === searchBox) closeSearch(); });
    d.addEventListener('keydown', function (e) {
      if (searchIsOpen() && e.key === 'Tab') trapSearchFocus(e);
      if (e.key === 'Escape' && searchIsOpen()) {
        var answers = d.getElementById('deck-answers');
        if (answers && !answers.hidden) return;
        closeSearch();
      }
    });
    d.addEventListener('focusin', function (e) {
      if (!searchIsOpen() || !searchPanel || searchPanel.contains(e.target)) return;
      var nodes = searchFocusables();
      if (nodes[0]) nodes[0].focus();
    });
  }

  function writeChipStamp(when) {
    var line = 'Wilmington conditions updated ' + stamp(when) + '. Estimate, not a lifeguard flag.';
    var el = d.querySelector('[data-live-stamp]');
    var chip = d.querySelector('[data-chip-stamp]');
    if (el) el.textContent = line;
    if (chip) chip.textContent = line;
  }
  (function waitWx(n) {
    if (window.ShoreWX && window.ShoreWX.get) {
      window.ShoreWX.get(0).then(function (x) {
        if (!x || x.temp == null) return;
        writeChipStamp(new Date().toISOString());
      }).catch(function () {});
    } else if (n < 50) setTimeout(function () { waitWx(n + 1); }, 400);
  })(0);

  function dropLive() {
    d.querySelectorAll('a[href="/live"], a.sl-live-link').forEach(function (a) {
      var node = a.parentNode && a.parentNode.tagName === 'LI' ? a.parentNode : a;
      if (node && node.parentNode) node.parentNode.removeChild(node);
    });
  }
  dropLive();
  setTimeout(dropLive, 600);
  setTimeout(dropLive, 1800);
  if ('MutationObserver' in window) {
    new MutationObserver(dropLive).observe(d.body, { childList: true, subtree: true });
  }

  var panels = {
    tonight: d.getElementById('panel-tonight'),
    weekend: d.getElementById('panel-weekend'),
    beaches: d.getElementById('panel-beaches'),
    tours: d.getElementById('panel-tours'),
    family: d.getElementById('panel-family'),
    date: d.getElementById('panel-date')
  };
  function showPanel(id) {
    Object.keys(panels).forEach(function (k) {
      if (panels[k]) panels[k].hidden = k !== id;
    });
    d.querySelectorAll('[data-live-tab]').forEach(function (btn) {
      btn.setAttribute('aria-selected', btn.getAttribute('data-live-tab') === id ? 'true' : 'false');
    });
  }
  d.querySelectorAll('[data-live-tab]').forEach(function (btn) {
    btn.addEventListener('click', function () { showPanel(btn.getAttribute('data-live-tab')); });
  });

  function eventCard(e) {
    var href = e.url && /^https?:\/\//.test(e.url) ? e.url : '/events';
    var extra = href.indexOf('http') === 0 ? ' rel="noopener noreferrer"' : '';
    function niceDate(iso) {
      try { return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso + 'T12:00:00Z')); }
      catch (err) { return iso; }
    }
    var today = todayET();
    var span = e.start === e.end || !e.end ? niceDate(e.start) : (e.start < today && e.end >= today ? 'Through ' + niceDate(e.end) : niceDate(e.start) + ' to ' + niceDate(e.end));
    var when = [span, e.time].filter(Boolean).join(', ');
    return '<a class="event-card" href="' + esc(href) + '"' + extra + '><b>' + esc(e.title) + '</b><span>' + esc([e.venue, when].filter(Boolean).join('. ')) + '</span><em>See listing</em></a>';
  }
  function fillEvents(target, events, limit) {
    if (!target) return;
    var list = (events || []).slice(0, limit || 4);
    target.innerHTML = list.length ? list.map(eventCard).join('') : '<p class="lede">No dated listing is on the ShoreList calendar for this window. Open the events page for the full list.</p>';
  }
  function nowMinET() {
    try {
      var parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
      var hour = 0, minute = 0;
      parts.forEach(function (p) { if (p.type === 'hour') hour = +p.value; if (p.type === 'minute') minute = +p.value; });
      return hour * 60 + minute;
    } catch (e) { return 0; }
  }
  function loadTodayFeed() {
    return Promise.all([
      fetch('/events-data.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : { events: [] }; }),
      fetch('/venue-hours.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : { venues: [] }; })
    ]).then(function (pair) { return { events: pair[0].events || [], hours: pair[1] || { venues: [] } }; });
  }
  function openOn(feed, day) {
    if (window.ShoreToday && window.ShoreToday.openToday) return window.ShoreToday.openToday(feed.events, feed.hours, day, day === todayET() ? nowMinET() : null);
    return (feed.events || []).filter(function (e) {
      if (!e || !e.title || !e.start || !(e.start <= day && (e.end || e.start) >= day)) return false;
      if (e.start !== (e.end || e.start) || /hours/i.test(String(e.sched || ''))) return false;
      return true;
    });
  }
  loadTodayFeed().then(function (feed) {
    var today = todayET();
    function on(day) { return openOn(feed, day); }
    var tonight = on(today);
    fillEvents(d.getElementById('tonight-list'), tonight, 4);
    var tonightCard = d.getElementById('tonight-card');
    if (tonightCard && tonight.length) tonightCard.hidden = true;
    var weekend = [];
    for (var i = 0; i < 7; i++) {
      var day = addDays(today, i);
      var wd = weekdayET(day);
      if (wd === 'Sat' || wd === 'Sun') weekend = weekend.concat(on(day));
    }
    var seen = {};
    weekend = weekend.filter(function (e) { if (seen[e.id || e.title]) return false; seen[e.id || e.title] = 1; return true; });
    fillEvents(d.getElementById('weekend-list'), weekend, 4);
  }).catch(function () {});

  var shopGrid = d.getElementById('home-shop-grid');
  if (shopGrid) {
    fetch('/shop-catalog.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (cat) {
      if (!cat) return;
      var ids = (cat.startHere || []).slice();
      (cat.items || []).forEach(function (item) {
        if (ids.length >= 3) return;
        if (item && item.id && ids.indexOf(item.id) < 0 && item.price) ids.push(item.id);
      });
      var cards = ids.map(function (id) {
        return (cat.items || []).filter(function (i) { return i.id === id; })[0];
      }).filter(Boolean).slice(0, 3);
      shopGrid.innerHTML = cards.map(function (i) {
        var img = i.studio || i.img;
        var href = '/shop/products/' + i.id;
        var alt = String(i.alt || i.name || '').replace(/^Studio (?:photo|mockup) of /i, 'Listing image of ');
        return '<article class="merch"><a href="' + esc(href) + '"><img src="' + esc(shopSrc(img, 640)) + '" srcset="' + esc(shopSrc(img, 400)) + ' 400w, ' + esc(shopSrc(img, 640)) + ' 640w, ' + esc(shopSrc(img, 960)) + ' 960w" sizes="(min-width: 1025px) 33vw, (min-width: 701px) 50vw, 100vw" alt="' + esc(alt) + '" width="800" height="1000" loading="lazy" decoding="async"/></a><span><b>' + esc(i.name) + '</b>' + esc(money(i.price, i.from)) + '</span><div class="merch-actions"><a class="quick" href="' + esc(href) + '">View piece</a><a class="view" href="/shop">View the shop</a></div></article>';
      }).join('');
    }).catch(function () {});
  }

  function polishTide() {
    d.querySelectorAll('[data-hud="tide"]').forEach(function (el) {
      var text = (el.textContent || '').replace(/\s+/g, ' ').trim();
      var chip = el.closest('.coast-chip');
      var label = chip && chip.querySelector('[data-tide-label]');
      var m = /^(Low|High)(?:\s+tide)?\s+(.+)$/i.exec(text);
      if (!m) return;
      if (label) label.textContent = m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase() + ' tide';
      if (el.textContent !== m[2]) el.textContent = m[2];
    });
  }
  d.addEventListener('shore:hud', function () { setTimeout(polishTide, 0); });
  setTimeout(polishTide, 400);
  setTimeout(polishTide, 1200);
  setTimeout(polishTide, 2400);
  setTimeout(polishTide, 4000);
  var tideNode = d.querySelector('[data-hud="tide"]');
  if (tideNode && 'MutationObserver' in window) {
    new MutationObserver(polishTide).observe(tideNode, { childList: true, characterData: true, subtree: true });
  }

  var todayCopy = d.getElementById('today-copy');
  var todayLink = d.getElementById('today-link');
  loadTodayFeed().then(function (feed) {
    var today = todayET();
    var events = openOn(feed, today);
    var badge = d.querySelector('[data-badge="tonight"]');
    if (badge) badge.textContent = events.length ? events.length + ' today' : 'See events';
    if (!todayCopy) return;
    if (events.length) {
      todayCopy.textContent = events.length > 1
        ? events[0].title + '. ' + (events.length - 1) + ' more open today.'
        : events[0].title + '.';
      if (todayLink && events[0].url && events[0].url.charAt(0) === '/') todayLink.href = events[0].url;
    } else {
      var cam = window.ShoreToday && window.ShoreToday.venueStatus(feed.hours, 'Cameron Art Museum', today, nowMinET());
      todayCopy.textContent = cam && cam.reason === 'holiday-closed'
        ? 'Cameron Art Museum is closed today. No other open listing is confirmed. The events page has the full list.'
        : 'No open listing is confirmed for today. The events page has the full list.';
    }
  }).catch(function () {
    if (todayCopy) todayCopy.textContent = 'Today\'s listings are on the events page.';
  });

  function liftDockAbovePreview() {
    var dock = d.querySelector('.home-dock');
    var frame = d.querySelector('iframe[title="Netlify Drawer"]');
    if (!dock || !frame) return;
    var host = frame.parentElement;
    var h = host ? Math.ceil(host.getBoundingClientRect().height) : 48;
    if (h > 0) {
      dock.style.bottom = 'calc(' + (h + 8) + 'px + env(safe-area-inset-bottom))';
      d.body.classList.add('preview-dock-lift');
    }
  }
  liftDockAbovePreview();
  setTimeout(liftDockAbovePreview, 400);
  setTimeout(liftDockAbovePreview, 1400);
  if ('MutationObserver' in window) {
    new MutationObserver(liftDockAbovePreview).observe(d.body, { childList: true, subtree: true });
  }

  var vibeResult = d.getElementById('vibe-result');
  var vibes = {
    quiet: { href: '/shore-picks', text: 'Shore Picks has restaurants and coffee ShoreList has written up.' },
    night: { href: '/date-night-wilmington-nc', text: 'The date night guide covers an evening in Wilmington.' },
    walk: { href: '/wrightsville-beach', text: 'Wrightsville Beach is the closest ocean beach for a walk.' },
    kids: { href: '/things-to-do-with-kids', text: 'The kids guide lists family stops from official pages.' }
  };
  d.querySelectorAll('[data-vibe]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var pick = vibes[btn.getAttribute('data-vibe')];
      if (!pick || !vibeResult) return;
      vibeResult.innerHTML = esc(pick.text) + ' <a href="' + pick.href + '">Open it</a>';
    });
  });

  var beachBtn = d.getElementById('beach-pick');
  var beachResult = d.getElementById('beach-result');
  function readBeach(force) {
    if (!beachResult) return;
    var airEl = d.querySelector('[data-hud="air"]');
    var air = airEl ? airEl.textContent.trim() : '';
    if (!air || air.indexOf('--') === 0) {
      if (beachBtn) beachBtn.hidden = false;
      if (force) beachResult.innerHTML = 'The beach feed has not finished. <a href="/wilmington-weather">Open the weather page</a>.';
      return;
    }
    beachResult.innerHTML = '<a href="/wilmington-weather">Weather and tides</a>';
    if (beachBtn) beachBtn.hidden = true;
    var badge = d.querySelector('[data-badge="beach"]');
    if (badge) badge.textContent = 'Air ' + air;
  }
  if (beachBtn && beachResult) {
    beachBtn.addEventListener('click', function () { readBeach(true); });
    d.addEventListener('shore:hud', function () { setTimeout(function () { readBeach(false); }, 40); });
    setTimeout(function () { readBeach(false); }, 1400);
  }
})();
