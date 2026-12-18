/* Local visibility tools for /business and /advertise.
   Planning math stays in the browser. It is an illustration, not a measured audience and not a promise.
   Category visit ratios are planning assumptions (ESTIMATE), not ShoreList traffic. */
(function (root) {
  'use strict';
  var CATEGORIES = {
    restaurant: { label: 'Restaurant/Bar', rate: 0.035, rateLabel: '3.5', tier: 'pilot' },
    retail: { label: 'Boutique/Retail', rate: 0.04, rateLabel: '4', tier: 'foundation' },
    charter: { label: 'Charter/Tour/Rental', rate: 0.06, rateLabel: '6', tier: 'growth' },
    stay: { label: 'Hotel/Vacation Rental', rate: 0.022, rateLabel: '2.2', tier: 'market_leader' },
    service: { label: 'Local Service', rate: 0.08, rateLabel: '8', tier: 'growth' }
  };
  var FIXES = {
    profile: 'Finish the public Google profile: categories, hours, photos and services.',
    reviews: 'Ask recent customers for a review this week, and reply to the latest ones.',
    site: 'Add a clear service page and local business structured data, and check the phone layout.',
    season: 'Publish this season\'s offer where visitors in town can already see it.',
    placement: 'Add a labeled ShoreList placement so people using the guide can find you.'
  };
  var QUESTIONS = ['profile', 'reviews', 'site', 'season', 'placement'];
  var TIER_SERVICE = {
    pilot: 'Spotlight founding pilot',
    foundation: 'Local Search and Maps Foundation',
    growth: 'Local Search and Recommendation Growth',
    market_leader: 'Wilmington Market Leader'
  };
  var TIER_CTA = {
    pilot: 'Request the $199 pilot',
    foundation: 'Request the Foundation package',
    growth: 'Request the Growth package',
    market_leader: 'Request the Market Leader package'
  };
  var TIER_NAME = {
    pilot: 'ShoreList Spotlight Pilot',
    foundation: 'Local Search & Maps Foundation',
    growth: 'Local Search & Recommendation Growth',
    market_leader: 'Wilmington Market Leader'
  };

  function money(n) {
    return '$' + Math.round(n).toLocaleString('en-US');
  }
  function recommendTier(baseTier, monthlyValue, goal) {
    var rank = { pilot: 1, foundation: 2, growth: 3, market_leader: 4 };
    var tier = rank[baseTier] ? baseTier : 'foundation';
    if (monthlyValue >= 8000) tier = 'market_leader';
    else if (monthlyValue >= 2500 && rank[tier] < rank.growth) tier = 'growth';
    if (goal < 15 && monthlyValue < 2500 && rank[tier] > rank.foundation) tier = 'foundation';
    return tier;
  }
  function plan(input) {
    var cat = CATEGORIES[input && input.category];
    var ticket = Number(input && input.ticket);
    var goal = Number(input && input.goal);
    if (!cat || !(ticket > 0) || !(goal > 0) || ticket > 100000 || goal > 5000) return null;
    var reach = Math.ceil(goal / cat.rate);
    var value = Math.round(ticket * goal);
    var tier = recommendTier(cat.tier, value, goal);
    return {
      category: cat.label,
      rateLabel: cat.rateLabel,
      reach: reach,
      visits: Math.round(goal),
      value: value,
      tier: tier
    };
  }
  function scorecard(answers) {
    if (!answers) return null;
    var score = 0;
    var gaps = [];
    for (var i = 0; i < QUESTIONS.length; i++) {
      var key = QUESTIONS[i];
      var value = Number(answers[key]);
      if (value !== 0 && value !== 10 && value !== 20) return null;
      score += value;
      if (value < 20) gaps.push({ id: key, missed: 20 - value, fix: FIXES[key] });
    }
    gaps.sort(function (a, b) {
      return b.missed - a.missed || QUESTIONS.indexOf(a.id) - QUESTIONS.indexOf(b.id);
    });
    var tier;
    if (score <= 40) tier = 'foundation';
    else if (score <= 70) tier = 'growth';
    else if (Number(answers.placement) < 20) tier = 'pilot';
    else tier = 'market_leader';
    return { score: score, wins: gaps.slice(0, 3), tier: tier };
  }

  function el(doc, tag, cls, text) {
    var node = doc.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }
  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }
  function tierButton(doc, tier) {
    var link = el(doc, 'a', 'sb-button', TIER_CTA[tier] || 'Request this package');
    link.href = '#enquire';
    link.setAttribute('data-bz-pick', TIER_SERVICE[tier] || TIER_SERVICE.foundation);
    return link;
  }
  function fillPlan(box, result) {
    var doc = box.ownerDocument;
    clear(box);
    if (!result) {
      box.appendChild(el(doc, 'p', 'sl-vis-empty', 'Enter a ticket above $0 and a monthly visitor goal to see the illustration.'));
      return;
    }
    var reach = el(doc, 'p', 'sl-vis-stat');
    reach.appendChild(el(doc, 'span', 'sl-vis-num', result.reach.toLocaleString('en-US')));
    reach.appendChild(el(doc, 'span', 'sl-vis-label', 'Illustrative discovery views to plan around'));
    var visits = el(doc, 'p', 'sl-vis-stat');
    visits.appendChild(el(doc, 'span', 'sl-vis-num', String(result.visits)));
    visits.appendChild(el(doc, 'span', 'sl-vis-label', 'Illustrative visits at your goal'));
    var value = el(doc, 'p', 'sl-vis-stat');
    value.appendChild(el(doc, 'span', 'sl-vis-num', money(result.value)));
    value.appendChild(el(doc, 'span', 'sl-vis-label', 'Your goal times your ticket, if those visits happened'));
    box.appendChild(reach);
    box.appendChild(visits);
    box.appendChild(value);
    box.appendChild(el(doc, 'p', 'sl-vis-suggest', 'Suggested package: ' + (TIER_NAME[result.tier] || 'Foundation') + '.'));
    box.appendChild(el(doc, 'p', 'sl-vis-why', 'Planning ratio for ' + result.category + ': about ' + result.rateLabel + ' visits for every 100 discovery views. A category starts at its usual package. At $2,500 the suggestion steps up to Growth when it began lower. At $8,000 it steps up to Market Leader. A goal under 15 visits, below $2,500, stays on a one-time package.'));
    box.appendChild(tierButton(doc, result.tier));
  }
  function fillScore(box, result) {
    var doc = box.ownerDocument;
    clear(box);
    if (!result) {
      box.appendChild(el(doc, 'p', 'sl-vis-empty', 'Answer all five checks to see a score.'));
      return;
    }
    var head = el(doc, 'p', 'sl-vis-stat');
    head.appendChild(el(doc, 'span', 'sl-vis-num', String(result.score)));
    head.appendChild(el(doc, 'span', 'sl-vis-label', 'out of 100'));
    box.appendChild(head);
    var list = el(doc, 'ol', 'sl-vis-wins');
    if (!result.wins.length) {
      box.appendChild(el(doc, 'p', null, 'No gap stood out in these five checks. A written scope can still confirm the details.'));
    } else {
      box.appendChild(el(doc, 'h3', null, 'Top quick wins'));
      result.wins.forEach(function (win) {
        list.appendChild(el(doc, 'li', null, win.fix));
      });
      box.appendChild(list);
    }
    box.appendChild(el(doc, 'p', 'sl-vis-suggest', 'Suggested package: ' + (TIER_NAME[result.tier] || 'Foundation') + '.'));
    box.appendChild(tierButton(doc, result.tier));
  }
  function readCalc(form) {
    var category = 'restaurant';
    var picked = form.querySelector('input[name="category"]:checked');
    if (picked) category = picked.value;
    return plan({
      category: category,
      ticket: form.elements.ticket ? form.elements.ticket.value : '',
      goal: form.elements.goal ? form.elements.goal.value : ''
    });
  }
  function readScore(form) {
    var answers = {};
    for (var i = 0; i < QUESTIONS.length; i++) {
      var key = QUESTIONS[i];
      var picked = form.querySelector('input[name="' + key + '"]:checked');
      if (!picked) return null;
      answers[key] = Number(picked.value);
    }
    return scorecard(answers);
  }
  function bindCalc(form) {
    var box = form.querySelector('[data-sl-calc-out]');
    var goalOut = form.querySelector('[data-sl-goal]');
    if (!box) return;
    var paint = function () {
      if (goalOut && form.elements.goal) goalOut.textContent = String(form.elements.goal.value);
      fillPlan(box, readCalc(form));
    };
    form.addEventListener('input', paint);
    form.addEventListener('change', paint);
    form.addEventListener('click', function (event) {
      if (event.target && event.target.closest && event.target.closest('button')) paint();
    });
    form.addEventListener('submit', function (event) { event.preventDefault(); paint(); });
    paint();
  }
  function bindScore(form) {
    var box = form.querySelector('[data-sl-score-out]');
    if (!box) return;
    var paint = function () { fillScore(box, readScore(form)); };
    form.addEventListener('change', paint);
    form.addEventListener('submit', function (event) { event.preventDefault(); paint(); });
  }
  function bindToggle(matcher) {
    var buttons = matcher.querySelectorAll('[data-sl-filter]');
    if (!buttons.length) return;
    var apply = function (mode) {
      if (mode === 'month') matcher.classList.add('is-month');
      else matcher.classList.remove('is-month');
      Array.prototype.forEach.call(buttons, function (button) {
        var on = button.getAttribute('data-sl-filter') === mode;
        button.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    };
    Array.prototype.forEach.call(buttons, function (button) {
      button.addEventListener('click', function () { apply(button.getAttribute('data-sl-filter')); });
    });
  }
  function applyDestination(doc, dest) {
    if (!dest || !dest.advertisingTiers) return;
    var tiers = dest.advertisingTiers;
    var prices = {
      pilot: tiers.pilotPrice,
      foundation: tiers.foundationPrice,
      growth: tiers.growthMonthlyPrice,
      market_leader: tiers.marketLeaderMonthlyPrice
    };
    if (typeof tiers.marketLeaderTitle === 'string' && tiers.marketLeaderTitle) {
      TIER_NAME.market_leader = tiers.marketLeaderTitle;
      TIER_SERVICE.market_leader = tiers.marketLeaderTitle;
    }
    Array.prototype.forEach.call(doc.querySelectorAll('[data-sl-price]'), function (node) {
      var amount = prices[node.getAttribute('data-sl-price')];
      if (typeof amount !== 'number') return;
      node.textContent = '$' + amount.toLocaleString('en-US') + (node.getAttribute('data-sl-price-suffix') || '');
    });
    if (dest.displayName) {
      Array.prototype.forEach.call(doc.querySelectorAll('[data-sl-market]'), function (node) {
        node.textContent = dest.displayName;
      });
    }
    if (tiers.marketLeaderTitle) {
      Array.prototype.forEach.call(doc.querySelectorAll('[data-sl-leader-name]'), function (node) {
        node.textContent = tiers.marketLeaderTitle;
      });
      Array.prototype.forEach.call(doc.querySelectorAll('select[name="service"] option[data-tier="market_leader"]'), function (opt) {
        opt.value = tiers.marketLeaderTitle;
        opt.textContent = tiers.marketLeaderTitle + ': $' + tiers.marketLeaderMonthlyPrice + ' a month';
      });
      Array.prototype.forEach.call(doc.querySelectorAll('[data-bz-pick][data-tier-pick="market_leader"]'), function (node) {
        node.setAttribute('data-bz-pick', tiers.marketLeaderTitle);
      });
    }
  }
  function bindBar(doc) {
    var bar = doc.querySelector('.sl-offer-bar');
    var hero = doc.querySelector('.sb-hero');
    if (!bar || !hero || typeof root.IntersectionObserver !== 'function') return;
    bar.classList.add('is-hidden');
    new root.IntersectionObserver(function (entries) {
      bar.classList.toggle('is-hidden', entries[0].isIntersecting);
    }).observe(hero);
  }
  function boot(doc) {
    bindBar(doc);
    Array.prototype.forEach.call(doc.querySelectorAll('[data-sl-calc]'), bindCalc);
    Array.prototype.forEach.call(doc.querySelectorAll('[data-sl-score]'), bindScore);
    Array.prototype.forEach.call(doc.querySelectorAll('[data-sl-matcher]'), bindToggle);
    if (root.SLDestination && typeof root.SLDestination.load === 'function') {
      root.SLDestination.load(function (err, dest) { if (!err) applyDestination(doc, dest); });
    }
  }
  var api = {
    categories: CATEGORIES,
    plan: plan,
    scorecard: scorecard,
    recommendTier: recommendTier,
    tierService: TIER_SERVICE
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.SLVisibility = api;
  if (root.document) {
    if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', function () { boot(root.document); });
    else boot(root.document);
  }
})(typeof window !== 'undefined' ? window : this);
