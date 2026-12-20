/* ShoreList business enquiries. Form-service acceptance is not a booking or inbox receipt. */
(function () {
  'use strict';
  var d = document, ENDPOINT = 'https://formspree.io/f/xeevzzqd', TIMEOUT = 15000;
  function track(name, values) {
    try { if (location.origin === 'https://shorelist.net' && typeof gtag === 'function') gtag('event', name, values || {}); } catch (ignored) {}
  }
  function choose(field, value) {
    if (!field) return false;
    if (field.options) {
      for (var i = 0; i < field.options.length; i++) if (field.options[i].value === value) { field.value = value; return true; }
      return false;
    }
    return field.type === 'hidden' && field.defaultValue === value;
  }
  /* An offer link fills the form its own #anchor points to, so a page with two forms selects the right one. */
  function formFor(link) {
    var href = link.getAttribute('href') || '', target = href.charAt(0) === '#' && typeof d.getElementById === 'function' ? d.getElementById(href.slice(1)) : null;
    if (target && target.hasAttribute && target.hasAttribute('data-bz-form')) return target;
    return (target && target.querySelector && target.querySelector('[data-bz-form]')) || d.querySelector('[data-bz-form]');
  }
  d.addEventListener('click', function (event) {
    var link = event.target.closest && event.target.closest('[data-bz-pick]');
    if (!link) return;
    var form = formFor(link);
    if (!form || form.getAttribute('aria-busy') === 'true') return;
    var service = link.getAttribute('data-bz-pick');
    if (choose(form.elements.service, service)) {
      track('business_offer_select', { service: service });
      var first = form.querySelector('input[name="name"]');
      if (first) setTimeout(function () { first.focus(); }, 0);
    }
  });
  var enquiryRegion = d.body.classList.contains('sl-business') ? d.getElementById('start') : null;
  if (enquiryRegion && typeof IntersectionObserver === 'function') {
    new IntersectionObserver(function (entries) {
      d.body.classList.toggle('sb-enquiry-in-view', entries[0].isIntersecting);
    }).observe(enquiryRegion);
  }
  Array.prototype.forEach.call(d.querySelectorAll('[data-bz-form]'), function (form) {
    var status = form.querySelector('.bz-msg'), button = form.querySelector('button[type="submit"]');
    if (!status || !button || !form.elements.name || !form.elements.email) return;
    var pending = null, sent = false, started = false, label = button.textContent;
    var fixedService = form.elements.service && form.elements.service.type === 'hidden' ? form.elements.service.value : null;
    form.setAttribute('method', 'post');
    form.setAttribute('action', ENDPOINT);
    form.setAttribute('data-sl-lead-managed', 'true');
    status.setAttribute('tabindex', '-1');
    status.setAttribute('aria-atomic', 'true');
    /* Keep the HTML form's native POST and validation if enhancement is unavailable. */
    if (typeof fetch !== 'function' || typeof AbortController !== 'function') { form.noValidate = false; return; }
    form.noValidate = true;
    /* Count the first edit of each form once, so started and accepted enquiries can be compared. No field values are sent. */
    form.addEventListener('input', function () {
      if (started || sent) return;
      started = true;
      track('business_enquiry_start', { form: 'business_inquiry', form_id: form.id || '', service: form.elements.service ? String(form.elements.service.value) : '', page: location.pathname });
    });
    function say(text, focus) { status.textContent = text; if (focus) status.focus(); }
    function finish(attempt, accepted, text) {
      if (pending !== attempt) return;
      clearTimeout(attempt.timer);
      pending = null;
      form.removeAttribute('aria-busy');
      attempt.fields.forEach(function (item) { item.field[item.property] = item.before; });
      button.disabled = accepted;
      button.textContent = accepted ? 'Enquiry submitted' : label;
      if (accepted) {
        sent = true;
        form.reset();
        track('business_enquiry_request_accepted', { form: 'business_inquiry', form_id: form.id || '', service: attempt.service, page: location.pathname });
      }
      say(text, true);
    }
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (pending || sent) return;
      var value = function (name) { var field = form.elements[name]; return field ? String(field.value).trim() : ''; };
      var name = value('name'), email = value('email'), business = value('business'), message = value('message');
      ['name', 'email', 'business', 'message'].forEach(function (name) { if (form.elements[name]) form.elements[name].removeAttribute('aria-invalid'); });
      var messageMissing = form.elements.message && form.elements.message.required && !message;
      var invalid = !name || name.length > 100 ? 'name' : !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 254 || (form.elements.email.validity && form.elements.email.validity.typeMismatch) ? 'email' : business.length > 150 || (form.elements.business && form.elements.business.required && !business) ? 'business' : messageMissing || message.length > 2000 ? 'message' : null;
      if (invalid) {
        var messages = { name: 'Please add your name using 100 characters or fewer.', email: 'Please add a valid email address.', business: 'Please check your business name. It can contain up to 150 characters.', message: messageMissing ? 'Please add the public link.' : 'Please shorten your message to 2,000 characters or fewer.' };
        form.elements[invalid].setAttribute('aria-invalid', 'true');
        say(messages[invalid], false);
        form.elements[invalid].focus();
        return;
      }
      if (value('_gotcha')) { say('This request was not submitted. Please email rj@shorelist.net if you need help.', true); return; }
      var service = value('service'), serviceField = form.elements.service;
      if (!serviceField || (fixedService !== null && service !== fixedService) || !choose(serviceField, service)) { say('Please check the requested service and try again.', true); return; }
      var attempt = { service: service, controller: new AbortController(), timer: null, fields: [] };
      var data = { name: name, email: email, business: business, phone: value('phone'), service: service, budget: value('budget'), message: message, list: 'Business inquiry', source: location.pathname, _subject: 'ShoreList business inquiry: ' + service };
      pending = attempt;
      button.disabled = true;
      button.textContent = 'Sending enquiry...';
      form.setAttribute('aria-busy', 'true');
      Array.prototype.forEach.call(form.querySelectorAll('input:not([type="hidden"]), textarea, select'), function (field) {
        var property = field.tagName === 'SELECT' || field.type === 'checkbox' || field.type === 'radio' ? 'disabled' : 'readOnly';
        attempt.fields.push({ field: field, property: property, before: field[property] });
        field[property] = true;
      });
      say('Sending your enquiry...', false);
      attempt.timer = setTimeout(function () {
        finish(attempt, false, 'We could not confirm submission in time. Your enquiry may have arrived. Your details are still here. Please email rj@shorelist.net to check before sending again.');
        attempt.controller.abort();
      }, TIMEOUT);
      try {
        fetch(ENDPOINT, { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify(data), signal: attempt.controller.signal, redirect: 'error' }).then(function (response) {
          if (pending !== attempt) return;
          if (response.ok) {
            finish(attempt, true, 'Your enquiry reached our form service. We still need to review and confirm the details with you. No order, reservation, payment or subscription was created. If you do not hear back, email rj@shorelist.net.');
          } else if (response.status === 429) {
            finish(attempt, false, 'Requests are temporarily limited. Please wait before trying again. Your details are still here, or you can email rj@shorelist.net.');
          } else {
            finish(attempt, false, 'We could not confirm submission. Your enquiry may have arrived. Your details are still here. Please email rj@shorelist.net to check before sending again.');
          }
        }).catch(function () {
          finish(attempt, false, 'We could not confirm submission. Check your connection. Your enquiry may have arrived, and your details are still here. Please email rj@shorelist.net to check before sending again.');
        });
      } catch (ignored) {
        finish(attempt, false, 'We could not send your enquiry. Your details are still here. Please try again or email rj@shorelist.net.');
      }
    });
  });
})();
