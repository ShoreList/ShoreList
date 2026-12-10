/* ShoreList Plus: search & concierge palette, install-as-app, offline shell.
   Additive and self-contained. Does not touch booking, checkout or dashboard code.
   Open with Ctrl/Cmd+K, "/", or the Search button. */
(function () {
  'use strict';
  if (window.__shorePlus) return;
  window.__shorePlus = true;

  /* first-touch booking-source capture on every page (pages that start checkout load attrib.js themselves) */
  if (!window.ShoreAttrib) { try { var at = document.createElement('script'); at.src = '/attrib.js'; at.async = true; document.head.appendChild(at); } catch (e) {} }

  var INDEX = null, loading = null, loadState = 'idle';
  var deferredInstall = null;

  /* ---------- analytics (no personal data) ---------- */
  function track(name, params) {
    try { if (typeof window.gtag === 'function') window.gtag('event', name, params || {}); } catch (e) {}
  }

  /* ---------- sales tracking: every buy, book and signup click (no personal data) ---------- */
  function hostOf(u) { try { return new URL(u, location.href).hostname.toLowerCase(); } catch (e) { return ''; } }
  function label(el) { return (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80); }
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href],button') : null;
    if (!a) return;
    var href = a.getAttribute('href') || '';
    var h = href ? hostOf(href) : '';
    var page = location.pathname;
    if (h && /(^|\.)myshopify\.com$|(^|\.)fourthwall\.com$|(^|\.)shorelist\.shop$/.test(h)) {
      track('shop_click', { item_id: a.getAttribute('data-id') || '', link_text: label(a), link_domain: h, page_path: page });
    } else if (/create-checkout|\/success|book/i.test(href) || /\bbook\b|reserve|check availability/i.test(label(a))) {
      track('book_click', { link_text: label(a), link_url: href.slice(0, 120), page_path: page });
    } else if (/^tel:/.test(href)) {
      track('call_click', { page_path: page });
    } else if (/^mailto:/.test(href)) {
      track('email_click', { page_path: page });
    } else if (h && h !== location.hostname) {
      track('outbound_click', { link_domain: h, link_text: label(a), page_path: page });
    } else if (a.classList && (a.classList.contains('btn') || a.classList.contains('cta') || a.classList.contains('buy'))) {
      track('cta_click', { link_text: label(a), link_url: href.slice(0, 120), page_path: page });
    }
  }, true);
  /* A submitted search or rejected enquiry is not a lead. The owning form emits
     generate_lead only after its provider accepts the request. */
  document.addEventListener('sl:shop-signup-complete', function (e) {
    if (e.target && e.target.id === 'dropForm') track('generate_lead', { form_id: 'dropForm', page_path: location.pathname });
  });
  (function () {
    var marks = [25, 50, 75, 90], seen = {};
    function onScroll() {
      var d = document.documentElement, max = d.scrollHeight - innerHeight; if (max <= 0) return;
      var pct = Math.round((scrollY / max) * 100);
      marks.forEach(function (m) { if (pct >= m && !seen[m]) { seen[m] = 1; track('scroll_depth', { percent: m, page_path: location.pathname }); } });
    }
    addEventListener('scroll', onScroll, { passive: true });
  })();

  /* ---------- tiny helpers ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function norm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim(); }

  /* Plain-language intents. Each phrase maps to category slugs or page urls already in the index. */
  var INTENTS = [
    { re: /\b(ghost|haunt|haunted|spooky|paranormal|scary)\b/, slugs: ['ghost-tours'] },
    { re: /\b(history|historic|architecture|walking|stroll|downtown tour)\b/, slugs: ['walking-tours', 'museums'] },
    { re: /\b(museum|museums|train|trains|railroad|rain|rainy|indoor)\b/, slugs: ['museums'] },
  { re: /\b(kids|family|children|toddler)\b/, slugs: ['museums', 'nature-walks', 'wildlife-tours'] },
    { re: /\b(film|movie|tv|one tree hill|iron man|set locations?)\b/, slugs: ['film-tours'] },
    { re: /\b(surf|surfing|learn to surf|lesson|lessons)\b/, slugs: ['surf-lessons'] },
    { re: /\b(paddle|paddleboard|sup|stand up)\b/, slugs: ['paddleboard', 'kayak-tours'] },
    { re: /\b(kayak|canoe)\b/, slugs: ['kayak-tours'] },
    { re: /\b(boat|cruise|river|sail|sailing|sunset cruise)\b/, slugs: ['river-cruises', 'sailboat-rides'] },
    { re: /\b(fish|fishing|charter)\b/, slugs: ['fishing-charters'] },
    { re: /\b(bike|biking|cycle|cycling)\b/, slugs: ['bike-tours', 'ebike-rentals', 'fat-bike-rentals'] },
    { re: /\b(scooter|golf cart|jet ?ski|rental|rentals|rent)\b/, slugs: ['scooter-rentals', 'golf-cart-rentals', 'jet-ski-rentals', 'ebike-rentals', 'beach-chairs'] },
    { re: /\b(photo|photos|photographer|photography|pictures|engagement|couples)\b/, slugs: ['beach-photography'] },
    { re: /\b(picnic|romantic|date)\b/, slugs: ['beach-picnics'] },
    { re: /\b(chair|chairs|umbrella|beach setup)\b/, slugs: ['beach-chairs'] },
    { re: /\b(yoga|spa|massage|relax|wellness)\b/, slugs: ['wellness'] },
    { re: /\b(wildlife|dolphin|birds?|nature|turtle|flytrap)\b/, slugs: ['wildlife-tours', 'nature-walks'] }
  ];

  function score(item, q, tokens) {
    var title = norm(item.title), sub = norm(item.sub), tags = norm((item.tags || []).join(' ')), kw = norm(item.kw || '');
    var s = 0;
    if (title === q) s += 100;
    if (title.indexOf(q) === 0) s += 60;
    if (title.indexOf(q) > -1) s += 35;
    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i]; if (t.length < 2) continue;
      var hit = 0;
      if (title.indexOf(t) > -1) { s += 14; hit = 1; }
      if (kw.indexOf(t) > -1) { s += 10; hit = 1; }
      if (tags.indexOf(t) > -1) { s += 8; hit = 1; }
      if (sub.indexOf(t) > -1) { s += 5; hit = 1; }
      if (!hit && t.length > 4 && (title + ' ' + kw).indexOf(t.slice(0, t.length - 1)) > -1) s += 4;  // light stemming
    }
    return s;
  }

  function search(q) {
    if (!INDEX) return [];
    if (window.ShoreFront) {
      var seen = Object.create(null);
      return window.ShoreFront.search(INDEX.items, q, 32, { fix: !EXACT }).filter(function (item) {
        if (seen[item.url]) return false;
        seen[item.url] = true; return true;
      }).slice(0, 8);
    }
    var nq = norm(q);
    if (!nq) return suggestions();
    var tokens = nq.split(' ');
    var boostSlugs = {};
    INTENTS.forEach(function (it) { if (it.re.test(nq)) it.slugs.forEach(function (s, i) { boostSlugs[s] = Math.max(boostSlugs[s] || 0, 40 - i * 4); }); });
    var scored = [];
    INDEX.items.forEach(function (it) {
      var s = score(it, nq, tokens);
      if (it.slug && boostSlugs[it.slug]) s += boostSlugs[it.slug];
      if (it.t === 'tour' && s > 0) s += 6;            // bookable things first
      if (it.t === 'event' && s > 0 && /tonight|weekend|event/.test(nq)) s += 8;
      if (it.t === 'shop' && s > 0 && /shop|gift|buy/.test(nq)) s += 8;
      if (s > 0) scored.push({ it: it, s: s });
    });
    scored.sort(function (a, b) { return b.s - a.s; });
    var seenFallback = Object.create(null);
    return scored.filter(function (row) {
      if (seenFallback[row.it.url]) return false;
      seenFallback[row.it.url] = true; return true;
    }).slice(0, 8).map(function (x) { return x.it; });
  }

  function suggestions() {
    if (!INDEX) return [];
    var picks = [];
    INDEX.items.forEach(function (it) { if (it.t === 'tour') picks.push(it); });
    var wanted = ['Events', 'Shore Picks', 'Plan my day', 'Map'];
    INDEX.items.forEach(function (it) { if (it.t === 'page' && wanted.indexOf(it.title) > -1) picks.push(it); });
    return picks.slice(0, 8);
  }

  /* ---------- styles ---------- */
  var css = [
    '.sp-fab{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:8001;display:flex;align-items:center;gap:8px;background:rgba(14,31,51,.88);color:#D9C7A3;border:1px solid rgba(217,199,163,.22);border-radius:100px;min-height:44px;padding:10px 18px;font:600 .9rem "DM Sans",system-ui,sans-serif;cursor:pointer;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:0 6px 24px rgba(0,0,0,.28);transition:transform .2s,background .2s}',
    '.sp-fab:hover{background:rgba(14,31,51,.95);transform:translateX(-50%) translateY(-2px)}',
    '.sp-fab kbd{font:600 .68rem "DM Sans",system-ui,sans-serif;border:1px solid rgba(217,199,163,.3);border-radius:5px;padding:1px 6px;opacity:.75}',
    '@media(max-width:640px){.sp-fab kbd{display:none}.sp-fab{left:auto;right:76px;bottom:16px;transform:none;width:48px;height:48px;min-height:48px;padding:0;justify-content:center}.sp-fab:hover{transform:none}.sp-fab span{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}.sp-fab svg{width:20px;height:20px}}',
    '.sp-ov{position:fixed;inset:0;z-index:10050;background:rgba(9,20,34,.82);display:none;align-items:flex-start;justify-content:center;padding:max(8vh,16px) 14px 14px}',
    '.sp-ov.sp-open{display:flex}',
    '.sp-box{width:100%;max-width:620px;background:#0E1F33;color:#D9C7A3;border:1px solid rgba(217,199,163,.16);border-radius:4px;box-shadow:0 30px 80px rgba(0,0,0,.5);overflow:hidden;font-family:"DM Sans",system-ui,sans-serif}',
    '.sp-in{display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid rgba(217,199,163,.12)}',
    '.sp-in svg{flex:none;opacity:.7}',
    '.sp-in input{flex:1;min-width:0;background:transparent;border:0;outline:0;color:#D9C7A3;font:500 1.05rem "DM Sans",system-ui,sans-serif}',
    '.sp-in input::placeholder{color:rgba(217,199,163,.5)}',
    '.sp-esc{flex:none;display:inline-flex;align-items:center;justify-content:center;min-width:44px;min-height:44px;font:500 12px/1 var(--sl-font-mono,"DM Mono",ui-monospace,monospace);letter-spacing:.06em;border:1px solid rgba(217,199,163,.3);border-radius:2px;padding:0 10px;background:none;color:inherit;cursor:pointer}.sp-esc:hover,.sp-esc:focus-visible{border-color:#D9C7A3}',
    '.sp-list{list-style:none;margin:0;padding:8px;max-height:min(56vh,420px);overflow:auto}.sp-list[hidden]{display:none!important}',
    '.sp-h{padding:8px 10px 4px;font:700 .68rem "DM Sans",system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#D9C7A3}',
    '.sp-li a{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:2px;color:inherit;text-decoration:none}',
    '.sp-li a[aria-selected=true],.sp-li a:hover{background:rgba(181,54,47,.18)}',
    '.sp-t{font-weight:500;font-size:.98rem;line-height:1.25}',
    '.sp-s{font-size:.8rem;opacity:.7;line-height:1.35;margin-top:2px}',
    '.sp-b{margin-left:auto;flex:none;font:700 .7rem "DM Sans",system-ui,sans-serif;border-radius:2px;padding:3px 8px;background:rgba(217,199,163,.12);white-space:nowrap}',
    '.sp-b.sp-book{background:#B5362F;color:#fff}',
    '.sp-empty{padding:26px 18px;text-align:center;opacity:.8;font-size:.95rem;line-height:1.5}',
    '.sp-empty a{color:#D9C7A3;font-weight:500}',
    '.sp-chips{display:flex;flex-wrap:wrap;gap:6px;padding:10px 12px 0}',
    '.sp-chips button{font:500 12px/1 var(--sl-font-mono,"DM Mono",ui-monospace,monospace);letter-spacing:.06em;text-transform:uppercase;color:#D9C7A3;background:transparent;border:1px solid rgba(217,199,163,.3);border-radius:2px;min-height:44px;padding:0 12px;cursor:pointer}.sp-chips button:hover,.sp-chips button:focus-visible{border-color:#D9C7A3}',
    '@media(max-width:600px){.sp-chips button:nth-child(n+5){display:none}}',
    '.sp-note{margin:0;padding:8px 16px 0;font-size:.75rem;color:rgba(217,199,163,.72)}',
    '.sp-foot{display:flex;gap:16px;justify-content:space-between;flex-wrap:wrap;padding:10px 16px;border-top:1px solid rgba(217,199,163,.12);font-size:.74rem;opacity:.85}',
    '.sp-wx{color:#D9C7A3}',
    '.sp-mic{flex:none;display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:2px;border:1px solid rgba(217,199,163,.3);background:transparent;color:#D9C7A3;cursor:pointer}',
    '.sp-mic[aria-pressed=true]{background:#B5362F;border-color:#B5362F;color:#fff;animation:spmic 1.4s ease-in-out infinite}',
    '@keyframes spmic{50%{box-shadow:0 0 0 8px rgba(181,54,47,.18)}}',
    '.sp-und{display:none;flex-wrap:wrap;align-items:center;gap:6px;padding:10px 16px 0;font:500 .75rem "DM Mono",ui-monospace,monospace;letter-spacing:.04em;color:rgba(217,199,163,.75)}',
    '.sp-und.on{display:flex}.sp-und b{font-weight:500;color:#0E1F33;background:#9FC3B8;padding:3px 8px}',
    '.sp-ans{margin:8px 8px 0;padding:12px 14px;border:1px solid rgba(159,195,184,.35);background:rgba(159,195,184,.08);border-radius:2px;font-size:.88rem;line-height:1.45;color:#F4F1EA}',
    '.sp-ans strong{color:#9FC3B8;font-weight:600}.sp-ans small{display:block;margin-top:6px;font-size:.72rem;opacity:.72}.sp-ans a{color:#D9C7A3}',
    '.sp-ans ol{margin:6px 0 0 18px;padding:0}',
    '.sp-q .sp-chips{display:none}',
    '.sp-ref{display:none;flex-wrap:wrap;align-items:center;gap:6px;padding:8px 12px 0}.sp-ref.on{display:flex}',
    '.sp-ref span{font:500 .72rem "DM Mono",ui-monospace,monospace;letter-spacing:.06em;text-transform:uppercase;color:rgba(217,199,163,.72);margin-right:4px}',
    '.sp-ref button{font:500 12px/1 var(--sl-font-mono,"DM Mono",ui-monospace,monospace);letter-spacing:.06em;text-transform:uppercase;color:#9FC3B8;background:transparent;border:1px solid rgba(159,195,184,.38);border-radius:2px;min-height:44px;padding:0 12px;cursor:pointer}',
    '.sp-ref button:hover,.sp-ref button:focus-visible{background:rgba(159,195,184,.12);outline:none;border-color:#9FC3B8}',
    '.sp-fix{display:none;margin:0;padding:8px 16px 0;font-size:.85rem;line-height:1.5;color:rgba(244,241,234,.82)}.sp-fix.on{display:block}.sp-fix b{font-weight:600;color:#F4F1EA}',
    '.sp-fix button{font:inherit;color:#D9C7A3;background:none;border:0;padding:0 2px;min-height:44px;text-decoration:underline;text-underline-offset:3px;cursor:pointer}',
    '.sp-none{display:none}.sp-none.on{display:block}.sp-drop{font:500 12px/1 var(--sl-font-mono,"DM Mono",ui-monospace,monospace);letter-spacing:.06em;text-transform:uppercase;min-height:44px;padding:0 14px;margin-top:10px;background:transparent;border:1px solid rgba(217,199,163,.3);border-radius:2px;color:#D9C7A3;cursor:pointer}',
    '.sp-und i{font-style:normal;color:#F4F1EA;opacity:.8;margin-left:4px}',
    '.sp-ov{padding:max(4vh,18px) 16px 18px;background:rgba(14,31,51,.76);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}',
    '.sp-box{max-width:760px;max-height:calc(100dvh - 8vh);overflow-y:auto;overscroll-behavior:contain;background:#F4F1EA;color:#0E1F33;border:1px solid #D9C7A3;border-radius:6px;box-shadow:0 28px 90px rgba(0,0,0,.35)}',
    '.sp-heading{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:24px 24px 8px}.sp-heading p{margin:0 0 6px;font-size:.65rem;letter-spacing:.15em;text-transform:uppercase;font-weight:700;color:#3C5263}.sp-heading h2{margin:0;font:400 clamp(1.6rem,4vw,2rem)/1.15 Georgia,"Times New Roman",serif;letter-spacing:-.035em;color:#0E1F33}',
    '.sp-in{margin:16px 24px 0;padding:6px 12px;border:1px solid #637585;background:#FFFDF8;border-radius:3px;min-height:58px}.sp-in input{min-height:44px;color:#0E1F33;font-size:1rem}.sp-in input::placeholder{color:#526777;opacity:1}.sp-in:focus-within{outline:2px solid #0E1F33;outline-offset:3px}.sp-in input:focus-visible{outline:0}',
    '.sp-esc,.sp-mic{border-color:#7E8C94;color:#0E1F33;min-width:44px;min-height:44px;background:transparent}.sp-esc:hover,.sp-mic:hover{border-color:#0E1F33;background:#E7E1D5}.sp-ov :focus-visible{outline:3px solid #0E1F33;outline-offset:3px}',
    '.sp-routes{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:18px 24px 0}.sp-routes a{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:70px;padding:12px 16px;border:1px solid #C9C5BA;border-radius:3px;background:#FFFDF8;color:#0E1F33;text-decoration:none;transition:background .16s,border-color .16s}.sp-routes a:hover{background:#E8EDE7;border-color:#638279}.sp-routes strong{display:block;font-size:.95rem;font-weight:600}.sp-routes small{display:block;margin-top:2px;font-size:.77rem;line-height:1.35;color:#3C5263}.sp-routes svg{flex:none;width:18px;height:18px}',
    '.sp-q .sp-routes{display:none}.sp-load-error .sp-routes{display:grid}.sp-chips{padding:14px 24px 0;gap:6px}.sp-chips button{font:500 .78rem/1.2 "DM Sans",system-ui,sans-serif;letter-spacing:0;text-transform:none;color:#243D50;border-color:#A7ADA7;border-radius:3px;min-height:44px}.sp-chips button:hover{background:#E7E1D5;border-color:#0E1F33}',
    '.sp-note{padding:12px 24px 0;color:#526777;font-size:.75rem}.sp-status{margin:0;padding:8px 24px 4px;min-height:36px;font-size:.8rem;color:#3C5263}.sp-status button{min-height:44px;min-width:60px;margin-left:8px;padding:4px 12px;border:1px solid #637585;border-radius:3px;background:#FFFDF8;color:#0E1F33;font:inherit;cursor:pointer}',
    '.sp-list{padding:4px 16px 12px;max-height:min(48vh,430px)}.sp-h{font-size:.68rem;color:#526777}.sp-li a{min-height:64px;gap:12px;padding:12px;border:1px solid transparent;border-radius:3px;align-items:flex-start}.sp-li a[aria-selected=true],.sp-li a:hover{background:#E2EBE4;border-color:#9FC3B8}.sp-t{font-size:.98rem;font-weight:600}.sp-s{font-size:.8rem;color:#3C5263;opacity:1}.sp-b{background:#E7E1D5;color:#243D50;font-size:.67rem;white-space:normal;max-width:112px}.sp-b.sp-book{background:#0E1F33;color:#F4F1EA}',
    '.sp-empty{margin:0;padding:20px 24px;opacity:1;color:#3C5263}.sp-empty a{color:#0E1F33;display:inline-flex;align-items:center;min-height:44px}.sp-drop{color:#0E1F33;border-color:#637585}.sp-fix{color:#3C5263;padding-inline:24px}.sp-fix b,.sp-fix button{color:#0E1F33}.sp-und{color:#3C5263;padding-inline:24px}.sp-und i{color:#243D50}.sp-ref{padding-inline:24px}.sp-ref span{color:#3C5263}.sp-ref button{color:#243D50;border-color:#638279}.sp-ans{background:#E7EDE6;color:#0E1F33;border-color:#9FC3B8}.sp-ans strong,.sp-ans a{color:#0E1F33}',
    '.sp-foot{padding:14px 24px;border-color:#C9C5BA;gap:10px;color:#3C5263;opacity:1}.sp-wx{color:#3C5263}.sp-quicklinks{display:flex;gap:18px;flex-wrap:wrap}.sp-quicklinks a{display:inline-flex;align-items:center;min-height:44px;color:#243D50;font-size:.8rem;font-weight:600;text-underline-offset:3px}.sp-install{min-height:44px;padding:8px 12px;border:1px solid #637585;border-radius:4px;background:transparent;color:#243D50;font-family:inherit;font-size:.8rem;font-weight:600;line-height:1.4;cursor:pointer}.sp-install:focus-visible{outline:2px solid #0E1F33;outline-offset:3px}.sp-keys{font-size:.7rem;align-self:center}',
    '@media(max-width:600px){.sp-ov{padding:12px;align-items:flex-start}.sp-box{max-height:calc(100dvh - 24px)}.sp-heading{padding:20px 16px 4px}.sp-heading h2{font-size:1.55rem}.sp-in{margin:14px 16px 0;padding:4px 10px}.sp-in input{font-size:16px}.sp-routes{margin:16px 16px 0;gap:6px}.sp-routes a{min-height:78px;padding:10px;gap:6px}.sp-routes strong{font-size:.85rem}.sp-routes small{font-size:.73rem}.sp-routes svg{width:14px;height:14px}.sp-chips{padding:12px 16px 0}.sp-note,.sp-status,.sp-fix,.sp-ref,.sp-und{padding-inline:16px}.sp-list{padding-inline:8px}.sp-foot{padding:10px 16px}.sp-keys{display:none}.sp-li a{gap:8px}.sp-b{max-width:85px;font-size:.65rem}}',
    '@media(prefers-reduced-motion:reduce){.sp-fab,.sp-routes a{transition:none}.sp-mic{animation:none!important}}'
  ].join('\n');

  /* ---------- instant navigation: Speculation Rules (Chromium; other browsers ignore it). Prefetch on hover, prerender on press.
     Same-site pages only; never carts, checkout, forms or anything with a query. ---------- */
  /* Added only after the visitor first touches, points or types, so it never competes with the first paint, and phones
     (no hover) only speculate on press, so nothing downloads on a scroll. */
  function addRules() {
    ['pointerover', 'touchstart', 'keydown'].forEach(function (t) { document.removeEventListener(t, addRules, true); });
    try {
    if (HTMLScriptElement.supports && HTMLScriptElement.supports('speculationrules') && !document.querySelector('script[type=speculationrules]')) {
      var hover = window.matchMedia && matchMedia('(hover:hover) and (pointer:fine)').matches;
      var not = [{ href_matches: '/*\\?*' }, { href_matches: '/*#*' }, { href_matches: '/.netlify/*' }, { href_matches: '/api/*' }, { href_matches: '/*checkout*' }, { href_matches: '/*cart*' }, { href_matches: '/dashboard*' }, { selector_matches: '[rel~=nofollow],[download],[target=_blank],[data-no-prefetch]' }];
      var where = { and: [{ href_matches: '/*' }].concat(not.map(function (n) { return { not: n }; })) };
      var sr = document.createElement('script'); sr.type = 'speculationrules';
      sr.textContent = JSON.stringify({ prefetch: [{ source: 'document', where: where, eagerness: hover ? 'moderate' : 'conservative' }], prerender: [{ source: 'document', where: where, eagerness: 'conservative' }] });
      document.head.appendChild(sr);
    }
    } catch (e) {}
  }
  ['pointerover', 'touchstart', 'keydown'].forEach(function (t) { document.addEventListener(t, addRules, { capture: true, passive: true }); });

  /* ---------- UI ---------- */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  function voice(btn) {
    if (!SR) return;
    var rec = new SR(); rec.lang = 'en-US'; rec.interimResults = true; rec.maxAlternatives = 1;
    btn.setAttribute('aria-pressed', 'true');
    rec.onresult = function (e) { var t = ''; for (var i = 0; i < e.results.length; i++) t += e.results[i][0].transcript; input.value = t; render(t); };
    rec.onend = rec.onerror = function () { btn.setAttribute('aria-pressed', 'false'); input.focus(); if (input.value) track('search_voice', { query_length: Math.min(input.value.length, 200) }); };
    try { rec.start(); } catch (e) { btn.setAttribute('aria-pressed', 'false'); }
  }
  function loadWX() {
    if (window.ShoreWX && window.ShoreWX.get) return Promise.resolve(window.ShoreWX);
    return new Promise(function (res, rej) { var sc = document.createElement('script'); sc.src = '/beachwx.js'; sc.async = true; sc.onload = function () { window.ShoreWX ? res(window.ShoreWX) : rej(); }; sc.onerror = rej; document.head.appendChild(sc); });
  }
  var ansSeq = 0, ansT;
  function answer(q) {
    var box = ov.querySelector('.sp-answ'), und = ov.querySelector('.sp-und');
    var u = window.ShoreFront && ShoreFront.understand ? ShoreFront.understand(q) : { labels: [], parsed: { intents: {} } };
    if (norm(q) && u.labels.length) { und.innerHTML = 'Looking for ' + u.labels.map(function (l) { return '<b>' + esc(l) + '</b>'; }).join(''); und.classList.add('on'); }
    else { und.innerHTML = ''; und.classList.remove('on'); }
    var I = u.parsed.intents || {}, seq = ++ansSeq;
    box.innerHTML = '';
    var businessIntent = /\b(business|website|web design|logo|branding|marketing|advertis(?:e|ing)|project|care plan)\b/.test(norm(q));
    if (I.plan && !businessIntent) box.innerHTML = '<div class="sp-ans"><strong>Build a day plan.</strong> The planner turns your town, budget and pace into a timed day from ShoreList listings. <a href="/planner' + (u.parsed.town ? '?area=' + encodeURIComponent(u.parsed.town.split(' ')[0]) : '') + '">Open the planner</a></div>';
    if (!I.conditions) return;
    box.innerHTML = '<div class="sp-ans">Checking live conditions at Wrightsville, Carolina and Kure Beach&hellip;</div>';
    loadWX().then(function (W) { return Promise.all([0, 1, 2].map(function (i) { return W.get(i).catch(function () { return null; }); })); }).then(function (all) {
      if (seq !== ansSeq) return;
      var ok = all.filter(function (d) { return d && d.flag; });
      if (!ok.length) throw 0;
      var lv = { green: 0, yellow: 1, red: 2 };
      ok.sort(function (a, b) { return (lv[a.flag.level] - lv[b.flag.level]) || ((a.gust || a.wind || 0) - (b.gust || b.wind || 0)); });
      var best = ok[0], t = new Date(best.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' });
      box.innerHTML = '<div class="sp-ans"><strong>' + esc(best.beach.name) + ' looks best right now.</strong> ' + esc(best.flag.why.slice(0, 2).join(', ')) + '.<ol>' +
        ok.map(function (d) { return '<li>' + esc(d.beach.name) + ': ' + esc(d.flag.label.toLowerCase()) + (d.waveFt != null ? ', surf ' + d.waveFt.toFixed(1) + ' ft' : '') + ', wind ' + Math.round(d.wind || 0) + ' mph' + (d.waterF != null ? ', water ' + Math.round(d.waterF) + '\u00b0F' : '') + '</li>'; }).join('') +
        '</ol><small>Estimated from NOAA and Open-Meteo data at ' + esc(t) + '. Not an official lifeguard flag: always follow the flags on the beach. <a href="/wilmington-weather">Full beach report</a></small></div>';
    }).catch(function () { if (seq === ansSeq) box.innerHTML = '<div class="sp-ans">Live conditions are not loading right now. <a href="/wilmington-weather">Open the beach report</a></div>'; });
  }
  var ov, input, list, fab, active = -1, results = [], lastFocus = null, EXACT = false, priorOverflow = '', blockedNodes = [], openSeq = 0;
  var ROUTES = [
    ['/things-to-do', 'Things to do', 'Tours and experiences'],
    ['/shore-picks', 'Eat & drink', 'Restaurants and coffee'],
    ['/events/this-weekend', 'This weekend', 'Dates and events'],
    ['/guide/businesses', 'Local businesses', 'Find a local listing'],
    ['/shop', 'Shop the coast', 'Apparel, gifts and home'],
    ['/business', 'For your business', 'Websites, branding and ads']
  ];
  var BUDGET = /\s*(?:(?:under|undr|udner|below|less? th[ae]n|max|up to|cheaper than)\s*\$?\s*\d{1,4}|\$\s*\d{1,4}\s*(?:or less|and under|max)\b|\d{1,4}\s*(?:dollars?|bucks)\s*(?:or less|and under|max)\b)/i;

  function build() {
    if (ov) return;
    var st = document.createElement('style'); st.setAttribute('data-shore-plus', ''); st.textContent = css; document.head.appendChild(st);

    fab = document.createElement('button');
    fab.className = 'sp-fab'; fab.type = 'button'; fab.setAttribute('aria-label', 'Search ShoreList');
    fab.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><span>Search</span><kbd>Ctrl K</kbd>';
    fab.addEventListener('click', function () { open('button'); });
    document.body.appendChild(fab);

    ov = document.createElement('div');
    ov.className = 'sp-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Search ShoreList');
    ov.innerHTML = '<div class="sp-box"><div class="sp-heading"><div><p>Wilmington and the beaches</p><h2>Find your next stop.</h2></div><button type="button" class="sp-esc" aria-label="Close search">Close</button></div><div class="sp-in"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>' +
      '<input type="text" id="sp-input" role="combobox" aria-expanded="false" aria-controls="sp-list" aria-autocomplete="list" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="200" placeholder="Search places, events, services..." aria-label="Search ShoreList places, tours, events, shop and business services" />' +
      (SR ? '<button type="button" class="sp-mic" aria-label="Search by voice" aria-pressed="false"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button>' : '') + '</div>' +
      '<div class="sp-routes" role="group" aria-label="Choose what you need">' + ROUTES.map(function (route) { return '<a href="' + route[0] + '"><span><strong>' + route[1] + '</strong><small>' + route[2] + '</small></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 12h15m-6-6 6 6-6 6"/></svg></a>'; }).join('') + '</div>' +
      '<div class="sp-chips" role="group" aria-label="Common questions"></div>' +
      '<p class="sp-note">Search ShoreList pages and listings. Check current details on each page.</p><p class="sp-status" role="status" aria-live="polite"></p><p class="sp-fix" aria-live="polite"></p><div class="sp-und"></div><div class="sp-answ" role="status" aria-live="polite"></div><div class="sp-ref" role="group" aria-label="Narrow these results"></div>' +
      '<ul class="sp-list" id="sp-list" role="listbox" aria-label="Results" hidden></ul><div class="sp-none"></div>' +
      '<div class="sp-foot"><div class="sp-quicklinks"><a href="/where-to-stay">Where to stay</a><a href="/wilmington-weather">Weather</a><a href="/wilmington-nc-parking">Parking</a><button type="button" class="sp-install" data-install hidden>Install ShoreList</button></div><span class="sp-wx"></span><span class="sp-keys">Arrow keys to browse. Enter to open.</span></div></div>';
    document.body.appendChild(ov);
    input = ov.querySelector('#sp-input'); list = ov.querySelector('#sp-list');
    var mic = ov.querySelector('.sp-mic'); if (mic) mic.addEventListener('click', function () { voice(mic); });
    var chips = ov.querySelector('.sp-chips');
    var chipList = (window.ShoreFront && ShoreFront.chips) || [['Tonight', 'tonight'], ['This weekend', 'this weekend'], ['Rainy day', 'rainy day'], ['With kids', 'with kids'], ['Free', 'free'], ['Where to eat', 'where to eat'], ['Beach report', 'beach report']];
    chips.innerHTML = chipList.map(function (c) { return '<button type="button" data-q="' + esc(c[1]) + '">' + esc(c[0]) + '</button>'; }).join('');
    chips.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button'); if (!b) return;
      input.value = b.getAttribute('data-q') || '';
      if (window.ShoreFront) ShoreFront.remember({ q: input.value });
      EXACT = false; render(input.value); input.focus();
    });
    ov.querySelector('.sp-fix').addEventListener('click', function (e) {
      if (!(e.target.closest && e.target.closest('button'))) return;
      EXACT = true; render(input.value); input.focus();
    });
    ov.querySelector('.sp-none').addEventListener('click', function (e) {
      if (!(e.target.closest && e.target.closest('[data-drop]'))) return;
      input.value = input.value.replace(BUDGET, ' ').replace(/\s+/g, ' ').trim(); render(input.value); input.focus();
    });
    ov.addEventListener('keydown', trap);
    ov.addEventListener('mousedown', function (e) { if (e.target === ov) close(); });
    ov.querySelector('.sp-esc').addEventListener('click', close);
    ov.querySelector('[data-install]').addEventListener('click', promptInstall);
    ov.querySelector('.sp-status').addEventListener('click', function (e) {
      if (!(e.target.closest && e.target.closest('[data-search-retry]'))) return;
      var generation = openSeq, retry = load(); render(input.value); input.focus();
      retry.then(function () {
        if (generation !== openSeq || !ov.classList.contains('sp-open')) return;
        render(input.value); input.focus();
      });
    });
    input.addEventListener('input', function () { if (window.ShoreFront) ShoreFront.remember({ q: input.value }); EXACT = false; render(input.value); });
    input.addEventListener('keydown', onKey);
    list.addEventListener('mousemove', function (e) { var a = e.target.closest && e.target.closest('a[data-i]'); if (a) setActive(+a.getAttribute('data-i')); });
    list.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[data-i]'); if (a) picked(+a.getAttribute('data-i')); });
    ov.querySelector('.sp-ref').addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button'); if (!b) return;
      input.value = (input.value.replace(/\s+$/, '') + ' ' + b.getAttribute('data-add')).trim();
      if (window.ShoreFront) ShoreFront.remember({ q: input.value });
      track('search_refine', { refine: b.getAttribute('data-add') });
      EXACT = false; render(input.value); input.focus();
    });
  }

  function load() {
    if (INDEX) return Promise.resolve();
    if (loading) return loading;
    loadState = 'loading';
    var controller = typeof AbortController === 'function' ? new AbortController() : null, timeout;
    loading = new Promise(function (resolve, reject) {
      timeout = setTimeout(function () { if (controller) controller.abort(); reject(new Error('Search timed out')); }, 8000);
      var options = { credentials: 'same-origin' }; if (controller) options.signal = controller.signal;
      fetch('/search-index.json', options).then(function (r) { if (!r.ok) throw new Error('Search unavailable'); return r.json(); }).then(resolve, reject);
    }).then(function (j) {
      if (!j || !Array.isArray(j.items)) throw new Error('Invalid search index');
      j.items = j.items.filter(function (item) {
        if (!item || typeof item.title !== 'string' || typeof item.url !== 'string') return false;
        try { var url = new URL(item.url, location.href); return (url.protocol === 'https:' || (url.protocol === 'http:' && url.origin === location.origin)) && /^(page|cat|tour|event|shop)$/.test(item.t); } catch (e) { return false; }
      });
      INDEX = j; loadState = 'ready';
    }).catch(function () { INDEX = null; loadState = 'error'; }).then(function () { clearTimeout(timeout); loading = null; });
    return loading;
  }

  function badge(it) {
    if (it.t === 'tour') return '<span class="sp-b sp-book">Book' + (it.price ? ' · ' + esc(it.price) : '') + '</span>';
    if (it.t === 'cat') return it.live ? '<span class="sp-b sp-book">' + it.live + ' live</span>' : '<span class="sp-b">Join waitlist</span>';
    if (it.t === 'event') return '<span class="sp-b">' + esc(window.ShoreFront ? ShoreFront.cta(it) : 'View') + '</span>';
    if (it.t === 'shop') return '<span class="sp-b">View</span>';
    return '';
  }

  /* A pick teaches the ranking which kinds of listing this visitor likes (stored on this device only). */
  function picked(i) {
    var it = results[i]; if (!it) return;
    track('search_select', { query_length: Math.min(input.value.length, 200), item_type: it.t, destination: String(it.url || '').split(/[?#]/)[0].slice(0, 120) });
    if (window.ShoreFront && ShoreFront.learn) ShoreFront.learn(it);
  }
  /* Follow-up taps: narrow what is on screen without retyping. Only offers what the query does not already say. */
  function hay(it) { return norm([it.title, it.sub, it.kw, it.cat, it.area, it.town, it.url, (it.tags || []).join(' ')].join(' ')); }
  var REFINE = [
    ['Under $50', 'under $50', /\b(cheap|cheaper|cheapest|free|under|below|max|budget)\b|\$/, function (it) { return it.t === 'tour' || it.t === 'event' || it.t === 'shop'; }],   /* the engine filters by price; only listings with a listed price count */
    ['For kids', 'with kids', /\b(kids?|family|children)\b/, function (it) { return /\b(kids?|children|family|families|all ages|aquarium|museums?|science|nature|wildlife)\b/.test(hay(it)); }],
    ['Downtown', 'downtown', /downtown|riverwalk|wrightsville|carolina beach|kure/, function (it) { return /downtown|riverwalk|historic district/.test(hay(it)); }],
    ['This weekend', 'this weekend', /weekend|tonight|today|tomorrow/, function (it) { return it.t === 'event'; }]];
  var refT;
  function refine(q) {
    clearTimeout(refT);
    var box = ov.querySelector('.sp-ref');
    if (!norm(q) || !results.length) { box.innerHTML = ''; box.classList.remove('on'); return; }
    refT = setTimeout(function () { refineNow(q); }, 120);
  }
  function refineNow(q) {
    if (input.value !== q) return;
    var box = ov.querySelector('.sp-ref'), n = norm(q);
    if (!n || !results.length) { box.innerHTML = ''; box.classList.remove('on'); return; }
    var opts = REFINE.filter(function (r) { return !r[2].test(n + ' ' + q.toLowerCase()); });
    /* A tap is offered only when it truly narrows and keeps its word: fewer matches, all already matching, and every one fits the label. */
    var F = window.ShoreFront, o = { fix: !EXACT }, base = F ? F.search(INDEX.items, q, 999, o) : [], had = {};
    if (F && F.lastFallback && F.lastFallback()) { box.innerHTML = ''; box.classList.remove('on'); return; }   /* no taps on general starting points */
    base.forEach(function (it) { had[it.url] = 1; });
    opts = opts.filter(function (r) {
      var next = F ? F.search(INDEX.items, q + ' ' + r[1], 999, o) : [];
      if (!next.length || next.length >= base.length) return false;
      for (var k = 0; k < next.length; k++) { if (!had[next[k].url] || !r[3](next[k])) return false; }
      return true;
    });
    box.innerHTML = opts.length ? '<span>Narrow</span>' + opts.map(function (r) { return '<button type="button" data-add="' + esc(r[1]) + '">' + esc(r[0]) + '</button>'; }).join('') : '';
    box.classList.toggle('on', !!opts.length);
  }
  /* Chrome's built-in on-device model (Gemini Nano, desktop Chrome only). Used only when the visitor already has it, so nothing
     downloads. It turns a long sentence into the same filters the rules use; results still come only from ShoreList listings. */
  var AI = { state: 'unknown', ready: null, session: null, making: null, seq: 0, t: 0, moved: false };
  var LANGS = { expectedInputs: [{ type: 'text', languages: ['en'] }], expectedOutputs: [{ type: 'text', languages: ['en'] }] };
  function aiReady() {
    if (AI.ready) return AI.ready;
    if (!('LanguageModel' in window) || !window.LanguageModel.availability) { AI.state = 'none'; return (AI.ready = Promise.resolve(false)); }
    AI.state = 'checking';
    AI.ready = window.LanguageModel.availability(LANGS)
      .then(function (a) { AI.state = a === 'available' ? 'available' : 'none'; return AI.state === 'available'; })
      .catch(function () { AI.state = 'none'; return false; });
    return AI.ready;
  }
  function aiSession() {
    if (AI.session) return Promise.resolve(AI.session);
    if (!AI.making) AI.making = window.LanguageModel.create({ expectedInputs: LANGS.expectedInputs, expectedOutputs: LANGS.expectedOutputs, initialPrompts: [{ role: 'system', content: 'You turn a visitor request about Wilmington, North Carolina into search filters. Use only the allowed values. maxPrice is 0 when the visitor gives no budget.' }] })
      .then(function (s) { AI.session = s; return s; }, function (e) { AI.making = null; throw e; });
    return AI.making;
  }
  var AI_SCHEMA = { type: 'object', additionalProperties: false, required: ['activity', 'when', 'maxPrice', 'place', 'who'], properties: {
    activity: { type: 'array', maxItems: 3, items: { type: 'string', enum: ['kayak', 'paddleboard', 'surf', 'fishing', 'cruise', 'sailboat', 'wildlife', 'ghost', 'history', 'food', 'bar', 'bike', 'jet ski', 'photography', 'picnic', 'museum', 'music', 'events', 'shop', 'gift', 'beach'] } },
    when: { type: 'string', enum: ['', 'today', 'tonight', 'tomorrow', 'this weekend'] },
    maxPrice: { type: 'integer', minimum: 0, maximum: 2000 },
    place: { type: 'string', enum: ['', 'downtown', 'wrightsville beach', 'carolina beach', 'kure beach'] },
    who: { type: 'string', enum: ['', 'with kids', 'date night', 'rainy day'] } } };
  function aiQuery(q) {
    var seq = ++AI.seq;
    return aiReady().then(function (ok) {
      if (!ok || seq !== AI.seq) return null;
      return aiSession().then(function (s) { return s.clone ? s.clone() : s; }).then(function (s) {
        function done() { if (s !== AI.session && s.destroy) { try { s.destroy(); } catch (e) {} } }
        return s.prompt(q.slice(0, 200), { responseConstraint: AI_SCHEMA }).then(function (out) { done(); return out; }, function (e) { done(); throw e; });
      }).then(function (out) {
        if (seq !== AI.seq) return null;
        var f = JSON.parse(out), parts = (f.activity || []).slice(0, 3);
        if (f.who) parts.push(f.who); if (f.when) parts.push(f.when); if (f.place) parts.push(f.place);
        var typed = window.ShoreFront && ShoreFront.parse ? ShoreFront.parse(q).max : null;
        if (typed != null) parts.push('under $' + typed);   /* the budget is always the one the visitor typed, never the model's */
        return parts.length ? parts.join(' ') : null;
      });
    }).catch(function () { return null; });
  }
  function clip(q) { q = String(q).trim(); return q.length > 40 ? q.slice(0, 39).replace(/\s+\S*$/, '') + '\u2026' : q; }   /* a long question is shortened at a word, with an ellipsis */
  function aiAssist(q) {
    clearTimeout(AI.t);
    var fbk = function () { return window.ShoreFront && ShoreFront.lastFallback && ShoreFront.lastFallback(); };   /* labeled starting points are not an answer, so they count as none */
    var wasFb = fbk();
    if (AI.state === 'none' || norm(q).split(' ').length < 4 || (results.length >= 3 && !wasFb)) return;
    if (window.ShoreFront && ShoreFront.needs && ShoreFront.needs(q)) return;   /* a stated need (access, pets, diet) is never loosened by a rewrite */
    AI.t = setTimeout(function () {
      aiQuery(q).then(function (rq) {
        /* Only steps in when the rules found little, adds below what they found, and never while the visitor is moving through the list. */
        if (!rq || input.value !== q || AI.moved || (results.length >= 3 && !wasFb)) return;
        var found = search(rq);
        if (fbk() || !found.length) return;   /* the rewrite must find a real match, or the honest notice stays */
        var seen = {}, better = (wasFb ? [] : results).concat(found).filter(function (it) { if (seen[it.url]) return false; seen[it.url] = 1; return true; }).slice(0, 8);
        if (!better.length || !wasFb && better.length === results.length && better.every(function (it, i) { return it === results[i]; })) return;
        results = better; paint(q);
        /* the rules found no exact match, so that stays said: the model's reading is a suggestion, and the words it dropped are not answered */
        if (wasFb) { var fxe = ov.querySelector('.sp-fix'); fxe.innerHTML = 'No exact match for \u201c' + esc(clip(q)) + '\u201d. Closest ShoreList listings, as Chrome\u2019s on-device AI read your words.'; fxe.classList.add('on'); }
        var und = ov.querySelector('.sp-und');
        clearTimeout(ansT);
        ov.querySelector('.sp-note').textContent = 'Chrome\u2019s built-in AI read your words on this device. Every result is a ShoreList listing; prices and times come from each page.';
        und.innerHTML = 'Chrome\u2019s on-device AI read this as <b>' + esc(rq) + '</b>';
        und.classList.add('on');
        track('search_ai', { ai_used: 1 });
      });
    }, 650);
  }
  function render(q) {
    q = String(q || '').slice(0, 200);
    results = search(q); AI.moved = false;
    ov.classList.toggle('sp-q', !!norm(q));
    ov.classList.toggle('sp-load-error', loadState === 'error');
    var fx = ov.querySelector('.sp-fix'), lf = window.ShoreFront && ShoreFront.lastFix ? ShoreFront.lastFix() : '', fb = window.ShoreFront && ShoreFront.lastFallback ? ShoreFront.lastFallback() : false;
    if (fb && results.length) { fx.innerHTML = 'No exact match for \u201c' + esc(clip(q)) + '\u201d. Good places to start.'; fx.classList.add('on'); }
    else if (lf && results.length) { fx.innerHTML = 'Showing results for <b>' + esc(lf) + '</b>. <button type="button">Search for \u201c' + esc(clip(q)) + '\u201d instead</button>'; fx.classList.add('on'); }
    else { fx.innerHTML = ''; fx.classList.remove('on'); }
    ov.querySelector('.sp-note').textContent = 'Search ShoreList pages and listings. Check current details on each page.';
    aiAssist(q);
    clearTimeout(ansT); ansT = setTimeout(function () { try { answer(q); } catch (e) {} }, 280);
    paint(q);
  }
  function paint(q) {
    var html = '', lastType = '', labels = { tour: 'Bookable tours', cat: 'Experiences', page: 'Pages and guides', event: 'Events', shop: 'Shop' };
    var none = ov.querySelector('.sp-none');
    var status = ov.querySelector('.sp-status');
    ov.querySelector('[data-install]').hidden = !deferredInstall || !!norm(q);
    if (loadState === 'loading' || loadState === 'error' || !norm(q)) {
      list.innerHTML = ''; list.hidden = true; none.innerHTML = ''; none.classList.remove('on');
      clearTimeout(refT); var refinements = ov.querySelector('.sp-ref'); refinements.innerHTML = ''; refinements.classList.remove('on');
      input.removeAttribute('aria-activedescendant'); input.setAttribute('aria-expanded', 'false'); active = -1;
      status.innerHTML = loadState === 'error' ? 'Search could not load. You can still use the links above. <button type="button" data-search-retry="1">Try again</button>' : loadState === 'loading' ? 'Loading search. The quick links are ready to use.' : 'Choose a section, or search for something specific.';
      return;
    }
    status.textContent = results.length ? results.length + (results.length === 1 ? ' result shown.' : ' results shown.') : 'No matching results.';
    if (!results.length) {
      list.innerHTML = ''; list.hidden = true;
      var hasBudget = window.ShoreFront && ShoreFront.parse && ShoreFront.parse(q).max != null;
      none.innerHTML = hasBudget && search(q.replace(BUDGET, ' ')).length
        ? '<p class="sp-empty">Nothing matches \u201c' + esc(q) + '\u201d at that price.<br/><button type="button" class="sp-drop" data-drop="1">Show every price</button></p>'
        : window.ShoreFront && ShoreFront.needs && ShoreFront.needs(q) ? '<p class="sp-empty">No listing mentions that yet.<br/>Ask the operator before you book, or <a href="/category">browse all experiences</a>.</p>'
        : '<p class="sp-empty">Nothing matches \u201c' + esc(q) + '\u201d yet.<br/>Try another name or category, <a href="/guide/businesses">browse local businesses</a>, or <a href="/guide">explore the guides</a>.</p>';
      none.classList.add('on');
      input.removeAttribute('aria-activedescendant'); input.setAttribute('aria-expanded', 'false'); active = -1; refine(q); return;
    }
    none.innerHTML = ''; none.classList.remove('on');
    results.forEach(function (it, i) {
      var group = /^\/(business(?:-brief(?:\.html)?)?|advertise|wilmington-nc-(web|logo)-design)(?:[\/#?]|$)/.test(it.url) ? 'For your business' : labels[it.t];
      if (group !== lastType) { html += '<li class="sp-h" role="presentation">' + group + '</li>'; lastType = group; }
      var guidePrice = (it.t === 'cat' || it.t === 'page') && window.ShoreFront && ShoreFront.parse && ShoreFront.parse(q).max != null;
      html += '<li class="sp-li" role="presentation"><a id="sp-o' + i + '" role="option" tabindex="-1" data-i="' + i + '" href="' + esc(it.url) + '" aria-selected="false"><span><div class="sp-t">' + esc(it.title) + '</div><div class="sp-s">' + esc(it.sub) + (guidePrice ? ' Browse guide. Matching prices are not confirmed.' : '') + '</div></span>' + badge(it) + '</a></li>';
    });
    list.innerHTML = html; list.hidden = false; input.setAttribute('aria-expanded', 'true'); refine(q);
    setActive(0);
  }

  function setActive(i) {
    var opts = list.querySelectorAll('a[data-i]');
    if (!opts.length) { active = -1; return; }
    active = Math.max(0, Math.min(i, opts.length - 1));
    opts.forEach(function (a, k) { a.setAttribute('aria-selected', k === active ? 'true' : 'false'); });
    var cur = opts[active]; input.setAttribute('aria-activedescendant', cur.id);
    if (cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest' });
  }

  function onKey(e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); AI.moved = true; setActive(active + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); AI.moved = true; setActive(active - 1); }
    else if (e.key === 'Enter') {
      var opts = list.querySelectorAll('a[data-i]');
      if (opts[active]) { e.preventDefault(); picked(active); window.location.href = opts[active].getAttribute('href'); }
    }
  }
  /* Tab moves through the dialog's own buttons and wraps, so focus never leaves it; Esc closes from anywhere inside. */
  function trap(e) {
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key !== 'Tab') return;
    var f = Array.prototype.filter.call(ov.querySelectorAll('input, button, .sp-none a, .sp-answ a, .sp-routes a, .sp-quicklinks a'), function (el) { return el.offsetParent !== null && !el.disabled; });
    if (!f.length) return;
    var i = f.indexOf(document.activeElement), n = i < 0 ? (e.shiftKey ? f.length - 1 : 0) : (e.shiftKey ? i - 1 : i + 1);
    e.preventDefault();
    f[(n + f.length) % f.length].focus();
  }

  function open(src, initialQuery) {
    build();
    var generation = ++openSeq;
    if (!ov.classList.contains('sp-open')) {
      lastFocus = document.activeElement;
      priorOverflow = document.documentElement.style.overflow;
      blockedNodes = Array.prototype.filter.call(document.body.children, function (node) { return node !== ov && 'inert' in node; }).map(function (node) { var prior = node.inert; node.inert = true; return { node: node, prior: prior }; });
    }
    ov.classList.add('sp-open');
    document.documentElement.style.overflow = 'hidden';
    input.value = typeof initialQuery === 'string' ? initialQuery.trim().slice(0, 200) : ''; EXACT = false;
    var ready = load(); render(input.value); input.focus();
    ready.then(function () {
      if (generation !== openSeq || !ov.classList.contains('sp-open')) return;
      render(input.value);
      var prime = function () { if (INDEX && window.ShoreFront && ShoreFront.prime) ShoreFront.prime(INDEX.items); };
      if (window.requestIdleCallback) requestIdleCallback(prime, { timeout: 1200 }); else setTimeout(prime, 300);
    });
    var wx = ov.querySelector('.sp-wx');
    if (wx && window.ShoreWX && window.ShoreWX.get) {
      window.ShoreWX.get(0).then(function (x) {
        if (generation !== openSeq || !ov.classList.contains('sp-open')) return;
        if (!x || x.temp == null) return;
        var flag = x.flag && x.flag.label ? x.flag.label + ', ' : '';
        wx.textContent = flag + Math.round(x.temp) + 'F at Wrightsville Beach';
        if (window.ShoreFront && ShoreFront.setContext && x.code != null) { var wet = /^(5[1-9]|6[0-7]|8[0-2]|9[5-9])$/.test(String(x.code)); ShoreFront.setContext({ rain: wet }); if (wet && norm(input.value) && !AI.moved) render(input.value); }
      }).catch(function () {});
    }
    setTimeout(function () { if (generation === openSeq && ov.classList.contains('sp-open')) input.focus(); }, 0);
    track('search_open', { method: src || 'key' });
  }
  function close() {
    if (!ov) return;
    openSeq += 1;
    ov.classList.remove('sp-open');
    document.documentElement.style.overflow = priorOverflow;
    blockedNodes.forEach(function (saved) { if (saved.node.isConnected) saved.node.inert = saved.prior; }); blockedNodes = [];
    clearTimeout(AI.t); clearTimeout(ansT); clearTimeout(refT); AI.seq += 1; ansSeq += 1;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  document.addEventListener('keydown', function (e) {
    var tag = (e.target && e.target.tagName) || '', typing = /INPUT|TEXTAREA|SELECT/.test(tag) || (e.target && e.target.isContentEditable);
    if (e.key === 'Escape' && ov && ov.classList.contains('sp-open')) { e.preventDefault(); close(); return; }
    if ((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey)) { e.preventDefault(); ov && ov.classList.contains('sp-open') ? close() : open('shortcut'); }
    else if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); open('slash'); }
  });

  /* ---------- install as app + offline shell ---------- */
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredInstall = e; if (ov && ov.classList.contains('sp-open')) paint(input.value); });
  window.addEventListener('appinstalled', function () { deferredInstall = null; if (ov) ov.querySelector('[data-install]').hidden = true; track('pwa_installed'); });
  function promptInstall() {
    if (!deferredInstall) return;
    deferredInstall.prompt();
    deferredInstall.userChoice.then(function (c) { track('pwa_install_choice', { outcome: c && c.outcome }); deferredInstall = null; close(); });
  }
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('/sw.js').catch(function () {}); });
  }

  /* Pages can open a blank palette or pass an explicit search, e.g. ShorePlus.open('hero', query).
     The query is bounded and stays in the search input, never a URL or analytics parameter. */
  window.ShorePlus = { open: open, close: close, search: search };

  /* living coast layer (gulls, surf, fin): loaded after the page is interactive */
  function ambient() {
    var go = function () { var s = document.createElement('script'); s.src = '/ambient.js'; s.defer = true; document.head.appendChild(s); };
    if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 2500 }); else setTimeout(go, 1200);
  }

  /* sitewide signup: one slim email form above the footer on pages that have no email field */
  // The homepage ships this band in its HTML (it works without JS); other pages get it built below.
  function wireLead(s) {
    var f = s.querySelector('form'), i = s.querySelector('input'), m = s.querySelector('.msg'), busy = false;
    f.addEventListener('submit', function (e) {
      e.preventDefault(); if (busy) return;
      var v = (i.value || '').trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { m.textContent = 'Please enter a valid email address.'; i.focus(); return; }
      busy = true; m.textContent = 'Adding you to the list.';
      track('form_submit_attempt', { form_id: 'slLead', page_path: location.pathname });
      fetch('https://formspree.io/f/xeevzzqd', { method: 'POST', headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify({ email: v, list: 'Locals list', source: location.pathname, _subject: 'ShoreList locals list signup' }) })
        .then(function (r) { if (!r.ok) throw new Error('bad'); m.textContent = 'You’re on the list. Talk soon.'; f.reset(); track('generate_lead', { form_id: 'slLead', page_path: location.pathname }); })
        .catch(function () { m.textContent = 'That didn’t go through. Please try again in a moment.'; })
        .then(function () { busy = false; });
    });
  }
  function leadBar() {
    if (/^\/(legal|dashboard|success|lookbook-kit|offline|404|join|waitlist)/.test(location.pathname)) return;
    var slot = document.getElementById('locals-list');
    if (slot && slot.querySelector('form')) {
      wireLead(slot);
      // Content above loads late and pushes the band down, so land on it again once the page settles.
      if (location.hash === '#locals-list') {
        var land = function () { setTimeout(function () { slot.scrollIntoView(); }, 300); };
        // This script itself may load after the load event, so run at once when the page is already complete.
        if (document.readyState === 'complete') land(); else window.addEventListener('load', land);
      }
      return;
    }
    if (document.querySelector('input[type=email]')) return;
    var foot = document.querySelector('body > footer') || document.querySelector('footer');
    if (!foot) return;
    var st = document.createElement('style');
    st.textContent = '.sl-lead{position:relative;isolation:isolate;scroll-margin-top:96px;overflow:hidden;background:var(--sl-sand,#D9C7A3);color:#0E1F33;min-height:clamp(440px,38vw,580px);padding:64px 24px;text-align:center;font-family:"DM Sans",system-ui,sans-serif}' +
      '.sl-lead picture,.sl-lead .bg{position:absolute;inset:0;width:100%;height:100%;z-index:-2}.sl-lead .bg{object-fit:cover;object-position:50% 100%}' +
      '.sl-lead::before{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;background:rgba(244,241,234,.86)}' +
      '.sl-lead h2{font-family:"Libre Caslon Display",Georgia,serif;font-weight:400;font-size:clamp(28px,3.5vw,44px);line-height:1.12;letter-spacing:-.01em;text-wrap:balance;margin:0 0 12px;color:#0E1F33}' +
      '.sl-lead p{margin:0 auto 24px;max-width:44ch;color:#0E1F33;line-height:1.55;text-wrap:pretty}.sl-lead button:focus-visible,.sl-lead input:focus-visible{outline:2px solid #0E1F33;outline-offset:3px}' +
      '.sl-lead form{display:flex;flex-wrap:wrap;gap:12px;justify-content:center;max-width:520px;margin:0 auto}' +
      '.sl-lead input{flex:1;min-width:220px;min-height:48px;padding:12px 16px;border-radius:2px;border:1px solid rgba(14,31,51,.55);background:rgba(244,241,234,.92);color:#0E1F33;font:inherit}' +
      '.sl-lead input::placeholder{color:#3C5263}.sl-lead input:focus{outline:2px solid #0E1F33;outline-offset:2px}' +
      '.sl-lead button{border:1px solid #0E1F33;border-radius:2px;background:#0E1F33;color:#F4F1EA;font:500 15px "DM Sans",system-ui,sans-serif;letter-spacing:.02em;min-height:48px;padding:12px 24px;cursor:pointer;transition:background .2s,color .2s,border-color .2s}.sl-lead button:hover{background:var(--sl-aqua,#85CED1);border-color:var(--sl-aqua,#85CED1);color:#0E1F33}' +
      '.sl-lead .msg{flex-basis:100%;min-height:1.4em;margin:8px 0 0;color:#0E1F33;font-weight:500;font-size:13px}' +
      '.sl-lead .cr{position:absolute;right:12px;bottom:12px;margin:0;padding:4px 8px;border-radius:2px;background:rgba(14,31,51,.72);font:400 .75rem var(--sl-font-mono,"DM Mono",ui-monospace,"SFMono-Regular",Menlo,monospace);letter-spacing:.04em;color:#F4F1EA}' +
      '@media(min-width:769px){.sl-lead{padding:96px 24px}}@media(max-width:520px){.sl-lead form{flex-direction:column;align-items:stretch}.sl-lead input{min-width:0}.sl-lead button{width:100%}}' +
      '.sl-lead .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}';
    document.head.appendChild(st);
    var s = document.createElement('section'); s.className = 'sl-lead'; s.id = 'locals-list'; s.setAttribute('aria-label', 'Email signup');
    var pic = '<picture><source media="(max-width:640px)" type="image/avif" srcset="/img/coast/sunset-gulls-tall-480.avif 480w, /img/coast/sunset-gulls-tall-768.avif 768w, /img/coast/sunset-gulls-tall-1080.avif 1080w" sizes="100vw"><source media="(max-width:640px)" type="image/webp" srcset="/img/coast/sunset-gulls-tall-480.webp 480w, /img/coast/sunset-gulls-tall-768.webp 768w, /img/coast/sunset-gulls-tall-1080.webp 1080w" sizes="100vw"><source type="image/avif" srcset="/img/coast/sunset-gulls-wide-768.avif 768w, /img/coast/sunset-gulls-wide-1200.avif 1200w, /img/coast/sunset-gulls-wide-1512.avif 1512w" sizes="100vw"><img class="bg" src="/img/coast/sunset-gulls-wide-1200.webp" srcset="/img/coast/sunset-gulls-wide-768.webp 768w, /img/coast/sunset-gulls-wide-1200.webp 1200w, /img/coast/sunset-gulls-wide-1512.webp 1512w" sizes="100vw" width="1512" height="640" alt="" loading="lazy" decoding="async"></picture>';
    s.innerHTML = pic + '<h2>Get the locals’ list</h2><p>One email when new tours, events and shop drops go live around Wilmington and the beaches. Unsubscribe any time.</p>' +
      '<form id="slLead" novalidate><label class="sr" for="slLeadEmail">Email address</label><input id="slLeadEmail" type="email" name="email" inputmode="email" autocomplete="email" placeholder="you@email.com" required/><button type="submit">Sign me up</button><p class="msg" role="status" aria-live="polite"></p></form><p class="cr">Photo: RJ Brideau, ShoreList</p>';
    var surf = document.querySelector('.sl-surf');
    foot.parentNode.insertBefore(s, surf || foot);
    wireLead(s);
    if (location.hash === '#locals-list') s.scrollIntoView();
  }

  /* Contrast fixer: brand coral text on dark panels and white text on coral fills fall below 4.5:1.
     This nudges only those cases (lighter coral on dark, deeper coral behind white) and lifts tiny labels to 12px. */
  function contrastFix(done) {
    function rgb(c) { var m = c && c.match(/[\d.]+/g); return m ? m.map(Number) : null; }
    function lum(m) { var f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); }
    function bgOf(e) { var x = e; while (x && x.nodeType === 1) { var cs = getComputedStyle(x), m = rgb(cs.backgroundColor); if (m && (m.length < 4 || m[3] > 0.5) && cs.backgroundColor !== 'rgba(0, 0, 0, 0)') return m; if (cs.backgroundImage !== 'none') return null; x = x.parentElement; } return [255, 255, 255]; }
    var els = document.body.querySelectorAll('*');
    var i = 0, count = Math.min(els.length, 4000);
    function slice() {
      var edits = [], until = performance.now() + 6;
      try {
        while (i < count && performance.now() < until) {
          var e = els[i++], tag = e.tagName;
          if (!e.isConnected || tag === 'SCRIPT' || tag === 'STYLE' || tag === 'SVG' || tag === 'PATH' || !e.firstChild) continue;
          var own = false; for (var c = e.firstChild; c; c = c.nextSibling) if (c.nodeType === 3 && c.textContent.trim().length > 2) { own = true; break; }
          if (!own) continue;
          var cs = getComputedStyle(e);
          if (cs.display === 'none' || cs.visibility === 'hidden') continue;
          var fs = parseFloat(cs.fontSize);
          if (fs < 11.5 && e.textContent.length < 60) edits.push([e, 'fontSize', '12px']);
          var col = rgb(cs.color), bg = bgOf(e); if (!col || !bg || col.length > 3 && col[3] < 0.5) continue;
          var L1 = lum(col), L2 = lum(bg), cr = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
          var big = fs >= 24 || (fs >= 18.66 && +cs.fontWeight >= 700);
          if (cr >= (big ? 3 : 4.5)) continue;
          var coralText = col[0] > 170 && col[1] < 120 && col[2] < 100 && L2 < 0.2;
          if (coralText) { edits.push([e, 'color', '#D9C7A3']); continue; }
          if (bg[0] > 170 && bg[1] < 130 && bg[2] < 110 && L1 > 0.6) {
            var host = e; while (host && host !== document.body) { var b2 = rgb(getComputedStyle(host).backgroundColor); if (b2 && b2[0] > 170 && b2[1] < 130 && getComputedStyle(host).backgroundColor !== 'rgba(0, 0, 0, 0)') { edits.push([host, 'backgroundColor', '#B5362F']); break; } host = host.parentElement; }
          }
        }
        edits.forEach(function (edit) { edit[0].style[edit[1]] = edit[2]; });
      } catch (e) { done(); return; }
      if (i < count) setTimeout(slice, 0);
      else done();
    }
    slice();
  }
  function scheduleFix() {
    var timer, running = false, pending = false;
    function run() {
      if (running) { pending = true; return; }
      running = true;
      contrastFix(function () {
        running = false;
        if (pending) { pending = false; setTimeout(run, 0); }
      });
    }
    setTimeout(run, 900);
    if ('MutationObserver' in window) new MutationObserver(function () {
      clearTimeout(timer);
      timer = setTimeout(run, 700);
    }).observe(document.body, { childList: true, subtree: true });
  }

  function init() { build(); leadBar(); ambient(); scheduleFix(); }
  // Search button, install prompt, newsletter strip and click tracking are not needed for first paint: build them when the browser is idle (at most 2.5 s after the page is ready).
  function later() { (window.requestIdleCallback || function (f) { return setTimeout(f, 800); })(init, { timeout: 2500 }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', later); else later();
})();
