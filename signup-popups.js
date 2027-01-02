/* Shore Report and shop welcome sheets. Loaded after idle. Never blocks first paint. */
(function () {
  'use strict';
  if (window.__slPopups) return;
  window.__slPopups = true;

  var path = (location.pathname || '/').replace(/\.html$/, '').replace(/\/$/, '') || '/';
  if (/^\/(dashboard|success|guide-success|goods-success|offline|404|legal)/.test(path)) return;
  if (/checkout|\/cart\b|\/bag\b/.test(path)) return;

  var shop = path === '/shop' || path.indexOf('/shop/') === 0;
  var KEY_DONE = shop ? 'sl-shop-welcome-done' : 'sl-shore-report-done';
  var KEY_HIDE = 'sl-signup-hide-until';
  var KEY_SESSION = 'sl-signup-session';
  var shown = false;
  var lastFocus = null;

  function storeGet(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }
  function storeSet(key, value) {
    try { localStorage.setItem(key, value); } catch (e) {}
  }
  function sessionGet(key) {
    try { return sessionStorage.getItem(key); } catch (e) { return null; }
  }
  function sessionSet(key, value) {
    try { sessionStorage.setItem(key, value); } catch (e) {}
  }

  if (storeGet('sl-shore-report-done') || storeGet('sl-shop-welcome-done')) return;
  if (sessionGet(KEY_SESSION)) return;
  var hideUntil = parseInt(storeGet(KEY_HIDE) || '0', 10);
  if (hideUntil && Date.now() < hideUntil) return;

  function css() {
    if (document.querySelector('link[data-sl-pop]')) return;
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = '/signup-popups.css';
    link.setAttribute('data-sl-pop', '1');
    document.head.appendChild(link);
  }

  function trap(root, event) {
    if (event.key !== 'Tab') return;
    var nodes = root.querySelectorAll('a[href],button,input,select,textarea,[tabindex]:not([tabindex="-1"])');
    var list = [];
    for (var i = 0; i < nodes.length; i++) if (!nodes[i].disabled && nodes[i].offsetParent !== null) list.push(nodes[i]);
    if (!list.length) return;
    var first = list[0], last = list[list.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }

  function close(root, persist) {
    if (!root) return;
    root.hidden = true;
    document.documentElement.style.overflow = '';
    if (persist) {
      sessionSet(KEY_SESSION, '1');
      storeSet(KEY_HIDE, String(Date.now() + 14 * 24 * 60 * 60 * 1000));
    }
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function markSigned() {
    storeSet(KEY_DONE, '1');
    sessionSet(KEY_SESSION, '1');
  }

  function build() {
    css();
    var root = document.createElement('div');
    root.className = 'sl-pop';
    root.hidden = true;
    root.innerHTML = shop
      ? '<div class="sl-pop-scrim" data-close="1"></div><div class="sl-pop-card" role="dialog" aria-modal="true" aria-labelledby="sl-pop-h"><button type="button" class="sl-pop-close" aria-label="Close">×</button><p class="sl-pop-k">ShoreList shop</p><h2 id="sl-pop-h">15% off one eligible order</h2><p>Join shop emails and we will show the welcome code here. One use per customer. Codes do not combine.</p><form><label class="sr" for="sl-pop-email">Email address</label><input id="sl-pop-email" type="email" name="email" autocomplete="email" maxlength="254" required placeholder="you@email.com"><label class="sl-pop-consent"><input type="checkbox" name="consent" value="yes" required><span>Yes, I want ShoreList emails about new products, coastal offers and occasional reminders. I can unsubscribe at any time.</span></label><button type="submit">Get the welcome code</button><p class="sl-pop-msg" role="status" aria-live="polite" tabindex="-1"></p></form><p class="sl-pop-note"><a href="/legal">Privacy and terms</a></p></div>'
      : '<div class="sl-pop-scrim" data-close="1"></div><div class="sl-pop-card" role="dialog" aria-modal="true" aria-labelledby="sl-pop-h"><button type="button" class="sl-pop-close" aria-label="Close">×</button><p class="sl-pop-k">The Shore Report</p><h2 id="sl-pop-h">The 5 best things to do in Wilmington this weekend. Free every Thursday.</h2><p>A short local letter with the weekend, a ready itinerary and the beach conditions that matter.</p><form><label class="sr" for="sl-pop-email">Email address</label><input id="sl-pop-email" type="email" name="email" autocomplete="email" maxlength="254" required placeholder="you@email.com"><label class="sl-pop-consent"><input type="checkbox" name="consent" value="shore-report-v1" required><span>Send me The Shore Report by email.</span></label><button type="submit">Join</button><p class="sl-pop-msg" role="status" aria-live="polite" tabindex="-1"></p></form><p class="sl-pop-note"><a href="/legal">Privacy and terms</a></p></div>';
    document.body.appendChild(root);
    return root;
  }

  function open(root) {
    if (shown || !root) return;
    shown = true;
    sessionSet(KEY_SESSION, '1');
    lastFocus = document.activeElement;
    root.hidden = false;
    var email = root.querySelector('#sl-pop-email');
    if (email) email.focus();
  }

  function wire(root) {
    var form = root.querySelector('form');
    var email = root.querySelector('#sl-pop-email');
    var consent = root.querySelector('input[name="consent"]');
    var button = form.querySelector('button[type="submit"]');
    var msg = root.querySelector('.sl-pop-msg');
    var closeBtn = root.querySelector('.sl-pop-close');
    closeBtn.addEventListener('click', function () { close(root, true); });
    root.querySelector('.sl-pop-scrim').addEventListener('click', function () { close(root, true); });
    document.addEventListener('keydown', function (event) {
      if (root.hidden) return;
      if (event.key === 'Escape') { event.preventDefault(); close(root, true); }
      trap(root.querySelector('.sl-pop-card'), event);
    });
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var value = (email.value || '').trim();
      email.value = value;
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value) || value.length > 254) {
        msg.textContent = 'Please enter a valid email address.';
        email.focus();
        return;
      }
      if (!consent.checked) {
        msg.textContent = shop ? 'Please confirm that you want shop emails.' : 'Please confirm that you want The Shore Report by email.';
        consent.focus();
        return;
      }
      button.disabled = true;
      msg.textContent = 'Sending...';
      var endpoint = shop ? '/.netlify/functions/subscribe-shop' : '/.netlify/functions/subscribe-substack';
      var payload = shop
        ? { email: value, email_marketing_consent: 'yes', source: path }
        : { email: value, consent: consent.value, source: path };
      fetch(endpoint, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }).then(function (res) { return res.json().then(function (data) { return { res: res, data: data }; }); })
        .then(function (out) {
          button.disabled = false;
          if (!out.res.ok || !out.data || !out.data.ok) {
            msg.textContent = out.res.status === 429 ? 'Requests are temporarily limited. Please wait and try again.' : 'We could not confirm receipt. Your email is still here if you want to try again.';
            msg.focus();
            return;
          }
          markSigned();
          try { if (typeof window.gtag === 'function') window.gtag('event', 'popup_signup', { form_id: shop ? 'shop-welcome' : 'shore-report', page_path: path }); } catch (e) {}
          form.reset();
          if (shop) {
            msg.textContent = out.data.subscribed
              ? 'You are on the shop email list. Use SHOREWELCOME15 for 15% off one eligible Shopify order.'
              : 'Request received. Use SHOREWELCOME15 for 15% off one eligible Shopify order.';
          } else {
            msg.textContent = out.data.subscribed
              ? 'Check your email to confirm The Shore Report.'
              : 'Your request was received. Your subscription is not confirmed yet.';
          }
          msg.focus();
        }).catch(function () {
          button.disabled = false;
          msg.textContent = 'We could not confirm receipt. Check your connection and try again.';
          msg.focus();
        });
    });
  }

  function arm() {
    var root = build();
    wire(root);
    var opened = false;
    function maybe() {
      if (opened) return;
      if (document.querySelector('dialog[open]')) {
        setTimeout(maybe, 1200);
        return;
      }
      opened = true;
      open(root);
    }
    setTimeout(maybe, 4000);
    addEventListener('scroll', function onScroll() {
      var max = document.documentElement.scrollHeight - innerHeight;
      if (max > 0 && (scrollY / max) >= 0.3) { removeEventListener('scroll', onScroll); maybe(); }
    }, { passive: true });
    if (matchMedia('(pointer:fine)').matches) {
      document.addEventListener('mouseout', function onExit(event) {
        if (event.clientY <= 0) { document.removeEventListener('mouseout', onExit); maybe(); }
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arm);
  else arm();
})();
