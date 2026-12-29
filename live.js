/* ShoreList Live desk. Reads existing ShoreList feeds and public weather APIs.
   Never invents a reading: missing values stay blank until a source returns. */
(function () {
  'use strict';
  var d = document, w = window;
  var CFG = w.SHORELIST_LIVE || {};
  var X_BROADCAST = CFG.xBroadcastUrl || 'https://x.com/i/broadcasts/2WXdgRjRkdBWYL';
  var X_PROFILE = CFG.xProfileUrl || 'https://x.com/ShoreListStore';
  var IG_URL = CFG.instagramUrl || 'https://www.instagram.com/shorelist/';
  var YT_CHANNEL = CFG.youtubeChannelUrl || 'https://www.youtube.com/@shorelist';
  var YT_ID = CFG.youtubeChannelId || 'UCXNGNIsA6ngyP32xa62wYyA';
  var YT_EMBED = 'https://www.youtube.com/embed/live_stream?channel=' + YT_ID + '&rel=0';
  var reduce = w.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  var HOSTS = [
    { id: 'osprey', name: 'Osprey', desk: 'Wrightsville Beach Desk', role: 'Surf, tides and inlet scout', img: '/img/live/host-osprey.webp', alt: 'Osprey host portrait for the Wrightsville Beach desk', personality: 'Osprey watches Wrightsville Beach from above: the strand, Banks Channel and Masonboro Inlet. Ask for the morning surf read, the next tide, and whether the inlet looks busy.', kid: 'Ospreys hunt fish. You can see them over marsh creeks and the sound side of Wrightsville Beach, hovering, then dropping feet first.', adult: 'Wrightsville Beach is the closest beach to downtown, about 20 minutes east. Banks Channel is the sheltered water on the sound side, not the ocean under the fishing pier.', cmds: ['!osprey', '!soar'] },
    { id: 'turtle', name: 'Sea Turtle', desk: 'Wilmington Beaches', role: 'Beach days, shelling and family guide', img: '/img/live/host-turtle.webp', alt: 'Sea turtle host portrait for the Wilmington beaches desk', personality: 'Sea Turtle keeps the family desk: easy beach hours, shelling at low tide, and where kids can wander without a packed agenda.', kid: 'Loggerhead sea turtles come ashore on summer nights to nest. If you see a marked nest, leave it alone and keep lights low near the dunes.', adult: 'Kure Beach is the quiet town past Carolina Beach. Nesting season runs from May into late summer, and hatchlings can emerge into the fall. Follow posted nest markers.', cmds: ['!turtle', '!dive'] },
    { id: 'shark', name: 'Shark', desk: 'Masonboro Offshore', role: 'Offshore swells, fishing and charters', img: '/img/live/host-shark.webp', alt: 'Shark host portrait for the Masonboro offshore desk', personality: 'Shark covers the water beyond the strand: swell, fishing windows, and Masonboro Island, the boat-only reserve between Wrightsville Beach and Carolina Beach.', kid: 'Masonboro Island is an 8.4 mile undeveloped barrier island. There is no road or bridge. You go by boat, ferry or kayak.', adult: 'Fossil shark teeth wash up at Carolina Beach and Kure Beach, usually black or grey. Early mornings after a storm, walk the shell line at low tide and leave live shells in place.', cmds: ['!shark', '!swim'] },
    { id: 'gull', name: 'Seagull', desk: 'Boardwalk Desk', role: 'Riverwalk dining, hidden gems and events', img: '/img/live/host-gull.webp', alt: 'Seagull host portrait for the boardwalk desk', personality: 'Seagull works downtown and the boards: Riverwalk walks, where to eat, and what is on the calendar tonight.', kid: 'The Wilmington Riverwalk is a free walk along the downtown riverfront. It is a good place to spot boats and birds without going in the water.', adult: 'Downtown Wilmington, the historic district and the Riverwalk sit in a compact, walkable area. Confirm tonight\'s event time on the listing before you go.', cmds: ['!gull', '!glide'] },
    { id: 'gator', name: 'Alligator', desk: 'Greenfield Lake', role: 'Historic Wilmington, pirate lore and parks', img: '/img/live/host-gator.webp', alt: 'Alligator host portrait for the Greenfield Lake desk', personality: 'Alligator takes the inland desk: Greenfield Lake paths, old Wilmington stories, and parks when the beach wind is up.', kid: 'Greenfield Lake Park has trails around a 250 acre lake, with boat rentals in season. Stay on the path and watch the water from a safe distance.', adult: 'Greenfield Lake Amphitheater hosts outdoor shows. Check the events page for dates. Pirate lore belongs to the river city\'s history walks, not to a promise of buried treasure.', cmds: ['!gator', '!prowl'] }
  ];

  var QUIZ = [
    { q: 'Which beach is closest to downtown Wilmington?', a: ['Wrightsville Beach', 'Kure Beach', 'Topsail Beach'], i: 0, why: 'Wrightsville Beach is about 20 minutes east of downtown.' },
    { q: 'What is the sheltered water on the sound side of Wrightsville Beach called?', a: ['Masonboro Inlet', 'Banks Channel', 'Snows Cut'], i: 1, why: 'Banks Channel is the sound-side water. The fishing pier faces the Atlantic.' },
    { q: 'How do you reach Masonboro Island?', a: ['By car over a bridge', 'Only by boat, ferry or paddle', 'By the downtown Riverwalk'], i: 1, why: 'Masonboro Island has no road or bridge.' },
    { q: 'Where do loggerhead sea turtles come ashore to nest on summer nights?', a: ['Kure Beach', 'Downtown Front Street', 'Greenfield Lake'], i: 0, why: 'Loggerheads nest at Kure Beach. Leave marked nests alone.' },
    { q: 'The Wrightsville Beach fishing pier faces which water?', a: ['Banks Channel', 'The Atlantic Ocean', 'Greenfield Lake'], i: 1, why: 'The pier extends into the Atlantic. Banks Channel is on the sound side.' },
    { q: 'Carolina Beach is about how far from downtown Wilmington?', a: ['About 5 minutes', 'About 30 minutes south', 'About 2 hours'], i: 1, why: 'Carolina Beach is about 30 minutes south. Kure Beach is just past it.' },
    { q: 'What should you do if you find a marked sea turtle nest?', a: ['Dig it up for a closer look', 'Leave it alone and keep lights low', 'Move the markers inland'], i: 1, why: 'Marked nests stay protected. Towns keep lights low near the dunes in nesting season.' },
    { q: 'Fossil shark teeth found at Carolina Beach and Kure Beach are usually what color?', a: ['Bright white', 'Black or grey', 'Bright pink'], i: 1, why: 'Local fossil teeth are black or grey, not white.' },
    { q: 'The Loop at Wrightsville Beach is currently:', a: ['Open for a full walk around the island', 'Closed for construction at Lee\'s Cut bridge', 'Only open to cars'], i: 1, why: 'Lee\'s Cut bridge on The Loop is closed for construction. Do not plan to walk or ride the full Loop until it reopens.' }
  ];

  var COMMANDS = [
    { g: 'hosts', c: '!osprey' }, { g: 'hosts', c: '!turtle' }, { g: 'hosts', c: '!shark' }, { g: 'hosts', c: '!gull' }, { g: 'hosts', c: '!gator' },
    { g: 'actions', c: '!soar' }, { g: 'actions', c: '!dive' }, { g: 'actions', c: '!swim' }, { g: 'actions', c: '!glide' }, { g: 'actions', c: '!prowl' },
    { g: 'intel', c: '!weather' }, { g: 'intel', c: '!tides' }, { g: 'intel', c: '!surf' }, { g: 'intel', c: '!events' }, { g: 'intel', c: '!tours' }, { g: 'intel', c: '!shop' },
    { g: 'scenes', c: '!world wrightsville' }, { g: 'scenes', c: '!world riverwalk' },
    { g: 'games', c: '!trivia' }, { g: 'games', c: '!poll' }, { g: 'games', c: '!rank' }
  ];

  function $(id) { return d.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function toast(msg) {
    var t = $('lvToast');
    if (!t) return;
    t.hidden = false;
    t.textContent = msg;
    clearTimeout(toast.tid);
    toast.tid = setTimeout(function () { t.hidden = true; }, 1800);
  }
  function copy(text) {
    function done() { toast('Copied ' + text); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(fallback);
    } else fallback();
    function fallback() {
      var i = d.createElement('textarea');
      i.value = text; i.setAttribute('readonly', ''); i.style.position = 'fixed'; i.style.left = '-9999px';
      d.body.appendChild(i); i.select();
      try { d.execCommand('copy'); done(); } catch (e) { toast('Copy failed. Select the command and copy it.'); }
      i.remove();
    }
  }
  function nyClock(date) {
    return new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' }).format(date || new Date()) + ' ET';
  }
  function labelWx(c) {
    if (c === 0) return 'Clear'; if (c <= 2) return 'Partly cloudy'; if (c === 3) return 'Overcast'; if (c <= 48) return 'Fog';
    if (c <= 67) return 'Rain'; if (c <= 77) return 'Snow'; if (c <= 82) return 'Showers'; return 'Storms';
  }
  function compass(x) { return x == null ? '' : ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(x / 45) % 8]; }

  function setText(id, value) { var n = $(id); if (n) n.textContent = value; }

  function loadTelemetry() {
    setText('lvClock', nyClock());
    fetch('https://api.open-meteo.com/v1/forecast?latitude=34.2257&longitude=-77.9447&current=temperature_2m,weather_code,wind_speed_10m,wind_direction_10m&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=America%2FNew_York')
      .then(function (r) { if (!r.ok) throw new Error('wx'); return r.json(); })
      .then(function (x) {
        var c = x.current || {};
        setText('lvWx', Math.round(c.temperature_2m) + 'F ' + labelWx(c.weather_code));
        setText('lvWind', Math.round(c.wind_speed_10m) + ' mph ' + compass(c.wind_direction_10m));
        setText('lvWxSrc', 'Open-Meteo estimate, ' + (c.time ? c.time.replace('T', ' ') : 'just now') + ' ET');
      })
      .catch(function () { setText('lvWx', 'Weather reading unavailable'); });

    var base = 'https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?application=shorelist&station=8658163&time_zone=lst_ldt&units=english&format=json';
    fetch(base + '&product=predictions&datum=MLLW&interval=hilo&date=today')
      .then(function (r) { if (!r.ok) throw new Error('tide'); return r.json(); })
      .then(function (x) {
        var list = x.predictions || [];
        var now = Date.now();
        var next = null;
        for (var i = 0; i < list.length; i++) {
          var t = Date.parse(list[i].t.replace(' ', 'T'));
          if (!isNaN(t) && t >= now - 30 * 60000) { next = list[i]; break; }
        }
        if (!next && list.length) next = list[list.length - 1];
        if (!next) throw new Error('empty');
        var kind = next.type === 'H' ? 'High' : 'Low';
        var hh = next.t.slice(11, 16).split(':');
        var hr = +hh[0];
        var clock = (hr % 12 || 12) + ':' + hh[1] + (hr < 12 ? ' AM' : ' PM');
        setText('lvTide', kind + ' ' + clock);
        setText('lvTideSrc', Number(next.v).toFixed(1) + ' ft, NOAA 8658163');
      })
      .catch(function () { setText('lvTide', 'Tide reading unavailable'); });

    fetch(base + '&product=water_temperature&date=latest')
      .then(function (r) { if (!r.ok) throw new Error('water'); return r.json(); })
      .then(function (x) {
        var row = x.data && x.data[0];
        if (!row) throw new Error('empty');
        setText('lvWater', Math.round(parseFloat(row.v)) + 'F water');
      })
      .catch(function () { setText('lvWater', 'Water temp unavailable'); });

    fetch('https://marine-api.open-meteo.com/v1/marine?latitude=34.18&longitude=-77.73&current=wave_height,wave_period&timezone=America%2FNew_York')
      .then(function (r) { if (!r.ok) throw new Error('marine'); return r.json(); })
      .then(function (x) {
        var c = x.current || {};
        if (c.wave_height == null) throw new Error('empty');
        var ft = (c.wave_height * 3.28084);
        setText('lvBuoy', ft.toFixed(1) + ' ft' + (c.wave_period != null ? ' · ' + Math.round(c.wave_period) + 's' : ''));
      })
      .catch(function () { setText('lvBuoy', 'Marine reading unavailable'); });
  }

  var stageMode = 'x';
  var ytLive = false;
  function renderStage() {
    var fallback = $('lvFallback');
    var watch = $('lvWatch');
    var player = $('lvPlayer');
    var frame = $('lvFrame');
    fallback.hidden = true; watch.hidden = true; player.hidden = true;
    var stage = $('lvStage');
    if (stage) stage.classList.toggle('is-player', stageMode === 'youtube' && ytLive);
    if (stageMode === 'youtube') {
      if (ytLive) {
        player.hidden = false;
        if (frame.getAttribute('src') !== YT_EMBED) frame.setAttribute('src', YT_EMBED);
      } else {
        fallback.hidden = false;
        frame.removeAttribute('src');
      }
    } else {
      watch.hidden = false;
      frame.removeAttribute('src');
      var isX = stageMode === 'x';
      watch.classList.toggle('is-live', isX);
      $('lvWatchEye').textContent = isX ? 'Live now on X' : 'Follow on Instagram';
      $('lvWatchTitle').textContent = isX ? 'ShoreList Live is on now' : 'Follow @shorelist';
      $('lvWatchCopy').textContent = isX
        ? 'The public broadcast is live on X. Open the watch link, then paste commands from the lab below into chat.'
        : 'Follow @shorelist on Instagram for ShoreList posts. The live broadcast tonight is on X.';
      var a = $('lvWatchLink');
      a.href = isX ? X_BROADCAST : IG_URL;
      a.textContent = isX ? 'Live now on X' : 'Follow @shorelist';
      var alt = $('lvWatchAlt');
      if (alt) {
        alt.hidden = !isX;
        alt.href = X_PROFILE;
        alt.textContent = '@ShoreListStore';
      }
    }
  }
  function setTab(mode) {
    stageMode = mode;
    var tabs = d.querySelectorAll('.lv-tabs [role="tab"]');
    for (var i = 0; i < tabs.length; i++) tabs[i].setAttribute('aria-selected', tabs[i].getAttribute('data-mode') === mode ? 'true' : 'false');
    renderStage();
  }
  function bindTabs() {
    d.querySelector('.lv-tabs').addEventListener('click', function (e) {
      var btn = e.target.closest('[role="tab"]');
      if (btn) setTab(btn.getAttribute('data-mode'));
    });
    fetch('/.netlify/functions/youtube-live', { credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.json() : { live: false }; })
      .then(function (x) {
        ytLive = !!(x && x.live);
        setText('lvYtState', ytLive ? 'YouTube Live is on' : 'Live now on X');
        if (ytLive) setTab('youtube');
        else renderStage();
      })
      .catch(function () {
        ytLive = false;
        setText('lvYtState', 'Live now on X');
        renderStage();
      });
  }

  var currentHost = HOSTS[0];
  function paintHost(h) {
    currentHost = h;
    $('lvFieldImg').src = h.img;
    $('lvFieldImg').alt = h.alt;
    setText('lvFieldName', h.name);
    setText('lvFieldDesk', h.desk + ' · ' + h.role);
    setText('lvFieldBio', h.personality);
    setText('lvFieldKid', h.kid);
    setText('lvFieldAdult', h.adult);
    setText('lvFieldCmd', h.cmds.join('  '));
    var cards = d.querySelectorAll('.lv-host');
    for (var i = 0; i < cards.length; i++) cards[i].setAttribute('aria-pressed', cards[i].getAttribute('data-id') === h.id ? 'true' : 'false');
  }
  function bindHosts() {
    d.querySelector('.lv-hosts').addEventListener('click', function (e) {
      var btn = e.target.closest('.lv-host');
      if (!btn) return;
      var h = HOSTS.filter(function (x) { return x.id === btn.getAttribute('data-id'); })[0];
      if (h) paintHost(h);
    });
    $('lvCopyHost').addEventListener('click', function () { copy(currentHost.cmds[0]); });
  }

  var qi = 0, score = 0, streak = 0, locked = false;
  function rankName(n) {
    if (n >= 8) return 'Harbor Captain';
    if (n >= 6) return 'Inlet Navigator';
    if (n >= 3) return 'Boardwalk Regular';
    return 'Sandpiper';
  }
  function paintQuiz() {
    var item = QUIZ[qi];
    setText('lvQ', item.q);
    setText('lvQuizMeta', 'Question ' + (qi + 1) + ' of ' + QUIZ.length + ' · Streak ' + streak);
    setText('lvRank', rankName(score));
    $('lvFeedback').textContent = '';
    locked = false;
    var box = $('lvChoices');
    box.innerHTML = '';
    item.a.forEach(function (choice, idx) {
      var b = d.createElement('button');
      b.type = 'button';
      b.textContent = choice;
      b.addEventListener('click', function () { answer(idx, b); });
      box.appendChild(b);
    });
    $('lvNext').hidden = true;
    $('lvReplay').hidden = true;
  }
  function answer(idx, btn) {
    if (locked) return;
    locked = true;
    var item = QUIZ[qi];
    var buttons = $('lvChoices').querySelectorAll('button');
    buttons[item.i].setAttribute('data-state', 'right');
    if (idx === item.i) { score += 1; streak += 1; btn.setAttribute('data-state', 'right'); $('lvFeedback').textContent = 'Correct. ' + item.why; }
    else { streak = 0; btn.setAttribute('data-state', 'wrong'); $('lvFeedback').textContent = 'Not this one. ' + item.why; }
    setText('lvRank', rankName(score));
    setText('lvQuizMeta', 'Question ' + (qi + 1) + ' of ' + QUIZ.length + ' · Streak ' + streak);
    if (qi === QUIZ.length - 1) {
      $('lvReplay').hidden = false;
      $('lvFeedback').textContent += ' Final rank: ' + rankName(score) + ', ' + score + ' of ' + QUIZ.length + '.';
    } else $('lvNext').hidden = false;
  }
  function bindQuiz() {
    $('lvNext').addEventListener('click', function () { qi += 1; paintQuiz(); });
    $('lvReplay').addEventListener('click', function () { qi = 0; score = 0; streak = 0; paintQuiz(); });
    paintQuiz();
  }

  function bindLab() {
    var filter = 'all';
    function draw() {
      var box = $('lvChips');
      box.innerHTML = '';
      COMMANDS.forEach(function (item) {
        if (filter !== 'all' && item.g !== filter) return;
        var b = d.createElement('button');
        b.type = 'button';
        b.textContent = item.c;
        b.addEventListener('click', function () {
          copy(item.c);
          b.setAttribute('data-copied', '1');
          setTimeout(function () { b.removeAttribute('data-copied'); }, 1200);
        });
        box.appendChild(b);
      });
    }
    $('lvFilters').addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-filter]');
      if (!btn) return;
      filter = btn.getAttribute('data-filter');
      var all = $('lvFilters').querySelectorAll('button');
      for (var i = 0; i < all.length; i++) all[i].setAttribute('aria-pressed', all[i] === btn ? 'true' : 'false');
      draw();
    });
    draw();
  }

  function upcoming(events) {
    var today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
    var list = events || [];
    var soon = list.filter(function (ev) { return ev.start >= today; })
      .sort(function (a, b) { return String(a.start).localeCompare(String(b.start)); });
    var ongoing = list.filter(function (ev) { return ev.start < today && (ev.end || ev.start) >= today; })
      .sort(function (a, b) { return String(a.start).localeCompare(String(b.start)); });
    return soon.concat(ongoing).slice(0, 4);
  }
  function liveTours(ops) {
    var out = [];
    var cats = (ops && ops.categories) || {};
    Object.keys(cats).forEach(function (k) {
      (cats[k] || []).forEach(function (t) { if (t.live) out.push(t); });
    });
    return out.slice(0, 3);
  }
  function shopPicks(cat) {
    var ids = (cat && cat.startHere) || [];
    var map = {};
    (cat.items || []).forEach(function (it) { map[it.id] = it; });
    return ids.map(function (id) { return map[id]; }).filter(Boolean).slice(0, 3);
  }
  function loadStrip() {
    fetch('/events-data.json').then(function (r) { return r.json(); }).then(function (data) {
      var ul = $('lvEvents');
      ul.innerHTML = upcoming(data.events).map(function (ev) {
        var href = ev.url || '/events';
        var when = ev.start + (ev.time ? ', ' + ev.time : '');
        return '<li><a href="' + esc(href) + '"' + (/^https?:/.test(href) ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + esc(ev.title) + '</a><small>' + esc(ev.venue || '') + ' · ' + esc(when) + '</small></li>';
      }).join('') || '<li>See the full calendar on the events page.</li>';
    }).catch(function () { $('lvEvents').innerHTML = '<li><a href="/events">Open the Wilmington events calendar</a></li>'; });

    fetch('/operators-public.json').then(function (r) { return r.json(); }).then(function (data) {
      $('lvTours').innerHTML = liveTours(data).map(function (t) {
        return '<li><a href="/things-to-do/walking-tours">' + esc(t.business) + '</a><small>' + esc(t.price || '') + (t.priceLabel ? ' ' + esc(t.priceLabel) : '') + '</small></li>';
      }).join('') || '<li><a href="/things-to-do">See bookable tours</a></li>';
    }).catch(function () { $('lvTours').innerHTML = '<li><a href="/things-to-do">See bookable tours</a></li>'; });

    fetch('/shop-catalog.json').then(function (r) { return r.json(); }).then(function (data) {
      $('lvShop').innerHTML = shopPicks(data).map(function (it) {
        var href = '/shop/products/' + it.id;
        return '<a href="' + href + '"><img src="' + esc(it.img) + '" alt="' + esc(it.alt || it.name) + '" width="72" height="72" loading="lazy" decoding="async"><span>' + esc(it.name) + '<small>From $' + esc(it.price) + '</small></span></a>';
      }).join('');
    }).catch(function () { $('lvShop').innerHTML = '<a href="/shop">Open the ShoreList shop</a>'; });
  }

  function applyConfigLinks() {
    var hero = $('lvHeroWatch');
    if (hero) hero.href = X_BROADCAST;
    var ytX = $('lvYtWatchX');
    if (ytX) ytX.href = X_BROADCAST;
    var watch = $('lvWatchLink');
    if (watch) watch.href = X_BROADCAST;
    var alt = $('lvWatchAlt');
    if (alt) alt.href = X_PROFILE;
  }
  function boot() {
    applyConfigLinks();
    loadTelemetry();
    bindTabs();
    bindHosts();
    paintHost(HOSTS[0]);
    bindQuiz();
    bindLab();
    loadStrip();
    setInterval(function () { setText('lvClock', nyClock()); }, 30000);
    if (reduce) d.documentElement.classList.add('lv-reduce');
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
