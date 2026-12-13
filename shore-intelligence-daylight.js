/* Shore Intelligence daylight. First-party ShoreList app feed, fetch on request.
   These are computed solar times, not weather readings, tides or safety advice. */
(function () {
  'use strict';

  var path = '/.netlify/functions/app-today?market=wilmington-nc&town=';
  var market = 'wilmington-nc';
  var zone = 'America/New_York';
  var towns = { 'wrightsville-beach': 'Wrightsville Beach', 'carolina-beach': 'Carolina Beach', 'kure-beach': 'Kure Beach' };
  var maxAge = 15 * 60000, skew = 2 * 60000, limit = 64000, timeout = 5000;
  var dateFormat = new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' });
  var timeFormat = new Intl.DateTimeFormat('en-US', { timeZone: zone, hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
  var fullFormat = new Intl.DateTimeFormat('en-US', { timeZone: zone, month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
  var dayFormat = new Intl.DateTimeFormat('en-US', { timeZone: zone, weekday: 'long', month: 'long', day: 'numeric' });

  function known(town) { return Object.prototype.hasOwnProperty.call(towns, town); }
  function localDate(ms) {
    var parts = {};
    dateFormat.formatToParts(ms).forEach(function (entry) { parts[entry.type] = entry.value; });
    return parts.year + '-' + parts.month + '-' + parts.day;
  }
  function parseUtc(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(value)) return NaN;
    var ms = Date.parse(value);
    return Number.isFinite(ms) && new Date(ms).toISOString().replace('.000Z', 'Z') === value ? ms : NaN;
  }
  function fault(code) { var err = new Error(code); err.code = code; return err; }

  function decode(payload, town, now) {
    if (!known(town) || !Number.isFinite(now) || !payload || payload.schema !== 1 ||
        !payload.market || payload.market.id !== market || payload.market.timeZone !== zone ||
        typeof payload.date !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(payload.date) ||
        !payload.sun || payload.sun.town !== town) throw fault('invalid');

    var generated = parseUtc(payload.generatedAt);
    var sunrise = parseUtc(payload.sun.sunrise);
    var sunset = parseUtc(payload.sun.sunset);
    var duration = sunset - sunrise;
    if (!Number.isFinite(generated) || !Number.isFinite(sunrise) || !Number.isFinite(sunset) ||
        duration < 6 * 3600000 || duration > 18 * 3600000 || generated > now + skew ||
        localDate(generated) !== payload.date || localDate(sunrise) !== payload.date || localDate(sunset) !== payload.date) throw fault('invalid');
    if (localDate(now) !== payload.date || now - generated >= maxAge) throw fault('stale');
    return { town: town, date: payload.date, sunrise: sunrise, sunset: sunset, generated: generated };
  }

  // Stop showing cached output at the earlier of staleness or the local day
  // rolling forward. Binary search only if the 15-minute window crosses midnight.
  function expiry(data, now) {
    var high = data.generated + maxAge;
    if (localDate(high) === data.date) return high;
    var low = now;
    while (high - low > 1000) {
      var middle = Math.floor((high + low) / 2);
      if (localDate(middle) === data.date) low = middle;
      else high = middle;
    }
    return high;
  }

  function readResponse(response) {
    if (!response || !response.ok || !/^application\/json(?:;|$)/i.test(response.headers.get('content-type') || '') ||
        Number(response.headers.get('content-length')) > limit) throw fault('invalid');
    return response.text().then(function (text) {
      if (text.length > limit) throw fault('invalid');
      return JSON.parse(text);
    });
  }

  function mount(root, env) {
    if (!env || typeof env.fetch !== 'function' || typeof env.AbortController !== 'function') return;
    function get(suffix) { return root.querySelector('[data-si-daylight-' + suffix + ']'); }
    var controls = get('controls'), select = get('town'), button = get('load'), status = get('status');
    var result = get('result'), rise = get('sunrise'), set = get('sunset');
    var gen = get('generated'), day = get('date');
    if (!controls || !button || !status || !result || !rise || !set) return;
    if (root.hasAttribute('data-si-daylight-state')) return;

    var pending = null, expireTimer;
    function clearTime(node) {
      if (node) { node.textContent = ''; node.removeAttribute('datetime'); }
    }
    function putTime(node, value, format) {
      if (!node) return;
      node.setAttribute('datetime', new Date(value).toISOString());
      node.textContent = format.format(value);
    }
    function choose(state, message) {
      root.setAttribute('data-si-daylight-state', state);
      status.textContent = message || '';
      if (state === 'loading') button.setAttribute('aria-disabled', 'true');
      else button.removeAttribute('aria-disabled');
      button.textContent = state === 'loading' ? 'Loading daylight times…' : state === 'ready' ? 'Refresh daylight times' : 'Load daylight times';
    }
    function clearResult() {
      env.clearTimeout(expireTimer);
      result.hidden = true;
      clearTime(rise); clearTime(set); clearTime(gen); clearTime(day);
    }
    function getTown() { return select ? select.value : 'wrightsville-beach'; }
    function cancelAttempt() {
      if (!pending) return;
      env.clearTimeout(pending.timer);
      pending.controller.abort();
      pending = null;
    }
    function fail(code) {
      clearResult();
      if (code === 'stale') choose('stale', 'These daylight times are out of date. Refresh, or use the weather and tide links below.');
      else if (code === 'timeout') choose('error', 'Daylight times did not load in time. Try again or open the weather report below.');
      else choose('error', 'Daylight times are unavailable. Try again or open the weather report below.');
    }
    function present(data) {
      putTime(rise, data.sunrise, timeFormat);
      putTime(set, data.sunset, timeFormat);
      putTime(gen, data.generated, fullFormat);
      if (day) {
        day.setAttribute('datetime', data.date);
        day.textContent = dayFormat.format(data.sunrise);
      }
      result.hidden = false;
      choose('ready', towns[data.town] + ': calculated sunrise ' + rise.textContent + ', sunset ' + set.textContent + '.');
      var now = env.Date.now();
      expireTimer = env.setTimeout(function () { fail('stale'); }, Math.max(0, expiry(data, now) - now));
    }
    function load() {
      if (pending) return;
      clearResult();
      var town = getTown();
      if (!known(town)) { fail('invalid'); return; }
      var entry = { controller: new env.AbortController(), timer: null };
      pending = entry;
      choose('loading', 'Loading calculated daylight times for ' + towns[town] + '.');
      entry.timer = env.setTimeout(function () {
        if (pending !== entry) return;
        cancelAttempt();
        fail('timeout');
      }, timeout);
      Promise.resolve().then(function () {
        if (pending !== entry) throw fault('cancelled');
        return env.fetch(path + town, { method: 'GET', cache: 'no-store', credentials: 'omit',
          redirect: 'error', headers: { Accept: 'application/json' }, signal: entry.controller.signal });
      }).then(readResponse).then(function (payload) {
        if (pending !== entry) return;
        var data = decode(payload, town, env.Date.now());
        env.clearTimeout(entry.timer);
        pending = null;
        present(data);
      }).catch(function (err) {
        if (pending !== entry) return;
        cancelAttempt();
        fail(err && err.code);
      });
    }
    if (select) select.addEventListener('change', function () {
      cancelAttempt();
      clearResult();
      var town = getTown();
      if (!known(town)) { fail('invalid'); return; }
      choose('idle', towns[town] + ' selected. Load daylight times to continue.');
    });
    button.addEventListener('click', load);
    choose('idle', '');
    controls.hidden = false;
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { decode: decode, expiry: expiry, mount: mount, readResponse: readResponse };
  if (typeof window !== 'undefined') {
    Array.prototype.forEach.call(document.querySelectorAll('[data-si-daylight]'), function (root) { mount(root, window); });
  }
})();
