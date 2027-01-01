/* Native details navigation. HTML is usable before this enhancement loads.
   The generated shared-header block comes from tools/site-navigation-data.mjs. */
(function () {
  'use strict';
  if (window.ShoreNavigation) return;
  var d = document;
  /* SITE-NAVIGATION:runtime */
  var sharedNavigation = "<!--SITE-NAVIGATION:shared-->\n<details class=\"sl-directory\" data-site-navigation=\"shared\">\n  <summary class=\"sl-directory-toggle\"><span>Menu</span><svg viewBox=\"0 0 16 16\" width=\"16\" height=\"16\" aria-hidden=\"true\"><path d=\"m4 6 4 4 4-4\"/></svg></summary>\n  <div class=\"sl-directory-panel\" role=\"navigation\" aria-label=\"All ShoreList sections\">\n    <p class=\"sl-directory-kicker\">Wilmington and its beaches</p>\n    <div class=\"sl-directory-groups\">\n    <section class=\"sl-directory-group\" data-nav-group=\"explore\">\n      <h2>Explore</h2>\n      <ul>\n        <li><a href=\"/guide\">Free local guides</a></li>\n        <li><a href=\"/beaches\">Beaches</a></li>\n        <li><a href=\"/things-to-do\">Things to do and bookings</a></li>\n        <li><a href=\"/shore-picks\">Shore Picks</a></li>\n        <li><a href=\"/map\">Local map</a></li>\n      </ul>\n    </section>\n    <section class=\"sl-directory-group\" data-nav-group=\"plan\">\n      <h2>Plan your visit</h2>\n      <ul>\n        <li><a href=\"/plan-your-trip\">Start planning</a></li>\n        <li><a href=\"/planner\">Trip planner</a></li>\n        <li><a href=\"/where-to-stay\">Where to stay</a></li>\n        <li><a href=\"/wilmington-nc-parking\">Parking</a></li>\n        <li><a href=\"/wilmington-nc-faq\">Visitor questions</a></li>\n        <li><a href=\"/wilmington-weather\">Weather</a></li>\n        <li><a href=\"/surf\">Surf conditions</a></li>\n        <li><a href=\"/cams\">Live cameras</a></li>\n      </ul>\n    </section>\n    <section class=\"sl-directory-group\" data-nav-group=\"events\">\n      <h2>Events</h2>\n      <ul>\n        <li><a href=\"/events\">All events</a></li>\n        <li><a href=\"/events/this-weekend\">This weekend</a></li>\n        <li><a href=\"/events/by-month\">Events by month</a></li>\n      </ul>\n    </section>\n    <section class=\"sl-directory-group\" data-nav-group=\"shop\">\n      <h2>Shop and read</h2>\n      <ul>\n        <li><a href=\"/shop\">Shop all</a></li>\n        <li><a href=\"/guides\">Paid field guides</a></li>\n        <li><a href=\"/shop/books\">Books</a></li>\n        <li><a href=\"/shop/home-decor\">Gear and home</a></li>\n        <li><a href=\"/gift-guide\">Gift guide</a></li>\n        <li><a href=\"/prints\">Art prints</a></li>\n      </ul>\n    </section>\n    <section class=\"sl-directory-group\" data-nav-group=\"business\">\n      <h2>For businesses</h2>\n      <ul>\n        <li><a href=\"/business\">Business spotlight</a></li>\n        <li><a href=\"/why-shorelist\">Why ShoreList</a></li>\n        <li><a href=\"/advertise\">Advertising</a></li>\n        <li><a href=\"/join\">List an experience</a></li>\n      </ul>\n    </section>\n    <section class=\"sl-directory-group\" data-nav-group=\"newsletter\">\n      <h2>Stay in the loop</h2>\n      <ul>\n        <li><a href=\"/weekly\">The Shore Report</a></li>\n      </ul>\n    </section>\n    <section class=\"sl-directory-group\" data-nav-group=\"help\">\n      <h2>Help and trust</h2>\n      <ul>\n        <li><a href=\"/legal\">Privacy and terms</a></li>\n        <li><a href=\"/shipping-returns\">Shipping and returns</a></li>\n        <li><a href=\"/size-guide\">Size guide</a></li>\n        <li><a href=\"/how-we-verify\">How we verify</a></li>\n      </ul>\n    </section>\n    </div>\n  </div>\n</details>\n<!--/SITE-NAVIGATION:shared-->";
  /* /SITE-NAVIGATION:runtime */

  function close(menu, restoreFocus) {
    if (!menu.open) return;
    menu.open = false;
    if (restoreFocus) menu.querySelector('summary').focus();
  }

  function enhance(menu) {
    if (menu.getAttribute('data-nav-enhanced')) return;
    menu.setAttribute('data-nav-enhanced', 'true');
    var current = location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/';
    var links = menu.querySelectorAll('a[href]');
    for (var i = 0; i < links.length; i++) {
      if (links[i].getAttribute('href') === current) links[i].setAttribute('aria-current', 'page');
    }
    menu.addEventListener('toggle', function () {
      if (!menu.open) return;
      var all = d.querySelectorAll('.sl-directory[open]');
      for (var j = 0; j < all.length; j++) if (all[j] !== menu) close(all[j], false);
    });
    menu.addEventListener('focusout', function () {
      setTimeout(function () {
        if (!menu.contains(d.activeElement)) close(menu, false);
      }, 0);
    });
    menu.addEventListener('click', function (event) {
      var link = event.target.closest && event.target.closest('a[href]');
      if (link && menu.contains(link)) close(menu, false);
    });
  }

  function scan() {
    var menus = d.querySelectorAll('.sl-directory');
    for (var i = 0; i < menus.length; i++) enhance(menus[i]);
  }

  function mount(header) {
    if (!header) return;
    header.classList.add('sl-directory-header');
    if (!header.querySelector('.sl-directory')) {
      // Trusted build-time markup only. No remote data or user input enters this block.
      var fragment = d.createElement('div');
      fragment.innerHTML = sharedNavigation;
      header.appendChild(fragment.querySelector('.sl-directory'));
    }
    enhance(header.querySelector('.sl-directory'));
  }

  d.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return;
    var menus = d.querySelectorAll('.sl-directory[open]');
    for (var i = 0; i < menus.length; i++) close(menus[i], true);
  });
  d.addEventListener('click', function (event) {
    var menus = d.querySelectorAll('.sl-directory[open]');
    for (var i = 0; i < menus.length; i++) {
      if (!menus[i].contains(event.target)) close(menus[i], menus[i].contains(d.activeElement));
    }
  });
  window.ShoreNavigation = { mount: mount, scan: scan };
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', scan);
  else scan();
  var path = (location.pathname || '/').replace(/\.html$/, '').replace(/\/$/, '') || '/';
  if (path !== '/' && path !== '/index' && path !== '/live' && !d.querySelector('script[src="/live-nav.js"]')) {
    var liveNav = d.createElement('script');
    liveNav.src = '/live-nav.js';
    liveNav.defer = true;
    d.head.appendChild(liveNav);
  }
})();
