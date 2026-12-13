(function () {
  'use strict';
  const DESTINATIONS = Object.freeze(['/business', '/advertise', '/shop', '/events']);
  const CHANNELS = Object.freeze([
    Object.freeze(['instagram', 'social', 'Instagram post']),
    Object.freeze(['facebook', 'social', 'Facebook post']),
    Object.freeze(['tiktok', 'social', 'TikTok post']),
    Object.freeze(['instagram', 'paid_social', 'Instagram ad']),
    Object.freeze(['facebook', 'paid_social', 'Facebook ad']),
    Object.freeze(['newsletter', 'email', 'Email newsletter']),
    Object.freeze(['print', 'qr', 'QR code or print'])
  ]);

  function build(destination, channel, name) {
    if (!DESTINATIONS.includes(destination)) throw new Error('Choose a ShoreList destination.');
    const values = typeof channel === 'string' && /^\d$/.test(channel) ? CHANNELS[Number(channel)] : null;
    if (!values) throw new Error('Choose where you’ll share this link.');
    const proposed = String(name || '').trim();
    if (proposed.length > 60 || /[@/?#:]/.test(proposed)) throw new Error('Use a short campaign name, not a URL or personal details.');
    const slug = proposed.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    if (!slug || slug.length > 60) throw new Error('Enter a short name with letters or numbers.');
    const url = new URL(destination, 'https://shorelist.net');
    url.searchParams.set('utm_source', values[0]);
    url.searchParams.set('utm_medium', values[1]);
    url.searchParams.set('utm_campaign', slug);
    return url.href;
  }

  function init(root) {
    const find = selector => root.querySelector('[data-si-campaign-' + selector + ']');
    const dest = find('destination'), channel = find('channel'), name = find('name');
    const generate = find('generate'), output = find('url'), copy = find('copy');
    const result = find('result'), status = find('status');
    if (![dest, channel, name, generate, output, copy, result, status].every(Boolean)) return;
    CHANNELS.forEach((values, i) => {
      const option = root.ownerDocument.createElement('option');
      option.value = String(i);
      option.textContent = values[2];
      channel.appendChild(option);
    });
    const reset = () => {
      output.value = '';
      result.hidden = true;
      status.textContent = '';
    };
    const create = () => {
      reset();
      try {
        output.value = build(dest.value, channel.value, name.value);
        result.hidden = false;
        status.textContent = 'Your tagged link is ready to copy.';
      } catch (error) {
        status.textContent = error.message;
        name.focus();
      }
    };
    generate.addEventListener('click', create);
    name.addEventListener('keydown', event => {
      if (event.key === 'Enter') { event.preventDefault(); create(); }
    });
    // Text input already emits input for edits. Its deferred change on blur must
    // not erase a link generated with Enter when the user reaches Copy.
    name.addEventListener('input', reset);
    for (const field of [dest, channel]) field.addEventListener('change', reset);
    copy.addEventListener('click', async () => {
      const value = output.value;
      if (result.hidden || !value) return;
      try {
        if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error('Clipboard unavailable');
        await navigator.clipboard.writeText(value);
        if (output.value === value) status.textContent = 'Link copied.';
      } catch {
        if (output.value !== value) return;
        output.focus();
        output.select();
        status.textContent = 'Link selected. Use your device’s Copy command.';
      }
    });
    root.hidden = false;
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = {build, init};
  if (typeof document !== 'undefined') document.querySelectorAll('[data-si-campaign-controls]').forEach(init);
})();
