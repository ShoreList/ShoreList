/* Filter for guide hub cards. Cards stay in the HTML so the page works with JavaScript off. */
(function () {
  /* The native disclosure works before this script and when it is blocked.
     JavaScript adds dismissal and focus handling, without changing its layout. */
  var navMenu = document.getElementById('gnav-menu');
  var navBtn = document.getElementById('gnav-toggle');
  var navLinks = document.getElementById('gnav-links');
  var desktopLinks = document.getElementById('gnav-desktop');
  if (navMenu && navBtn && navLinks) {
    var narrow = window.matchMedia('(max-width:760px)');
    function closeMenu(restore) {
      navMenu.open = false;
      if (restore && narrow.matches) navBtn.focus();
    }
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && navMenu.open) {
        event.preventDefault(); closeMenu(true);
      }
    });
    document.addEventListener('click', function (event) {
      if (navMenu.open && !navMenu.contains(event.target)) {
        closeMenu(navLinks.contains(document.activeElement) || document.activeElement === document.body);
      }
    });
    function resizeMenu() {
      var active = document.activeElement;
      var wasMobile = navMenu.contains(active);
      var wasDesktop = desktopLinks && desktopLinks.contains(active);
      closeMenu(false);
      if (narrow.matches && wasDesktop) {
        navBtn.focus();
      } else if (!narrow.matches && wasMobile) {
        var href = active && active.getAttribute('href');
        var equivalent = desktopLinks && [].slice.call(desktopLinks.querySelectorAll('a')).filter(function (link) {
          return href && link.getAttribute('href') === href;
        })[0];
        var fallback = document.querySelector('.gnav-logo');
        if (equivalent || fallback) (equivalent || fallback).focus();
      }
    }
    if (narrow.addEventListener) narrow.addEventListener('change', resizeMenu); else if (narrow.addListener) narrow.addListener(resizeMenu);
  }
  var root = document.getElementById('guide-grid');
  if (!root) return;
  var cards = [].slice.call(root.querySelectorAll('[data-guide-card]'));
  var search = document.getElementById('guide-search');
  var count = document.getElementById('guide-count');
  var empty = document.getElementById('guide-none');
  var buttons = [].slice.call(document.querySelectorAll('[data-filter]'));
  var cat = 'all';
  var area = 'all';
  var q = '';

  function showCount(n) {
    if (!count) return;
    count.textContent = n + (n === 1 ? ' listing' : ' listings');
  }

  function apply() {
    var n = 0;
    cards.forEach(function (card) {
      var cats = (card.getAttribute('data-cats') || '').split('|');
      var okCat = cat === 'all' || cats.indexOf(cat) !== -1;
      var okArea = area === 'all' || card.getAttribute('data-area') === area;
      var text = (card.getAttribute('data-find') || '').toLowerCase();
      var okQ = !q || text.indexOf(q) !== -1;
      var on = okCat && okArea && okQ;
      card.hidden = !on;
      if (on) n += 1;
    });
    showCount(n);
    if (empty) empty.hidden = n !== 0;
  }

  buttons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var kind = btn.getAttribute('data-filter');
      var value = btn.getAttribute('data-value');
      if (kind === 'cat') cat = value;
      if (kind === 'area') area = value;
      buttons.forEach(function (other) {
        if (other.getAttribute('data-filter') === kind) {
          other.setAttribute('aria-pressed', other === btn ? 'true' : 'false');
        }
      });
      apply();
    });
  });

  if (search) {
    search.addEventListener('input', function () {
      q = search.value.trim().toLowerCase();
      apply();
    });
  }
})();
