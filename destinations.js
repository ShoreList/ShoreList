/* Destination hub, city pages, homepage gateway and shop city picker. */
(function () {
  'use strict';
  var ENDPOINT = 'https://formspree.io/f/xeevzzqd';
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function money(n) {
    if (typeof n !== 'number' || !isFinite(n)) return '';
    return '$' + (Math.round(n * 100) % 100 === 0 ? n.toFixed(0) : n.toFixed(2));
  }
  function loadJson(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error(url); return r.json(); });
  }
  function stamp(iso) {
    if (!iso) return 'Update time unavailable';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return 'Update time unavailable';
    return d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' }) + ' ET';
  }
  function card(d, rich) {
    if (!rich) {
      return '<a class="sl-dest-card' + (d.status === 'live' ? ' live' : '') + '" href="' + esc(d.pageUrl) + '" data-name="' + esc((d.name + ' ' + d.region + ' ' + d.status).toLowerCase()) + '" data-status="' + esc(d.status) + '"><small>' + esc(d.kicker) + ' · ' + esc(d.region) + '</small><b>' + esc(d.name) + '</b><span>' + esc(d.summary) + '</span></a>';
    }
    var live = d.status === 'live';
    var hero = d.slug === 'wilmington' ? '/img/hero/wb-banks-1280.webp' : d.hero;
    var heroAlt = d.slug === 'wilmington' ? 'Banks Channel and the pier at Wrightsville Beach under a blue sky' : (d.heroAlt || d.name);
    var heroW = d.slug === 'wilmington' ? 1280 : d.heroWidth;
    var heroH = d.slug === 'wilmington' ? 960 : d.heroHeight;
    var size = (heroW && heroH) ? ' width="' + esc(heroW) + '" height="' + esc(heroH) + '"' : '';
    var photo = hero ? '<img src="' + esc(hero) + '" alt="' + esc(heroAlt) + '"' + size + ' loading="lazy" decoding="async"/>' : '';
    var note = photo ? '' : '<span class="dest-note">Preview listing, no photograph yet</span>';
    return '<a class="sl-dest-card dest-card' + (live ? ' live' : '') + (photo ? '' : ' no-photo') + '" href="' + esc(d.pageUrl) + '" data-name="' + esc((d.name + ' ' + d.region + ' ' + d.status).toLowerCase()) + '" data-status="' + esc(d.status) + '">' + photo + '<span class="dest-copy"><span class="dest-pill">' + (live ? 'Live Flagship' : 'Preview') + '</span><b>' + esc(d.name) + '</b><span class="dest-region">' + esc(d.region) + '</span>' + note + '</span></a>';
  }
  function bindFilter(root) {
    var input = root.querySelector('[data-dest-search]');
    var buttons = root.querySelectorAll('[data-dest-filter]');
    var cards = root.querySelectorAll('.sl-dest-card');
    function apply() {
      var q = ((input && input.value) || '').trim().toLowerCase();
      var status = 'all';
      buttons.forEach(function (b) { if (b.getAttribute('aria-pressed') === 'true') status = b.getAttribute('data-dest-filter'); });
      cards.forEach(function (c) {
        var okStatus = status === 'all' || c.getAttribute('data-status') === status;
        var okQ = !q || (c.getAttribute('data-name') || '').indexOf(q) > -1;
        c.hidden = !(okStatus && okQ);
      });
    }
    if (input) input.addEventListener('input', apply);
    buttons.forEach(function (b) {
      b.addEventListener('click', function () {
        buttons.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        apply();
      });
    });
  }
  function focusedHref(el) {
    var active = document.activeElement;
    if (!el || !active || !el.contains(active) || !active.getAttribute) return '';
    return active.getAttribute('href') || '';
  }
  function restoreHref(el, href) {
    if (!el || !href) return;
    var links = el.querySelectorAll('a[href]');
    for (var i = 0; i < links.length; i++) {
      if (links[i].getAttribute('href') === href) {
        links[i].focus();
        return;
      }
    }
  }
  function renderGrid(el, list, rich) {
    var href = focusedHref(el);
    el.innerHTML = list.map(function (d) { return card(d, rich); }).join('');
    restoreHref(el, href);
  }
  function shopCityLinks(current, list) {
    var html = '<a href="/shop?destination=wilmington"' + (current === 'wilmington' || !current ? ' aria-current="true"' : '') + '>Wilmington &amp; the Beaches</a>';
    html += '<a href="/shop?destination=all"' + (current === 'all' ? ' aria-current="true"' : '') + '>All essentials</a>';
    html += '<a href="/shop/books">Books</a>';
    (list || []).filter(function (d) { return d.status !== 'live'; }).forEach(function (d) {
      html += '<a href="/shop?destination=' + encodeURIComponent(d.slug) + '"' + (current === d.slug ? ' aria-current="true"' : '') + '>' + esc(d.shortName) + '</a>';
    });
    return html;
  }
  function cityStatus(root) {
    var status = root.querySelector('[data-city-status]');
    if (status) return status;
    status = document.createElement('p');
    status.className = 'sl-city-status';
    status.setAttribute('data-city-status', '');
    status.setAttribute('role', 'status');
    status.hidden = true;
    var row = root.querySelector('[data-city-row]');
    if (row && row.parentNode) row.parentNode.insertBefore(status, row.nextSibling);
    else root.appendChild(status);
    return status;
  }
  function applyCitySearch(root) {
    var input = root && root.querySelector('[data-city-search]');
    var q = ((input && input.value) || '').trim().toLowerCase();
    var visible = 0;
    var state;
    var status;
    if (!root) return;
    root.querySelectorAll('[data-city-row] a').forEach(function (a) {
      a.hidden = !!(q && a.textContent.toLowerCase().indexOf(q) === -1);
      if (!a.hidden) visible += 1;
    });
    status = cityStatus(root);
    state = root.getAttribute('data-city-registry') || 'pending';
    if (!q || visible) {
      status.hidden = true;
      status.textContent = '';
      return;
    }
    status.hidden = false;
    if (state === 'unavailable') status.textContent = 'The city list did not load. Wilmington, All essentials, and Books are still available.';
    else if (state === 'ready') status.textContent = 'No cities match that search.';
    else status.textContent = 'Loading more cities.';
  }
  function bindCitySearch(root) {
    var input = root && root.querySelector('[data-city-search]');
    if (!input) return;
    if (input.getAttribute('data-city-bound') !== '1') {
      input.setAttribute('data-city-bound', '1');
      input.addEventListener('input', function () { applyCitySearch(root); });
    }
    applyCitySearch(root);
  }
  function fillStatus(bar, dest, data) {
    if (!bar) return;
    var live = dest.status === 'live' && data && data.weather && data.weather.enabled;
    bar.innerHTML = '<small>Live Coastal Status · Updated Twice Daily</small><b data-status-line>' + (live ? 'Reading the live beach feed.' : 'Coming soon. Last registry update ' + stamp(data && data.lastUpdated) + '.') + '</b>';
    if (!live) return;
    var w = data.weather;
    var wx = 'https://api.open-meteo.com/v1/forecast?latitude=' + w.lat + '&longitude=' + w.lon + '&current=temperature_2m,wind_speed_10m&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=America%2FNew_York';
    var tide = 'https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?application=shorelist&station=' + w.noaaStation + '&product=predictions&datum=MLLW&interval=hilo&range=24&time_zone=lst_ldt&units=english&format=json';
    Promise.all([
      fetch(wx).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      fetch(tide).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    ]).then(function (pair) {
      var air = pair[0] && pair[0].current && pair[0].current.temperature_2m;
      var next = pair[1] && pair[1].predictions && pair[1].predictions[0];
      var line = bar.querySelector('[data-status-line]');
      if (!line) return;
      if (air == null && !next) {
        line.textContent = 'Live feed unavailable. Last registry update ' + stamp(data.lastUpdated) + '.';
        return;
      }
      var bits = [w.place];
      if (air != null) bits.push('air ' + Math.round(air) + ' F');
      if (next) bits.push('next tide ' + (next.type === 'H' ? 'high' : 'low') + ' ' + next.t);
      bits.push('estimate, not a lifeguard flag');
      line.textContent = bits.join(' · ');
    });
  }
  function shopCards(ids, catalog, house) {
    var items = (catalog.items || []).concat(house.items || []);
    return ids.map(function (id) {
      return items.filter(function (i) { return i.id === id; })[0];
    }).filter(Boolean).map(function (i) {
      var href = '/shop/products/' + i.id;
      return '<a class="sl-shop-card" href="' + esc(href) + '"><img src="' + esc(i.img || '') + '" alt="' + esc(i.alt || i.name) + '" width="800" height="1000" loading="lazy" decoding="async"><span><b>' + esc(i.name) + '</b>' + esc(money(i.price)) + '</span></a>';
    }).join('');
  }
  function bindNotify(form) {
    if (!form) return;
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var msg = form.querySelector('[data-notify-msg]');
      var email = form.querySelector('input[type=email]');
      var consent = form.querySelector('input[type=checkbox]');
      if (!email.value || !consent.checked) {
        if (msg) msg.textContent = 'Enter an email and confirm you want ShoreList notes.';
        return;
      }
      fetch(ENDPOINT, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.value,
          list: form.getAttribute('data-list') || 'Destination launch list',
          source: location.pathname,
          destination: form.getAttribute('data-destination') || '',
          email_marketing_consent: 'yes',
          _subject: 'ShoreList destination launch note'
        })
      }).then(function (r) {
        if (!r.ok) throw new Error('no');
        form.reset();
        if (msg) msg.textContent = 'Request received. We will write when this collection opens.';
      }).catch(function () {
        if (msg) msg.textContent = 'The request did not go through. Please try again.';
      });
    });
  }

  var hub = document.getElementById('destHub');
  var home = document.getElementById('homeDestinations');
  var page = document.body.getAttribute('data-destination-page');
  var shopPick = document.getElementById('shopCityPick');
  if (shopPick) {
    var earlyRow = shopPick.querySelector('[data-city-row]');
    if (earlyRow && !earlyRow.querySelector('a')) {
      earlyRow.innerHTML = shopCityLinks(new URLSearchParams(location.search).get('destination') || '', []);
    }
    shopPick.setAttribute('data-city-registry', 'pending');
    bindCitySearch(shopPick);
  }

  loadJson('/destinations.json').then(function (reg) {
    if (!reg || !Array.isArray(reg.destinations)) throw new Error('destinations');
    var list = reg.destinations;
    if (hub) {
      renderGrid(hub.querySelector('[data-dest-grid]'), list);
      bindFilter(hub);
    }
    if (home) {
      var homeGrid = home.querySelector('[data-dest-grid]');
      var homeOrder = [];
      if (homeGrid) {
        homeGrid.querySelectorAll('a[href^="/destinations/"]').forEach(function (a) {
          var slug = (a.getAttribute('href') || '').split('/').pop();
          if (slug) homeOrder.push(slug);
        });
      }
      var homeList = list.slice();
      if (homeOrder.length) {
        homeList.sort(function (a, b) {
          var ia = homeOrder.indexOf(a.slug);
          var ib = homeOrder.indexOf(b.slug);
          if (ia < 0) ia = 999;
          if (ib < 0) ib = 999;
          return ia - ib;
        });
      }
      renderGrid(homeGrid, homeList, true);
      bindFilter(home);
    }
    if (page) {
      var dest = list.filter(function (d) { return d.slug === page; })[0];
      if (!dest) return;
      loadJson(dest.dataFile).then(function (data) {
        fillStatus(document.querySelector('[data-coast-status]'), dest, data);
        var shelf = document.querySelector('[data-dest-shop]');
        if (!shelf) return;
        Promise.all([loadJson('/shop-catalog.json'), loadJson('/shop-beach-house.json')]).then(function (books) {
          shelf.innerHTML = shopCards(data.shopFeatured || [], books[0], books[1]);
        });
      });
    }
    if (shopPick) {
      var params = new URLSearchParams(location.search);
      var current = params.get('destination') || '';
      var cityRow = shopPick.querySelector('[data-city-row]');
      var cityHref = focusedHref(cityRow);
      cityRow.innerHTML = shopCityLinks(current, list);
      restoreHref(cityRow, cityHref);
      shopPick.setAttribute('data-city-registry', 'ready');
      bindCitySearch(shopPick);
      if (document.activeElement && cityRow.contains(document.activeElement) && document.activeElement.hidden) {
        var search = shopPick.querySelector('[data-city-search]');
        if (search) search.focus();
      }
      if (current && current !== 'wilmington') {
        var dest = list.filter(function (d) { return d.slug === current; })[0];
        var panel = document.getElementById('upcomingShop');
        if (current === 'all' || (dest && dest.status !== 'live')) {
          document.body.classList.add('shop-upcoming');
          if (panel) {
            var title = current === 'all' ? 'Coastal essentials' : dest.name;
            panel.querySelector('[data-up-title]').textContent = title;
            panel.querySelector('[data-up-copy]').textContent = current === 'all'
              ? 'Universal coastal pieces and gift cards you can buy now. Wilmington originals stay on the Wilmington shop view.'
              : dest.summary + ' City-specific pieces are not listed yet. These coastal essentials and gift cards are available now.';
            var form = panel.querySelector('form');
            if (form) {
              form.hidden = current === 'all';
              form.setAttribute('data-destination', current);
              var label = form.querySelector('[data-city-label]');
              if (label && dest) label.textContent = dest.name;
            }
            Promise.all([
              loadJson('/destination-data/' + (dest ? dest.slug : 'wilmington') + '.json').catch(function () { return { shopFeatured: [] }; }),
              loadJson('/shop-catalog.json'),
              loadJson('/shop-beach-house.json')
            ]).then(function (pack) {
              var ids = current === 'all'
                ? (pack[2].items || []).slice(0, 8).map(function (i) { return i.id; })
                : (pack[0].shopFeatured || []);
              panel.querySelector('[data-dest-shop]').innerHTML = shopCards(ids, pack[1], pack[2]);
            });
          }
        }
      }
    }
  }).catch(function () {
    if (!shopPick) return;
    shopPick.setAttribute('data-city-registry', 'unavailable');
    bindCitySearch(shopPick);
  });

  document.querySelectorAll('form[data-dest-notify]').forEach(bindNotify);
})();
