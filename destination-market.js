/* Loads one ShoreList destination config. Page templates stay put.
   A future market is a new file in /destinations plus data-destination on the page.
   Nothing here is a secret. Prices stay the shared four-tier set. */
(function (root) {
  'use strict';
  var cache = {};
  function body() {
    return root.document && root.document.body;
  }
  function slug() {
    var el = body();
    var from = el && el.getAttribute('data-destination');
    return from || 'wilmington-nc';
  }
  function load(done) {
    var id = slug();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) { done(new Error('bad destination')); return; }
    if (cache[id]) { done(null, cache[id]); return; }
    if (typeof root.fetch !== 'function') { done(new Error('no fetch')); return; }
    root.fetch('/destinations/' + id + '.json', { credentials: 'same-origin' }).then(function (res) {
      if (!res.ok) throw new Error('destination ' + res.status);
      return res.json();
    }).then(function (data) {
      if (!data || !data.advertisingTiers) throw new Error('destination missing tiers');
      cache[id] = data;
      done(null, data);
    }).catch(function (err) { done(err || new Error('destination failed')); });
  }
  var api = { load: load, slug: slug };
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.SLDestination = api;
})(typeof window !== 'undefined' ? window : this);
