/* Homepage launchpad helpers: day matcher, shop tabs, shareable plan link. */
(function () {
  var d = document;
  var who = 'couple', mood = 'beach', air = null;
  var WHO = { solo: 1, couple: 1, family: 1, friends: 1 };
  var MOOD = { beach: 1, water: 1, history: 1, gifts: 1 };

  var EXP = {
    surf: { title: 'Surf lessons', text: 'Wrightsville when the report is up.', href: '/things-to-do/surf-lessons', img: 'https://cdn.shopify.com/s/files/1/0686/5213/8580/files/shorelist-cat-surf-lessons_640x.webp', alt: 'Surf at Wrightsville Beach', cta: 'See lessons' },
    river: { title: 'River cruises', text: 'An hour on the water.', href: '/things-to-do/river-cruises', img: 'https://cdn.shopify.com/s/files/1/0686/5213/8580/files/shorelist-cat-river-cruises-2_640x.webp', alt: 'A boat on the river at Wilmington', cta: 'See cruises' },
    walk: { title: 'Walking tours', text: 'Historic district and Pleasure Island. Bookable today.', href: '/things-to-do/walking-tours', img: 'https://cdn.shopify.com/s/files/1/0686/5213/8580/files/shorelist-cat-walking-tours_640x.webp', alt: 'A walking tour on a Wilmington street', cta: 'Book' },
    ghost: { title: 'Ghost tours', text: 'After dark downtown.', href: '/things-to-do/ghost-tours', img: 'https://cdn.shopify.com/s/files/1/0686/5213/8580/files/shorelist-cat-ghost-tours_640x.webp', alt: 'Evening streets used for Wilmington ghost tours', cta: 'See times' }
  };
  var SHOP = {
    crew: { title: 'Wrightsville Beach Crewneck, Sloop Embroidery', price: 'From $72', href: '/shop/products/the-sloop-embroidered-crewneck-wrightsville-beach', img: 'https://cdn.shopify.com/s/files/1/0686/5213/8580/files/180126218099143496_2048_1200x.jpg?v=1795318122', alt: 'Studio photo of the Wrightsville Beach Crewneck, Sloop Embroidery.', shop: 1 },
    tee: { title: 'Wrightsville Beach T-Shirt, Varsity Tee', price: 'From $41', href: '/shop/products/wrightsville-beach-tee-varsity', img: 'https://cdn.shopify.com/s/files/1/0686/5213/8580/files/17468496152942394856_2048.jpg?v=1795827478', alt: 'Studio mockup of the Wrightsville Beach T-Shirt, Varsity Tee in Blue Spruce.', shop: 1 },
    beanie: { title: 'Carolina Beach Pelican Cuffed Beanie', price: '$41', href: '/shop/products/the-pelican-cuffed-beanie-carolina-beach', img: 'https://cdn.shopify.com/s/files/1/0686/5213/8580/files/5161036051979177776_2048.jpg?v=1795401924', alt: 'Studio photo of the Carolina Beach Pelican Cuffed Beanie.', shop: 1 },
    oak: { title: 'Airlie Oak Art Print', price: 'From $84', href: '/shop/products/airlie-oak-framed-art-print-wrightsville-beach-and-wilmington', img: 'https://cdn.shopify.com/s/files/1/0686/5213/8580/files/18372799870615515575_2048.jpg', alt: 'Studio photo of the Airlie Oak Art Print, Wilmington NC.', shop: 1 },
    card: { title: 'ShoreList Gift Card', price: '$25, $50, $100 or $200', href: '/shop#gift-card', img: '/img/shop/shorelist-gift-card-960-98a92fb2.webp', alt: 'The ShoreList Gift Card, waves under a peach and lavender sky', shop: 1 }
  };
  var GUIDE = {
    beach: { title: 'The Beach Day Field Guide', price: '$14 instant PDF', href: '/guides#guide-beach-day-field-guide', img: '/img/guides/beach-day-field-guide.webp', alt: 'Cover of The Beach Day Field Guide', guide: 1 },
    water: { title: 'On the Water: Wilmington', price: '$14 instant PDF', href: '/guides#guide-on-the-water-wilmington', img: '/img/guides/on-the-water-wilmington.webp', alt: 'Cover of On the Water: Wilmington', guide: 1 },
    days: { title: 'Wilmington in Three Days', price: '$14 instant PDF', href: '/guides#guide-wilmington-in-three-days', img: '/img/guides/wilmington-in-three-days.webp', alt: 'Cover of Wilmington in Three Days', guide: 1 },
    kids: { title: 'Wilmington with Kids', price: '$14 instant PDF', href: '/guides#guide-wilmington-with-kids', img: '/img/guides/wilmington-with-kids.webp', alt: 'Cover of Wilmington with Kids', guide: 1 }
  };

  function cold() { return air == null || air < 65; }
  function choice() {
    var exp = mood === 'beach' ? 'surf' : mood === 'water' ? 'river' : mood === 'gifts' ? 'walk' : ((who === 'family' || who === 'solo') ? 'walk' : 'ghost');
    var shop = mood === 'gifts' ? 'card' : mood === 'history' ? 'oak' : (cold() ? (who === 'friends' ? 'beanie' : 'crew') : 'tee');
    var guide = mood === 'beach' ? 'beach' : mood === 'water' ? 'water' : (who === 'family' ? 'kids' : 'days');
    return [EXP[exp], SHOP[shop], GUIDE[guide]];
  }
  function card(item) {
    var a = d.createElement('a');
    a.className = 'plan-card' + (item.shop ? ' shop' : '') + (item.guide ? ' guide' : '');
    a.href = item.href;
    var img = d.createElement('img');
    img.src = item.img;
    img.alt = item.alt;
    img.width = 640;
    img.height = 400;
    img.decoding = 'async';
    var body = d.createElement('span');
    body.className = 'plan-body';
    var kicker = d.createElement('span');
    kicker.className = 'plan-k';
    kicker.textContent = item.guide ? 'Field guide' : (item.shop ? 'The shop' : 'Experience');
    var b = d.createElement('b');
    b.textContent = item.title;
    var em = d.createElement('em');
    em.textContent = item.price || item.text || '';
    var cta = d.createElement('span');
    cta.className = 'plan-cta';
    cta.textContent = item.guide ? 'Get $14 Guide' : (item.shop ? 'Shop Piece' : 'Book Experience');
    body.appendChild(kicker);
    body.appendChild(b);
    body.appendChild(em);
    body.appendChild(cta);
    a.appendChild(img);
    a.appendChild(body);
    return a;
  }
  function render() {
    var row = d.getElementById('plan-cards');
    if (!row) return;
    row.textContent = '';
    choice().forEach(function (item) { row.appendChild(card(item)); });
    [].forEach.call(d.querySelectorAll('[data-who]'), function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-who') === who ? 'true' : 'false');
    });
    [].forEach.call(d.querySelectorAll('[data-mood]'), function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-mood') === mood ? 'true' : 'false');
    });
  }
  function planUrl() {
    var u = new URL(location.href);
    u.searchParams.set('who', who);
    u.searchParams.set('mood', mood);
    u.hash = 'day-builder';
    return u.toString();
  }
  d.addEventListener('click', function (e) {
    var w = e.target.closest && e.target.closest('[data-who]');
    var m = e.target.closest && e.target.closest('[data-mood]');
    if (w) { who = w.getAttribute('data-who'); render(); }
    if (m) { mood = m.getAttribute('data-mood'); render(); }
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
  var copy = d.getElementById('copy-plan');
  if (copy) copy.addEventListener('click', function () {
    var link = planUrl();
    var label = 'Copy Plan Link';
    function ok() {
      copy.textContent = 'Copied!';
      setTimeout(function () { copy.textContent = label; }, 1600);
    }
    function fallback() {
      var ta = d.createElement('textarea');
      ta.value = link;
      d.body.appendChild(ta);
      ta.select();
      try { if (d.execCommand('copy')) ok(); } catch (err) {}
      ta.remove();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(ok, fallback);
    else fallback();
  });
  d.addEventListener('shore:hud', function (e) {
    var next = e.detail && e.detail.air;
    if (typeof next !== 'number' || next === air) return;
    air = next;
    render();
  });
  var q = new URLSearchParams(location.search);
  if (WHO[q.get('who')]) who = q.get('who');
  if (MOOD[q.get('mood')]) mood = q.get('mood');
  if (location.hash === '#gift-card-home') showShop('cards');
  var airEl = d.querySelector('[data-hud="air"]');
  if (airEl) {
    var n = parseInt(airEl.textContent, 10);
    if (!isNaN(n)) air = n;
  }
  render();
})();
