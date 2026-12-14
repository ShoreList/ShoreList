/* Official National Weather Service alerts for Wilmington and the beaches (api.weather.gov, free, no key). */
(function () {
  var box = document.getElementById('wxAlerts');
  if (!box || !window.fetch) return;
  var points = ['34.2257,-77.9447', '34.2085,-77.7964', '34.0352,-77.8936', '33.9968,-77.9072'];
  var seen = {}, list = [];
  var ok = 0, okPts = {};
  function get(pt) {
    return fetch('https://api.weather.gov/alerts/active?point=' + pt, { headers: { Accept: 'application/geo+json' } })
      .then(function (r) { if (!r.ok) throw new Error(r.status); ok++; okPts[pt] = 1; return r.json(); })
      .then(function (j) {
        (j.features || []).forEach(function (f) {
          var p = f.properties || {};
          if (!p.event || seen[p.id || f.id]) return;
          seen[p.id || f.id] = 1;
          list.push(p);
        });
      });
  }
  function link(text) {
    var a = document.createElement('a');
    a.href = 'https://www.weather.gov/ilm/';
    a.rel = 'noopener';
    a.textContent = text;
    return a;
  }
  /* One slow or failed point shouldn't hide alerts from the others; only a total failure shows the error. */
  Promise.all(points.map(function (pt) { return get(pt).catch(function () {}); })).then(function () {
    if (!ok) throw new Error('none');
    box.textContent = '';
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
    var head = document.createElement('strong');
    head.textContent = list.length === 1 ? 'National Weather Service alert in effect' : list.length + ' National Weather Service alerts in effect';
    box.appendChild(head);
    var ul = document.createElement('ul');
    list.slice(0, 6).forEach(function (p) {
      var li = document.createElement('li');
      var ev = document.createElement('strong');
      ev.textContent = p.event + ': ';
      li.appendChild(ev);
      var end = p.ends || p.expires, when = '';
      if (end) {
        try {
          when = 'in effect until ' + new Date(end).toLocaleString('en-US', { timeZone: 'America/New_York', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' ET.';
        } catch (e) { when = ''; }
      }
      li.appendChild(document.createTextNode(when || p.headline || p.areaDesc || ''));
      ul.appendChild(li);
    });
    box.appendChild(ul);
    if (list.length > 6) box.appendChild(document.createTextNode((list.length - 6) + ' more. '));
    if (missed) box.appendChild(document.createTextNode('Some areas could not be checked just now. '));
    box.appendChild(document.createTextNode('Full details from '));
    box.appendChild(link('NWS Wilmington'));
    box.appendChild(document.createTextNode('.'));
  }).catch(function () {
    box.textContent = '';
    box.appendChild(document.createTextNode('Could not load official alerts just now. Check '));
    box.appendChild(link('NWS Wilmington'));
    box.appendChild(document.createTextNode(' for watches and warnings.'));
  });
})();
/* On this page nav: mark the section in view so the sticky bar on phones shows where you are */
(function () {
  var links = Array.prototype.slice.call(document.querySelectorAll('.wx-jump a[href^="#"]'));
  if (!links.length || !('IntersectionObserver' in window)) return;
  var map = {}, seen = {};
  links.forEach(function (a) { var t = document.getElementById(a.getAttribute('href').slice(1)); if (t) map[t.id] = a; });
  function set(id) { links.forEach(function (a) { if (map[id] === a) { a.setAttribute('aria-current', 'true'); if (a.scrollIntoView && window.innerWidth < 900) a.parentNode.scrollTo({ left: a.offsetLeft - 16, behavior: 'smooth' }); } else a.removeAttribute('aria-current'); }); }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { seen[e.target.id] = e.isIntersecting ? e.boundingClientRect.top : null; });
    var best = null, bt = Infinity; Object.keys(seen).forEach(function (k) { if (seen[k] != null && seen[k] < bt) { bt = seen[k]; best = k; } });
    if (best) set(best);
  }, { rootMargin: '-130px 0px -55% 0px' });
  Object.keys(map).forEach(function (id) { io.observe(document.getElementById(id)); });
})();
