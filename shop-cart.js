/* ShoreList shop bag. Pick color and size on shorelist.net, keep a bag across the visit,
   then pay at checkout.

   Three groups can sit in the bag:
   - ShoreList Direct (goods): physical goods bought on shorelist.net itself. Lines carry an item id, a variant id
     and a quantity. They check out through create-goods-checkout (Stripe) in this same page; the server re-prices
     every line from its own catalog, so the price shown here is only what the shopper last saw.
   Two other stores sit behind the shop:
   - ShoreList Shop (Shopify): lines with a variant, quantity and price. These check out together
     in ONE Shopify checkout built from the bag at the moment of the tap.
   - ShoreList Gear (Fourthwall): link-out lines. They are held here so nothing is forgotten, but
     each opens its own page and checks out there, separate from the Shopify lines.

   The bag uses localStorage for persistence and tab sync when available, and memory otherwise.
   The Shopify checkout link is rebuilt from the bag when the shopper taps Checkout, and opening
   the bag re-checks price and availability of each Shopify line against the store.

   If the product lookup fails (offline, function down) the dialog stays open and shows a
   plain link to the product page, so a tap always gives a visible result. */
(function () {
  'use strict';
  if (window.__slBag) return;
  window.__slBag = true;

  var STORE = 'https://shorelist.myshopify.com';
  var KEY = 'slBag';
  /* Old catalog ids that now live under a different Shopify handle. Looking the old id up
     returns 404 from the product function, so the bag and the picker use the current handle. */
  var ALIAS = {
    'wrightsville-can-cooler': 'wrightsville-beach-can-cooler',
    'wrightsville-ornament-2026': 'wrightsville-beach-christmas-ornament-2026'
  };
  function canonHandle(h) { h = String(h || '').toLowerCase(); return ALIAS[h] || h; }
  /* Gift note: kept beside the bag, sent with the Shopify cart permalink as the order note (Shopify shows it in the
     order's Notes) plus a gift attribute. Makers print their own packing slips, so the copy never promises it is printed. */
  var GIFT_KEY = 'slBagGift', GIFT_MAX = 200, gift = { on: false, note: '' };
  function loadGift() { try { var g = JSON.parse(localStorage.getItem(GIFT_KEY) || 'null'); if (g && typeof g === 'object') gift = { on: !!g.on, note: String(g.note || '').slice(0, GIFT_MAX) }; } catch (e) { /* memory only */ } }
  function saveGift() { try { localStorage.setItem(GIFT_KEY, JSON.stringify(gift)); } catch (e) { /* memory only */ } }
  /* Shopify cart permalinks may add to a cart the browser already holds from an earlier checkout visit.
     Setting this to true sends shoppers through /cart/clear first. It is off because it has not been
     tested against the live store from here. Test it, then switch it on. */
  var CLEAR_FIRST = false;
  var OUT_RE = /^https:\/\/shorelist-shop\.fourthwall\.com\//i;
  var bag = [];
  var storageAvailable = true;

  function clean(list) {
    if (!Array.isArray(list)) return [];
    return list.filter(function (l) {
      if (!l || !(l.qty > 0)) return false;
      if (l.goods === true) return /^[a-z0-9][a-z0-9-]{0,79}$/.test(l.item || '') && /^[a-z0-9][a-z0-9-]{0,79}$/.test(l.variantId || '') && Number.isInteger(l.cents) && l.cents > 0 && typeof l.name === 'string';
      if (l.out === true) return typeof l.id === 'string' && OUT_RE.test(l.url || '') && typeof l.name === 'string';
      return /^\d+$/.test(String(l.id));
    }).map(function (l) { if (l.out === true) l.qty = 1; else l.qty = Math.min(l.goods ? 10 : 20, Math.floor(l.qty)); return l; });
  }
  function load() {
    if (!storageAvailable) return;
    var raw;
    try { raw = localStorage.getItem(KEY); } catch (e) { storageAvailable = false; return; }
    try { bag = clean(JSON.parse(raw || '[]')); } catch (e) { bag = []; }
    /* A restored line the store already marked unavailable, or an old handle, should not
       reappear as "No longer available" on the next visit. */
    var cleaned = false;
    bag = bag.filter(function (l) { if (l && l.gone) { cleaned = true; return false; } return true; });
    bag.forEach(function (l) {
      if (!l.handle) return;
      var next = canonHandle(l.handle);
      if (next !== l.handle) { l.handle = next; cleaned = true; }
    });
    if (cleaned) save();
  }
  function save() {
    if (!storageAvailable) return;
    try { localStorage.setItem(KEY, JSON.stringify(bag)); } catch (e) { storageAvailable = false; }
  }
  /* Re-read the stored bag before changing it to include edits made in another tab. */
  function mutate(fn) { load(); var r = fn(); save(); paintBtn(); return r; }
  load();
  try {
    var pre = document.createElement('link');
    pre.rel = 'preconnect';
    pre.href = STORE;
    pre.crossOrigin = 'anonymous';
    document.head.appendChild(pre);
  } catch (e) { /* checkout still works without the early connection */ }

  function track(n, p) { try { if (typeof window.gtag === 'function') window.gtag('event', n, p || {}); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function money(n) { return '$' + (Math.round(n * 100) / 100).toFixed(2).replace(/\.00$/, ''); }
  function handleOf(href) { var m = /^https:\/\/shorelist\.myshopify\.com\/products\/([a-z0-9-]+)/i.exec(href || ''); return m ? m[1].toLowerCase() : ''; }
  function shopLines() { return bag.filter(function (l) { return !l.out && !l.goods; }); }
  function outLines() { return bag.filter(function (l) { return l.out; }); }
  function goodsLines() { return bag.filter(function (l) { return l.goods; }); }
  function goodsTotal() { return goodsLines().reduce(function (a, l) { return a + l.qty * l.cents; }, 0) / 100; }
  function buyable() { return shopLines().filter(function (l) { return !l.gone; }); }
  function count() { return buyable().reduce(function (a, l) { return a + l.qty; }, 0) + outLines().length + goodsLines().reduce(function (a, l) { return a + l.qty; }, 0); }
  /* Free US shipping on $75+ is a Shopify automatic discount (created 2026-12-01). Keep FREE_SHIP in step with it. */
  var FREE_SHIP = 75;
  function freeShipLine(t) {
    return t >= FREE_SHIP
      ? '<p class="slbag-free" role="status">Your order qualifies for free US standard shipping.</p>'
      : '<p class="slbag-free" role="status">Add ' + money(FREE_SHIP - t) + ' more for free US standard shipping.' + freeShipBar(t) + '</p>';
  }
  /* a quiet progress bar under the line; the words already say it, so the bar is hidden from screen readers */
  function freeShipBar(t) {
    var pc = Math.max(4, Math.min(100, Math.round(t / FREE_SHIP * 100)));
    return '<span class="slbag-bar" aria-hidden="true"><span style="width:' + pc + '%"></span></span>';
  }
  /* Gift sets (shop-sets.json). The third value is that set's Shopify automatic discount percent. build-product-pages.mjs checks this line matches shop-sets.json. */
  var SETS = [["Wrightsville Beach Day Kit",["wrightsville-beach-sailfish-printed-garment-dyed-tee","wrightsville-beach-sailfish-printed-canvas-tote"],10],["Kure Beach Sea Turtle Set",["kure-beach-sea-turtle-printed-garment-dyed-tee","kure-beach-sea-turtle-printed-canvas-tote"],10],["Airlie Oak Wilmington Set",["airlie-oak-wilmington-all-over-print-tote-bag","airlie-oak-wilmington-printed-garment-dyed-tee","airlie-oak-framed-art-print-wrightsville-beach-and-wilmington","airlie-oak-wilmington-throw-pillow"],10],["Carolina Beach Megalodon Set",["carolina-beach-megalodon-tooth-printed-crewneck-sweatshirt","carolina-beach-megalodon-tooth-illustration-printed-garment-dyed-tee","carolina-beach-megalodon-tooth-printed-canvas-tote"],10],["Carolina Coast Sea Oats Set",["wrightsville-beach-sea-oats-framed-art-print","sea-oats-carolina-coast-printed-garment-dyed-tee"],10],["Pelican Layers Set",["the-pelican-embroidered-crewneck-carolina-beach","the-pelican-corduroy-cap-carolina-beach","the-pelican-cuffed-beanie-carolina-beach"],15],["Kure Beach Blue Crab Gift Set",["the-blue-crab-dad-hat-kure-beach","the-blue-crab-canvas-tote-kure-beach","blue-crab-carolina-coast-insulated-stainless-water-bottle-20-oz"],12],["Carolina Beach Lifeguard Stand Weekender",["carolina-beach-lifeguard-stand-printed-garment-dyed-tee","the-lifeguard-stand-dad-hat-carolina-beach"],10],["Pelican Print and Tee",["carolina-beach-brown-pelican-framed-art-print","brown-pelican-carolina-coast-printed-garment-dyed-tee"],10],["Pelican Print and Beanie",["carolina-beach-brown-pelican-framed-art-print","the-pelican-cuffed-beanie-carolina-beach"],10],["Pelican Print and Crewneck",["carolina-beach-brown-pelican-framed-art-print","the-pelican-embroidered-crewneck-carolina-beach"],10],["Pelican Tee and Beanie",["brown-pelican-carolina-coast-printed-garment-dyed-tee","the-pelican-cuffed-beanie-carolina-beach"],10],["Pelican Tee and Crewneck",["brown-pelican-carolina-coast-printed-garment-dyed-tee","the-pelican-embroidered-crewneck-carolina-beach"],10],["Blue Crab Print and Tote",["kure-beach-blue-crab-framed-art-print","the-blue-crab-canvas-tote-kure-beach"],10],["Blue Crab Print and Dad Hat",["kure-beach-blue-crab-framed-art-print","the-blue-crab-dad-hat-kure-beach"],10],["Blue Crab Print and Crewneck",["kure-beach-blue-crab-framed-art-print","the-blue-crab-embroidered-crewneck-kure-beach"],10],["Blue Crab Tote and Dad Hat",["the-blue-crab-canvas-tote-kure-beach","the-blue-crab-dad-hat-kure-beach"],10],["Blue Crab Tote and Crewneck",["the-blue-crab-canvas-tote-kure-beach","the-blue-crab-embroidered-crewneck-kure-beach"],10],["Scallop Sweatshirt and Tote",["carolina-beach-scallop-shell-printed-crewneck-sweatshirt","kure-beach-scallop-shell-printed-canvas-tote-bag"],10],["Scallop Sweatshirt and Tee",["carolina-beach-scallop-shell-printed-crewneck-sweatshirt","wrightsville-beach-scallop-shell-printed-garment-dyed-tee"],10],["Scallop Tote and Tee",["kure-beach-scallop-shell-printed-canvas-tote-bag","wrightsville-beach-scallop-shell-printed-garment-dyed-tee"],10],["Blue Crab Print and Beanie",["kure-beach-blue-crab-framed-art-print","the-blue-crab-cuffed-beanie-kure-beach"],10],["Blue Crab Tote and Rope Cap",["the-blue-crab-canvas-tote-kure-beach","the-blue-crab-rope-cap-kure-beach"],10],["Blue Crab Print and Corduroy Cap",["kure-beach-blue-crab-framed-art-print","the-blue-crab-corduroy-cap-kure-beach"],10]];
  function setLines() {
    var have = buyable().map(function (l) { return l.handle; });
    return SETS.filter(function (x) { return x[1].every(function (h) { return have.indexOf(h) > -1; }); }).map(function (x) { return '<p class="slbag-free" role="status">' + (x[2] || 10) + '% off the ' + esc(x[0]) + ' is applied at checkout.</p>'; }).join('');
  }
  function total() { return buyable().reduce(function (a, l) { return a + l.qty * l.price; }, 0); }
  function checkoutUrl() {
    var path = '/cart/' + buyable().map(function (l) { return l.id + ':' + l.qty; }).join(',');
    var utm = { utm_source: 'shorelist.net', utm_medium: 'shop', utm_campaign: 'checkout' };
    var extra = [];
    // Keep campaign slugs with the Shopify order. Exclude landing URLs, referrers and click IDs.
    try {
      var attrib = window.ShoreAttrib && window.ShoreAttrib.get();
      if (attrib) {
        var fields = { utm_source: 'source', utm_medium: 'medium', utm_campaign: 'campaign' };
        Object.keys(fields).forEach(function (key) {
          if (typeof attrib[key] === 'string' && /^[a-z0-9][a-z0-9._~-]{0,79}$/.test(attrib[key])) {
            utm[key] = attrib[key];
            extra.push('attributes%5Bshorelist_' + fields[key] + '%5D=' + encodeURIComponent(attrib[key]));
          }
        });
      }
    } catch (e) { /* Attribution must never prevent checkout. */ }
    loadGift();
    if (gift.on) {
      extra.push('attributes%5Bgift%5D=yes');
      var gn = gift.note.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, GIFT_MAX);
      if (gn) extra.push('note=' + encodeURIComponent('Gift note: ' + gn));
    }
    var params = Object.keys(utm).map(function (key) { return key + '=' + encodeURIComponent(utm[key]); }).concat(extra);
    /* Do not set checkout[shipping_address][city]. A town name written into that field
       was sticking onto the shopper's own city, for example SaralandWrightsville Beach. */
    path += '?' + params.filter(function (p) { return !/^(checkout(?:%5B|\[)shipping_address(?:%5D|\])(?:%5B|\[)city(?:%5D|\])=)/i.test(p); }).join('&');
    return CLEAR_FIRST ? STORE + '/cart/clear?return_to=' + encodeURIComponent(path) : STORE + path;
  }
  function wearable(name) { return /\b(crewneck|tee|hoodie|cap|beanie|hat)\b/i.test(name || ''); }
  function gaLines() { return buyable().map(function (l) { return { item_id: l.handle, item_name: l.name, item_variant: l.variant, price: l.price, quantity: l.qty }; }); }

  var css = '' +
    '.slbag-btn{position:fixed;right:16px;top:74px;z-index:70;border:0;border-radius:2px;background:var(--navy,#0E1F33);color:var(--on-navy,#F4F1EA);font:700 .78rem "DM Sans",system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;padding:0 18px;min-height:44px;box-shadow:0 10px 30px rgba(0,0,0,.3);cursor:pointer}' +
    '.slbag-btn[hidden]{display:none}' +
    'dialog.slbag{border:0;padding:0;background:#F4F1EA;color:#0E1F33;font-family:"DM Sans",system-ui,sans-serif;box-shadow:0 30px 80px rgba(0,0,0,.45)}' +
    'dialog.slbag::backdrop{background:rgba(14,31,51,.6)}' +
    'dialog.slbag-pick{margin:auto;border-radius:0;width:min(480px,94vw);max-height:92dvh}' +
    'dialog.slbag-drawer{margin:0 0 0 auto;height:100vh;height:100dvh;max-height:100dvh;width:min(440px,100vw);border-radius:0}' +
    '.slbag-in{padding:26px 22px 22px;display:flex;flex-direction:column;gap:14px}' +
    '.slbag-drawer .slbag-in{height:100%;box-sizing:border-box}' +
    '.slbag h3{font-family:"Libre Caslon Display",Georgia,serif;font-size:1.4rem;line-height:1.15;margin:0;padding-right:70px}' +
    '.slbag h4{font-family:"Libre Caslon Display",Georgia,serif;font-size:1.05rem;margin:0}' +
    '.slbag-x{position:absolute;right:0;top:0;min-height:48px;padding:0 16px;border:0;background:none;color:inherit;font:700 .74rem "DM Sans",system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;cursor:pointer}' +
    '.slbag-head{display:flex;gap:14px;align-items:flex-start}.slbag-head img{width:96px;height:120px;object-fit:cover;background:#D9C7A3;flex:none}' +
    '.slbag-price{font-weight:500;margin-top:4px}' +
    '.slbag-lbl{display:block;font-size:.72rem;font-weight:500;letter-spacing:.14em;text-transform:uppercase;margin-bottom:6px;opacity:.75}' +
    '.slbag-opts{display:flex;flex-wrap:wrap;gap:8px}' +
    '.slbag-lrow{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:2px}.slbag-lrow .slbag-lbl{margin-bottom:0}' +
    '.slbag-sg{display:inline-flex;align-items:center;min-height:44px;color:inherit;font-size:.85rem;text-decoration:underline;text-underline-offset:3px}' +
    '.slbag-opt{border:1px solid rgba(14,31,51,.35);background:transparent;color:inherit;border-radius:2px;padding:9px 14px;font:inherit;font-size:.9rem;cursor:pointer;min-height:44px}' +
    '.slbag-opt[aria-pressed=true]{background:#0E1F33;color:#F4F1EA;border-color:#0E1F33}' +
    '.slbag-opt:disabled{opacity:.35;text-decoration:line-through;cursor:not-allowed}' +
    '.slbag-go{border:1px solid #0E1F33;border-radius:2px;background:#0E1F33;color:#F4F1EA;font:700 .78rem "DM Sans",system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;min-height:50px;padding:0 20px;cursor:pointer;text-align:center;text-decoration:none;display:flex;align-items:center;justify-content:center}' +
    '.slbag-go:hover{background:transparent;color:#0E1F33}' +
    '.slbag-go.ghost{background:transparent;color:#0E1F33}.slbag-go.ghost:hover{background:#0E1F33;color:#F4F1EA}' +
    '.slbag-go:disabled{opacity:.5;cursor:not-allowed}' +
    '.slbag-msg{min-height:1.3em;font-size:.9rem;margin:0;opacity:.85}' +
    '.slbag-fail{font-size:1rem;margin:0}' +
    '.slbag-scroll{flex:1;overflow:auto;display:flex;flex-direction:column;gap:22px;min-height:0}' +
    '.slbag-grp{display:flex;flex-direction:column;gap:12px}' +
    '.slbag-gsub{font-size:.84rem;opacity:.8;margin:-6px 0 0}' +
    '.slbag-two{font-size:.84rem;border:1px solid rgba(14,31,51,.25);padding:10px 12px;margin:0}' +
    '.slbag-lines{display:flex;flex-direction:column;gap:14px;margin:0;padding:0;list-style:none}' +
    '.slbag-line{display:flex;gap:12px}.slbag-line img{width:64px;height:80px;object-fit:cover;background:#D9C7A3;flex:none}' +
    '.slbag-line>div{flex:1;min-width:0}.slbag-line strong{display:block;font-size:.92rem;line-height:1.3}.slbag-line span{font-size:.82rem;opacity:.75;display:block}' +
    '.slbag-line .warn{opacity:1;color:#B5362F;font-weight:500}' +
    '.slbag-qty{display:flex;align-items:center;gap:4px;margin-top:4px}.slbag-qty button{width:44px;height:44px;border:1px solid rgba(14,31,51,.3);border-radius:2px;background:transparent;color:inherit;font-size:1.05rem;cursor:pointer}' +
    '.slbag-qty b{min-width:26px;text-align:center}' +
    '.slbag-qty .rm,.slbag-out{width:auto;min-height:44px;border:0;background:none;border-radius:0;text-decoration:underline;text-underline-offset:3px;font-size:.84rem;margin-left:6px;opacity:.85;padding:0 6px;color:inherit;cursor:pointer;display:inline-flex;align-items:center}' +
    '.slbag-out{margin-left:0;padding:0;font-weight:500;opacity:1}' +
    '.slbag-sum{display:flex;justify-content:space-between;font-weight:500;font-size:1.05rem;border-top:1px solid rgba(14,31,51,.18);padding-top:14px}' +
    '.slbag-note{font-size:.82rem;opacity:.8;margin:0}' +
    '.slbag-gift{border-top:1px solid rgba(14,31,51,.18);padding-top:12px;font-size:.88rem}.slbag-gift summary{cursor:pointer;font-weight:500;min-height:44px;display:flex;align-items:center}' +
    '.slbag-gchk{display:flex;align-items:center;gap:8px;min-height:44px}.slbag-gchk input{width:20px;height:20px;accent-color:#0E1F33}' +
    '.slbag-glbl{display:block;margin:6px 0 4px;font-weight:500}.slbag-glbl span{font-weight:400;opacity:.7}' +
    '.slbag-gift textarea{width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:8px 10px;border:1px solid rgba(14,31,51,.3);border-radius:2px;background:transparent;color:inherit;resize:vertical;margin-bottom:8px}' +
    '.slbag-free{font-size:.86rem;margin:0 0 10px;padding:8px 10px;border-radius:4px;background:rgba(14,31,51,.06)}' +
    '.slbag-bar{display:block;height:4px;margin-top:7px;border-radius:2px;background:rgba(14,31,51,.12);overflow:hidden}.slbag-bar>span{display:block;height:100%;border-radius:2px;background:#0E1F33;transition:width .35s ease}@media (prefers-reduced-motion:reduce){.slbag-bar>span{transition:none}}' +
    '.slbag-pre{margin:0;border-top:1px solid rgba(14,31,51,.18);font-size:.82rem}' +
    '.slbag-pre div{display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-bottom:1px solid rgba(14,31,51,.12)}' +
    '.slbag-pre dt{font-size:.68rem;letter-spacing:.14em;text-transform:uppercase;font-weight:500;opacity:.7;flex:none;width:36%}' +
    '.slbag-pre dd{margin:0;flex:1;text-align:right}.slbag-pre a{color:inherit;font-weight:500}' +
    'nav.sl-hdr .sl-tools .sl-bag{padding:0 12px}' +
    'nav.ev-nav .nav-right .sl-bag{background:none;border:1px solid rgba(217,199,163,.5);border-radius:2px;color:#D9C7A3;font:500 .76rem "DM Sans",system-ui,sans-serif;letter-spacing:.09em;text-transform:uppercase;white-space:nowrap;padding:0 12px;min-height:40px;cursor:pointer}' +
    '.slbag-setd .slbag-in{background:inherit}.slbag-sub{font-size:.9rem;margin:-4px 0 0;opacity:.85}' +
    '.slbag-srows{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:22px}' +
    '.slbag-srow{display:flex;flex-direction:column;gap:12px;border-top:1px solid rgba(14,31,51,.15);padding-top:16px}.slbag-srow .slbag-head img{width:64px;height:80px}.slbag-srow h4{font-family:"DM Sans",system-ui,sans-serif;font-size:.95rem;font-weight:500;line-height:1.3}' +
    '.slbag-spk{display:flex;flex-direction:column;gap:14px}' +
    '.slbag-setfoot{position:sticky;bottom:0;background:inherit;border-top:1px solid rgba(14,31,51,.18);padding:12px 0 2px;display:flex;flex-direction:column;gap:8px}.slbag-stot{margin:0;font-size:.92rem}.slbag-stot s{opacity:.72;margin-right:2px}.slbag-stot:empty,.slbag-setfoot .slbag-msg:empty{display:none}.slbag-setfoot .slbag-msg{min-height:0}.slbag-own{display:inline-flex;align-items:center;min-height:44px;color:inherit;font-size:.88rem;font-weight:500;text-decoration:underline;text-underline-offset:3px}' +
    '.slbag-setd .slbag-x{position:sticky;top:0;z-index:2;display:block;margin:0 0 -48px auto;background:inherit}.slbag-vh{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}' +
    '.slbag-go.pp-setbtn{width:100%;margin:0 0 22px}@media(min-width:600px){.slbag-go.pp-setbtn{width:auto;min-width:300px;padding:0 32px}}' +
    '.slbag-setd [data-setadd]:disabled{opacity:1;cursor:default}.slbag-setd [data-setadd]:disabled:hover{background:#0E1F33;color:#F4F1EA}@media (prefers-color-scheme:dark){dialog.slbag-setd [data-setadd]:disabled:hover{background:#F4F1EA;color:#0E1F33}}dialog.slbag-setd{scroll-padding:56px 0 140px}' +
    '.slbag-inl{display:flex;flex-direction:column;gap:14px}.slbag-inl .slbag-lbl b{font-weight:500;letter-spacing:normal;text-transform:none}' +
    '@media(max-width:560px){nav.sl-hdr .sl-tools .sl-srch span{display:none}}' +
    'nav.sl-hdr .sl-tools .sl-srch[aria-busy=true]{opacity:.7;cursor:progress}' +
    '@media (prefers-color-scheme:dark){dialog.slbag .slbag-srow,dialog.slbag .slbag-setfoot{border-color:rgba(244,241,234,.2)}dialog.slbag{background:#0E1F33;color:#F4F1EA}dialog.slbag .slbag-opt,dialog.slbag .slbag-qty button,dialog.slbag .slbag-gift textarea{border-color:rgba(244,241,234,.35)}dialog.slbag .slbag-gchk input{accent-color:#F4F1EA}dialog.slbag .slbag-gift{border-top-color:rgba(244,241,234,.2)}dialog.slbag .slbag-opt[aria-pressed=true]{background:#F4F1EA;color:#0E1F33;border-color:#F4F1EA}dialog.slbag .slbag-go{background:#F4F1EA;color:#0E1F33;border-color:#F4F1EA}dialog.slbag .slbag-go:hover{background:transparent;color:#F4F1EA}dialog.slbag .slbag-go.ghost{background:transparent;color:#F4F1EA}dialog.slbag .slbag-go.ghost:hover{background:#F4F1EA;color:#0E1F33}dialog.slbag .slbag-sum,dialog.slbag .slbag-pre,dialog.slbag .slbag-pre div{border-color:rgba(244,241,234,.2)}dialog.slbag .slbag-two{border-color:rgba(244,241,234,.3)}dialog.slbag .slbag-line .warn{color:#D9C7A3}dialog.slbag .slbag-head img,dialog.slbag .slbag-line img{background:#0E1F33}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  /* ---------- bag button: always in the header ---------- */
  var btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'sl-bag';
  var searchBtn = null;
  /* Search lives in shore-plus.js, which many pages load only once the page is idle. A tap before it has
     loaded used to do nothing. Now the first tap asks for the module at once, shows the button as busy, and
     opens Search a single time when it is ready. If it fails to load, the shop's own search field is used,
     or the shopper goes to the shop. If the shopper moves on while it loads (another dialog opens, focus
     moves elsewhere, a tap lands anywhere else, or Escape), the pending Search is dropped: it never opens over them, takes focus or
     redirects. On iPhone the keyboard may need one tap on the field, since the focus comes after the tap. */
  var searchWait = 0, searchTimer = 0, searchLive = null;
  var SEARCH_MOVES = ['focusin', 'keydown', 'click']; /* click, not pointerdown, so a scroll does not cancel */
  function searchReady() { return !!(window.ShorePlus && window.ShorePlus.open); }
  function onSearchBtn(t) { return !!searchBtn && (t === searchBtn || !!(t && searchBtn.contains && searchBtn.contains(t))); }
  /* Safari and Firefox on Mac do not focus a tapped button or link, so a tap anywhere else is watched too. */
  function searchMoved(e) {
    if (e.type === 'keydown' ? e.key === 'Escape' : !onSearchBtn(e.target)) searchIdle();
  }
  function searchIdle() {
    if (searchWait) clearInterval(searchWait);
    if (searchTimer) clearTimeout(searchTimer);
    if (searchWait || searchTimer) SEARCH_MOVES.forEach(function (t) { document.removeEventListener(t, searchMoved, true); });
    searchWait = searchTimer = 0;
    if (searchBtn) searchBtn.removeAttribute('aria-busy');
    if (searchLive) searchLive.textContent = '';
  }
  /* Still waiting on this Search: no dialog is open and focus has not moved to something else. */
  function searchWanted() {
    if (document.querySelector('dialog[open]')) return false;
    var a = document.activeElement;
    return !a || a === document.body || a === document.documentElement || a === searchBtn;
  }
  function searchFallback() {
    if (!searchWait && !searchTimer) return;
    var go = searchWanted();
    searchIdle();
    /* it never arrived: mark the tag (it may have failed before we watched it) so the next tap tries fresh.
       Safe if it does run later, since shore-plus.js runs once. */
    if (!searchReady()) {
      var sp = document.querySelector('script[data-sl-src="/shore-plus.js"],script[src="/shore-plus.js"]');
      if (sp && sp.setAttribute) sp.setAttribute('data-sl-failed', '1');
    }
    if (!go) return;
    var q = document.getElementById('q'), box = document.getElementById('toolsBox');
    if (q && box && !box.hidden && box.contains(q)) { box.open = true; q.focus(); return; }
    /* already on the shop, whose own search box never set up: stay put rather than reload the same page */
    if (/^\/shop(\.html)?\/?$/.test(location.pathname || '')) { if (searchLive) searchLive.textContent = 'Search is unavailable right now'; return; }
    location.href = '/shop';
  }
  function markFailure(s) {
    if (s.getAttribute('data-sl-watch') === '1') return;
    s.setAttribute('data-sl-watch', '1');
    s.addEventListener('error', function () { s.setAttribute('data-sl-failed', '1'); });
  }
  function needScript(src) {
    var s = document.querySelector('script[data-sl-src="' + src + '"],script[src="' + src + '"]');
    if (s && s.getAttribute('data-sl-failed') !== '1') { markFailure(s); return s; } /* another loader's tag: watch it too */
    if (s) { if (s.removeEventListener) s.removeEventListener('error', searchFallback); /* a late error from the old copy must not end the new wait */
      if (s.parentNode) s.parentNode.removeChild(s); } /* it failed before: try once more */
    s = document.createElement('script'); s.src = src; s.async = false; s.setAttribute('data-sl-src', src);
    markFailure(s);
    document.body.appendChild(s);
    return s;
  }
  function openSearch() {
    if (searchReady()) { searchIdle(); window.ShorePlus.open('shop'); return; }
    if (searchWait) return; /* already on its way: one open, not two */
    if (searchBtn) searchBtn.setAttribute('aria-busy', 'true');
    if (searchLive) searchLive.textContent = 'Loading search';
    if (!window.ShoreFront) needScript('/front-door.js');
    needScript('/shore-plus.js').addEventListener('error', searchFallback);
    searchWait = setInterval(function () {
      if (!searchReady()) return;
      var go = searchWanted();
      searchIdle();
      if (go) window.ShorePlus.open('shop');
    }, 100);
    searchTimer = setTimeout(searchFallback, 10000);
    SEARCH_MOVES.forEach(function (t) { document.addEventListener(t, searchMoved, true); });
  }
  window.addEventListener('pageshow', function (e) { if (e.persisted) searchIdle(); });
  function mountBtn() {
    if (btn.parentNode) return true;
    var nav = document.querySelector('nav.sl-hdr');
    if (!nav) {
      /* product and store pages use the short ev-nav header: put the bag at its right end */
      var right = document.querySelector('nav.ev-nav .nav-right');
      if (!right) return false;
      right.appendChild(btn);
      return true;
    }
    var box = nav.querySelector('.sl-tools');
    if (!box) { box = document.createElement('div'); box.className = 'sl-tools'; nav.insertBefore(box, nav.querySelector('.sl-burger')); }
    /* the page may ship static Search and Bag placeholders so the header does not shift: replace them */
    [].slice.call(box.querySelectorAll('.sl-srch,.sl-bag')).forEach(function (n) { if (n !== btn) box.removeChild(n); });
    searchBtn = document.createElement('button'); searchBtn.type = 'button'; searchBtn.className = 'sl-srch'; searchBtn.setAttribute('aria-label', 'Search ShoreList');
    searchBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg><span>Search</span>';
    searchBtn.addEventListener('click', openSearch);
    /* a polite status line, so screen readers hear that Search is loading */
    searchLive = document.createElement('span'); searchLive.className = 'slbag-vh'; searchLive.setAttribute('role', 'status'); searchLive.setAttribute('aria-live', 'polite');
    box.appendChild(searchBtn); box.appendChild(searchLive); box.appendChild(btn);
    return true;
  }
  function paintBtn() {
    var c = count();
    btn.innerHTML = 'Bag (' + c + ')';
    btn.setAttribute('aria-label', 'Open your bag, ' + c + (c === 1 ? ' item' : ' items'));
  }
  paintBtn();
  btn.addEventListener('click', function () { openDrawer(); });
  if (!mountBtn()) {
    /* header not built yet: wait for it, and fall back to a floating button so the bag is never unreachable */
    var tries = 0, iv = setInterval(function () { if (mountBtn() || ++tries > 20) { clearInterval(iv); if (!btn.parentNode) { btn.className = 'slbag-btn'; document.body.appendChild(btn); } } }, 150);
  }

  /* ---------- dialogs ---------- */
  function mk(cls, label, titleId) {
    var d = document.createElement('dialog'); d.className = 'slbag ' + cls;
    /* titleId: the dialog is named by its own heading (the product name) instead of a generic label. */
    if (titleId) d.setAttribute('aria-labelledby', titleId); else d.setAttribute('aria-label', label);
    d.innerHTML = '<button class="slbag-x" type="button" aria-label="Close">Close</button><div class="slbag-in"></div>';
    document.body.appendChild(d);
    d.querySelector('.slbag-x').addEventListener('click', function () { shut(d); });
    d.addEventListener('click', function (e) { if (e.target === d) shut(d); });
    return d;
  }
  /* Opening the bag or an options dialog cancels a Search that is still loading, so it never opens over them or redirects. */
  function openD(d) { searchIdle(); if (d.showModal) { if (!d.open) d.showModal(); } else d.setAttribute('open', ''); }
  function shut(d) { if (d.close) d.close(); else d.removeAttribute('open'); }
  var pick = mk('slbag-pick', 'Choose options', 'slbagPickT');
  var drawer = mk('slbag-drawer', 'Your bag');

  function preBlock(name, cartMode) {
    return '<dl class="slbag-pre">' +
      (wearable(name) ? '<div><dt>Size and fit</dt><dd><a href="/size-guide">Size guide</a></dd></div>' : '') +
      '<div><dt>Delivery</dt><dd><a href="/shipping-returns">Delivery and returns</a></dd></div>' +
      '<div><dt>Production</dt><dd>ShoreList Originals are made after you order, so allow production time before they ship. Gear and Home pieces ship directly from their makers.</dd></div>' +
      '<div><dt>Returns</dt><dd>Originals: no returns for change of mind or size preference; damaged, defective, misprinted or wrong-size items are replaced at no cost if reported within 30 days of delivery. Gear and Home: returns depend on the maker, so contact us first. <a href="/shipping-returns">Full details</a></dd></div>' +
      (cartMode ? '' : '<div><dt>Checkout</dt><dd>Shipping and tax are shown at checkout.</dd></div>') + '</dl>';
  }

  /* ---------- option picker ----------
     One picker serves two places: the Choose options dialog, and a picker mounted inline on the page
     (quick view, product page) on any element with data-slbag-pick. Each place keeps its own state. */
  var cur = null; /* the dialog's state */
  var pickRequest = 0;
  var inlineSeq = 0;
  function matchVariant(s) {
    if (!s) return null;
    return s.p.variants.filter(function (v) { return v.options.every(function (o, k) { return o === s.sel[k]; }); })[0] || null;
  }
  function lowest(p) {
    var a = p.variants.filter(function (v) { return v.available; }).map(function (v) { return v.price; });
    return a.length ? Math.min.apply(null, a) : null;
  }
  function paintPick(s) {
    var p = s.p, v = matchVariant(s);
    var available = p.variants.filter(function (variant) { return variant.available; });
    /* With a size still to choose, show the photo of the first available variant that fits what is chosen (e.g. the picked color). */
    var near = v || available.filter(function (x) { return x.options.every(function (o, k) { return s.sel[k] == null || o === s.sel[k]; }); })[0] || null;
    var nearImg = near && near.image || '';
    var prices = available.map(function (x) { return x.price; }).filter(function (x, i, a) { return a.indexOf(x) === i; });
    var img = nearImg || s.img || p.image;
    var uid = s.inline ? s.uid : 'slbag';
    var h = s.inline ? '' : '<div class="slbag-head">' + (img ? '<img alt="" src="' + esc(img) + '"/>' : '') + '<div><h3 id="slbagPickT">' + esc(s.name || p.title) + '</h3><div class="slbag-price">' + (v ? money(v.price) : (prices.length ? (prices.length > 1 ? 'From ' : '') + money(lowest(p)) : '')) + '</div></div></div>';
    p.options.forEach(function (o, k) {
      if (o.values.length === 1 && /^(title|default title)$/i.test(o.name + '')) return;
      var chosen = s.sel[k];
      var lbl = '<span class="slbag-lbl" id="' + uid + 'Opt' + k + '">' + esc(o.name) + (s.inline && chosen ? ': <b>' + esc(chosen) + '</b>' : '') + '</span>';
      if (s.inline && wearSize(o)) lbl = '<div class="slbag-lrow">' + lbl + '<a class="slbag-sg" href="/size-guide">Size guide</a></div>';
      h += '<div role="group" aria-labelledby="' + (s.set ? uid + 'T ' : '') + uid + 'Opt' + k + '">' + lbl + '<div class="slbag-opts">' + o.values.map(function (val) {
        var ok = available.some(function (x) { return x.options[k] === val; });
        return '<button type="button" class="slbag-opt" data-k="' + k + '" data-v="' + esc(val) + '" aria-pressed="' + (chosen === val) + '"' + (ok ? '' : ' disabled') + '>' + esc(val) + '</button>';
      }).join('') + '</div></div>';
    });
    var ready = v && v.available;
    var needSize = !v && p.options.some(function (o, k) { return wearSize(o) && s.sel[k] == null; });
    var label = available.length ? (v ? 'Sold out in this option' : (needSize ? 'Choose a size' : 'Choose your options')) : 'Sold out';
    if (!s.set) {
      h += '<button type="button" class="slbag-go" data-add="1"' + (s.inline ? '' : ' id="slbagAdd"') + (ready ? '' : ' disabled') + (available.length ? '' : ' data-soldout="1"') + '>' + (ready ? 'Add to bag' + (s.inline ? ' · ' + money(v.price) : '') : label) + '</button>';
      h += '<p class="slbag-msg" role="status" aria-live="polite"></p>';
    }
    if (!s.inline) {
      h += preBlock(s.name || p.title, false);
      h += '<p class="slbag-note"><a href="' + esc(s.url) + '" style="color:inherit">Full product details</a></p>';
    }
    s.root.innerHTML = h;
    if (s.set) { if (s.onPaint) s.onPaint(v, img, v ? v.price : lowest(p), !v && prices.length > 1); return; }
    if (s.inline) {
      var shownPrice = v ? v.price : lowest(p);
      var key = nearImg + '|' + shownPrice + '|' + !!v;
      if (key !== s.last) {
        s.last = key;
        try { s.root.dispatchEvent(new CustomEvent('slbagvariant', { bubbles: true, detail: { image: nearImg, price: shownPrice, from: !v && prices.length > 1, chosen: !!v } })); } catch (e) {}
      }
    }
  }
  function onPick(s, e) {
    var o = e.target.closest ? e.target.closest('.slbag-opt') : null;
    if (o) {
      var ok = o.getAttribute('data-k'), ov = o.getAttribute('data-v');
      var index = Number(ok);
      var compatible = s.p.variants.filter(function (v) { return v.available && v.options[index] === ov; });
      s.sel[index] = ov;
      /* Keep prior choices that can still form an available combination with the new one. */
      s.sel.forEach(function (value, k) {
        if (k === index || value == null) return;
        var matches = compatible.filter(function (v) { return v.options[k] === value; });
        if (matches.length) compatible = matches;
        else s.sel[k] = null;
      });
      paintPick(s);
      /* the picker was rebuilt: put focus back on the option that was just chosen */
      var again = s.root.querySelectorAll('.slbag-opt');
      for (var z = 0; z < again.length; z++) { if (again[z].getAttribute('data-k') === ok && again[z].getAttribute('data-v') === ov) { again[z].focus({ preventScroll: true }); break; } }
      return;
    }
    var add = e.target.closest ? e.target.closest('.slbag-go[data-add]') : null;
    if (add) {
      var v = matchVariant(s); if (!v || !v.available) return;
      mutate(function () { addLine(s, v); });
      track('add_to_cart', { currency: 'USD', value: v.price, items: [{ item_id: s.p.handle, item_name: s.name || s.p.title, item_variant: v.title, price: v.price, quantity: 1 }] });
      if (!s.inline) shut(pick);
      else { var qv = s.root.closest ? s.root.closest('dialog[open]') : null; if (qv && qv.close) qv.close(); }
      openDrawer();
    }
  }
  /* One Shopify line into the bag (call inside mutate). */
  function addLine(s, v) {
    var line = bag.filter(function (l) { return !l.out && !l.goods && String(l.id) === String(v.id); })[0];
    if (line) { line.qty = Math.min(20, line.qty + 1); line.price = v.price; delete line.gone; }
    else bag.push({ id: String(v.id), qty: 1, price: v.price, name: s.name || s.p.title, variant: v.title === 'Default Title' ? '' : v.title, img: v.image || s.img || s.p.image, handle: s.p.handle });
  }
  pick.addEventListener('click', function (e) { if (cur) onPick(cur, e); });
  /* Lookup failed: no popup (blocked outside a tap on mobile). Keep the dialog open with a real link. */
  function fail(url, name) {
    cur = null;
    pick.querySelector('.slbag-in').innerHTML = '<h3 id="slbagPickT">' + esc(name || 'This piece') + '</h3>' +
      '<p class="slbag-fail" role="alert">We could not load the options for this piece here.</p>' +
      '<a class="slbag-go" id="slbagOut" href="' + esc(url) + '" target="_blank" rel="noopener">Open the product page</a>' +
      '<p class="slbag-note">You can choose your options and buy there.</p>';
    var a = pick.querySelector('#slbagOut'); if (a && pick.open) a.focus();
  }
  function start(handle, url, name, img, seen) {
    handle = canonHandle(handle);
    var request = ++pickRequest;
    cur = null;
    openD(pick);
    var hit = variantBook && variantBook[handle];
    if (hit && hit.variants && hit.variants.length) { useProduct(hit, handle, url, name, img, seen); return; }
    if (!variantBook) {
      pick.querySelector('.slbag-in').innerHTML = '<h3 id="slbagPickT">' + esc(name || 'Loading') + '</h3><p class="slbag-msg" role="status">Loading colors and sizes.</p>';
      variantWait.then(function (book) {
        if (request !== pickRequest || !pick.hasAttribute('open')) return;
        var found = book && book[handle];
        if (found && found.variants && found.variants.length) useProduct(found, handle, url, name, img, seen);
        else liveProduct(handle, url, name, img, seen, request);
      });
      return;
    }
    pick.querySelector('.slbag-in').innerHTML = '<h3 id="slbagPickT">' + esc(name || 'Loading') + '</h3><p class="slbag-msg" role="status">Loading colors and sizes.</p>';
    liveProduct(handle, url, name, img, seen, request);
  }

  /* ---------- keep Shopify lines honest: re-check price and availability ---------- */
  /* Colors and sizes ship in /shop-variants.json so the picker does not wait on the live lookup.
     The function is only the fallback when a handle is missing from that file. */
  var variantBook = null;
  var variantWait = fetch('/shop-variants.json').then(function (r) {
    if (!r.ok) throw new Error('variants');
    return r.json();
  }).then(function (j) { variantBook = j && typeof j === 'object' ? j : {}; return variantBook; }).catch(function () { variantBook = {}; return variantBook; });
  /* A clothing size (S to 3XL) is never chosen for the shopper: made to order means no change-of-mind returns,
     so a preselected S invites wrong-size orders. Color and other options still start on the first available one. */
  var WEAR = /^(XXS|XS|S|M|L|XL|XXL|2XL|XXXL|3XL|4XL|5XL)$/i;
  function wearSize(o) {
    return !!(o && /size/i.test(o.name || '') && o.values && o.values.length > 1 && o.values.every(function (x) { return WEAR.test(String(x)); }));
  }
  function firstSel(p) {
    var sel;
    var ready = (p.variants || []).filter(function (v) { return v.available && v.options && v.options.length; })[0];
    if (ready) sel = ready.options.slice();
    else if (p.variants && p.variants[0] && p.variants[0].options) sel = p.variants[0].options.slice();
    else sel = (p.options || []).map(function (o) { return o.values && o.values[0] ? o.values[0] : null; });
    (p.options || []).forEach(function (o, k) { if (wearSize(o)) sel[k] = null; });
    return sel;
  }
  function useProduct(p, handle, url, name, img, seen) {
    if (!p.handle) p.handle = handle;
    cur = { p: p, url: url, name: name, img: img, sel: firstSel(p), root: pick.querySelector('.slbag-in') };
    paintPick(cur);
    if (!seen) track('view_item', { currency: 'USD', value: p.variants[0].price, items: [{ item_id: p.handle, item_name: name || p.title, price: p.variants[0].price }] });
  }
  /* Inline picker: choose color and size right on the page, then Add to bag. The element keeps its own
     fallback (a link to the product page) until the colors and sizes have loaded, so a tap always works. */
  function mount(el) {
    if (!el || el.__slbag || !el.getAttribute) return;
    var handle = canonHandle(el.getAttribute('data-handle'));
    if (!/^[a-z0-9-]+$/.test(handle)) return;
    el.__slbag = true;
    var s = el.__slbagS = { inline: true, uid: 'slbagI' + (++inlineSeq), root: el, url: '/shop/products/' + handle, name: el.getAttribute('data-name') || '', img: el.getAttribute('data-img') || '', p: null, sel: [] };
    el.addEventListener('click', function (e) { if (s.p) onPick(s, e); });
    function go(p) {
      if (!el.isConnected) return;
      if (!p.handle) p.handle = handle;
      s.p = p; s.sel = firstSel(p);
      el.classList.add('slbag-inl');
      paintPick(s);
    }
    variantWait.then(function (book) {
      var hit = book && book[handle];
      if (hit && hit.variants && hit.variants.length) { go(hit); return; }
      fetch('/.netlify/functions/shop-product?handle=' + encodeURIComponent(handle))
        .then(function (r) { if (!r.ok) throw new Error('lookup'); return r.json(); })
        .then(function (p) { if (p && p.variants && p.variants.length) go(p); })
        .catch(function () { /* keep the fallback link */ });
    });
  }
  function mountAll(scope) { var d = scope || document; if (d.querySelectorAll) [].forEach.call(d.querySelectorAll('[data-slbag-pick]'), mount); }
  function liveProduct(handle, url, name, img, seen, request) {
    fetch('/.netlify/functions/shop-product?handle=' + encodeURIComponent(handle))
      .then(function (r) { if (!r.ok) throw new Error('lookup'); return r.json(); })
      .then(function (p) {
        if (request !== pickRequest || !pick.hasAttribute('open')) return;
        if (!p || !p.variants || !p.variants.length) throw new Error('empty');
        useProduct(p, handle, url, name, img, seen);
      })
      .catch(function () { if (request === pickRequest && pick.hasAttribute('open')) fail(url, name); });
  }
  var checked = {};
  /* Drop a stored line the variant book already knows is gone, without calling the product function. */
  function dropFromBook(book) {
    if (!book) return;
    var changed = false;
    mutate(function () {
      bag = bag.filter(function (l) {
        if (l.out || l.goods || !l.handle || !book[l.handle] || !Array.isArray(book[l.handle].variants)) return true;
        var v = book[l.handle].variants.filter(function (x) { return String(x.id) === String(l.id); })[0];
        if (!v || !v.available) { changed = true; return false; }
        return true;
      });
    });
    if (changed && drawer.open) paintRefreshedDrawer();
  }
  function refresh() {
    variantWait.then(function (book) {
      dropFromBook(book);
      var seenH = {};
      shopLines().forEach(function (l) {
        if (!l.handle || seenH[l.handle]) return;
        if (book && book[l.handle] && Array.isArray(book[l.handle].variants)) return;
        if (checked[l.handle] && Date.now() - checked[l.handle] < 60000) return;
        seenH[l.handle] = 1;
      });
      Object.keys(seenH).forEach(function (h) {
      fetch('/.netlify/functions/shop-product?handle=' + encodeURIComponent(h))
        .then(function (r) {
          if (r.status === 404) return { missing: true, variants: [] };
          if (!r.ok) throw new Error('lookup');
          return r.json();
        })
        .then(function (p) {
          if (!p || !Array.isArray(p.variants)) return;
          checked[h] = Date.now();
          var changed = false;
          mutate(function () {
            bag = bag.filter(function (l) {
              if (l.out || l.goods || l.handle !== h) return true;
              if (p.missing) { changed = true; return false; }
              var v = p.variants.filter(function (x) { return String(x.id) === String(l.id); })[0];
              if (!v || !v.available) { changed = true; return false; }
              if (typeof v.price === 'number' && v.price !== l.price) { l.price = v.price; l.moved = true; changed = true; }
              if (l.gone) { delete l.gone; changed = true; }
              return true;
            });
          });
          if (changed && drawer.open) paintRefreshedDrawer();
        })
        .catch(function () { /* offline or function down: keep the bag as it is */ });
      });
    });
  }
  variantWait.then(function () { refresh(); });

  /* ---------- add a Fourthwall link-out line ---------- */
  function addOut(o) {
    if (!o || !o.id || !OUT_RE.test(o.url || '')) return false;
    mutate(function () {
      var id = 'out:' + o.id;
      if (bag.some(function (l) { return l.id === id; })) return;
      bag.push({ out: true, id: id, qty: 1, name: String(o.name || ''), url: o.url, img: o.img || '', price: typeof o.price === 'number' ? o.price : 0, from: o.from === true, store: String(o.store || 'ShoreList Gear') });
    });
    return true;
  }

  /* ---------- add a ShoreList Direct (goods) line ---------- */
  /* o: { item, variant, name, variantLabel, cents, img, lead: [min, max], max }. Returns true when the line joined the bag. */
  function addGoods(o) {
    if (!o || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(o.item || '') || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(o.variant || '') || !Number.isInteger(o.cents) || o.cents <= 0 || !o.name) return false;
    mutate(function () {
      var id = 'goods:' + o.item + ':' + o.variant;
      var cap = Math.min(10, Math.max(1, Math.floor(o.max || 10)));
      var line = bag.filter(function (l) { return l.id === id; })[0];
      if (line) { line.qty = Math.min(cap, line.qty + 1); line.cents = o.cents; }
      else bag.push({ goods: true, id: id, item: o.item, variantId: o.variant, qty: 1, cents: o.cents, price: o.cents / 100, name: String(o.name), variant: String(o.variantLabel || ''), img: o.img || '', cap: cap, lead: Array.isArray(o.lead) && o.lead.length === 2 ? [Math.floor(o.lead[0]), Math.floor(o.lead[1])] : null });
    });
    track('add_to_cart', { currency: 'USD', value: o.cents / 100, items: [{ item_id: o.item, item_name: o.name, item_variant: o.variantLabel, price: o.cents / 100, quantity: 1 }] });
    return true;
  }

  /* ---------- drawer ---------- */
  function giftHtml() {
    loadGift();
    // HTML removes the first newline inside a textarea. Leave the saved note intact.
    return '<details class="slbag-gift"' + (gift.on ? ' open' : '') + '><summary>Sending it as a gift?</summary>' +
      '<label class="slbag-gchk"><input type="checkbox" id="slbagGiftOn"' + (gift.on ? ' checked' : '') + '/> This order is a gift</label>' +
      '<label class="slbag-glbl" for="slbagGiftNote">Gift note <span>(optional, up to ' + GIFT_MAX + ' characters)</span></label>' +
      '<textarea id="slbagGiftNote" maxlength="' + GIFT_MAX + '" rows="3" placeholder="Merry Christmas from the beach. Love, Sam">\n' + esc(gift.note) + '</textarea>' +
      '<p class="slbag-note">We save it on your order and mark the order as a gift. Makers print their own packing slips, so the note may not be printed in the box. Ship to the recipient\'s address at checkout.</p></details>';
  }
  function shopHtml() {
    var sl = shopLines(); if (!sl.length) return '';
    var gone = sl.some(function (l) { return l.gone; }), n = buyable().reduce(function (a, l) { return a + l.qty; }, 0);
    var solo = !outLines().length && !goodsLines().length;
    return '<section class="slbag-grp" aria-label="ShoreList Shop">' + (solo ? '' : '<h4>ShoreList Shop</h4><p class="slbag-gsub">These pieces check out together in one secure checkout.</p>') + '<ul class="slbag-lines">' + sl.map(function (l) {
      var k = bag.indexOf(l);
      return '<li class="slbag-line">' + (l.img ? '<img alt="" src="' + esc(l.img) + '"/>' : '') + '<div><strong>' + esc(l.name) + '</strong><span>' + esc(l.variant || '') + '</span>' +
        (l.gone ? '<span class="warn">No longer available</span>' : (l.moved ? '<span>Price updated to ' + money(l.price) + '</span>' : '')) +
        '<div class="slbag-qty">' + (l.gone ? '' : '<button type="button" data-d="-1" data-k="' + k + '" aria-label="One fewer">&minus;</button><b>' + l.qty + '</b><button type="button" data-d="1" data-k="' + k + '" aria-label="One more">+</button>') + '<button type="button" class="rm" data-rm="' + k + '">Remove</button></div></div><b>' + (l.gone ? '' : money(l.price * l.qty)) + '</b></li>';
    }).join('') + '</ul>' +
      (n ? '<div class="slbag-sum"><span>Subtotal</span><span>' + money(total()) + '</span></div>' + freeShipLine(total()) + setLines() + giftHtml() + '<a class="slbag-go" id="slbagPay" href="' + esc(checkoutUrl()) + '">Checkout</a><p class="slbag-note">Secure checkout by Shopify. Free US standard shipping on orders $75+; tax and any shipping are added there before you pay.</p>' : '<p class="slbag-note">Nothing here can be checked out right now. Remove the unavailable pieces to continue.</p>') +
      (gone ? '<button type="button" class="slbag-go ghost" data-gone="1">Remove unavailable pieces</button>' : '') + '</section>';
  }
  function goodsHtml() {
    var gl = goodsLines(); if (!gl.length) return '';
    var lead = gl.reduce(function (a, l) { return l.lead ? [Math.max(a[0], l.lead[0]), Math.max(a[1], l.lead[1])] : a; }, [0, 0]);
    return '<section class="slbag-grp" aria-labelledby="slbagG3"><h4 id="slbagG3">ShoreList Direct</h4><p class="slbag-gsub">Made to order and sent to you by our supplier. You pay here on shorelist.net.' + (lead[1] ? ' Allow about ' + lead[0] + ' to ' + lead[1] + ' business days.' : '') + '</p><ul class="slbag-lines">' + gl.map(function (l) {
      var k = bag.indexOf(l);
      return '<li class="slbag-line">' + (l.img ? '<img alt="" src="' + esc(l.img) + '"/>' : '') + '<div><strong>' + esc(l.name) + '</strong><span>' + esc(l.variant || '') + '</span>' +
        (l.moved ? '<span>Price updated to ' + money(l.cents / 100) + '</span>' : '') +
        '<div class="slbag-qty"><button type="button" data-d="-1" data-k="' + k + '" aria-label="One fewer">&minus;</button><b>' + l.qty + '</b><button type="button" data-d="1" data-k="' + k + '" aria-label="One more">+</button><button type="button" class="rm" data-rm="' + k + '">Remove</button></div></div><b>' + money(l.cents * l.qty / 100) + '</b></li>';
    }).join('') + '</ul><div class="slbag-sum"><span>Subtotal</span><span>' + money(goodsTotal()) + '</span></div>' +
      '<button type="button" class="slbag-go" id="slbagGoodsPay">Check out ShoreList Direct items</button><p class="slbag-msg" id="slbagGoodsMsg" role="status" aria-live="polite"></p><p class="slbag-note">Shipping and tax are added at checkout. <a href="/shipping-returns">Delivery and returns</a></p></section>';
  }
  function outHtml() {
    var ol = outLines(); if (!ol.length) return '';
    return '<section class="slbag-grp" aria-labelledby="slbagG2"><h4 id="slbagG2">ShoreList Gear</h4><p class="slbag-gsub">Sold through our second store. Each piece opens on its own page and checks out there, separate from the ShoreList Shop items' + (shopLines().length ? ' above' : '') + '.</p><ul class="slbag-lines">' + ol.map(function (l) {
      var k = bag.indexOf(l);
      return '<li class="slbag-line">' + (l.img ? '<img alt="" src="' + esc(l.img) + '"/>' : '') + '<div><strong>' + esc(l.name) + '</strong><span>' + (l.price ? (l.from ? 'From ' : '') + money(l.price) : '') + '</span><div class="slbag-qty"><a class="slbag-out" href="' + esc(l.url) + '" target="_blank" rel="noopener" data-out="' + esc(l.id) + '">Choose options and buy</a><button type="button" class="rm" data-rm="' + k + '">Remove</button></div></div></li>';
    }).join('') + '</ul></section>';
  }
  function paintDrawer() {
    var body = drawer.querySelector('.slbag-in');
    if (!bag.length) { body.innerHTML = '<h3>Your bag</h3><p class="slbag-msg">Your bag is empty.</p><button type="button" class="slbag-go ghost" data-close="1">Keep shopping</button>'; return; }
    var groups = (shopLines().length ? 1 : 0) + (outLines().length ? 1 : 0) + (goodsLines().length ? 1 : 0);
    body.innerHTML = '<h3>Your bag</h3><div class="slbag-scroll">' +
      (groups > 1 ? '<p class="slbag-two">Your bag has pieces from ' + (groups === 2 ? 'two' : 'three') + ' stores. They check out separately and can arrive separately.</p>' : '') +
      goodsHtml() + shopHtml() + outHtml() +
      preBlock(bag.map(function (l) { return l.name; }).filter(wearable).join(' '), true) + '</div>';
  }
  function paintRefreshedDrawer() {
    var giftDetails = drawer.querySelector('.slbag-gift');
    var active = document.activeElement;
    var editingGift = giftDetails && active && giftDetails.contains(active);
    var expanded = giftDetails && giftDetails.open;
    var selection = editingGift && active.id === 'slbagGiftNote' && [active.selectionStart, active.selectionEnd, active.selectionDirection];
    var noteScrollTop = selection && active.scrollTop;
    var scroller = drawer.querySelector('.slbag-scroll');
    var scrollTop = scroller && scroller.scrollTop;
    paintDrawer();
    var updated = drawer.querySelector('.slbag-gift');
    if (giftDetails && updated) updated.open = expanded;
    scroller = drawer.querySelector('.slbag-scroll');
    if (scroller) scroller.scrollTop = scrollTop || 0;
    if (editingGift) {
      var target = updated && (active.id ? document.getElementById(active.id) : updated.querySelector('summary'));
      (target || drawer.querySelector('.slbag-x')).focus({ preventScroll: true });
      if (target && selection) {
        target.setSelectionRange(selection[0], selection[1], selection[2]);
        target.scrollTop = noteScrollTop;
      }
    }
  }
  /* the drawer was rebuilt: put focus back on the same control, or on Close if its line is gone */
  function refocus(sel) { var el = sel ? drawer.querySelector(sel) : null; (el || drawer.querySelector('.slbag-x')).focus(); }
  function openDrawer() {
    load(); paintBtn(); paintDrawer(); openD(drawer); refresh();
    track('view_cart', { currency: 'USD', value: total(), items: gaLines() });
  }
  function onGift(e) {
    var t = e.target; if (!t || (t.id !== 'slbagGiftOn' && t.id !== 'slbagGiftNote')) return;
    loadGift();
    if (t.id === 'slbagGiftOn') gift.on = !!t.checked;
    else { gift.note = String(t.value || '').slice(0, GIFT_MAX); if (gift.note.trim()) { gift.on = true; var c = drawer.querySelector('#slbagGiftOn'); if (c) c.checked = true; } }
    saveGift();
    var pay = drawer.querySelector('#slbagPay'); if (pay) pay.setAttribute('href', checkoutUrl());
  }
  drawer.addEventListener('input', onGift);
  drawer.addEventListener('change', onGift);
  drawer.addEventListener('click', function (e) {
    var t = e.target.closest ? (e.target.closest('button,a') || e.target) : e.target;
    if (t.hasAttribute && t.hasAttribute('data-close')) { shut(drawer); return; }
    if (t.hasAttribute && t.hasAttribute('data-d')) {
      var dk = +t.getAttribute('data-k'), dd = +t.getAttribute('data-d'), gone = false, rm = null;
      mutate(function () { var l = bag[dk]; if (!l || l.out) return; l.qty = Math.max(0, Math.min(l.goods ? (l.cap || 10) : 20, l.qty + dd)); if (!l.qty) { gone = true; rm = l; bag.splice(dk, 1); } });
      if (gone && rm) track('remove_from_cart', { currency: 'USD', value: rm.price, items: [{ item_id: rm.handle, item_name: rm.name, item_variant: rm.variant, price: rm.price, quantity: 1 }] });
      paintDrawer(); refocus(gone ? null : '[data-d="' + dd + '"][data-k="' + dk + '"]'); return;
    }
    if (t.hasAttribute && t.hasAttribute('data-rm')) {
      var rk = +t.getAttribute('data-rm'), removed = null;
      mutate(function () { removed = bag[rk]; if (removed) bag.splice(rk, 1); });
      if (removed && !removed.out && !removed.goods) track('remove_from_cart', { currency: 'USD', value: removed.price * removed.qty, items: [{ item_id: removed.handle, item_name: removed.name, item_variant: removed.variant, price: removed.price, quantity: removed.qty }] });
      paintDrawer(); refocus(null); return;
    }
    if (t.hasAttribute && t.hasAttribute('data-gone')) { mutate(function () { bag = bag.filter(function (l) { return !l.gone; }); }); paintDrawer(); refocus(null); return; }
    if (t.id === 'slbagGoodsPay') { goodsCheckout(t); return; }
    if (t.id === 'slbagPay') {
      /* Build the link from the bag right now, not from whatever was painted earlier. */
      load();
      if (!buyable().length) { e.preventDefault(); paintDrawer(); return; }
      t.setAttribute('href', checkoutUrl());
      track('begin_checkout', { currency: 'USD', value: total(), items: gaLines() });
    }
  });
  /* ShoreList Direct checkout: send item id, variant id, quantity and the price the shopper saw. The server decides the real price. */
  function goodsCheckout(btnEl) {
    load();
    var gl = goodsLines(), msg = drawer.querySelector('#slbagGoodsMsg');
    if (!gl.length) { paintDrawer(); return; }
    btnEl.disabled = true; if (msg) msg.textContent = 'Starting secure checkout.';
    track('begin_checkout', { currency: 'USD', value: goodsTotal(), items: gl.map(function (l) { return { item_id: l.item, item_name: l.name, item_variant: l.variant, price: l.cents / 100, quantity: l.qty }; }) });
    var body = { lines: gl.map(function (l) { return { id: l.item, variant: l.variantId, qty: l.qty, expect_cents: l.cents }; }) };
    try { if (window.ShoreAttrib && window.ShoreAttrib.get) body.attrib = window.ShoreAttrib.get(); } catch (e) {}
    fetch('/.netlify/functions/create-goods-checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, status: r.status, d: d || {} }; }); })
      .then(function (x) {
        if (x.ok && x.d.url && /^https:\/\/checkout\.stripe\.com\//.test(x.d.url)) { location.href = x.d.url; return; }
        if (x.d.code === 'price_changed' && Array.isArray(x.d.lines)) {
          mutate(function () { x.d.lines.forEach(function (n) { bag.forEach(function (l) { if (l.goods && l.item === n.id && l.variantId === n.variant) { l.cents = n.price_cents; l.price = n.price_cents / 100; l.moved = true; } }); }); });
        } else if (x.d.code === 'unavailable' || x.d.code === 'bad_variant') {
          mutate(function () { bag = bag.filter(function (l) { return !l.goods; }); });
        }
        paintDrawer();
        var m2 = drawer.querySelector('#slbagGoodsMsg'); if (m2) m2.textContent = x.d.error || 'Checkout could not be started. Please try again.';
        var b2 = drawer.querySelector('#slbagGoodsPay'); if (b2) b2.disabled = false;
      })
      .catch(function () { var m3 = drawer.querySelector('#slbagGoodsMsg'); if (m3) m3.textContent = 'We could not reach checkout. Check your connection and try again.'; btnEl.disabled = false; });
  }
  /* A change in another tab shows up here without a reload. */
  window.addEventListener('storage', function (e) { if (e.key !== KEY && e.key !== null) return; load(); paintBtn(); if (drawer.open) paintRefreshedDrawer(); });

  /* ---------- take over buy clicks for Shopify products ---------- */
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target && e.target.closest ? e.target.closest('a.buy[href]') : null;
    if (!a || a.id === 'slbagPay') return;
    var dh = String(a.getAttribute('data-handle') || '').toLowerCase();
    var h = /^[a-z0-9-]+$/.test(dh) ? dh : handleOf(a.getAttribute('href')); if (!h) return;
    e.preventDefault();
    var card = a.closest('.card,.rb-card'), qv = a.closest('#qv');
    var name = '', img = '';
    if (card) { var t = card.querySelector('h3'); name = t ? t.textContent : ''; var im = card.querySelector('img'); img = im ? im.currentSrc || im.src : ''; }
    else if (qv) { var n = qv.querySelector('#qvn'); name = n ? n.textContent : ''; var qi = qv.querySelector('#qvi'); img = qi ? qi.src : ''; if (qv.close) qv.close(); }
    start(h, a.getAttribute('href'), name, img, !!qv);
  });

  /* ---------- the whole gift set in one tap ----------
     A product page's set block has a button with data-slbag-set: the set name and each piece (handle, name, photo).
     The dialog shows every piece with its own color and size picker, starting from what the shopper already chose on
     the page, and adds them all at once so the set discount applies at checkout. A clothing size is still never
     chosen for the shopper, and nothing is added until every piece has an available choice. */
  var setd = mk('slbag-pick slbag-setd', 'Add the set', 'slbagSetT');
  var setCur = null;
  function slugOf(t) { return String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function setPctOf(name) { var x = SETS.filter(function (r) { return r[0] === name; })[0]; return x ? (x[2] || 10) : 10; }
  /* One live region for the dialog, kept outside the repainted content so screen readers hear it; written a moment after changes. */
  var setLive = document.createElement('p'); setLive.className = 'slbag-vh'; setLive.setAttribute('role', 'status'); setLive.setAttribute('aria-live', 'polite'); setd.appendChild(setLive);
  var setSay = 0;
  function sayInSet(t) { clearTimeout(setSay); setSay = setTimeout(function () { if (setLive.textContent !== t) setLive.textContent = t; }, 150); }
  function setPrices(vs) { var cents = vs.reduce(function (a, v) { return a + Math.round(v.price * 100); }, 0); return { sum: cents / 100, cents: cents }; }
  function allOf(n) { return n === 2 ? 'both' : 'all ' + n; }
  function paintSetFoot() { paintSetFoot1(); var f = setd.querySelector('.slbag-setfoot'); if (f && f.offsetHeight) setd.style.scrollPaddingBottom = (f.offsetHeight + 12) + 'px'; }
  function paintSetFoot1() {
    var c = setCur; if (!c) return;
    var foot = setd.querySelector('.slbag-setfoot'); if (!foot) return;
    var vs = c.rows.map(function (s) { var v = s.p ? matchVariant(s) : null; return v && v.available ? v : null; });
    var todo = c.rows.filter(function (s, k) { return !vs[k]; });
    var n = c.rows.length, b = foot.querySelector('[data-setadd]'), msg = foot.querySelector('.slbag-msg'), tot = foot.querySelector('.slbag-stot');
    var failed = c.rows.filter(function (s) { return s.failed; });
    var soldOut = c.rows.filter(function (s) { return !s.failed && s.p && !s.p.variants.some(function (v) { return v.available; }); });
    if (!todo.length) {
      var pr = setPrices(vs), sale = Math.round(pr.cents * (100 - c.pct) / 100) / 100;
      tot.innerHTML = (n === 2 ? 'Both pieces' : 'All ' + n + ' pieces') + ': <s><span class="slbag-vh">was </span>' + money(pr.sum) + '</s> <b><span class="slbag-vh">now </span>' + money(sale) + '</b> with ' + c.pct + '% off at checkout';
      msg.textContent = '';
      sayInSet('Set ready: ' + money(sale) + ' for ' + allOf(n) + ' pieces with ' + c.pct + '% off at checkout.');
      b.disabled = false; b.textContent = 'Add ' + allOf(n) + ' to bag';
      return;
    }
    /* the subtitle already says what comes off, so the footer total waits until every piece is chosen */
    tot.textContent = '';
    b.disabled = true;
    if (failed.length || soldOut.length) {
      b.textContent = soldOut.length ? 'Set unavailable here' : 'Could not load the set';
      var t = [];
      if (soldOut.length) t.push(soldOut.map(function (s) { return s.name; }).join(', ') + (soldOut.length > 1 ? ' are' : ' is') + ' sold out, so the set cannot be added in one tap.');
      if (failed.length) t.push('We could not load ' + failed.map(function (s) { return s.name; }).join(', ') + ' here.');
      t.push('Use the link on ' + (failed.length + soldOut.length > 1 ? 'those pieces' : 'that piece') + ' to see it on its own page.');
      msg.textContent = t.join(' ');
      sayInSet(msg.textContent);
      return;
    }
    if (c.rows.some(function (s) { return !s.p && !s.failed; })) { b.textContent = 'Loading'; msg.textContent = 'Loading colors and sizes.'; sayInSet(msg.textContent); return; }
    var sizes = todo.filter(function (s) { return s.p && s.p.options.some(function (o, k) { return wearSize(o) && s.sel[k] == null; }); });
    b.textContent = sizes.length === todo.length ? (sizes.length > 1 ? 'Choose ' + sizes.length + ' sizes' : 'Choose a size') : 'Choose your options';
    /* the button already says what is left; the rows show which piece still has no size */
    msg.textContent = '';
    sayInSet(b.textContent + '.');
  }
  /* Shopify's image CDN resizes on request; the rows only need a small photo. */
  function thumb(u) { u = String(u || ''); return /^https:\/\/cdn\.shopify\.com\//.test(u) && !/[?&]width=/.test(u) ? u + (u.indexOf('?') > -1 ? '&' : '?') + 'width=160' : u; }
  function setRow(s) {
    var li = s.li, im = li.querySelector('img'), pr = li.querySelector('.slbag-price');
    s.onPaint = function (v, img, price, from) {
      img = thumb(img); if (img && im && im.getAttribute('src') !== img) im.setAttribute('src', img);
      if (pr) pr.textContent = price == null ? 'Sold out' : (from ? 'From ' : '') + money(price);
      if (price == null && !s.p.variants.some(function (x) { return x.available; })) s.root.innerHTML = '<a class="slbag-own" href="' + esc(s.url) + '">See this piece</a>';
      paintSetFoot();
    };
    function go(p) {
      if (setCur !== s.of) return;
      if (!p.handle) p.handle = s.handle;
      s.p = p;
      var onPage = [].filter.call(document.querySelectorAll('[data-slbag-pick][data-handle]'), function (el) { return canonHandle(el.getAttribute('data-handle')) === s.handle; })[0];
      var was = onPage && onPage.__slbagS && onPage.__slbagS.p ? onPage.__slbagS.sel : null;
      s.sel = was && was.length === p.options.length ? was.slice() : firstSel(p);
      paintPick(s);
    }
    var hit = variantBook && variantBook[s.handle];
    if (hit && hit.variants && hit.variants.length) { go(hit); return; }
    fetch('/.netlify/functions/shop-product?handle=' + encodeURIComponent(s.handle))
      .then(function (r) { if (!r.ok) throw new Error('lookup'); return r.json(); })
      .then(function (p) { if (p && p.variants && p.variants.length) go(p); else throw new Error('empty'); })
      .catch(function () { if (setCur !== s.of) return; s.failed = true; if (pr) pr.textContent = 'Could not load'; s.root.innerHTML = '<a class="slbag-own" href="' + esc(s.url) + '">Open this piece</a>'; paintSetFoot(); });
  }
  function openSet(el) {
    var d; try { d = JSON.parse(el.getAttribute('data-slbag-set') || ''); } catch (e) { d = null; }
    if (!d || !d.name || !Array.isArray(d.items) || d.items.length < 2) return;
    var c = setCur = { name: d.name, pct: d.pct > 0 && d.pct < 100 ? Number(d.pct) : setPctOf(d.name), rows: [] };
    var h = '<h3 id="slbagSetT">' + esc(d.name) + '</h3><p class="slbag-sub">Choose each piece below. ' + c.pct + '% comes off ' + allOf(d.items.length) + ' together at checkout.</p><ul class="slbag-srows">';
    d.items.forEach(function (x, k) {
      h += '<li class="slbag-srow" data-row="' + k + '"><div class="slbag-head">' + (x.i ? '<img alt="" width="64" height="80" src="' + esc(thumb(x.i)) + '"/>' : '') + '<div><h4 id="slbagS' + (inlineSeq + k + 1) + 'T">' + esc(x.n) + '</h4><div class="slbag-price"></div></div></div><div class="slbag-spk slbag-inl"></div></li>';
    });
    h += '</ul><div class="slbag-setfoot"><p class="slbag-stot"></p><button type="button" class="slbag-go" data-setadd="1" disabled>Loading</button><p class="slbag-msg"></p></div>';
    setd.querySelector('.slbag-in').innerHTML = h;
    var lis = setd.querySelectorAll('.slbag-srow');
    d.items.forEach(function (x, k) {
      var handle = canonHandle(x.h), bad = !/^[a-z0-9-]+$/.test(handle);
      var s = { failed: bad, inline: true, set: true, of: c, uid: 'slbagS' + (++inlineSeq), li: lis[k], root: lis[k].querySelector('.slbag-spk'), handle: handle, url: '/shop/products/' + handle, name: x.n || handle, img: x.i || '', p: null, sel: [] };
      if (bad) { s.url = '/shop'; s.root.innerHTML = '<a class="slbag-own" href="/shop">Find this piece in the shop</a>'; s.li.querySelector('.slbag-price').textContent = 'Could not load'; }
      c.rows.push(s);
    });
    openD(setd);
    paintSetFoot();
    variantWait.then(function () { if (setCur === c) c.rows.forEach(function (s) { if (!s.failed) setRow(s); }); });
    track('view_item_list', { item_list_id: 'set-' + slugOf(c.name), item_list_name: c.name, items: d.items.map(function (x, k) { return { item_id: canonHandle(x.h), item_name: x.n, index: k, item_list_id: 'set-' + slugOf(c.name), item_list_name: c.name }; }) });
  }
  setd.addEventListener('click', function (e) {
    var c = setCur; if (!c) return;
    var li = e.target.closest ? e.target.closest('.slbag-srow') : null;
    if (li) { var s = c.rows[Number(li.getAttribute('data-row'))]; if (s && s.p) onPick(s, e); return; }
    var add = e.target.closest ? e.target.closest('[data-setadd]') : null;
    if (!add || add.disabled) return;
    var vs = c.rows.map(function (s) { var v = s.p ? matchVariant(s) : null; return v && v.available ? v : null; });
    if (vs.some(function (v) { return !v; })) return;
    load();
    var full = c.rows.filter(function (s, k) { return bag.some(function (l) { return !l.out && !l.goods && String(l.id) === String(vs[k].id) && l.qty >= 20; }); });
    if (full.length) { var fm = setd.querySelector('.slbag-setfoot .slbag-msg'); if (fm) { fm.textContent = 'Your bag already holds the most we can add of ' + full.map(function (s) { return s.name; }).join(', ') + '.'; sayInSet(fm.textContent); } return; }
    mutate(function () { c.rows.forEach(function (s, k) { addLine(s, vs[k]); }); });
    var sid = 'set-' + slugOf(c.name);
    track('add_to_cart', { currency: 'USD', value: Math.round(setPrices(vs).cents * (100 - c.pct) / 100) / 100, items: c.rows.map(function (s, k) { return { item_id: s.p.handle, item_name: s.name, item_variant: vs[k].title, price: Math.round(vs[k].price * (100 - c.pct)) / 100, discount: Math.round(vs[k].price * c.pct) / 100, quantity: 1, item_list_id: sid, item_list_name: c.name }; }) });
    setCur = null;
    shut(setd);
    openDrawer();
  });
  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-slbag-set]') : null;
    if (!el) return;
    e.preventDefault();
    openSet(el);
  });
  function showSetButtons() { if (document.querySelectorAll) [].forEach.call(document.querySelectorAll('[data-slbag-set][hidden]'), function (b) { b.hidden = false; }); }

  window.ShoreBag = { open: openDrawer, count: count, addOut: addOut, addGoods: addGoods, mount: mount };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { mountAll(); showSetButtons(); }); else { mountAll(); showSetButtons(); }
})();
/* Mobile product pages: a fixed buy bar only after the buy button has scrolled away. It is out of flow, so it does not
   move the page. It never leaves ShoreList: it adds the chosen options to the bag, or brings the picker back into view.
   Until the on-page picker has loaded (or on a page without one) it stays hidden and the page's own links lead. */
