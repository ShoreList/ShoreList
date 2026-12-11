/* Shared inner-page navigation. Home, guide and commerce keep their own headers.
   Existing HTML navigation remains the no-JavaScript fallback. Search opens the
   existing ShorePlus palette; a script failure leaves useful guide links. */
(function () {
  'use strict';
  var d = document;
  var p = location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/';
  if (p === '/' || p === '/index' || /^\/(?:shop|dashboard|success|offline|404)(?:\/|$)/.test(p)) return;

  function node(tag, cls, text) {
    var el = d.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    return el;
  }
  function link(href, text, cls) {
    var el = node('a', cls, text);
    el.setAttribute('href', href);
    return el;
  }
  function installStyle() {
    if (d.getElementById('sl-header-v2-style')) return;
    var st = node('style');
    st.id = 'sl-header-v2-style';
    /* Namespaced rules take precedence over older inline luxe.css copies. */
    st.textContent = [
      'nav.sl-hdr.sl-hdr-v2{box-sizing:border-box;isolation:isolate;display:flex!important;align-items:center!important;justify-content:space-between!important;gap:18px;min-height:64px;padding:0 clamp(16px,3.2vw,40px)!important;background:#0E1F33!important;color:#F4F1EA;border-bottom:1px solid rgba(217,199,163,.24)!important;font-family:"DM Sans",system-ui,sans-serif}',
      'nav.sl-hdr.sl-hdr-v2 .sl-logo{display:inline-flex;align-items:center;min-height:48px;flex-shrink:0;font:400 28px/1 "Libre Caslon Display",Georgia,serif;letter-spacing:-.025em;color:#F4F1EA;text-decoration:none}',
      'nav.sl-hdr.sl-hdr-v2 .sl-links{display:flex;align-items:center;gap:clamp(12px,1.5vw,24px);margin-left:auto}',
      'nav.sl-hdr.sl-hdr-v2 .sl-links>a{display:inline-flex;align-items:center;min-height:48px;min-width:44px;padding:0;font-size:14px;font-weight:500;letter-spacing:.01em;text-transform:none;white-space:nowrap;color:#D9C7A3;text-decoration:none}',
      'nav.sl-hdr.sl-hdr-v2 .sl-links>a:hover,nav.sl-hdr.sl-hdr-v2 .sl-links>a[aria-current]{color:#F4F1EA}',
      'nav.sl-hdr.sl-hdr-v2 .sl-links>a[aria-current]::after{transform:scaleX(1);background:#9FC3B8}',
      'nav.sl-hdr.sl-hdr-v2 .sl-links>a.sl-cta{justify-content:center;min-height:44px;margin:0;padding:0 16px;border:1px solid rgba(217,199,163,.65);border-radius:2px;background:transparent;color:#F4F1EA!important;font-size:14px;letter-spacing:0}',
      'nav.sl-hdr.sl-hdr-v2 .sl-tools{display:flex;align-items:center;gap:10px;flex-shrink:0}',
      'nav.sl-hdr.sl-hdr-v2 .sl-search,nav.sl-hdr.sl-hdr-v2 .sl-burger{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;min-width:44px;padding:0 10px;margin:0;border:1px solid transparent;border-radius:2px;background:transparent;color:#F4F1EA;font:500 14px/1 "DM Sans",system-ui,sans-serif;letter-spacing:0;cursor:pointer}',
      'nav.sl-hdr.sl-hdr-v2 .sl-search svg{width:18px;height:18px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8}',
      'nav.sl-hdr.sl-hdr-v2 .sl-search:hover,nav.sl-hdr.sl-hdr-v2 .sl-burger:hover{border-color:rgba(217,199,163,.6)}',
      'nav.sl-hdr.sl-hdr-v2 .sl-search[aria-busy=true]{color:#D9C7A3}',
      'nav.sl-hdr.sl-hdr-v2 .sl-burger{display:none;border-color:rgba(217,199,163,.5);min-width:64px}',
      'nav.sl-hdr.sl-hdr-v2 a:focus-visible,nav.sl-hdr.sl-hdr-v2 button:focus-visible{outline:2px solid #9FC3B8!important;outline-offset:3px}',
      'nav.sl-hdr.sl-hdr-v2 .sl-links[hidden],nav.sl-hdr.sl-hdr-v2 .sl-search-help[hidden],nav.sl-hdr.sl-hdr-v2 .sl-search-help a[hidden]{display:none!important}',
      'nav.sl-hdr.sl-hdr-v2 .sl-search-help{box-sizing:border-box;position:absolute;top:100%;right:0;z-index:3;max-width:min(100vw,360px);padding:16px 20px;background:#F4F1EA;color:#0E1F33;border:1px solid #D9C7A3;font:400 14px/1.5 "DM Sans",system-ui,sans-serif;text-align:left;box-shadow:0 8px 20px rgba(14,31,51,.12)}',
      'nav.sl-hdr.sl-hdr-v2 .sl-search-help p{margin:0 0 8px;color:#0E1F33;font:inherit}',
      'nav.sl-hdr.sl-hdr-v2 .sl-search-help a{display:inline-flex;align-items:center;min-height:44px;padding:0 8px;color:#0E1F33;text-decoration:underline;font:500 14px/1.4 "DM Sans",system-ui,sans-serif}',
      '@media(max-width:1100px){nav.sl-hdr.sl-hdr-v2{gap:12px}nav.sl-hdr.sl-hdr-v2 .sl-logo{font-size:26px}nav.sl-hdr.sl-hdr-v2 .sl-tools{margin-left:auto;gap:6px}nav.sl-hdr.sl-hdr-v2 .sl-burger{display:inline-flex}nav.sl-hdr.sl-hdr-v2 .sl-links{box-sizing:border-box;position:absolute;top:100%;left:0;right:0;margin:0;display:flex;flex-direction:column;align-items:stretch;gap:0;padding:8px 20px 20px;background:#0E1F33;border-bottom:1px solid rgba(217,199,163,.3);max-height:calc(100vh - 80px);max-height:calc(100dvh - 80px);overflow-y:auto;overscroll-behavior:contain}nav.sl-hdr.sl-hdr-v2 .sl-links>a{min-height:48px;padding:0 4px;border-bottom:1px solid rgba(217,199,163,.15);font-size:16px;flex-shrink:0}nav.sl-hdr.sl-hdr-v2 .sl-links>a::after{display:none}nav.sl-hdr.sl-hdr-v2 .sl-links>a[aria-current]{color:#9FC3B8}nav.sl-hdr.sl-hdr-v2 .sl-links>a.sl-cta{margin-top:14px;min-height:48px;color:#0E1F33!important;background:#F4F1EA;border-color:#F4F1EA}nav.sl-hdr.sl-hdr-v2 .sl-search{padding:0 6px}}',
      '@media(prefers-reduced-motion:reduce){nav.sl-hdr.sl-hdr-v2 *,nav.sl-hdr.sl-hdr-v2 *::after{transition:none!important;animation:none!important}}'
    ].join('\n');
    d.head.appendChild(st);
  }

  function go() {
    if (d.querySelector('nav.sl-hdr-v2') || d.querySelector('.shop-mini,.sl-bag')) return;
    var navs = d.querySelectorAll('nav'), nav = null;
    for (var i = 0; i < navs.length; i++) {
      var candidate = navs[i];
      if (candidate.closest('footer,.gnav') || /foot-links|links/.test(candidate.className) && !/site-nav/.test(candidate.className)) continue;
      nav = candidate; break;
    }
    if (!nav) return;
    var business = /^\/(?:business|business-brief|advertise|why-shorelist|studio-showroom|wilmington-nc-(?:web|logo)-design)(?:\/|$)/.test(p);
    var destinations = [
      ['/guide', 'Explore', /^\/(?:guide|things-to-do|tours|beaches|pleasure-island|where-to-stay|planner|plan-your-trip|map|downtown|wrightsville-beach|carolina-beach|kure-beach|wilmington-weather|wilmington-nc-(?:parking|faq|itinerary))(?:\/|$)/],
      ['/shore-picks', 'Eat & drink', /^\/shore-picks(?:-2026)?(?:\/|$)/],
      ['/events', 'Events', /^\/(?:events(?:\/|$)|this-weekend(?:\/|$)|wilmington-(?:christmas-events|new-years-eve)-)/],
      ['/shop', 'Shop', /^\/(?:shop|gift-guide|size-guide|shipping-returns)(?:\/|$)/],
      ['/business', 'For business', business]
    ];
    var logo = link('/', 'ShoreList', 'sl-logo');
    logo.setAttribute('aria-label', 'ShoreList home');
    var links = node('div', 'sl-links');
    links.id = 'sl-primary-links';
    destinations.forEach(function (item) {
      var a = link(item[0], item[1]);
      if (p === item[0]) a.setAttribute('aria-current', 'page');
      else if (item[2] === true || item[2] && item[2].test && item[2].test(p)) a.setAttribute('aria-current', 'location');
      links.appendChild(a);
    });
    links.appendChild(link(business ? '/business-brief' : '/things-to-do', business ? 'Plan a project' : 'Explore experiences', 'sl-cta'));
    var controls = node('div', 'sl-tools');
    var search = node('button', 'sl-search');
    search.type = 'button';
    search.setAttribute('aria-label', 'Search ShoreList');
    search.setAttribute('aria-haspopup', 'dialog');
    search.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"></circle><path d="m15.5 15.5 5 5"></path></svg><span>Search</span>';
    var toggle = node('button', 'sl-burger', 'Menu');
    toggle.type = 'button';
    toggle.setAttribute('aria-controls', links.id);
    toggle.setAttribute('aria-label', 'Open menu');
    toggle.setAttribute('aria-expanded', 'false');
    controls.appendChild(search); controls.appendChild(toggle);
    var help = node('div', 'sl-search-help');
    help.hidden = true;
    help.id = 'sl-search-help';
    var status = node('p');
    status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
    help.appendChild(status);
    var fallback = link('/guide', 'Explore the guide');
    fallback.hidden = true;
    help.appendChild(fallback);
    installStyle();
    nav.innerHTML = '';
    nav.appendChild(logo); nav.appendChild(links); nav.appendChild(controls); nav.appendChild(help);
    nav.classList.add('sl-hdr', 'sl-hdr-v2');
    nav.setAttribute('aria-label', 'Primary');
    if (nav.getBoundingClientRect().width < d.documentElement.clientWidth - 4 && nav.parentNode !== d.body) d.body.insertBefore(nav, d.body.firstChild);

    var narrow = window.matchMedia('(max-width:1100px)');
    var open = false, pending = false, requestId = 0;
    function menu(next, restore) {
      open = !!next && narrow.matches;
      links.hidden = narrow.matches && !open;
      nav.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      toggle.textContent = open ? 'Close' : 'Menu';
      if (restore) toggle.focus();
    }
    function dismissHelp() { help.hidden = true; }
    toggle.addEventListener('click', function () { dismissHelp(); menu(!open, false); });
    links.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a')) menu(false, false); });
    d.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (open) { e.preventDefault(); menu(false, true); }
      else if (!help.hidden) { requestId++; pending = false; search.removeAttribute('aria-busy'); dismissHelp(); search.focus(); }
    });
    d.addEventListener('click', function (e) {
      if (nav.contains(e.target)) return;
      if (open) {
        var interactive = e.target.closest && e.target.closest('a[href],button,input,select,textarea,[contenteditable="true"]');
        menu(false, links.contains(d.activeElement) || !interactive);
      }
      if (!pending) dismissHelp();
    });
    function resized() { var inside = links.contains(d.activeElement); menu(false, narrow.matches && inside); }
    if (narrow.addEventListener) narrow.addEventListener('change', resized); else if (narrow.addListener) narrow.addListener(resized);
    menu(false, false);

    /* Shared loading promises avoid duplicate files when idle-boot starts at the
       same time. Failed loads can be retried with the same visible Search control. */
    var loads = {};
    /* idle-boot may request both search files before our first promise settles.
       Remember either file's error, including one this loader has not awaited. */
    d.addEventListener('error', function (e) {
      var script = e.target, src = script && script.getAttribute && (script.getAttribute('data-sl-src') || script.getAttribute('src'));
      if (script && script.tagName === 'SCRIPT' && /^\/(?:front-door|shore-plus)\.js$/.test(src || '')) script.setAttribute('data-sl-load-failed', 'true');
    }, true);
    function loadScript(src, ready) {
      if (ready()) return Promise.resolve();
      if (loads[src]) return loads[src];
      loads[src] = new Promise(function (resolve, reject) {
        var s = d.querySelector('script[src="' + src + '"],script[data-sl-src="' + src + '"]');
        if (s && s.getAttribute('data-sl-load-failed') === 'true') { s.parentNode.removeChild(s); s = null; }
        var fresh = !s, timer, done = false;
        if (!s) { s = node('script'); s.src = src; s.async = false; s.setAttribute('data-sl-src', src); }
        function settle(ok) {
          if (done) return;
          done = true; clearTimeout(timer);
          s.removeEventListener('load', loaded); s.removeEventListener('error', failed);
          if (ok && ready()) resolve();
          else { s.setAttribute('data-sl-load-failed', 'true'); loads[src] = null; reject(new Error('Search script unavailable')); }
        }
        function loaded() { settle(true); }
        function failed() { settle(false); }
        s.addEventListener('load', loaded); s.addEventListener('error', failed);
        timer = setTimeout(failed, 8000);
        if (fresh) d.head.appendChild(s);
        else if (ready()) settle(true);
      });
      return loads[src];
    }
    search.addEventListener('click', function () {
      if (pending) return;
      menu(false, false);
      var id = ++requestId;
      function showSearch() {
        if (id !== requestId) return;
        pending = false; search.removeAttribute('aria-busy'); dismissHelp();
        search.focus(); window.ShorePlus.open('header');
      }
      if (window.ShorePlus && typeof window.ShorePlus.open === 'function') { showSearch(); return; }
      pending = true; search.setAttribute('aria-busy', 'true');
      fallback.hidden = true; help.hidden = false; status.textContent = 'Opening search...';
      loadScript('/front-door.js', function () { return !!window.ShoreFront; })
        .then(function () { return loadScript('/shore-plus.js', function () { return !!(window.ShorePlus && window.ShorePlus.open); }); })
        .then(showSearch).catch(function () {
          if (id !== requestId) return;
          pending = false; search.removeAttribute('aria-busy');
          status.textContent = 'Search could not load. Try Search again, or explore the guide.';
          fallback.hidden = false; help.hidden = false;
        });
    });
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', go); else go();
})();
