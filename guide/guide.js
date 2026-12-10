/* Filter for guide hub cards. Cards stay in the HTML so the page works with JavaScript off. */
(function () {
  /* Navigation works on the hub too, which has no filter grid. */
  var navBtn = document.getElementById('gnav-toggle');
  var navLinks = document.getElementById('gnav-links');
  if (navBtn && navLinks) {
    navBtn.parentNode.classList.add('has-menu');
    var narrow = window.matchMedia('(max-width:760px)');
    function setMenu(open, restore) {
      navLinks.classList.toggle('open', !!open && narrow.matches);
      navBtn.setAttribute('aria-expanded', open && narrow.matches ? 'true' : 'false');
      navBtn.setAttribute('aria-label', open && narrow.matches ? 'Close menu' : 'Open menu');
      navBtn.textContent = open && narrow.matches ? 'Close' : 'Menu';
      if (restore) navBtn.focus();
    }
    navBtn.addEventListener('click', function () { setMenu(navBtn.getAttribute('aria-expanded') !== 'true', false); });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && navBtn.getAttribute('aria-expanded') === 'true') {
        event.preventDefault(); setMenu(false, true);
      }
    });
    document.addEventListener('click', function (event) {
      if (navBtn.getAttribute('aria-expanded') === 'true' && !navBtn.contains(event.target) && !navLinks.contains(event.target)) {
        setMenu(false, navLinks.contains(document.activeElement) || document.activeElement === document.body);
      }
    });
    function resizeMenu() { setMenu(false, narrow.matches && navLinks.contains(document.activeElement)); }
    if (narrow.addEventListener) narrow.addEventListener('change', resizeMenu); else if (narrow.addListener) narrow.addListener(resizeMenu);
    setMenu(false, false);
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
