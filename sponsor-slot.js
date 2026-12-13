/* Sponsor slots: swaps a house "Sponsored spot available" box for a paid,
   clearly labeled sponsor card, only while a sponsor in /sponsors.json is
   active for that slot. With no active sponsor nothing on the page changes.
   Every link gets rel="sponsored", and links to other sites get UTM tags so the
   business sees the visits in its own analytics, except in preview mode. Add ?sl-sponsor-preview=<id> to a page URL to show a
   sponsor before its start date (for the business to approve). */
(function () {
  'use strict';
  var d = document, w = window;
  var data = null, waiting = [];
  function previewKeys() { return new URLSearchParams(location.search).getAll('sl-sponsor-preview'); }
  function reportable() { return location.protocol === 'https:' && location.hostname === 'shorelist.net' && previewKeys().length === 0; }
  function track(n, p) { try { if (reportable() && typeof w.gtag === 'function') w.gtag('event', n, p || {}); } catch (e) {} }
  // Count a viewport impression once per sponsor and slot per page, not on DOM insertion.
  // This is a visibility signal, not a duration-qualified ad viewability metric.
  var viewed = Object.create(null);
  function watchView(box, s, slot) {
    if (!reportable() || typeof w.IntersectionObserver !== 'function') return;
    var key = JSON.stringify([s.id, slot]), observer, connected = box.isConnected;
    if (viewed[key]) return;
    function stop() {
      if (observer) observer.disconnect();
      d.removeEventListener('visibilitychange', onVisibility);
    }
    function onVisibility() {
      if (viewed[key] || !reportable() || (connected && !box.isConnected)) { stop(); return; }
      if (d.visibilityState !== 'visible') return;
      // A card already in the viewport while the tab was hidden needs a fresh sample.
      observer.takeRecords();
      observer.unobserve(box);
      observer.observe(box);
    }
    try {
      observer = new w.IntersectionObserver(function (entries) {
        if (viewed[key] || !reportable() || (connected && !box.isConnected)) { stop(); return; }
        if (!box.isConnected) return;
        connected = true;
        if (d.visibilityState !== 'visible') return;
        for (var i = 0; i < entries.length; i++) {
          var e = entries[i];
          if (e.target !== box || !e.isIntersecting || e.intersectionRatio < 0.5 ||
              !e.boundingClientRect.width || !e.boundingClientRect.height) continue;
          viewed[key] = true;
          stop();
          track('sponsor_view', { sponsor: s.id, slot: slot, view_definition: 'viewport_50_v1' });
          return;
        }
      }, { threshold: 0.5 });
      d.addEventListener('visibilitychange', onVisibility);
      observer.observe(box);
    } catch (e) { stop(); } // Missing or blocked observation must not invent an impression.
  }
  function today() {
    try { return new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' }); }
    catch (e) { return new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10); }
  }
  function safeUrl(u) { return /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(String(u || '')); }
  function tagged(u, id, slot) {
    var x = new URL(u);
    if (!reportable() || x.hostname.replace(/^www\./, '') === location.hostname.replace(/^www\./, '')) return x.toString();
    x.searchParams.set('utm_source', 'shorelist.net');
    x.searchParams.set('utm_medium', 'sponsored');
    x.searchParams.set('utm_campaign', id);
    x.searchParams.set('utm_content', slot.replace(/[^a-z0-9-]/gi, '-'));
    return x.toString();
  }
  function pick(slot) {
    var list = (data && data.sponsors) || [], t = today(), keys = previewKeys();
    var pv = keys.length === 1 && /^[a-z0-9-]{1,60}$/.test(keys[0]) ? keys[0] : '';
    if (keys.length && !pv) return null;
    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      if (!s || !s.id || !s.name || !safeUrl(s.url) || !s.slots || s.slots.indexOf(slot) < 0) continue;
      if (keys.length) { if (s.id === pv) return { s: s, preview: true }; continue; }
      if (!s.preview && s.start && s.end && s.start <= t && t <= s.end) return { s: s, preview: false };
    }
    return null;
  }
  function el(tag, cls, text) {
    var n = d.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }
  function css() {
    if (d.getElementById('sl-sp-css')) return;
    var st = el('style');
    st.id = 'sl-sp-css';
    st.textContent =
      '.sl-spon.sl-sp-on,.ld-spon.sl-sp-on{border:1px solid rgba(14,31,51,.16);border-style:solid;background:#F4F1EA;color:#0E1F33;display:grid;grid-template-columns:1fr;gap:12px 20px;align-items:center;padding:18px 20px}' +
      '.sl-sp-on .sl-sp-img{display:block;width:100%;height:auto;aspect-ratio:3/2;object-fit:cover;border-radius:2px;background:#D9C7A3}' +
      '.sl-sp-on .sl-sp-k{display:block;font-size:.7rem;font-weight:500;letter-spacing:.16em;text-transform:uppercase;color:#8A5A3B;margin:0 0 4px}' +
      '.sl-sp-on .sl-sp-n{display:block;font-family:"Libre Caslon Display",Georgia,serif;font-size:1.25rem;font-weight:500;line-height:1.2;margin:0 0 4px;color:#0E1F33}' +
      '.sl-sp-on .sl-sp-l{display:block;font-size:.95rem;line-height:1.55;margin:0;color:#0E1F33}' +
      '.sl-sp-on a.sl-sp-a{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 20px;margin:0;border-radius:2px;background:#0E1F33;color:#F4F1EA!important;font-weight:500;text-decoration:none;max-width:100%;box-sizing:border-box;text-align:center;justify-self:start}' +
      '.sl-sp-on a.sl-sp-a:hover{background:#1a3452}.sl-sp-on a.sl-sp-a:focus-visible{outline:2px solid #0E1F33;outline-offset:3px}' +
      '.sl-spon-top.sl-sp-on{width:calc(100% - 32px);max-width:1180px;margin:24px auto 0;box-sizing:border-box}' +
      '@media(min-width:720px){.sl-spon.sl-sp-on{grid-template-columns:auto 1fr auto}.sl-spon.sl-sp-on:not(.sl-sp-has-img){grid-template-columns:1fr auto}.sl-sp-on .sl-sp-img{width:168px}}';
    d.head.appendChild(st);
  }
  /* Where the card would appear on screen. A card is only swapped in while that
     spot is still below the screen, so nothing the visitor is reading moves. Previews show at once. */
  function offscreen(box) {
    var t = box.hidden ? (box.nextElementSibling || box.parentNode) : box;
    if (!t || !t.getBoundingClientRect) return true;
    var r = t.getBoundingClientRect(), h = w.innerHeight || d.documentElement.clientHeight;
    return r.top >= h;
  }
  function build(s, slot, preview) {
    var frag = d.createDocumentFragment(), img = false;
    if (s.img && /^\/img\/[a-z0-9/_.-]+\.(webp|avif|jpe?g|png)$/i.test(s.img)) {
      var im = el('img', 'sl-sp-img');
      im.src = s.img; im.alt = s.alt || ''; im.loading = 'lazy'; im.decoding = 'async';
      im.width = 336; im.height = 224;
      frag.appendChild(im); img = true;
    }
    var txt = el('div', 'sl-sp-t');
    txt.appendChild(el('span', 'sl-sp-k', preview ? 'Sponsored (preview)' : 'Sponsored'));
    txt.appendChild(el('span', 'sl-sp-n', s.name));
    if (s.line) txt.appendChild(el('span', 'sl-sp-l', s.line));
    frag.appendChild(txt);
    var a = el('a', 'sl-sp-a', s.cta || 'Visit');
    var testPage = preview || !reportable();
    a.href = testPage ? s.url : tagged(s.url, s.id, slot);
    var external = new URL(s.url).hostname.replace(/^www\./, '') !== location.hostname.replace(/^www\./, '');
    a.rel = 'sponsored noopener';
    if (external) a.target = '_blank';
    a.setAttribute('aria-label', (s.cta || 'Visit') + ': ' + s.name + (external ? ' (opens in a new tab)' : ''));
    a.addEventListener('click', function () { if (!testPage) track('sponsor_click', { sponsor: s.id, slot: slot }); });
    frag.appendChild(a);
    return { frag: frag, img: img };
  }
  function swap(box, hit, slot) {
    var s = hit.s, b;
    try { b = build(s, slot, hit.preview); } catch (e) { return; }
    css();
    while (box.firstChild) box.removeChild(box.firstChild);
    box.appendChild(b.frag);
    box.className += ' sl-sp-on' + (b.img ? ' sl-sp-has-img' : '');
    var tag = box.tagName;
    if (tag !== 'ASIDE' && tag !== 'ARTICLE' && tag !== 'SECTION') box.setAttribute('role', 'note');
    box.setAttribute('aria-label', 'Sponsored: ' + s.name);
    box.hidden = false;
    if (!hit.preview) watchView(box, s, slot);
  }
  var pending = [], listening = false;
  function check() {
    for (var i = pending.length - 1; i >= 0; i--) {
      var p = pending[i];
      if (!p.box.isConnected || offscreen(p.box)) { pending.splice(i, 1); swap(p.box, p.hit, p.slot); }
    }
    if (!pending.length && listening) { w.removeEventListener('scroll', onScroll); listening = false; }
  }
  var ticking = false;
  function onScroll() {
    if (ticking) return; ticking = true;
    (w.requestAnimationFrame || setTimeout)(function () { ticking = false; check(); });
  }
  function fill(box) {
    if (!box || box.getAttribute('data-sl-sp-done')) return;
    var slot = box.getAttribute('data-sl-slot');
    if (!slot) return;
    if (!data) { waiting.push(box); return; }
    box.setAttribute('data-sl-sp-done', '1');
    var hit = pick(slot);
    if (!hit) return;
    if (hit.preview || !box.isConnected || offscreen(box)) { swap(box, hit, slot); return; }
    pending.push({ box: box, hit: hit, slot: slot });
    if (!listening) { w.addEventListener('scroll', onScroll, { passive: true }); listening = true; }
  }
  w.slSponsorFill = fill;
  var boxes = d.querySelectorAll('[data-sl-slot]');
  if (!boxes.length && !/^\/things-to-do\//.test(location.pathname)) return;
  fetch('/sponsors.json', { credentials: 'omit' }).then(function (r) { return r.ok ? r.json() : { sponsors: [] }; })
    .catch(function () { return { sponsors: [] }; })
    .then(function (j) {
      data = j || { sponsors: [] };
      var all = d.querySelectorAll('[data-sl-slot]');
      for (var i = 0; i < all.length; i++) { try { fill(all[i]); } catch (e) {} }
      while (waiting.length) fill(waiting.shift());
      var q = w.slSponsorQueue || [];
      while (q.length) fill(q.shift());
    });
})();
