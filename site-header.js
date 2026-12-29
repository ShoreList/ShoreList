/* Shared inner-page header. Each page retains its own native HTML fallback.
   idle-boot.js loads this immediately; the directory never waits for idle work. */
(function () {
  'use strict';
  var d = document;
  var p = location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/';
  if (p === '/' || p === '/index' || /^\/(dashboard|success|offline)/.test(p)) return;

  function go() {
    var navs = d.querySelectorAll('nav'), nav = null;
    for (var i = 0; i < navs.length; i++) {
      var n = navs[i];
      if (n.closest('footer') || /foot-links|links/.test(n.className) && !/site-nav/.test(n.className)) continue;
      nav = n;
      break;
    }
    if (!nav) return;
    if (nav.classList.contains('shop-mini')) {
      // Collection pages bind their own Search and Bag controls. Keep those nodes
      // and their listeners; add the shared directory beside them.
      window.ShoreNavigation.mount(nav);
      return;
    }
    if (nav.classList.contains('sl-hdr')) {
      // The shop owns its Bag, Search and contextual collection navigation.
      if (nav.querySelector('.sl-directory')) window.ShoreNavigation.mount(nav);
      return;
    }
    var links = [['/guide', 'Explore'], ['/where-to-stay', 'Where to stay'], ['/shop', 'Shop'], ['/events', 'Events'], ['/this-weekend', 'This weekend'], ['/live', 'Live']];
    var html = '<a href="/" class="sl-logo" aria-label="ShoreList home">Shore<span>List</span></a><div class="sl-links" id="sl-links">';
    for (var j = 0; j < links.length; j++) {
      var live = links[j][0] === '/live';
      html += '<a href="' + links[j][0] + '"' + (p === links[j][0] ? ' aria-current="page"' : '') + (live ? ' class="sl-live-link"' : '') + '>' + (live ? '<i aria-hidden="true"></i>Live' : links[j][1]) + '</a>';
    }
    var business = p === '/business' || p === '/advertise';
    if (!business) html += '<a href="/things-to-do" class="sl-cta">Book an Experience</a>';
    html += '</div>';
    if (business) html += '<a class="sb-start-link" href="#enquire" data-bz-pick="' + (p === '/advertise' ? 'Help choosing a service' : 'Spotlight founding pilot') + '">Start online</a>';
    nav.innerHTML = html;
    nav.classList.add('sl-hdr');
    if (nav.getBoundingClientRect().width < d.documentElement.clientWidth - 4 && nav.parentNode !== d.body) {
      d.body.insertBefore(nav, d.body.firstChild);
    }
    nav.setAttribute('aria-label', 'Primary');
    window.ShoreNavigation.mount(nav);
  }

  function start() {
    if (window.ShoreNavigation) { go(); return; }
    var script = d.querySelector('script[src="/site-navigation.js"]');
    if (!script) {
      script = d.createElement('script');
      script.src = '/site-navigation.js';
      script.async = false;
      d.head.appendChild(script);
    }
    script.addEventListener('load', go, { once: true });
    script.addEventListener('error', function () { d.documentElement.classList.add('sl-nohdr'); }, { once: true });
  }

  if (!d.querySelector('link[href="/site-navigation.css"],style[data-site-navigation-styles]')) {
    var style = d.createElement('link');
    style.rel = 'stylesheet';
    style.href = '/site-navigation.css';
    d.head.appendChild(style);
  }
  // The glass header and Menu pill. Pages that already link it skip this.
  if (!d.querySelector('link[href="/ocean-chrome.css"]')) {
    var chrome = d.createElement('link');
    chrome.rel = 'stylesheet';
    chrome.href = '/ocean-chrome.css';
    d.head.appendChild(chrome);
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start);
  else start();
})();
