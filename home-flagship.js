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
  function openSearch() {
    if (!searchBox) return;
    searchBox.hidden = false;
    searchBox.classList.add('is-open');
    if (searchOpen) searchOpen.setAttribute('aria-expanded', 'true');
    if (searchInput) searchInput.focus();
  }
  function closeSearch() {
    if (!searchBox) return;
    searchBox.classList.remove('is-open');
    searchBox.hidden = true;
    if (searchOpen) searchOpen.setAttribute('aria-expanded', 'false');
    if (searchOpen) searchOpen.focus();
  }
  if (searchOpen) searchOpen.addEventListener('click', openSearch);
  if (searchClose) searchClose.addEventListener('click', closeSearch);
  if (searchBox) {
    searchBox.addEventListener('click', function (e) { if (e.target === searchBox) closeSearch(); });
    d.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && searchBox.classList.contains('is-open')) {
        var answers = d.getElementById('deck-answers');
        if (answers && !answers.hidden) return;
        closeSearch();
      }
    });
  }

  fetch('/destination-data/wilmington.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (data) {
    var el = d.querySelector('[data-live-stamp]');
    if (el && data) el.textContent = 'Wilmington live file updated ' + stamp(data.lastUpdated) + '. Estimate, not a lifeguard flag.';
  }).catch(function () {});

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
    var when = [e.start === e.end || !e.end ? e.start : e.start + ' to ' + e.end, e.time].filter(Boolean).join(', ');
    return '<a class="event-card" href="' + esc(href) + '"' + extra + '><b>' + esc(e.title) + '</b><span>' + esc([e.venue, when].filter(Boolean).join('. ')) + '</span><em>See listing</em></a>';
  }
  function fillEvents(target, events, limit) {
    if (!target) return;
    var list = (events || []).slice(0, limit || 4);
    target.innerHTML = list.length ? list.map(eventCard).join('') : '<p class="lede">No dated listing is on the ShoreList calendar for this window. Open the events page for the full list.</p>';
  }
  fetch('/events-data.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : { events: [] }; }).then(function (data) {
    var today = todayET();
    var events = data.events || [];
    function on(day) {
      return events.filter(function (e) { return e && e.title && e.start && e.start <= day && (e.end || e.start) >= day; });
    }
    fillEvents(d.getElementById('tonight-list'), on(today), 4);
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
        if (ids.length >= 6) return;
        if (item && item.id && ids.indexOf(item.id) < 0 && item.price) ids.push(item.id);
      });
      var cards = ids.map(function (id) {
        return (cat.items || []).filter(function (i) { return i.id === id; })[0];
      }).filter(Boolean).slice(0, 6);
      shopGrid.innerHTML = cards.map(function (i) {
        var img = i.studio || i.img;
        var href = '/shop/products/' + i.id;
        return '<article class="merch"><a href="' + esc(href) + '"><img src="' + esc(shopSrc(img, 640)) + '" srcset="' + esc(shopSrc(img, 400)) + ' 400w, ' + esc(shopSrc(img, 640)) + ' 640w, ' + esc(shopSrc(img, 960)) + ' 960w" sizes="(min-width: 1025px) 33vw, (min-width: 701px) 50vw, 100vw" alt="' + esc(i.alt || i.name) + '" width="800" height="1000" loading="lazy" decoding="async"/></a><span><b>' + esc(i.name) + '</b>' + esc(money(i.price, i.from)) + '</span><div class="merch-actions"><a class="quick" href="' + esc(href) + '">Quick shop</a><a class="view" href="/shop">Shop the city picker</a></div></article>';
      }).join('');
    }).catch(function () {});
  }
})();