(function () {
  var cta = document.querySelector('.pp-buy a.nav-book.buy');
  if (!cta || !window.matchMedia) return;
  var mq = window.matchMedia('(max-width: 820px)');
  var still = window.matchMedia('(prefers-reduced-motion: reduce)');
  var bar = document.createElement('button');
  bar.type = 'button';
  bar.className = 'pp-buybar';
  bar.hidden = true;
  var price = document.getElementById('ppPrice');
  var head = document.querySelector('.ev-nav');
  /* Right after the buy area in reading order, so keyboard and screen-reader users meet it next to the product.
     That puts it inside #main: position:fixed only holds while no ancestor sets transform, filter or contain, so keep
     those off .pp-grid and .pp-buy. #main's view-transition-name makes it a stacking context, so the bar's z-index
     counts only inside #main; product pages have no other fixed layer at the bottom (the bag is a top-layer dialog). */
  var buy = cta.closest ? cta.closest('.pp-buy') : null;
  if (buy && buy.parentNode) buy.parentNode.insertBefore(bar, buy.nextSibling); else document.body.appendChild(bar);
  function picker() { return document.querySelector('.pp-buy .slbag-inl'); }
  /* Options like a color or a towel size start on a sensible choice. Until the shopper has touched the picker, the bar
     shows them the choice instead of adding something they never saw. */
  var touched = false, looked = false;
  /* The first group that offers a real choice (more than one option), or null. */
  function choiceGroup(pk) {
    var groups = pk ? pk.querySelectorAll('[role="group"]') : [];
    for (var i = 0; i < groups.length; i++) if (groups[i].querySelectorAll('.slbag-opt:not([disabled])').length > 1) return groups[i];
    return null;
  }
  function blind(pk, go) { return !!go && !go.disabled && !touched && !!choiceGroup(pk); }
  function soldOut(go) { return !!go && go.hasAttribute('data-soldout'); }
  /* The pre-chosen option of the first real choice, which the bar shows instead of adding unseen. */
  function shown(pk) { var cg = choiceGroup(pk); return cg && (cg.querySelector('.slbag-opt[aria-pressed="true"]') || cg.querySelector('.slbag-opt:not([disabled])')); }
  function goBtn(pk) { return pk && pk.querySelector('.slbag-go[data-add]'); }
  function priceText() { return price ? price.textContent.replace(/\s+/g, ' ').trim().replace(/^From\b/, 'from') : ''; }
  function glide(el) { el.scrollIntoView({ behavior: still.matches ? 'auto' : 'smooth', block: 'center' }); }
  /* The first option still to choose; if every group has a choice (an option is sold out), the first open option. */
  function nextOpt(pk) {
    var groups = pk.querySelectorAll('[role="group"]'), next = null;
    for (var i = 0; i < groups.length && !next; i++) {
      if (!groups[i].querySelector('.slbag-opt[aria-pressed="true"]')) next = groups[i].querySelector('.slbag-opt:not([disabled])');
    }
    return next || pk.querySelector('.slbag-opt:not([disabled])');
  }
  function paint() {
    var pk = picker(), go = goBtn(pk), p = priceText();
    var word = !go || blind(pk, go) ? 'View options' : go.disabled ? go.textContent.replace(/\s+/g, ' ').trim() : 'Add to bag';
    /* A price helps beside "Add to bag" or "Choose ...", not beside "Sold out". */
    var text = p && !(go && go.disabled && !/^choose/i.test(word)) ? word + ' · ' + p : word;
    if (bar.textContent !== text) { bar.textContent = text; bar.setAttribute('aria-label', text.replace(' · ', ', ')); }
    return go || cta;
  }
  function tick() {
    var target = paint();
    var top = head ? Math.max(0, head.getBoundingClientRect().bottom) : 0;
    var gone = !target.isConnected || target.getBoundingClientRect().bottom <= Math.max(8, top);
    /* While the picker loads (or if it never does) the buy area's own links are the way in, so the bar waits. */
    var hide = !mq.matches || !gone || target === cta || soldOut(target);
    /* The shopper has seen a pre-chosen option once the bar brought it into view and the buy button is no longer above the header. */
    if (looked && !gone) { looked = false; touched = true; }
    /* Never drop keyboard focus to the page when the bar hides under it. */
    if (hide && !bar.hidden && document.activeElement === bar) {
      var pk = picker(), go = goBtn(pk);
      var spot = go && !go.disabled ? (blind(pk, go) ? shown(pk) : go) : pk && nextOpt(pk);
      (spot || cta).focus({ preventScroll: true });
    }
    if (bar.hidden !== hide) {
      bar.hidden = hide;
      document.documentElement.classList.toggle('pp-barup', !hide);
    }
  }
  var nudged = null, nudgeTimer = 0;
  bar.addEventListener('click', function () {
    var pk = picker(), go = goBtn(pk);
    if (!go) return;
    if (!go.disabled && !blind(pk, go)) { go.click(); return; }
    var preset = !go.disabled;
    var next = preset ? shown(pk) : nextOpt(pk);
    /* Bring the group itself into view: on a short screen the whole picker can be taller than the window. */
    glide(next && next.closest('[role="group"]') || pk);
    /* Once that choice has been brought into view it counts as seen (see tick), so a later tap adds it; a quick second tap does not. */
    if (preset) looked = true;
    if (next) {
      next.focus({ preventScroll: true });
      /* A tap shows no focus ring, so mark it for a moment: the pre-chosen option itself, or the sizes to choose from. */
      var grp = next.closest('[role="group"]'), cue = preset ? 'pp-nudge-seen' : 'pp-nudge';
      if (grp) {
        if (nudged) { clearTimeout(nudgeTimer); nudged.el.classList.remove(nudged.cue); }
        nudged = { el: grp, cue: cue }; grp.classList.add(cue);
        nudgeTimer = setTimeout(function () { grp.classList.remove(cue); nudged = null; }, 1800);
      }
    }
  });
  var queued = false;
  function soon() { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; tick(); }); }
  window.addEventListener('scroll', soon, { passive: true });
  window.addEventListener('resize', soon);
  document.addEventListener('slbagvariant', soon);
  /* Capture phase: the picker re-renders on a choice, which detaches the tapped option before a bubbling listener runs. */
  document.addEventListener('click', function (e) {
    if (!touched && e.target && e.target.closest && e.target.closest('.pp-buy .slbag-inl .slbag-opt')) touched = true;
  }, true);
  document.addEventListener('click', soon);
  if (mq.addEventListener) mq.addEventListener('change', tick);
  tick();
})();
