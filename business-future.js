/* ShoreList Business page enhancements: live coast readout, placement preview and pointer light.
   Everything runs in the visitor's browser. No network requests, no storage, no form values sent anywhere. */
(function () {
  'use strict';
  var d = document, root = d.documentElement;
  var TZ = 'America/New_York', LAT = 34.2135, LON = -77.7869; /* Wrightsville Beach */
  function track(name, values) {
    try { if (location.origin === 'https://shorelist.net' && typeof gtag === 'function') gtag('event', name, values || {}); } catch (ignored) {}
  }
  function fmt(date, opts) {
    try { return new Intl.DateTimeFormat('en-US', Object.assign({ timeZone: TZ }, opts)).format(date); } catch (e) { return ''; }
  }

  /* Sunrise and sunset by the standard solar position equations (about a minute's accuracy). */
  function sunTimes(y, m, day) {
    var rad = Math.PI / 180, J2000 = 2451545;
    var jd = Date.UTC(y, m, day, 12) / 864e5 + 2440587.5;
    var n = Math.round(jd - J2000 - 0.0009 + LON / 360);
    var Js = J2000 + 0.0009 - LON / 360 + n;
    var M = (357.5291 + 0.98560028 * (Js - J2000)) % 360;
    var C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad);
    var L = (M + C + 180 + 102.9372) % 360;
    var Jt = Js + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * L * rad);
    var dec = Math.asin(Math.sin(L * rad) * Math.sin(23.4397 * rad));
    var cosw = (Math.sin(-0.833 * rad) - Math.sin(LAT * rad) * Math.sin(dec)) / (Math.cos(LAT * rad) * Math.cos(dec));
    if (cosw < -1 || cosw > 1) return null;
    var w = Math.acos(cosw) / rad / 360;
    return { rise: new Date((Jt - w - 2440587.5) * 864e5), set: new Date((Jt + w - 2440587.5) * 864e5) };
  }

  /* 1. Live coast readout in the hero. */
  var consoleEl = d.querySelector('[data-sf-console]');
  if (consoleEl && typeof Intl === 'object') {
    var timeEl = consoleEl.querySelector('[data-sf-time]'), sunEl = consoleEl.querySelector('[data-sf-sunset]'), loadEl = consoleEl.querySelector('[data-sf-load]'), sunLabel = consoleEl.querySelector('[data-sf-sun-label]');
    var tick = function () {
      var now = new Date();
      if (timeEl) timeEl.textContent = fmt(now, { hour: 'numeric', minute: '2-digit' });
      if (sunEl) {
        var parts = fmt(now, { year: 'numeric', month: 'numeric', day: 'numeric' }).split('/');
        var y = +parts[2], m = +parts[0] - 1, day = +parts[1];
        var today = parts.length === 3 ? sunTimes(y, m, day) : null, next = null, label = 'Sunset';
        if (today) {
          if (now < today.rise) { next = today.rise; label = 'Sunrise'; }
          else if (now < today.set) { next = today.set; }
          else { var t = new Date(Date.UTC(y, m, day + 1)), tm = sunTimes(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()); next = tm && tm.rise; label = 'Sunrise'; }
        }
        if (sunLabel) sunLabel.textContent = label + ' at Wrightsville Beach';
        sunEl.textContent = next ? fmt(next, { hour: 'numeric', minute: '2-digit' }) : 'Not available';
        var mins = next ? Math.round((next - now) / 60000) : NaN, rest = consoleEl.querySelector('[data-sf-sunset-rest]');
        if (rest) rest.textContent = isNaN(mins) ? '' : mins >= 60 ? 'in ' + Math.floor(mins / 60) + ' h ' + (mins % 60) + ' min' : 'in ' + Math.max(mins, 0) + ' min';
      }
    };
    tick();
    setInterval(tick, 30000);
    var showLoad = function () {
      if (!loadEl || !window.performance || !performance.getEntriesByType) return;
      var nav = performance.getEntriesByType('navigation')[0];
      var ms = nav && nav.domContentLoadedEventEnd ? nav.domContentLoadedEventEnd - nav.startTime : 0;
      loadEl.textContent = ms > 0 ? (ms < 1000 ? Math.round(ms) + ' ms' : (ms / 1000).toFixed(1) + ' s') : 'Not measured';
    };
    if (d.readyState === 'complete') showLoad(); else addEventListener('load', showLoad, { once: true });
    consoleEl.hidden = false;
  }

  /* 2. Placement preview. Mirrors what the visitor types; can copy a summary into the pilot enquiry. */
  var studio = d.querySelector('[data-sf-studio]');
  if (studio) {
    var form = studio.querySelector('form'), started = false;
    var out = {
      names: studio.querySelectorAll('[data-sf-out="name"]'),
      msgs: studio.querySelectorAll('[data-sf-out="msg"]'),
      cats: studio.querySelectorAll('[data-sf-out="cat"]'),
      img: studio.querySelector('[data-sf-out="img"]')
    };
    var setAll = function (list, text) { Array.prototype.forEach.call(list, function (el) { el.textContent = text; }); };
    var value = function (name) { var f = form.elements[name]; return f ? String(f.value || '').trim() : ''; };
    var render = function () {
      setAll(out.names, value('biz') || 'Your business');
      setAll(out.msgs, value('msg') || 'Your one-line message appears here.');
      var cat = form.querySelector('input[name="cat"]:checked');
      setAll(out.cats, cat ? cat.value : 'Local business');
      var photo = form.querySelector('input[name="scene"]:checked');
      if (photo && out.img && out.img.getAttribute('src') !== photo.getAttribute('data-src')) {
        out.img.src = photo.getAttribute('data-src');
        out.img.alt = '';
      }
    };
    form.addEventListener('input', function () {
      render();
      if (!started) { started = true; track('business_preview_start', { page: location.pathname }); }
    });
    form.addEventListener('change', render);
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    var use = studio.querySelector('[data-sf-use]'), note = studio.querySelector('[data-sf-note]');
    if (use) use.addEventListener('click', function () {
      var target = d.getElementById('bz-message'), name = d.getElementById('bz-name');
      if (!target) return;
      var cat = form.querySelector('input[name="cat"]:checked');
      var summary = 'From the placement preview. Business: ' + (value('biz') || 'not given') + '. Type: ' + (cat ? cat.value : 'not given') + '. Message: ' + (value('msg') || 'not given') + '.';
      if (target.value.indexOf(summary) === -1) target.value = target.value ? target.value + '\n\n' + summary : summary;
      var biz = d.getElementById('bz-business');
      if (biz && !biz.value && value('biz')) biz.value = value('biz');
      target.dispatchEvent(new Event('input', { bubbles: true }));
      track('business_preview_use', { page: location.pathname, category: cat ? cat.value : '' });
      if (note) note.textContent = 'Added to the pilot enquiry below. Nothing has been sent.';
      var start = d.getElementById('start');
      if (start) start.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      if (name) setTimeout(function () { name.focus({ preventScroll: true }); }, 450);
    });
    render();
    studio.hidden = false;
  }

  /* 3. A soft light that follows a fine pointer across glass cards. */
  if (matchMedia('(hover: hover) and (pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    var frame = 0, lastEvent = null;
    d.addEventListener('pointermove', function (e) {
      lastEvent = e;
      if (frame) return;
      frame = requestAnimationFrame(function () {
        frame = 0;
        var card = lastEvent.target.closest && lastEvent.target.closest('.bh-card, .sb-pilot-card, .sf-glass');
        if (!card) return;
        var r = card.getBoundingClientRect();
        card.style.setProperty('--sf-x', ((lastEvent.clientX - r.left) / r.width * 100).toFixed(1) + '%');
        card.style.setProperty('--sf-y', ((lastEvent.clientY - r.top) / r.height * 100).toFixed(1) + '%');
      });
    }, { passive: true });
  }
  root.classList.add('sf-ready');
})();
