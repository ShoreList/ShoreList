(function () {
  'use strict';
  var form = document.getElementById('join');
  var message = document.getElementById('msg');
  if (!form || !message || typeof fetch !== 'function' || typeof AbortController !== 'function') return;
  var email = form.querySelector('[name="email"]');
  var consent = form.querySelector('[name="consent"]');
  var button = form.querySelector('button[type="submit"]');
  if (!email || !consent || !button) return;
  var idleLabel = button.textContent;
  var pending = null;
  var accepted = Object.create(null);
  var signup = form.closest ? form.closest('.wk-signup') : null;
  if (signup && typeof IntersectionObserver === 'function') {
    new IntersectionObserver(function (entries) {
      document.body.classList.toggle('wk-signup-in-view', entries[0].isIntersecting);
    }).observe(signup);
  }

  function say(text, focus) {
    message.textContent = text;
    if (focus) message.focus();
  }

  function finish(attempt, text, received) {
    if (pending !== attempt) return;
    clearTimeout(attempt.timer);
    pending = null;
    button.disabled = false;
    button.textContent = idleLabel;
    email.readOnly = false;
    consent.disabled = false;
    form.removeAttribute('aria-busy');
    if (received) {
      accepted[attempt.email] = true;
      form.reset();
      try {
        if (location.origin === 'https://shorelist.net' && typeof gtag === 'function') {
          gtag('event', 'weekly_signup_request_accepted', { form: 'shore_report_request' });
        }
      } catch (ignored) {}
      try { localStorage.setItem('sl-shore-report-done', '1'); } catch (ignored) {}
    }
    say(text, true);
  }

  function readResult(response) {
    if (!response || typeof response.json !== 'function') {
      return Promise.resolve({ ok: !!(response && response.ok), subscribed: false });
    }
    return response.json().then(function (data) {
      return { ok: !!(response.ok && data && data.ok !== false), subscribed: !!(data && data.subscribed) };
    }).catch(function () {
      return { ok: !!response.ok, subscribed: false };
    });
  }

  /* The native POST form stays usable when this enhancement is unavailable. */
  form.noValidate = true;
  form.addEventListener('submit', function (event) {
    event.preventDefault();
    if (pending) return;
    var value = email.value.trim();
    email.value = value;
    email.removeAttribute('aria-invalid');
    consent.removeAttribute('aria-invalid');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value) || value.length > 254 || (email.validity && !email.validity.valid)) {
      email.setAttribute('aria-invalid', 'true');
      say('Please enter a valid email address.', false);
      email.focus();
      return;
    }
    if (!consent.checked) {
      consent.setAttribute('aria-invalid', 'true');
      say('Please confirm that you want The Shore Report by email.', false);
      consent.focus();
      return;
    }
    if (accepted[value]) {
      say('Your request was already received on this page. Your subscription is not confirmed yet.', true);
      return;
    }
    var attempt = { email: value, controller: new AbortController(), timer: null };
    pending = attempt;
    button.disabled = true;
    button.textContent = 'Sending request...';
    email.readOnly = true;
    consent.disabled = true;
    form.setAttribute('aria-busy', 'true');
    say('Sending your request...', false);
    attempt.timer = setTimeout(function () {
      finish(attempt, 'We could not confirm receipt in time. Your request may have arrived. Your email is still here if you want to try again.', false);
      attempt.controller.abort();
    }, 15000);
    try {
      fetch('/.netlify/functions/subscribe-substack', {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: value,
          consent: consent.value,
          list: 'The Shore Report',
          source: '/weekly',
          _subject: 'The Shore Report signup request'
        }),
        signal: attempt.controller.signal,
        redirect: 'error'
      }).then(function (response) {
        if (pending !== attempt) return;
        return readResult(response).then(function (result) {
          if (pending !== attempt) return;
          if (result.ok && result.subscribed) {
            finish(attempt, 'Check your email to confirm The Shore Report.', true);
          } else if (result.ok) {
            finish(attempt, 'Your request was received. Your subscription is not confirmed yet.', true);
          } else if (response.status === 429) {
            finish(attempt, 'Requests are temporarily limited. Please wait a little before trying again. Your email is still here.', false);
          } else {
            finish(attempt, 'We could not confirm receipt. Your request may have arrived. Your email is still here if you want to try again.', false);
          }
        });
      }).catch(function () {
        finish(attempt, 'We could not confirm receipt. Check your connection before trying again. Your request may have arrived, and your email is still here.', false);
      });
    } catch (ignored) {
      finish(attempt, 'We could not send your request. Your email is still here. Please try again.', false);
    }
  });
})();
