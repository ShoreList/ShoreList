/* Homepage shop collection controls. */
(function () {
  var d = document;
  d.addEventListener('click', function (e) {
    var tab = e.target.closest && e.target.closest('[data-shop]');
    if (tab) showShop(tab.getAttribute('data-shop'));
  });
  function showShop(id) {
    [].forEach.call(d.querySelectorAll('[data-shop-panel]'), function (p) {
      p.hidden = p.getAttribute('data-shop-panel') !== id;
    });
    [].forEach.call(d.querySelectorAll('[data-shop]'), function (b) {
      b.setAttribute('aria-selected', b.getAttribute('data-shop') === id ? 'true' : 'false');
    });
  }
  if (location.hash === '#gift-card-home') showShop('cards');
})();
