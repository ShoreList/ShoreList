/* Official National Weather Service alerts for Wilmington and the beaches (api.weather.gov, free, no key). */
(function () {
  var box = document.getElementById('wxAlerts');
  if (!box || !window.fetch) return;
  var points = ['34.2257,-77.9447', '34.2085,-77.7964', '34.0352,-77.8936', '33.9968,-77.9072'];
  /* Land points do not include marine zones. Coastal waters advisories are published by zone. */
  var zones = ['AMZ250', 'AMZ252'];
  var TTL = 10 * 60000, lastRun = 0, busy = false;
  function link(text) {
    var a = document.createElement('a');
    a.href = 'https://www.weather.gov/ilm/';
    a.rel = 'noopener';
    a.textContent = text;
    return a;
  }
  function endOf(p) { var e = Date.parse(p.ends || p.expires || ''); return isNaN(e) ? 0 : e; }
  function run() {
    if (busy) return; busy = true; lastRun = Date.now();
    /* The same alert type is often issued for several zones with different end times; show it once, with the latest end */
    var byEvent = {}, ok = 0, okPts = {};
    function take(j) {
      (j.features || []).forEach(function (f) {
        var p = f.properties || {};
        if (!p.event) return;
        var had = byEvent[p.event];
        var diff = had && endOf(p) !== endOf(had);
        if (!had || endOf(p) > endOf(had)) { if (had) p = Object.assign({}, p, { areaDesc: (had.areaDesc || '') + '; ' + (p.areaDesc || ''), _multi: had._multi || diff }); byEvent[p.event] = p; }
        else { if (p.areaDesc) had.areaDesc = (had.areaDesc ? had.areaDesc + '; ' : '') + p.areaDesc; if (diff) had._multi = true; }
      });
    }
    function get(pt) {
      return fetch('https://api.weather.gov/alerts/active?point=' + pt, { headers: { Accept: 'application/geo+json' }, cache: 'no-store' })
        .then(function (r) { if (!r.ok) throw new Error(r.status); ok++; okPts[pt] = 1; return r.json(); })
        .then(take);
    }
    function getZone(zone) {
      return fetch('https://api.weather.gov/alerts/active?zone=' + zone, { headers: { Accept: 'application/geo+json' }, cache: 'no-store' })
        .then(function (r) { if (!r.ok) throw new Error(r.status); ok++; return r.json(); })
        .then(take);
    }
    /* One slow or failed point shouldn't hide alerts from the others; only a total failure shows the error. */
    Promise.all(points.map(function (pt) { return get(pt).catch(function () {}); }).concat(zones.map(function (zone) { return getZone(zone).catch(function () {}); }))).then(function () {
      if (!ok) throw new Error('none');
      /* Keep the list open across the 10 minute refresh if the reader opened it */
      var wasOpen = !!box.querySelector('details[open]');
      box.textContent = '';
      box.className = 'wx-al';
      var list = Object.keys(byEvent).map(function (k) { return byEvent[k]; });
      var missed = points.filter(function (pt) { return !okPts[pt]; }).length;
      var rank = function (e) { return /Warning/.test(e) ? 0 : /Watch/.test(e) ? 1 : /Advisory/.test(e) ? 2 : 3; };
      list.sort(function (a, b) { return rank(a.event) - rank(b.event); });
      if (!list.length) {
        box.appendChild(document.createTextNode(missed ? 'No National Weather Service alerts found, but ' + (missed === 1 ? 'one of the four areas' : missed + ' of the four areas') + ' could not be checked just now. See ' : 'No National Weather Service watches, warnings or advisories for Wilmington or the beaches right now. Source: '));
        box.appendChild(link('NWS Wilmington'));
        box.appendChild(document.createTextNode('.'));
        return;
      }
      var warn = list.some(function (p) { return /Warning/.test(p.event); });
      box.className = 'wx-al ' + (warn ? 'warn' : 'adv');
      /* A short summary that keeps the same height as the text it replaces, so the page below doesn't jump as alerts load on a phone.
         Times and areas open on a tap. */
      var det = document.createElement('details');
      det.className = 'wx-ald';
      if (wasOpen) det.open = true;
      var sum = document.createElement('summary');
      var head = document.createElement('strong');
      head.textContent = list.length === 1 ? 'National Weather Service alert: ' : list.length + ' National Weather Service alerts: ';
      sum.appendChild(head);
      var names = list.slice(0, 3).map(function (p) { return p.event; });
      sum.appendChild(document.createTextNode(names.join(', ') + (list.length > 3 ? ' and ' + (list.length - 3) + ' more' : '') + '. '));
      var more = document.createElement('span');
      more.className = 'wx-ald-more';
      more.textContent = list.length === 1 ? 'Time and area' : 'Times and areas';
      sum.appendChild(more);
      det.appendChild(sum);
      var ul = document.createElement('ul');
      list.slice(0, 6).forEach(function (p) {
        var li = document.createElement('li');
        var ev = document.createElement('strong');
        ev.textContent = p.event + ': ';
        li.appendChild(ev);
        var end = p.ends || p.expires, when = '';
        if (end) {
          try {
            when = (p._multi ? 'in effect until as late as ' : 'in effect until ') + new Date(end).toLocaleString('en-US', { timeZone: 'America/New_York', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' ET.';
          } catch (e) { when = ''; }
        }
        li.appendChild(document.createTextNode(when || p.headline || ''));
        /* Say where it applies, so an inland alert isn't read as a beach one */
        var areas = (p.areaDesc || '').split(';').map(function (x) { return x.trim(); }).filter(function (x, k, all) { return x && all.indexOf(x) === k; });
        if (areas.length) { var ar = document.createElement('small'); ar.className = 'wx-al-area'; ar.textContent = 'Area: ' + areas.slice(0, 4).join(', ') + (areas.length > 4 ? ' and ' + (areas.length - 4) + ' more' : '') + '.'; li.appendChild(ar); }
        ul.appendChild(li);
      });
      det.appendChild(ul);
      var foot = document.createElement('p');
      if (list.length > 6) foot.appendChild(document.createTextNode((list.length - 6) + ' more. '));
      if (missed) foot.appendChild(document.createTextNode('Some areas could not be checked just now. '));
      foot.appendChild(document.createTextNode('Full details from '));
      foot.appendChild(link('NWS Wilmington'));
      foot.appendChild(document.createTextNode('.'));
      det.appendChild(foot);
      box.appendChild(det);
    }).catch(function () {
      box.textContent = '';
      box.className = 'wx-al';
      box.appendChild(document.createTextNode('Could not load official alerts just now. Check '));
      box.appendChild(link('NWS Wilmington'));
      box.appendChild(document.createTextNode(' for watches and warnings.'));
    }).then(function () { busy = false; });
  }
  run();
  /* Alerts change through the day: check again every 10 minutes, and at once when a phone tab comes back after a while */
  setInterval(function () { if (!document.hidden) run(); }, TTL);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && Date.now() - lastRun >= TTL) run(); });
  window.addEventListener('pageshow', function (e) { if (e.persisted && Date.now() - lastRun >= TTL) run(); });
})();
/* On this page nav: mark the section in view so the sticky bar on phones shows where you are */
(function () {
  var links = Array.prototype.slice.call(document.querySelectorAll('.wx-jump a[href^="#"]'));
  if (!links.length) return;
  /* Each entry runs from its heading to the end of its section, so the bar stays right while you read deep inside a long section.
     The last heading that has passed the reading line wins, so Best time to visit wins over its parent once reached. */
  var watch = [], curId = null;
  links.forEach(function (a) { var t = document.getElementById(a.getAttribute('href').slice(1)); if (!t) return; var sec = t.tagName === 'H2' && t.closest ? t.closest('section') : null; watch.push({ el: t, end: sec || (t.closest && t.closest('section')) || t, a: a }); });
  function set(a) { links.forEach(function (x) { if (x === a) { x.setAttribute('aria-current', 'true'); if (window.innerWidth < 900 && x.parentNode.scrollTo) x.parentNode.scrollTo({ left: x.offsetLeft - 16, behavior: 'smooth' }); } else x.removeAttribute('aria-current'); }); }
  function update() {
    /* The reading line sits just below where a jump link lands a heading (scroll padding plus scroll margin), so tapping a link marks that link. */
    var pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0, mar = 0;
    watch.forEach(function (w) { mar = Math.max(mar, parseFloat(getComputedStyle(w.el).scrollMarginTop) || 0); });
    var line = Math.min(pad + mar + 16, window.innerHeight * 0.6), best = null, bt = -Infinity;
    watch.forEach(function (w) { var top = w.el.getBoundingClientRect().top, bottom = w.end.getBoundingClientRect().bottom; if (top <= line && bottom > line && top > bt) { bt = top; best = w; } });
    var id = best ? best.a.getAttribute('href') : null;
    if (id === curId) return; curId = id;
    if (best) set(best.a); else links.forEach(function (x) { x.removeAttribute('aria-current'); });
  }
  var queued = false;
  window.addEventListener('scroll', function () { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; update(); }); }, { passive: true });
  window.addEventListener('resize', update);
  update();
})();
