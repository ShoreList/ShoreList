/* On-demand homepage discovery. The hero loader waits for this module and its styles. */
(function () {
  if (window.ShoreDiscovery) return;
  var d = document;
  var deck = d.getElementById('coast-map') || d.getElementById('hero-deck') || d.getElementById('hero');
  if (!deck || !window.CoastalKnowledge) return;
  var K = window.CoastalKnowledge;
  var form = d.getElementById('deck-ask');
  var input = d.getElementById('deck-q');
  var results = d.getElementById('deck-results');
  var answers = d.getElementById('deck-answers');
  var answerTitle = d.getElementById('deck-answer-title');
  var reply = d.getElementById('deck-reply');
  var note = d.getElementById('deck-note');
  var status = d.getElementById('deck-status');
  var submit = form && form.querySelector('button[type="submit"]');
  var revealAnimation = null;

  function route(title, text, url, kind) {
    return { title: title, text: text, url: url, kind: kind || 'spot' };
  }
  function fallback() {
    return { intent: 'general', cards: [
      route('Local guides', 'Browse Wilmington and the beaches by place or interest.', '/guide'),
      route('Plan your visit', 'Open the existing trip planner.', '/planner'),
      route('ShoreList Shop', 'Compare the listed goods, prices and options.', '/shop', 'shop')
    ] };
  }
  function indoorOptions(q) {
    var family = /\b(?:kid|kids|child|children|family|families)\b/.test(q);
    return { intent: 'rain', cards: [
      route('Museums and visitor details', 'Compare visitor information and check which parts of a visit are indoors.', '/things-to-do/museums'),
      family ? route('Kids and families', 'Check the family guide for age suitability and current visitor details.', '/guide/kids-families') :
        route('Plan your visit', 'Build your plan after checking opening information and travel time.', '/planner')
    ] };
  }
  function discovery(q) {
    var s = q.toLowerCase();
    if (/\boperator\b|\b(?:list|submit|add|sell)\b.{0,40}\b(?:tour|tours|experience|experiences|activity|activities)\b/.test(s)) {
      return { intent: 'operator', cards: [
        route('List an experience', 'Start with the information for tour and experience operators.', '/join'),
        route('Current experiences', 'See how experience listings appear on ShoreList.', '/things-to-do')
      ] };
    }
    if (/\b(?:advertise|advertising|promote|marketing|sponsor|sponsored|sponsorship)\b|\b(?:my|our) business\b/.test(s)) {
      return { intent: 'business', cards: [
        route('ShoreList Spotlight', 'Read the current pilot scope and start an enquiry.', '/business'),
        route('Placement details', 'See what the existing placement service includes.', '/advertise'),
        route('Why ShoreList', 'Review the approach before choosing a service.', '/why-shorelist')
      ] };
    }
    if (/\b(?:gift|gifts|shop|souvenir|souvenirs|shirt|crewneck|hoodie)\b/.test(s) && /\b(?:under|below|less than|up to|max(?:imum)?|budget|for)\s*(?:of\s*)?\$?\s*\d|\$\s*\d/.test(s)) {
      return { intent: 'budget', cards: [
        route('Gift guide', 'Compare the listed gift ideas and check their current prices.', '/gift-guide', 'shop'),
        route('Shop all goods', 'Check price, options and delivery before buying.', '/shop', 'shop'),
        route('Gift cards', 'See the amounts currently offered in the shop.', '/shop#gift-card', 'shop')
      ] };
    }
    if (/\bindoor(?:s)?\b/.test(s) || (/\brain(?:y|ing)?\b/.test(s) && /\b(?:day|kids?|children|famil(?:y|ies)|things|activities|ideas|plans?|do)\b/.test(s))) return indoorOptions(s);
    var tourRoutes = [
      [/\b(?:ghost|haunted)\b/, 'Ghost tours', '/things-to-do/ghost-tours'],
      [/\b(?:cruise|cruises)\b/, 'River cruises', '/things-to-do/river-cruises'],
      [/\bkayak(?:ing|s)?\b/, 'Kayak tours', '/things-to-do/kayak-tours'],
      [/\bsurf\b.*\b(?:lesson|lessons|school|class)\b/, 'Surf lessons', '/things-to-do/surf-lessons'],
      [/\bwalking tour(?:s)?\b/, 'Walking tours', '/things-to-do/walking-tours']
    ];
    for (var i = 0; i < tourRoutes.length; i++) {
      if (tourRoutes[i][0].test(s)) return { intent: 'tour', cards: [
        route(tourRoutes[i][1], 'Check the published details, dates and booking options.', tourRoutes[i][2], 'experience'),
        route('More experiences', 'Browse other activities before deciding.', '/things-to-do', 'experience')
      ] };
    }
    var pack = K.answer(q, { voiceMode: false, telemetry: telemetry() });
    if (!pack || !Array.isArray(pack.cards)) return fallback();
    if (pack.intent === 'rain') return indoorOptions(s);
    // Keep the shared answer engine intact. A weather or parking question does
    // not need an unrelated product recommendation in this navigation panel.
    pack.cards = pack.cards.filter(function (c) { return c && (c.kind !== 'shop' || pack.intent === 'shop'); });
    return pack;
  }
  function summary(intent) {
    var copy = {
      operator: 'Start with the operator page to enquire about listing an experience. Acceptance and details need separate confirmation.',
      business: 'Explore the current Spotlight pilot for your business. An enquiry starts a review; availability and terms are confirmed separately.',
      budget: 'Start with the gift guide and current shop prices. Compare the item price, delivery and any tax with your budget before buying.',
      shop: 'Explore coastal goods and gift cards. Check current price, options and delivery in the shop before buying.',
      tour: 'Explore the experience you have in mind, then check the listed dates and booking options.',
      tonight: 'Use the dated events listings and confirm the details with the organizer before going.',
      conditions: 'Open the beach report for available readings and their sources. Follow the instructions posted at the beach.',
      park: 'Start with the parking guide, then check the linked rules for the town you are visiting.',
      kids: 'Explore family activities and check each destination for current hours and suitability.',
      rain: 'Start with indoor options and check current opening information before you go.',
      history: 'Explore the relevant local pages and follow their source links for the details.',
      day: 'Use these pages as starting points, then check travel time and availability in the trip planner.'
    };
    return copy[intent] || 'Here are relevant ShoreList pages to help you choose. You can refine your question or open a starting point below.';
  }
  function safeRoute(url) {
    return typeof url === 'string' && /^\/(?!\/)[^\s\\<>]*$/.test(url);
  }
  function action(c) {
    if (c.url === '/business') return 'Explore Spotlight';
    if (c.url === '/advertise') return 'See placement details';
    if (c.url === '/join') return 'View operator information';
    if (c.url === '/shop#gift-card') return 'View gift cards';
    if (c.url === '/shop') return 'Browse the shop';
    if (c.url === '/gift-guide') return 'Browse gift ideas';
    if (c.url.indexOf('/shop/products/') === 0) return 'View product';
    if (c.url.indexOf('/events') === 0) return 'View event listings';
    if (c.url === '/wilmington-weather') return 'Open beach report';
    if (c.kind === 'experience') return 'View experience details';
    return 'Explore ' + c.title;
  }
  function card(c) {
    var art = d.createElement('article');
    art.className = 'res-card';
    if (c.img) {
      var img = d.createElement('img');
      img.src = c.img; img.alt = c.alt || c.title; img.width = 320; img.height = 200; img.decoding = 'async';
      art.appendChild(img);
    }
    var h = d.createElement('h3'); h.textContent = c.title; art.appendChild(h);
    var p = d.createElement('p');
    p.textContent = c.kind === 'shop' && c.price ? 'Check current price, options and availability in the shop.' : c.text;
    art.appendChild(p);
    var a = d.createElement('a'); a.href = c.url; a.textContent = action(c);
    a.setAttribute('aria-label', action(c) + ': ' + c.title); art.appendChild(a);
    return art;
  }
  function showAsk(q) {
    if (!results || !answers) return;
    q = String(q || '').trim().slice(0, 300);
    if (!q) {
      if (status) status.textContent = 'Enter a place, activity, gift or business question to find a starting point.';
      if (input) input.focus();
      return;
    }
    var pack;
    try { pack = discovery(q); } catch (e) { pack = fallback(); }
    var cards = pack.cards.filter(function (c) { return c && c.title && safeRoute(c.url); }).slice(0, 4);
    if (!cards.length) { pack = fallback(); cards = pack.cards; }
    results.textContent = '';
    cards.forEach(function (c) { results.appendChild(card(c)); });
    if (reply) reply.textContent = summary(pack.intent);
    if (note) note.textContent = 'Based on ShoreList pages. Check current details before you book, buy or visit.';
    answers.hidden = false;
    deck.classList.add('is-ask');
    if (d.body) d.body.classList.add('home-answers-open');
    if (submit) submit.setAttribute('aria-expanded', 'true');
    if (status) status.textContent = cards.length + ' starting points found. Results are ready below.';
    // Native, brief motion only after interaction. Reading and focus never
    // depend on the animation API, and reduced-motion is checked each time.
    try {
      if (revealAnimation) revealAnimation.cancel();
      if (answers.animate && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
        revealAnimation = answers.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 160, easing: 'ease-out' });
      }
    } catch (e) {}
    if (answerTitle) answerTitle.focus();
    else if (d.getElementById('deck-back')) d.getElementById('deck-back').focus();
    if (answers.scrollIntoView) answers.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  function telemetry() {
    return window.ShoreDeck ? window.ShoreDeck.telemetry() : {};
  }
  var back = d.getElementById('deck-back');
  function closeAsk() {
    deck.classList.remove('is-ask');
    if (d.body) d.body.classList.remove('home-answers-open');
    if (answers) answers.hidden = true;
    if (submit) submit.setAttribute('aria-expanded', 'false');
    if (status) status.textContent = 'Results closed. You can edit your question.';
    if (input) input.focus();
  }
  if (back) back.addEventListener('click', closeAsk);
  function closeOnEscape(e) {
    if (e.key === 'Escape' && answers && !answers.hidden) {
      e.preventDefault(); e.stopPropagation(); closeAsk();
    }
  }
  if (answers) answers.addEventListener('keydown', closeOnEscape);
  if (input) input.addEventListener('keydown', closeOnEscape);
  window.ShoreDiscovery = { showAsk: showAsk, closeAsk: closeAsk };
})();
