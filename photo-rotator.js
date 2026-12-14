/* ShoreList photo rotator.
   On the pages listed in SETS below, the top photo changes to another real photo every
   5 minutes with a soft crossfade, and every photo drifts in a slow zoom.
   - The page's own photo always shows first, so nothing changes for page speed (LCP/CLS).
   - The next photo is fetched about 30 seconds before it is due, never with the page.
   - Zoom uses GPU-only scale/translate and is off for visitors who ask for reduced motion.
   - Every photo is real: RJ Brideau's own (owned by ShoreList) or openly licensed and credited
     (see /hero-photo-credits.txt). The credit under the photo changes with it.
   Loaded after page load by luxe.js. No dependencies. */
(function () {
  'use strict';
  var w = window, d = document;
  if (w.__slRotator) return;
  w.__slRotator = 1;

  var path = location.pathname.replace(/\/index(\.html)?$/, '/').replace(/\.html$/, '');
  if (path.length > 1) path = path.replace(/\/$/, '');

  /* page -> photo set. Coast: general coast pages. WB: pages about Wrightsville Beach only. */
  var SETS = {
    '/': 'coast', '/guides': 'coast', '/why-shorelist': 'coast', '/beaches': 'coast',
    '/where-to-stay': 'coast', '/wilmington-nc-faq': 'coast', '/shore-picks-2026': 'coast',
    '/things-to-do/beach-photography': 'coast', '/wilmington-nc-web-design': 'coast',
    '/wilmington-nc-logo-design': 'coast',
    '/wrightsville-beach': 'wb', '/events/wrightsville-beach': 'wb',
    '/shore-picks-2026/wrightsville-beach-restaurants': 'wb'
  };
  var setName = SETS[path];
  if (!setName) return;

  var conn = navigator.connection;
  if (conn && (conn.saveData || /(^|-)2g$/.test(conn.effectiveType || ''))) return;

  var RJ = { by: 'RJ Brideau', lic: 'ShoreList' };
  var CC = {
    sa2: ['CC BY-SA 2.0', 'https://creativecommons.org/licenses/by-sa/2.0/'],
    sa3: ['CC BY-SA 3.0', 'https://creativecommons.org/licenses/by-sa/3.0/'],
    sa4: ['CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/']
  };
  function wm(file) { return 'https://commons.wikimedia.org/wiki/File:' + file; }
  function wide(base, sizes) {
    return sizes.map(function (s) { return base + '-' + s + '.webp ' + s + 'w'; }).join(', ');
  }

  /* id: matched against the page's own photo so it is not repeated.
     r: width/height. pos: focal point. t/tr: portrait crop for tall boxes (phones). */
  var PHOTOS = {
    aerial2: { m: /wb-aerial2|home-wb-aerial/, s: wide('/img/hero/sl-wb-aerial2', [1080, 1920]), r: 1.78, pos: '40% 50%',
      alt: 'Wrightsville Beach from the air at golden hour, with Banks Channel, the docks and the marsh',
      by: 'FOCIIS Photography', cc: CC.sa4, src: wm('Island_Life_in_Wrightsville_Beach.jpg') },
    golden: { m: /wb-golden/, s: wide('/img/hero/sl-wb-golden', [1080, 1920]), r: 1.5, pos: '62% 50%',
      alt: 'The sun setting low over the surf and beach houses at Wrightsville Beach',
      by: 'NCSU16', cc: CC.sa3, src: wm('Wrightsville_Beach_2.JPG') },
    banks: { m: /wb-banks/, s: wide('/img/hero/sl-wb-banks', [1080, 1920]), r: 1.33, pos: '50% 55%',
      alt: 'A quiet beach and dock on Banks Channel at Wrightsville Beach under a clear blue sky',
      by: 'Gerry Dincher', cc: CC.sa2, src: wm('Banks_Channel_(24123830773).jpg') },
    sunrise: { m: /wb-sunrise/, s: wide('/img/hero/sl-wb-sunrise', [1080, 1920]), r: 1.5, pos: '46% 50%',
      alt: 'Sunrise over the Atlantic at Wrightsville Beach',
      by: 'James Willamor', cc: CC.sa2, src: wm('Wrightsville_Beach,_NC_-_10566962493.jpg') },
    pier: { s: wide('/img/rotate/rj-pier-fog', [1080, 1920]), r: 1.78, pos: '50% 50%',
      t: wide('/img/rotate/rj-pier-fog-tall', [720, 1080]), tr: 0.8,
      alt: 'Looking down the pilings under a wooden fishing pier on a foggy morning', rj: 1 },
    pilings: { s: wide('/img/rotate/rj-dusk-pilings', [1080, 1494]), r: 1.78, pos: '58% 50%',
      t: wide('/img/rotate/rj-dusk-pilings-tall', [720, 1080]), tr: 0.8,
      alt: 'Two old pier pilings standing in a calm ocean at dusk', rj: 1 },
    boardwalk: { s: wide('/img/rotate/rj-boardwalk', [1080, 1465]), r: 1.78, pos: '50% 60%',
      t: wide('/img/rotate/rj-boardwalk-tall', [720, 1080]), tr: 0.8,
      alt: 'A weathered wooden boardwalk crossing the dunes to the ocean', rj: 1 },
    dunes: { s: wide('/img/rotate/rj-dune-path', [1080, 1452]), r: 1.78, pos: '42% 60%',
      t: wide('/img/rotate/rj-dune-path-tall', [720, 1080]), tr: 0.8,
      alt: 'A sandy path through dune grass opening onto the beach and ocean', rj: 1 },
    pastel: { s: wide('/img/rotate/rj-pastel-horizon', [1080, 1476]), r: 1.78, pos: '50% 50%',
      t: wide('/img/rotate/rj-pastel-horizon-tall', [720, 1080]), tr: 0.8,
      alt: 'A calm ocean meeting a pink and peach sky at dusk', rj: 1 }
  };
  var ORDER = {
    coast: ['pier', 'aerial2', 'dunes', 'golden', 'boardwalk', 'sunrise', 'pilings', 'pastel'],
    wb: ['aerial2', 'golden', 'banks', 'sunrise']
  };

  var first = d.querySelector('.hero-photo, .ev-hero-img');
  if (!first) return;
  var hero = first.closest('section, header') || first.parentNode;
  var firstNode = first.parentNode && first.parentNode.tagName === 'PICTURE' ? first.parentNode : first;
  var firstSrc = first.currentSrc || first.getAttribute('src') || '';

  /* The deck: the page's own photo, then the set without any photo the page already shows. */
  var deck = [{ own: 1, node: firstNode, img: first }];
  ORDER[setName].forEach(function (id) {
    var p = PHOTOS[id];
    if (p.m && p.m.test(firstSrc)) return;
    deck.push({ id: id, p: p });
  });
  if (deck.length < 2) return;

  var reduce = w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)');
  var hs = w.getComputedStyle(hero);
  var canZoom = 'scale' in d.documentElement.style && 'translate' in d.documentElement.style && !!first.animate &&
    /hidden|clip/.test(hs.overflow + ' ' + hs.overflowX);   /* zoom only where the photo box clips its edges */
  var PERIOD = 300000, PREFETCH = 30000, FADE = 2400, ZOOM_MS = 26000;

  /* Start each page at a different point in the set, so neighbouring pages differ. */
  var h = 0, i;
  for (i = 0; i < path.length; i++) h = (h * 31 + path.charCodeAt(i)) | 0;
  var order = [0];
  var rest = deck.length - 1, off = Math.abs(h) % rest;
  for (i = 0; i < rest; i++) order.push(1 + ((off + i) % rest));
  var pos = 0, cur = deck[0], anim = null, zoomIn = true;

  /* ---- slow zoom ---- */
  function zoomTarget(item) { return item.own ? item.img : item.el; }
  function startZoom(item) {
    if (anim) { try { anim.cancel(); } catch (e) {} anim = null; }
    if (!canZoom || (reduce && reduce.matches)) return;
    var el = zoomTarget(item);
    var dx = (zoomIn ? 1 : -1) * 1.2, dy = (h & 1 ? 0.6 : -0.6);
    var a = { scale: '1', translate: '0 0' };
    var b = { scale: '1.08', translate: dx + '% ' + dy + '%' };
    try {
      anim = el.animate(zoomIn ? [a, b] : [b, a],
        { duration: ZOOM_MS, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
      if (!onScreen || d.hidden) anim.pause();
    } catch (e) { anim = null; }
    zoomIn = !zoomIn;
  }

  /* ---- credit ---- */
  var credit = null, creditOrig = null, chip = null;
  (function () {
    var c = hero.querySelector('[class*="credit"]');
    if (c && !c.querySelector('img')) { credit = c; creditOrig = Array.prototype.slice.call(c.childNodes); }
  })();
  function link(text, href) {
    var a = d.createElement('a');
    a.href = href; a.rel = 'noopener license'; a.textContent = text;
    return a;
  }
  function creditNodes(p) {
    var out = [d.createTextNode('Photo: ')];
    if (p.rj) { out.push(d.createTextNode('RJ Brideau for ShoreList')); return out; }
    out.push(link(p.by, p.src), d.createTextNode(', '), link(p.cc[0], p.cc[1]));
    return out;
  }
  function showCredit(item) {
    var nodes = item.own ? null : creditNodes(item.p);
    if (credit) {
      while (credit.firstChild) credit.removeChild(credit.firstChild);
      (nodes || creditOrig).forEach(function (n) { credit.appendChild(n); });
      return;
    }
    if (!nodes) { if (chip) chip.hidden = true; return; }
    if (!chip) {
      chip = d.createElement('p');
      chip.className = 'sl-rot-credit';
      hero.appendChild(chip);
    }
    while (chip.firstChild) chip.removeChild(chip.firstChild);
    nodes.forEach(function (n) { chip.appendChild(n); });
    chip.hidden = false;
  }

  /* ---- build and swap ---- */
  function boxSize() {
    var r = (cur.own ? cur.node : cur.el).getBoundingClientRect();
    return { w: Math.max(1, r.width || hero.clientWidth), h: Math.max(1, r.height || hero.clientHeight) };
  }
  function build(item) {
    var p = item.p, b = boxSize();
    var tall = p.t && b.w / b.h < 0.95;
    var ratio = tall ? p.tr : p.r;
    var img = d.createElement('img');
    img.className = first.className;
    img.decoding = 'async';
    img.alt = p.alt;
    img.setAttribute('sizes', Math.ceil(Math.max(b.w, b.h * ratio)) + 'px');
    img.setAttribute('srcset', tall ? p.t : p.s);
    img.src = (tall ? p.t : p.s).split(' ')[0];
    img.style.objectPosition = tall ? '50% 50%' : p.pos;
    img.style.opacity = '0';
    item.el = img;
    item.node = img;
    item.ready = img.decode ? img.decode().then(function () { return 1; }, function () { return 0; })
      : new Promise(function (ok) { img.onload = function () { ok(1); }; img.onerror = function () { ok(0); }; });
    return item;
  }
  function nextItem() { return deck[order[(pos + 1) % order.length]]; }
  function prefetch() {
    var n = nextItem();
    if (!n.own && !n.el) build(n);
  }
  function swap() {
    var n = nextItem();
    if (!n.own && !n.el) build(n);
    var ready = n.own ? Promise.resolve(1) : n.ready;
    ready.then(function (ok) {
      if (!ok) { pos = (pos + 1) % order.length; return; }   /* skip a photo that failed to load */
      var inNode = n.node, inImg = n.own ? n.img : n.el, outNode = cur.node;
      var outItem = cur;
      inImg.style.transition = 'none';
      inImg.style.opacity = '0';
      outNode.parentNode.insertBefore(inNode, outNode.nextSibling);
      startZoom(n);
      void inImg.offsetWidth;
      inImg.style.transition = 'opacity ' + FADE + 'ms ease';
      inImg.style.opacity = '1';
      showCredit(n);
      cur = n;
      pos = (pos + 1) % order.length;
      setTimeout(function () {
        if (outNode.parentNode && cur !== outItem) outNode.parentNode.removeChild(outNode);
      }, FADE + 200);
    });
  }

  /* ---- clock: counts only while the tab is visible ---- */
  var onScreen = true, shown = 0, fetched = false, last = Date.now();
  function tick() {
    var now = Date.now();
    if (!d.hidden) shown += now - last;
    last = now;
    if (!fetched && shown >= PERIOD - PREFETCH) { fetched = true; prefetch(); }
    if (shown >= PERIOD) { shown = 0; fetched = false; swap(); }
  }
  setInterval(tick, 5000);
  d.addEventListener('visibilitychange', function () {
    last = Date.now();
    if (anim) { if (d.hidden) anim.pause(); else if (onScreen) anim.play(); }
  });
  if ('IntersectionObserver' in w) {
    new IntersectionObserver(function (es) {
      onScreen = es[es.length - 1].isIntersecting;
      if (anim) { if (onScreen && !d.hidden) anim.play(); else anim.pause(); }
    }).observe(hero);
  }
  if (reduce && reduce.addEventListener) {
    reduce.addEventListener('change', function () { startZoom(cur); });
  }

  /* Small credit chip, only used where the photo has no credit line of its own. */
  var css = d.createElement('style');
  css.textContent = '.sl-rot-credit{position:absolute;right:14px;bottom:10px;z-index:3;margin:0;' +
    'font:500 11px/1.4 "DM Sans",system-ui,sans-serif;color:rgba(244,241,234,.82);' +
    'text-shadow:0 1px 2px rgba(0,0,0,.55);pointer-events:auto}' +
    '.sl-rot-credit a{color:inherit;text-decoration:underline;text-underline-offset:2px}';
  d.head.appendChild(css);

  startZoom(cur);
  /* Testing hooks: ?rotate=fast shows a new photo every 12 seconds; ?rotate=show:pier shows that photo now. */
  if (/[?&]rotate=fast\b/.test(location.search)) { PERIOD = 12000; PREFETCH = 6000; }
  var want = /[?&]rotate=show:([a-z0-9]+)/.exec(location.search);
  if (want) {
    for (i = 1; i < deck.length; i++) if (deck[i].id === want[1]) { order[1] = i; swap(); break; }
  }
})();
