/* Filter for guide hub cards. Cards stay in the HTML so the page works with JavaScript off. */
(function () {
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

  var navBtn = document.getElementById('gnav-toggle');
  var navLinks = document.getElementById('gnav-links');
  if (navBtn && navLinks) {
    navBtn.addEventListener('click', function () {
      var open = navLinks.classList.toggle('open');
      navBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      navBtn.textContent = open ? 'Close' : 'Menu';
    });
  }
})();
