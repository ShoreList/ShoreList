/* Sitewide Live link. Injects a small pulsing marker into existing headers
   without rewriting generated navigation HTML. Safe if it runs more than once. */
(function () {
  'use strict';
  if (window.ShoreLiveNav) return;
  window.ShoreLiveNav = true;
  var d = document;
  var STYLE_ID = 'sl-live-nav-css';
  var CSS = '.sl-live-link{display:inline-flex;align-items:center;gap:8px;min-height:44px;min-width:44px;color:inherit;text-decoration:none;letter-spacing:.04em}'
    + '.sl-live-link i{width:8px;height:8px;border-radius:50%;background:#3DDC97;box-shadow:0 0 0 4px rgba(61,220,151,.22);flex:none}'
    + '.sl-live-link[aria-current="page"]{font-weight:500}'
    + '@media (prefers-reduced-motion:no-preference){.sl-live-link i{animation:sl-live-pulse 1.8s ease-out infinite}}'
    + '@keyframes sl-live-pulse{0%{box-shadow:0 0 0 0 rgba(61,220,151,.45)}70%{box-shadow:0 0 0 8px rgba(61,220,151,0)}100%{box-shadow:0 0 0 0 rgba(61,220,151,0)}}'
    + '.sl-directory .sl-directory-panel a.sl-live-link{gap:8px}'
    + '.lx-links .sl-live-link,.gnav-links .sl-live-link,.sl-links .sl-live-link,nav[aria-label="Primary"] .sl-live-link{font-size:.92rem}';

  function here() {
    var p = location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/';
    return p === '/live';
  }

  function style() {
    if (d.getElementById(STYLE_ID)) return;
    var s = d.createElement('style');
    s.id = STYLE_ID;
    s.textContent = CSS;
    d.head.appendChild(s);
  }

  function link() {
    var a = d.createElement('a');
    a.className = 'sl-live-link';
    a.href = '/live';
    a.innerHTML = '<i aria-hidden="true"></i>Live';
    if (here()) a.setAttribute('aria-current', 'page');
    return a;
  }

  function hasLive(root) {
    return !!(root && root.querySelector && root.querySelector('a.sl-live-link[href="/live"], a[href="/live"]'));
  }

  function addTo(nav) {
    if (!nav || hasLive(nav)) return;
    var host = nav.closest && nav.closest('nav, header');
    if (host && host !== nav && hasLive(host)) return;
    var a = link();
    var cta = nav.querySelector('.lx-book, .sl-cta, a[href="/things-to-do"].lx-book');
    if (cta && cta.parentNode === nav) nav.insertBefore(a, cta);
    else if (cta && cta.parentNode) cta.parentNode.insertBefore(a, cta);
    else nav.appendChild(a);
  }

  function addDirectory() {
    var groups = d.querySelectorAll('.sl-directory [data-nav-group="locals"] ul, .sl-directory [data-nav-group="visitors"] ul');
    var explore = d.querySelectorAll('.sl-directory [data-nav-group="visitors"] ul');
    var list = explore.length ? explore : groups;
    for (var i = 0; i < list.length; i++) {
      var ul = list[i];
      if (hasLive(ul)) continue;
      var li = d.createElement('li');
      li.appendChild(link());
      ul.insertBefore(li, ul.firstChild);
    }
  }

  function scan() {
    style();
    var navs = d.querySelectorAll('.lx-links, .gnav-links, .sl-links, nav[aria-label="Primary"], nav.ev-nav .nav-right, nav.ev-nav');
    for (var i = 0; i < navs.length; i++) {
      var nav = navs[i];
      if (nav.matches('nav.ev-nav') && nav.querySelector('.nav-right')) continue;
      addTo(nav);
    }
    addDirectory();
  }

  function boot() {
    scan();
    if ('MutationObserver' in window) {
      var t = 0;
      new MutationObserver(function () {
        clearTimeout(t);
        t = setTimeout(scan, 80);
      }).observe(d.documentElement, { childList: true, subtree: true });
    }
    setTimeout(scan, 400);
    setTimeout(scan, 1600);
  }

  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
