/* Shared front door for the command palette, Shore AI, and /planner.
   One index, one sessionStorage note, no account. Times on events are the
   listing times. Other times are labeled suggestions. Prices come only from
   the index. */
(function () {
  'use strict';
  if (window.ShoreFront) return;
  var KEY = 'sl-front';
  var items = null, loading = null;

  function esc(s) { return String(s == null ? '' : s); }
  function norm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function remember(patch) {
    try {
      var cur = JSON.parse(sessionStorage.getItem(KEY) || '{}');
      if (!cur || typeof cur !== 'object') cur = {};
      Object.keys(patch || {}).forEach(function (k) { cur[k] = patch[k]; });
      sessionStorage.setItem(KEY, JSON.stringify(cur));
    } catch (e) {}
  }
  function read() {
    try { var cur = JSON.parse(sessionStorage.getItem(KEY) || '{}'); return cur && typeof cur === 'object' ? cur : {}; }
    catch (e) { return {}; }
  }
  function load() {
    if (items) return Promise.resolve(items);
    if (loading) return loading;
    loading = fetch('/search-index.json', { credentials: 'same-origin' }).then(function (r) { return r.json(); })
      .then(function (j) { items = j.items || []; return items; })
      .catch(function () { items = []; return items; });
    return loading;
  }

  var CHIPS = [
    ['Tonight', 'tonight'],
    ['This weekend', 'this weekend'],
    ['Kids today', 'with kids today'],
    ['Date night', 'date night downtown'],
    ['Rainy day', 'rainy day'],
    ['Fishing charter', 'fishing charter'],
    ['Gifts under $25', 'gifts under $25'],
    ['Best beach now', 'which beach is best right now'],
    ['Free', 'free']
  ];

  /* Plain-language parser: dates, budgets, towns and intents. Deterministic rules over the
     ShoreList index, not a language model. */
  var TOWNS = [['wrightsville', /wrightsville|\bwb\b/], ['carolina beach', /carolina beach|\bcarolina\b|pleasure island/], ['kure', /\bkure\b|fort fisher/], ['downtown', /downtown|riverwalk|historic district/]];
  /* A budget the visitor typed. "kids under 5", "boat for up to 6" or "under 2 hours" is an age, a head count or a
     duration, not a budget, unless a $ or "dollars" says so; the first number that reads as money wins. */
  function budget(raw) {
    var res = [/(?:under|undr|udner|below|less? th[ae]n|max|up to|cheaper than|budget(?: of| is)?)\s*\$?\s*(\d{1,4})/g, /\$\s*(\d{1,4})\s*(?:or less|and under|max)\b/g, /\b(\d{1,4})\s*(?:dollars?|bucks)\s*(?:or less|and under|max)\b/g, /\$\s*(\d{1,4})(?![\d.,])/g, /\b(\d{1,4})\s*(?:dollars?|bucks)\b/g];   /* a figure written as money ("$20 gift", "30 bucks") is a budget on its own */
    var shop = /\bgifts?\b|\bshop|souvenir|sticker|\bshirts?\b|\bhats?\b|\btees?\b(?! times?)|hoodie|crewneck/.test(raw);
    var loose = null;
    for (var i = 0; i < res.length; i++) {
      var m;
      res[i].lastIndex = 0;
      while ((m = res[i].exec(raw))) {
        var before = raw.slice(0, m.index), after = raw.slice(m.index + m[0].length), n = +m[1];
        /* a figure written as money wins over a bare "up to 6" anywhere in the question, so "boat up to 6 under $300" reads $300 */
        if (m[0].indexOf('$') > -1 || /^\s*(?:dollars?|bucks|usd)\b/.test(after) || /dollars?|bucks/.test(m[0])) return n;
        if (/^\s*(?:years?|yrs?|y\/o|months?|hours?|hrs?|minutes?|mins?|days?|nights?|weeks?|miles?|mi\b|people|persons|guests|adults|kids|of us|in (?:our|the) group)\b/.test(after)) continue;
        if (!shop && /\bfor\s*$/.test(before) && /^up to/.test(m[0])) continue;
        if (!shop && n <= 18 && /(?:kids?|children|child|toddlers?|babies|baby|infants?|teens?|ages?|little ones)\s*$/.test(before)) continue;
        if (/(?:groups?|party of|family of)\s*$/.test(before) && /^(?:up to|max)/.test(m[0])) continue;
        loose = loose == null ? n : Math.max(loose, n);   /* of two bare figures, the larger is the budget: "up to 6 under 800" */
      }
    }
    return loose;
  }
  function parse(q) {
    var n = norm(q), raw = String(q || '').toLowerCase(), out = { when: '', max: null, town: '', intents: {} };
    if (/\btonight\b|this evening/.test(n)) out.when = 'tonight';
    else if (/\btoday\b|right now|\bnow\b/.test(n) && !/best|conditions|beach report|\bswim|rip current|surf report|\bwaves?\b/.test(n)) out.when = 'today';
    else if (/tomorrow/.test(n)) out.when = 'tomorrow';
    else if (/weekend|saturday|sunday/.test(n)) out.when = 'weekend';
    out.max = budget(raw);
    TOWNS.forEach(function (t) { if (!out.town && t[1].test(n)) out.town = t[0]; });
    if (!out.town && /\bpleasure island\b/.test(n)) out.town = 'carolina beach';   /* Pleasure Island is Carolina Beach and Kure Beach */
    var I = out.intents;
    if (/(best|which|where).*(beach|surf|swim)|beach (conditions|report)|best conditions|surf report|\bswim(?:ming)?\b(?! lessons?| class)|rip currents?|\bflag\b|\btide|\bweather\b/.test(n)) I.conditions = 1;
    if (/rainy|\brains?\b|raining|indoor|storm/.test(n)) I.rain = 1;
    if (/where to eat|\beat\b|food|dinner|lunch|brunch|coffee|restaurant|\bbar\b|drinks/.test(n)) I.picks = 1;
    if (/with kids|\bkids?\b|family|children|toddler|little ones/.test(n)) I.kids = 1;
    if (/\bfree\b/.test(n)) I.free = 1;
    if (/romantic|date night|\bdate\b|anniversary|couples?|honeymoon/.test(n)) I.romance = 1;
    if (/fishing|\bfish\b|charter|offshore|inshore/.test(n)) I.fishing = 1;
    if (/itinerary|plan (my|a|the)|one day|day trip|\bday in\b/.test(n)) I.plan = 1;
    if (/tonight|weekend|this week|happening|whats on|event|festival|concert|live music|\bshows?\b(?! (?:me|us)\b)/.test(n) || out.when) I.events = 1;
    if (/\bshop|\bgifts?\b|\bbuy\b|\bshirts?\b|\bhats?\b|hoodie|crewneck|\btees?\b|souvenir|sticker/.test(n)) I.shop = 1;
    if (/book|tour|lesson|rent|charter|waitlist|kayak|paddle|surf lesson/.test(n)) I.book = 1;
    return out;
  }
  function understand(q) {
    var p = parse(q), L = [], I = p.intents;
    var names = { conditions: 'live beach conditions', rain: 'rainy day', picks: 'food and drink', kids: 'good with kids', free: 'free', romance: 'date night', fishing: 'fishing', plan: 'day plan', shop: 'shop', book: 'bookable' };
    Object.keys(names).forEach(function (k) { if (I[k]) L.push(names[k]); });
    if (p.when) L.push({ tonight: 'tonight', today: 'today', tomorrow: 'tomorrow', weekend: 'this weekend' }[p.when]);
    if (p.max != null) L.push('under $' + p.max);
    if (p.town) L.push(p.town === 'downtown' ? 'downtown' : p.town.replace(/\b\w/g, function (c) { return c.toUpperCase(); }) + (p.town === 'kure' ? ' Beach' : p.town === 'wrightsville' ? ' Beach' : ''));
    return { labels: L, parsed: p };
  }
  function range(when) {
    var t = todayNY(), dow = utc(t).getUTCDay();
    if (when === 'today' || when === 'tonight') return [t, t];
    if (when === 'tomorrow') return [plus(t, 1), plus(t, 1)];
    if (when === 'weekend') { var fri = dow === 0 ? plus(t, -2) : dow === 6 ? plus(t, -1) : plus(t, (5 - dow + 7) % 7); return [dow >= 5 || dow === 0 ? t : fri, plus(fri, 2)]; }
    return null;
  }

  function intentOf(q) {
    if (/beach report|weather|tide|surf report|\bflag\b|\bwind\b/.test(q)) return 'conditions';
    if (/rainy|\brain\b/.test(q)) return 'rain';
    if (/where to eat|\beat\b|food|dinner|lunch|coffee|restaurant|\bbar\b/.test(q)) return 'picks';
    if (/with kids|\bkids\b|family|children/.test(q)) return 'kids';
    if (q === 'free' || /\bfree\b/.test(q)) return 'free';
    if (/tonight|weekend|event|festival|concert/.test(q)) return 'events';
    if (/\bshop|\bgifts?\b|\bbuy\b|\bshirts?\b|\bhats?\b/.test(q)) return 'shop';
    if (/book|tour|lesson|rent|charter|waitlist/.test(q)) return 'book';
    return '';
  }
  function bucket(it) {
    var url = it.url || '';
    if (it.t === 'page' && /wilmington-weather|\/surf|parking/.test(url)) return 'conditions';
    if (it.t === 'event' || /\/events/.test(url)) return 'events';
    if (/^\/shore-picks(?:-2026)?$/.test(url) || /\/shore-picks/.test(url) && /\beat\b|food|restaurants?|dinner|lunch|breakfast|brunch|coffee|cafes?|drinks/.test(norm((it.title || '') + ' ' + (it.kw || '')))) return 'picks';
    if (it.t === 'tour' || it.t === 'cat' || /waitlist/.test(url)) return 'book';
    if (it.t === 'shop' || /\/shop/.test(url)) return 'shop';
    return 'guides';
  }
  function dollars(s) {
    var m = String(s || '').match(/\$(\d+(?:\.\d+)?)/g), hi = null;
    if (!m) return hi;
    m.forEach(function (x) { var n = parseFloat(x.slice(1)); if (hi == null || n > hi) hi = n; });
    return hi;
  }
  function priceOf(it) {
    if (it.t === 'shop' && it.price !== '' && it.price != null && !isNaN(+it.price)) return +it.price;
    if (it.t === 'tour') return dollars(it.price);
    if (it.t === 'event') {
      if (/^free\b/i.test(it.tickets || '')) return 0;
      return dollars(it.tickets);
    }
    if (it.t === 'page' || it.t === 'cat') return 0;
    return null;
  }
  function cta(it) {
    if (!it) return 'View';
    if (it.t === 'tour') return 'Book';
    if (it.t === 'cat') return it.live > 0 ? 'Book' : 'Join waitlist';
    if (it.t === 'event') {
      var note = it.tickets || '';
      if (/^free\b/i.test(note)) return 'View';
      if (/ticket|admission|\$|registration/i.test(note)) return 'Get tickets';
      return 'View';
    }
    if (/waitlist/.test(it.url || '')) return 'Join waitlist';
    return 'View';
  }
  function linksFor(it) {
    if (it.t === 'cat' && !(it.live > 0)) return [['/waitlist', 'Join waitlist'], [it.url, 'View']];
    return [[it.url, cta(it)]];
  }
  /* word lists keep no inherited keys, so a typed word like "constructor" is only a word */
  function dict(o) { var d = Object.create(null); for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) d[k] = o[k]; return d; }
  function hasWord(hay, t) { return (' ' + hay + ' ').indexOf(' ' + t + ' ') > -1; }
  /* Synonyms: everyday words mapped onto the words our listings use. */
  var SYN = dict({
    swim: 'beach weather safety', swimming: 'beach weather safety', umbrella: 'umbrellas', hiking: 'nature trail', hike: 'nature trail', hikes: 'nature trail', stuffer: 'gift', stuffers: 'gifts', bird: 'birds wildlife birding', birdwatching: 'birds wildlife birding', cruise: 'cruise',
    kayaking: 'kayak', kayaks: 'kayak', canoe: 'kayak', paddling: 'paddleboard', paddleboarding: 'paddleboard', sup: 'paddleboard',
    dolphin: 'wildlife dolphin', dolphins: 'wildlife dolphin', birds: 'wildlife birding', birding: 'wildlife birding', turtles: 'wildlife turtle',
    blues: 'music', hoodie: 'hoodie fleece crewneck sweatshirt', hoodies: 'hoodie fleece crewneck sweatshirt', sweatshirts: 'sweatshirt crewneck fleece hoodie', toor: 'tour', toors: 'tours', riverboat: 'river cruises', riverboats: 'river cruises',
    boat: 'boat sailboat cruises', boats: 'boat sailboat cruises', sailing: 'sailboat', sail: 'sailboat', yacht: 'sailboat cruise', haunted: 'ghost apparition', spooky: 'ghost apparition', ghosts: 'ghost apparition', ghost: 'ghost apparition', goast: 'ghost apparition', cruiser: 'bike', cruisers: 'bike', theater: 'theatre', theaters: 'theatre', kayac: 'kayak', kayacs: 'kayak', kayacking: 'kayak', goasts: 'ghost apparition',
    historic: 'history', history: 'historic', historical: 'history', architecture: 'history architecture', bars: 'happy hour bar', drinks: 'happy hour bar', cocktails: 'speakeasy bar', pub: 'bar',
    biking: 'bike', bicycle: 'bike', cycling: 'bike', ebike: 'ebike bike', surfing: 'surf', jetski: 'jet ski', jetskis: 'jet ski', jetskiing: 'jet ski', surfboard: 'surf', fish: 'fishing', angling: 'fishing',
    food: 'eat restaurant', restaurants: 'eat restaurant', dinner: 'eat restaurant dinner', lunch: 'eat restaurant', brunch: 'eat brunch', coffee: 'coffee cafe',
    shirt: 'tee', shirts: 'tee', tshirt: 'tee', sweatshirt: 'crewneck', sweater: 'crewneck', cap: 'hat', souvenirs: 'souvenir', present: 'gift', presents: 'gift',
    massage: 'wellness spa', yoga: 'wellness yoga', photographer: 'photography', photos: 'photography', picnic: 'picnics', museum: 'museums', aquarium: 'aquarium museums',
    pet: 'pet dog', pets: 'pets dogs', pup: 'dog', pups: 'dogs', puppy: 'dog', puppies: 'dogs', doggy: 'dog', canine: 'dog',
    pizza: 'eat restaurant', tacos: 'eat restaurant', sushi: 'eat restaurant', seafood: 'eat restaurant', burger: 'eat restaurant', burgers: 'eat restaurant', bbq: 'eat restaurant', barbecue: 'eat restaurant', oysters: 'eat restaurant', shrimp: 'eat restaurant', beer: 'happy bar', brewery: 'happy bar', breweries: 'happy bar',
    film: 'film', movie: 'film', movies: 'film', concerts: 'music concert', concert: 'music concert'
  });
  /* Typo tolerance: a query word we do not know snaps to the closest word in the listings (one slip for short words, two for long). */
  var VOCAB = null, VSET = Object.create(null), TARGETS = [], SUBJ = Object.create(null);
  function known(w) { return !!VSET[w]; }
  function vocab(list) {
    if (VOCAB) return VOCAB;
    if (!list || !list.length) return [];   /* nothing loaded yet: build the word list on a later call */
    var v = Object.create(null);
    (list || []).forEach(function (it) { norm((it.title || '') + ' ' + (it.kw || '') + ' ' + (it.sub || '') + ' ' + (it.tags || []).join(' ')).split(' ').forEach(function (w) { if (w.length > 2 && !/^\d+$/.test(w)) v[w] = 1; }); });
    (list || []).forEach(function (it) { norm((it.title || '') + ' ' + (it.kw || '') + ' ' + (it.tags || []).join(' ')).split(' ').forEach(function (w) { if (w.length > 2 && !/^\d+$/.test(w)) SUBJ[w] = 1; }); });
    Object.keys(SYN).forEach(function (k) { v[k] = 1; SYN[k].split(' ').forEach(function (x) { v[x] = 1; }); });
    VSET = v; VOCAB = Object.keys(v);
    /* Respelling targets are narrower: words from listing titles and tags only, plus the everyday words in SYN. */
    var t = Object.create(null);
    (list || []).forEach(function (it) { if (it.t === 'event') return; norm((it.title || '') + ' ' + (it.tags || []).join(' ')).split(' ').forEach(function (w) { if (w.length > 3 && !/^\d+$/.test(w)) t[w] = 1; }); });
    Object.keys(SYN).forEach(function (k) { t[k] = 1; });
    TARGETS = Object.keys(t);
    return VOCAB;
  }
  function dist(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    var prev = [], cur = [], pp = [], i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur = [i]; var lo = i;
      for (j = 1; j <= b.length; j++) {
        var c = a[i - 1] === b[j - 1] ? 0 : 1;
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + c);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], pp[j - 2] + 1);
        if (cur[j] < lo) lo = cur[j];
      }
      if (lo > max) return max + 1;
      pp = prev; prev = cur;
    }
    return prev[b.length];
  }
  /* Real words we never "correct", even when no listing uses them: an honest empty result beats a wrong guess. */
  var GUARD = Object.create(null);
  ('hike hiking hikes trail trails walk walks walking wine wines winery tasting tastings beer beers brewery breweries cocktail tree trees hill hills ' +
   'toddler toddlers baby babies teen teens adult adults senior seniors pet pets dog dogs cat cats wedding weddings birthday party parties bachelor bachelorette ' +
   'fall autumn spring summer winter late early morning afternoon evening night nights cold warm hot snow wind windy storm ' +
   'hotel hotels motel resort resorts rental rentals park parks parking pool pools swim swimming spa golf tennis pickleball bowling arcade games ' +
   'movie cinema theater theatre dance dancing comedy show shows live music art arts gallery galleries class classes cooking lesson lessons ' +
   'pizza tacos seafood oyster oysters shrimp steak sushi vegan gluten bakery donut donuts candy chocolate cake dessert breakfast ' +
   'house home church cemetery fort lighthouse pier dock docks marina harbor bridge mansion castle ship lake river island ocean sand shell shells ' +
   'ferry train trains plane airport taxi shuttle drive driving horse horses horseback farm farms market markets festival fair parade fireworks ' +
   'christmas holiday holidays halloween thanksgiving easter quiet private group groups luxury romantic hidden view views sunset sunrise ' +
   'ticket tickets price prices cost deal deals coupon card cards map maps directions near nearby close open closed hours local locals ' +
   'under less than below above over camp camps spot spots kart karts karting rainy then them they place places dollars').split(' ').forEach(function (w) { GUARD[w] = 1; });
  /* everyday words one letter away from a listing word (chart and cart, host and ghost, line and linen) are real words, never typos */
  ('blues greens sands shorts cruiser cruisers heater heaters threaten threatens able aboriginal baird goat diver divers dived abstractions agnes ailing airline alive allocation ashore bach banksy bans barbs barks barns bats bears bids blanks bleach bleachers bleu boars boas boast boasts bother bots brainless bras breach breaches brewer brides bron brow browne bunch caddy cages caine camus cane caper capt carat carb carp carta carte cast chai chanel channeled chap char characters chart chongqing chopper christian christians clamp clams clap clive clover coat coats concerted concerto cove covert crap crewe crises daddy dangling deco deft diner distracts dogg dover driver emile ever exchanging famed farmed finch finer finishing firs fist flood flora flotation frame frida funding goats gould grounding hair handel handler handlers hanging hardy heard hell hendry historian historians hoard homer homey homie homme hose host hosts housed hover hunted hysterical incubated inner insulted joint joni lactation launch lien linden line linn lived liver lover maddy miley mille milne mont moth mother move mover moves oates oaths olive originate osage ouch ours overt padding paddy pandering partnered peat pelt pent pest pests peta pete petr phonograph photons piazza pickled pics pinch pint plain plank plano plant poet poets presented presenter presenters presently preset president presidents pricks prides pulp pump pumps rages recycling relocation represent represents resent riders ridges rivera roper rover rubles rulers sade safeguard scams schooling screw seater shad shard shelly shit shits shoe shoreline shortlist sicker signatory smile smurf snail sore soup sparking sparkling spook sprint stable stacy stan stateless stoned stoner stoney strand stray strip suffer suffers supp supt surfacing tabled tablet tale thee ther thrown ticker tone toot totem tournament tripp trope tumble tumblr unfriendly usage venous vents venues victories victorious wages waiter waking walter wandering watery wealthier weathered wellington width wield wilde winch witch woolf').split(' ').forEach(function (w) { GUARD[w] = 1; });
  var fixCache = Object.create(null);
  function fix(w, list) {
    if (w.length < 4 || /^\d+$/.test(w) || GUARD[w] || STOP[w]) return w;
    if (fixCache[w] != null) return fixCache[w];
    var V = vocab(list);
    if (known(w)) return (fixCache[w] = w);
    if (w.indexOf('f') > -1 && known(w.replace(/f/g, 'ph'))) return (fixCache[w] = w.replace(/f/g, 'ph'));
    if (/s$/.test(w) && known(w.slice(0, -1))) return (fixCache[w] = w.slice(0, -1));
    /* One slip (a missing, extra or swapped letter; a swapped-in different letter would turn real words into other words), two for 9+ letters. */
    var T = TARGETS, max = w.length >= 9 ? 2 : 1, best = w, bd = max + 1, sw = w.split('').sort().join('');
    for (var k = 0; k < T.length; k++) { if (max === 1 && T[k].length === w.length && T[k].split('').sort().join('') !== sw) continue; var d = dist(w, T[k], max); if (d < bd || (d === bd && T[k][0] === w[0] && best[0] !== w[0])) { bd = d; best = T[k]; if (!d) break; } }
    return (fixCache[w] = bd <= max ? best : w);
  }
  /* Spell-fix then expand synonyms; returns the query the engine actually reads. */
  function clean(q, list, exact) {
    var words = norm(q).split(' ').filter(Boolean).map(function (w) { return exact ? w : fix(w, list); });
    var out = [];
    words.forEach(function (w) { out.push(w); if (SYN[w]) SYN[w].split(' ').forEach(function (x) { if (out.indexOf(x) < 0) out.push(x); }); });
    if (/\bon the water\b/.test(norm(q))) 'kayak paddleboard sailboat cruises wildlife'.split(' ').forEach(function (x) { if (out.indexOf(x) < 0) out.push(x); });
    return out.join(' ');
  }
  /* Context and local learning: weather now, time of day, and which kinds of listing this visitor opens (kept on this device only). */
  var CTX = {};
  function setContext(c) { Object.keys(c || {}).forEach(function (k) { CTX[k] = c[k]; }); }
  var AFF = 'sl_affinity_v1';
  function kindOf(it) { return it.t === 'cat' || it.t === 'tour' ? (it.slug || it.t) : it.t; }
  function learn(it) {
    try { var m = JSON.parse(localStorage.getItem(AFF) || '{}'); var k = kindOf(it); m[k] = Math.min((m[k] || 0) + 1, 10); localStorage.setItem(AFF, JSON.stringify(m)); } catch (e) {}
  }
  function affinity() { try { return JSON.parse(localStorage.getItem(AFF) || '{}') || {}; } catch (e) { return {}; } }
  function forget() { try { localStorage.removeItem(AFF); } catch (e) {} }
  function score(it, q, tokens) {
    var title = norm(it.title), sub = norm(it.sub), kw = norm(it.kw || ''), tags = norm((it.tags || []).join(' '));
    var s = 0;
    if (title === q) s += 100;
    if (title.indexOf(q) === 0) s += 60;
    if (q && title.indexOf(q) > -1) s += 35;
    tokens.forEach(function (t) {
      if (t.length < 3) return;
      /* "victorian" finds "Victorians", a little below an exact word */
      var tp = t.length > 4 && !/s$/.test(t) && !known(t) ? t + 's' : '';   /* only for a word no listing spells as typed */
      function hv(h) { return hasWord(h, t) ? 1 : tp && hasWord(h, tp) ? 0.7 : 0; }
      s += 14 * hv(title) + 10 * hv(kw) + 8 * hv(tags) + 5 * hv(sub);
    });
    return s;
  }
  function boost(it, intent) {
    var b = bucket(it), hay = norm((it.title || '') + ' ' + (it.kw || '') + ' ' + (it.cat || '') + ' ' + (it.url || ''));
    var s = 0;
    if (intent === 'conditions' && b === 'conditions') s += 50;
    if (intent === 'events' && b === 'events') s += 40;
    if (intent === 'picks' && b === 'picks') s += 50;
    if (intent === 'book' && b === 'book') s += 36;
    if (intent === 'shop' && b === 'shop') s += 40;
    if (intent === 'rain') {
      if (/museum|indoor|theater|theatre|market|shore-picks|downtown/.test(hay)) s += 34;
      if (/surf|kayak|paddle|beach|fishing|jet/.test(hay)) s -= 30;
    }
    if (intent === 'kids' && /museum|nature|wildlife|family|kids/.test(hay)) s += 28;
    if (intent === 'free') {
      if (priceOf(it) === 0) s += 30;
      if (priceOf(it) > 0) s -= 24;
    }
    if (it.t === 'tour' && s > 0) s += 6;
    return s;
  }
  function suggestions(list) {
    var picks = [];
    (list || []).forEach(function (it) { if (it.t === 'tour') picks.push(it); });
    var wanted = ['Events', 'Shore Picks', 'Plan my day', 'Map', 'Wilmington, NC weather'];
    (list || []).forEach(function (it) { if (it.t === 'page' && wanted.indexOf(it.title) > -1) picks.push(it); });
    return picks;
  }
  /* The spelling the engine actually searched, when it differs from what was typed; the palette shows it with an undo. */
  var FILLER = Object.create(null);
  ('before after during are how any get got all out has who why was not too also only else other much many lot lots let lets kind maybe really place places spot spots options recommend suggestions suggest cool nice great top rated local locals visit visitors trip open close closer closest nearby happening going bored fun new first time our its was who whats anything everything somewhere ideas good awesome amazing popular famous worth must favorite favorites love loves people persons guests group groups').split(' ').forEach(function (w) { FILLER[w] = 1; });
  /* filler that can still be part of a name ("open mic", "new years", "first surfboard") stays searchable, it just never narrows */
  /* a requirement the visitor typed (access, pets) is never answered with general starting points */
  var NEEDS = /wheel ?ch[ai]+r|weelchair|accessib|accessab|acessib|\bada\b|handicap|mobility|stroller|\bpets?\b|\bdogs?\b|\bpups?\b|pupp(?:y|ies)|doggy|canine|service animal|allerg|gluten|glutn|vegan|vegn|vegen|vegetarian|kosher|halal/;
  var NEED_KINDS = [/wheel ?ch[ai]+r|weelchair|accessib|accessab|acessib|\bada\b|handicap|mobility/, /stroller/, /\bpets?\b|\bdogs?\b|\bpups?\b|pupp(?:y|ies)|doggy|canine|service animal/, /allerg/, /gluten|glutn/, /vegan|vegn|vegen/, /vegetarian/, /kosher/, /halal/];
  /* the needs a query names (access, pets, diet), so callers never answer it with listings that do not say so */
  function needs(q) { var n = norm(q).replace(/hot dogs?/g, ''); return NEED_KINDS.some(function (k) { return k.test(n); }); }
  var NAMEISH = dict({ open: 1, close: 1, 'new': 1, first: 1, time: 1, spot: 1, spots: 1, place: 1, places: 1, people: 1, persons: 1, guests: 1, group: 1, groups: 1 });
  var STOP = dict({ the: 1, and: 1, for: 1, with: 1, from: 1, this: 1, that: 1, your: 1, you: 1, what: 1, can: 1, find: 1, plan: 1, which: 1, today: 1, tonight: 1, cheap: 1, cheaper: 1, cheapest: 1, affordable: 1, budget: 1, tour: 1, tours: 1, weekend: 1, under: 1, best: 1, right: 1, now: 1, some: 1, things: 1, thing: 1, good: 1, build: 1, day: 1, one: 1, show: 1, please: 1, give: 1, tell: 1, know: 1, take: 1, there: 1, must: 1, see: 1, wife: 1, husband: 1, team: 1, have: 1, here: 1, where: 1, when: 1, want: 1, like: 1, about: 1, into: 1, more: 1, most: 1, very: 1, just: 1, them: 1, they: 1, their: 1, will: 1, would: 1, could: 1, should: 1, been: 1, were: 1, does: 1, doing: 1, going: 1, visiting: 1, around: 1, near: 1 });
  var LAST_FIX = '', LAST_FB = false, CORE_FB = false, CORE_STRAY = false;
  function lastFix() { return LAST_FIX; }
  /* true when the last search found no exact match and answered with general starting points */
  function lastFallback() { return LAST_FB; }
  /* Spelling help is a last resort: what the visitor typed is searched first, and a respelling is used (and shown, with an undo)
     only when the words as typed find nothing. Adding or dropping a plural s is silent. */
  function search(list, q, n, opts) {
    var src = list || items || [];
    LAST_FIX = ''; LAST_FB = false;
    if (!norm(q)) return suggestions(src).slice(0, n || 8);
    var plain = core(src, q, n, true), plainFb = CORE_FB, plainStray = CORE_STRAY;
    LAST_FB = plainFb;
    /* Respelling is opt-in (the search palette asks for it, with a visible notice) and only for short queries: a sentence is left as typed. */
    if (!(opts && opts.fix) || norm(String(q).toLowerCase().replace(/(?:under|below|up to|max|less than)\s*\$?\s*\d+|\$\s*\d+(?:\s*(?:or less|and under|max))?|\d+\s*(?:dollars?|bucks)(?:\s*(?:or less|and under|max))?|\btonight\b|\btoday\b|\bthis weekend\b|\btomorrow\b/g, ' ')).split(' ').filter(Boolean).length > 3) return plain;
    var changed = [], shown = String(q).trim().split(/\s+/).map(function (tok) {
      var c = norm(tok); if (!c || c.indexOf(' ') > -1) return tok;
      var f = fix(c, src);
      if (f === c || f + 's' === c || c + 's' === f) return tok;
      changed.push([c, f]); return tok.toLowerCase().replace(c, f);
    }).join(' ');
    if (!changed.length) return plain;
    var r = core(src, shown, n, true);
    /* When the words as typed already find something, a respelling wins only for long words (7+ letters) whose fix names the top result, like a town. */
    var sure = r.length && changed.every(function (x) { return x[0].length >= 7 && norm(r[0].title).indexOf(x[1]) > -1; });
    if (plain.length && !plainFb && !plainStray && !sure) return plain;
    /* a respelling that finds nothing exact either leaves the words as typed */
    if (!r.length || ((CORE_FB || CORE_STRAY) && plain.length)) return plain;
    LAST_FIX = shown; LAST_FB = CORE_FB;
    if (LAST_FB) LAST_FIX = '';
    return r;
  }
  var GENERIC = /^(?:sessions?|safe|safety|rentals?|rent|renting|rides?|class(?:es)?|lessons?|trips?|book|booking|reserve|hours|tickets?|deals?|experiences?|adventures?|things?|times?|days?|guided|guides?|private|outing|excursions?|spots?|places?|area|watching|watch|viewing|sightseeing|warm|cold|temperature|temp|wants?|wanted|learn|learning|learns|teach|weeks?|weekends?|today|tonight|tomorrow|small|little|minute|last|quick|unique|cute|thoughtful|setup|morning|mornings|afternoons?|evenings?)$/, RECIP = /^(?:mom|mother|moms|dad|father|fathers|dads|wife|husband|girlfriend|boyfriend|friends?|grandma|grandpa|sister|brother|son|daughter|parents|her|him|them|birthday|wedding|housewarming|christmas|anniversary|mothers|valentines?|graduation|retirement|hostess|stocking|stuffers?|presents?|teacher|boss|coworker|boys?|girls?|babys?|babies|toddlers?|teens?|teenagers?|teenage|teenaged|santa|secret|white|elephant|exchange|swap|dogs?|pets?|puppy|lovers?|years?|yrs?|olds?|ages?|aged)$/, PAD = /^(?:rentals?|rent|renting|rides?|trips?|things?|spots?|places?|area|experiences?|adventures?|outing|excursions?|sessions?|prices?|pricing|costs?|rates?)$/;
  /* the most common English words ("try", "way", "enough"): beside a word we do list, they are the sentence around it, not a thing we lack */
  var COMMON = Object.create(null); ('but his had her she than after him two make over think then back these because well said way even may need did being before off made still never those say down through last while such long look something use same used both every come three between always better help high little old since another own during again next each without against found big feel sure ever keep might put free second someone away left until few real called different having done however getting looking public care start already nothing change enough full live making read told yet bad four hard mean once including seen stop based believe call small took came far though try went yes actually later less run says thank everyone trying using following makes together whole five per working hope important least means within able early thanks young ago others talk given half mind often single become coming pay true almost known large lost several started taking win wrong along anyone matter pretty remember bit hit needs probably saying understand yeah comes looks past possible wanted cause due happy human move wait ask late leave saw special either low short stay taken buy rather reason soon third turn whether among check further myself yourself although asked living major behind easy gonna non quite six talking works according available final former ready sometimes bring current example heard meet chance across clear gave gets himself outside self cut held instead seems thinking wants fine hear rest running term beautiful goes miss strong especially include similar above common happened knew lead likely perfect personal share won happen hold inside online private weeks higher middle needed present sorry takes wish finally gone guess learn').split(' ').forEach(function (w) { COMMON[w] = 1; });
  /* a typo of a word the result itself shows ("srf" in Surf Lessons, "wrightsvile") is answered by it */
  function near(t, h) {
    return h.split(' ').some(function (w) {
      if (w.charAt(0) !== t.charAt(0) || w.length < t.length || w.length - t.length > 2 || t.length < 3) return false;
      if (w.length === t.length) { for (var d = 0, m = 0; m < w.length; m++) if (w.charAt(m) !== t.charAt(m)) d++; return d === 1; }
      for (var i = 0, j = 0; i < w.length && j < t.length; i++) if (w.charAt(i) === t.charAt(j)) j++;
      return j === t.length;
    });
  }
  function hayOf(it) { return norm((it.title || '') + ' ' + (it.sub || '') + ' ' + (it.kw || '') + ' ' + (it.cat || '') + ' ' + (it.area || '') + ' ' + (it.town || '') + ' ' + (it.url || '') + ' ' + (it.tags || []).join(' ')); }
  /* in a town, a holiday listing answers a christmas search and the other way round ("kure beach christmas" and the Holiday Whoobie Whatty) */
  var SEASON = dict({ christmas: 'holiday santa', holiday: 'christmas santa', holidays: 'christmas santa' });
  /* size, length and setting words only describe a tour; they never name a different listing ("small group tour", "city tour", "2 hour tour") */
  var SOFT = /^(?:tours?|small|smaller|large|larger|big|bigger|huge|city|old|town|towns|house|houses|home|homes|short|shorter|long|longer|half|full|day|days|hour|hours|minute|minutes|corporate|company|office|work|team|private|group|groups|guided|self|best|top|cheap|fun|easy|quick|fast|slow|morning|afternoon|evening|night|local|real|true|cool|great|good|popular|unique|special|different|other|new|first|whole|entire|one|two|three|four|five|six|people|persons|person|adults?|seniors?|elderly|family|families|kids?|children|teens?)$/;
  var NUMW = ['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  var MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  function inMonth(it, m) {
    var k = MONTHS.indexOf(m) + 1, a = String(it.start || ''), z = String(it.end || it.start || '');
    if (!k || !/^\d{4}-\d\d/.test(a)) return false;
    var ka = +a.slice(5, 7), kz = +z.slice(5, 7), ya = +a.slice(0, 4), yz = +z.slice(0, 4) || ya, span = (yz - ya) * 12 + kz - ka;
    if (span >= 11) return true;
    for (var i = 0; i <= span; i++) if ((ka - 1 + i) % 12 + 1 === k) return true;
    return false;
  }
  function core(src, q, n, exact) {
    q = String(q || '').replace(/^\s*(?:wilmington|wilm|ilm)(?:,? ?n\.?c\.?)?\s+(.*[a-z]{3,}.*)$/i, function (m, rest) { return /^(?:nc\b|n\.c\.|north carolina|weather|events|marathon|symphony|history|varsity|area)/i.test(rest.trim()) || /\bgifts?\b|\bpresents?\b|souvenir|shirts?\b|\btees?\b|hoodie|sweatshirt|crewneck|\bhats?\b|\bcaps?\b|\bmugs?\b|prints?\b|poster|ornament|merch|apparel|tote|pillow|towel|sticker|magnet|stocking/i.test(rest) ? m : rest; }).replace(/\bswim(?:ming)? (?:lessons?|class(?:es)?)\b/gi, 'lessons').replace(/\bdeep[ -]sea\b/gi, 'offshore').replace(/\bnorth carolina\b/gi, ' ').replace(/\bone tree hill\b|\bdawson'?s creek\b|\bsleepy hollow\b|\bfilming locations?\b/gi, 'film').replace(/\bstand ?up paddle(?: ?board(?:ing)?)?\b/gi, 'paddleboard').replace(/\b(?:live|web|beach|surf|pier) ?cams?\b/gi, 'webcam').replace(/\bx-?mas\b/gi, 'christmas').replace(/\b(?:when|if|while) it(?:'s| is)? (?:rains?|raining|pouring|storms?|storming)\b/gi, 'rainy').replace(/\brain or shine\b/gi, 'rain').replace(/(\S.*?)\b21 ?(?:and|&|or) ?(?:over|up|older)\b/gi, '$1 21').replace(/\bwhat (?:should|can|could|do|would|to)(?: i| we)? (?:get|buy)\b/gi, 'gift').replace(/\bstreet art\b/gi, 'mural').replace(/\bbeach cruisers?\b/gi, 'cruiser bike').replace(/\bairley\b/gi, 'airlie').replace(/\bknow before you go\b/gi, 'water safety').replace(/\b(?:hotels?|motels?|lodging|accommodations?|places? to stay|where to stay)\b/gi, 'lodging').replace(/\boutdoor dining\b|\bdining\b/gi, 'restaurant').replace(/\bmovies? in the park\b|\boutdoor movies?\b|\bmovies? (?:outside|outdoors)\b/gi, 'movies park').replace(/\b(?:my|our) (?:child|son|daughter|sons|daughters)\b|\bchild\b/gi, 'kids').replace(/\b(?:(party|family|group) of )?(two|three|four|five|six|seven|eight|nine|ten)\b(?=( (?:kids?|children|adults?|people|persons|guests|teens?|toddlers?|of us|years?)\b)?)/gi, function (m, g, w, after) { return g || after ? (g ? g + ' of ' : '') + (NUMW.indexOf(w.toLowerCase()) + 2) : m; }).replace(/\btour guides?\b/gi, 'tours').replace(/\bgolf karts?\b/gi, 'golf cart').replace(/\btide (?:charts?|tables?|times?|schedules?)\b/gi, 'tide').replace(/\bfish (?:tacos?|sandwich(?:es)?|fry|and chips|n chips)\b/gi, 'seafood restaurant').replace(/\bholidays? (tours?|walks?|walking tours?)\b/gi, 'christmas $1').replace(/\bjet (?:skee|skees|sky|skies|skis|skiing)\b|\bjetski(?:s|ing)?\b/gi, 'jet ski').replace(/^\s*(?:about|about us|about shorelist|faqs?)\s*$/i, 'faq').replace(/(?:^|\s)(?:a |the )?(?:5|10|15|21)k(?: (?:run|race|walk)s?)?(?=\s|$)/gi, ' marathon').replace(/\b(?:an? |my |our )?\d{1,2}[ -](?:years?|yrs?)[ -]olds?\b/gi, 'kids').replace(/\b(kids?|children|child)\s+(?:ages?|aged)\s+\d{1,2}(?:\s*(?:and|&|,|to|-)\s*\d{1,2})*\b/gi, '$1').replace(/\bhappy hours?\b/gi, 'happy').replace(/\bwhere (?:can|do|should|to) (?:i |we )?park\b|\bplaces? to park\b/gi, 'parking').replace(/\bhow (?:cold|warm|hot) is the (?:ocean|water)\b|\b(?:water|ocean|sea) temp(?:erature)?s?\b|\bis the (?:water|ocean) (?:warm|cold)\b/gi, 'weather').replace(/\bwhat time (?:is|does) (?:the )?sun ?(?:set|rise)s?\b|\bsun ?(?:set|rise) times?\b|\bwhen (?:is|does) (?:the )?sun ?(?:set|rise)s?\b|\b(?:will|is) it (?:going to |gonna )?(?:rain|storm)\b|\bweather forecast\b|\bforecast\b/gi, 'weather').replace(/\bpadd?(?:le|el|al) ?board(?:ing|ers?|s)?\b/gi, 'paddleboard').replace(/\b(?:(?:the )?(?:best|good|nice|closest|nearest|quiet|quietest|nearby|close) )?beach(?:es)? (?:near|close to|closest to|nearest(?: to)?|to|by|around|from) (?:me|here|us|wilmington|downtown|the city|town|(?:the )?riverwalk)\b|\b(?:closest|nearest) beach(?:es)?\b|^\s*(?:the )?(?:best|good|nice|quiet) beach(?:es)?\s*$|\b(?:what|which|where)(?:'s|s| is| are)? (?:the )?(?:best|good|nicest|nice|quietest|quiet|top) beach(?:es)?\b|\b(?:which|what) beach(?:es)? (?:is|are) (?:the )?(?:best|nicest|quietest|closest|nearest)\b/gi, 'beaches').replace(/\blodging (?:near|on|by|at|close to|next to|along) (?:the )?beach(?:es)?\b|\b(?:the )?beach(?:front|side)? lodging\b/gi, 'lodging').replace(/\b(?:things to do|activities|stuff to do|something to do|what to do) (?:near|by|on|at|close to) the beach(?:es)?\b/gi, 'beaches things to do').replace(/\bwith (?:a |an |my |our )?(?:baby|babies|newborns?|infants?)\b/gi, 'with kids').replace(/\bper (?:person|adult|head|ticket|kid|child|couple)\b|\bavailab(?:le|ility)\b/gi, ' ').replace(/\b(?:visitors?|travel|tourist|tourism|vacation|trip) (?:guides?|planner|planning)\b|\b(?:best|good) (?:time|times|month|season)(?: of (?:the )?year)? (?:to (?:visit|go|come)|for (?:a )?(?:visit|vacation|trip))\b|\bplan(?:ning)? (?:your |our |my |a |the |out )?(?:trip|vacation|visit)\b|\b(?:trip|vacation) plan(?:ning|ner)?\b|\bwhen to (?:go|visit|come)\b/gi, 'itinerary').replace(/\bafter (?:dinner|supper)\b/gi, 'night').replace(/\bbefore (?:dinner|supper|lunch|brunch)\b/gi, ' ').replace(/\bteen ?agers?\b|\bteenage(?:d)?\b/gi, 'teens').replace(/\bgrand(?:kids|children)\b/gi, 'kids').replace(/\b(?:my |our |the )?grandparents?\b/gi, ' ').replace(/\b(?:who|that)? ?(?:lives?|living|resides?) (in|at|on|near|by)\b/gi, ' $1 ').replace(/\b(?:girls?|guys|friends|ladies|mens?|womens?)'? (?:trip|weekend|getaway)\b/gi, 'itinerary').replace(/\b(?:drinking|drinks?|cocktails?|booze|boozy|bar|pub|beer|brewery|breweries|wine) (?:tours?|crawls?|walks?)\b|\bbar crawls?\b|\bpub crawls?\b/gi, 'happy tour').replace(/\b(?:public )?beach access(?:es)?\b/gi, 'beaches').replace(/\b(?:on the )?water (?:tours?|activities|activity|adventures?|excursions?|sports?|fun)\b|\bwater ?sports?\b|\bthings to do on the water\b/gi, 'tours watersport').replace(/\b(?:outdoor|outdoors|outside) (tours?|activities|adventures?|excursions?)\b/gi, 'tours outdoorsy').replace(/\bexcursions?\b|\bguided (?:trips?|outings?)\b/gi, 'tours').replace(/\bhaunted (?:houses?|homes?|mansions?)\b/gi, 'haunted').replace(/\b(historic|historical|victorian|old|antebellum) (?:homes?|houses?|mansions?)\b/gi, '$1 architecture').replace(/\bbed (?:and|&|n) breakfasts?\b|\bb ?& ?bs?\b|\bair ?bnbs?\b|\bvrbo\b|\bvacation rentals?\b|\bbeach rentals?\b/gi, 'lodging').replace(/\bbreakfast\b/gi, 'brunch').replace(/^(.*\S.*?)\s*\b(?:in |near |around |of |from )?(?:wilmington|wilmington,? ?n\.?c\.?|wilm|ilm)(?:,? ?n\.?c\.?)?\b\s*$/i, function (m, rest) { return /[a-z]{3,}/i.test(rest.replace(/\b(?:downtown|the|in|to|of|a|nc)\b/gi, '')) && !/\bdowntown\s*$/i.test(rest) && !/\bgifts?\b|\bpresents?\b|souvenir|shirts?\b|\btees?\b|hoodie|sweatshirt|crewneck|\bhats?\b|\bcaps?\b|\bmugs?\b|prints?\b|poster|ornament|merch|apparel|tote|pillow|towel|sticker|magnet|stocking/i.test(rest) ? rest : m; });   /* swim lessons are lessons, not a beach report */
    var nq = clean(q, src, exact);
    CORE_FB = false; CORE_STRAY = false;
    var p = parse(nq);
    p.max = parse(q).max;   /* a typed budget is read from the words as typed, so "$25 or less" keeps its $ */
    var I = p.intents, win = range(p.when), aff = affinity(), hour = nyHour();
    var stop = STOP;
    var words = nq.replace(/hot dogs?/g, 'hotdog').replace(/\blive bands?\b/g, 'music').replace(/\blive (music|shows?|jazz|blues|bands?|theat(?:er|re)s?|concerts?|performances?)\b/g, '$1').split(' ').map(function (w) { vocab(src); return w.length > 4 && /s$/.test(w) && !/^(?:blues|greens|sands|shorts)$/.test(w) && !known(w) && known(w.slice(0, -1)) ? w.slice(0, -1) : w; }), tokens = words.filter(function (t, i) { return t.length > 2 && !stop[t] && !(FILLER[t] && !NAMEISH[t]) && !(FILLER[t] && /^\d+$/.test(words[i - 1] || '')) && !/^\d+$/.test(t); }), intent = intentOf(nq), scored = [];
    /* a word like "rental" or "ride" beside a real subject only pads: "boat ride" should not pull in bike rides */
    /* an occasion ("christmas", "wedding") is who a gift is for only in a gift search; otherwise it is what they want to see */
    var giftQ = I.shop || /\b(?:gifts?|presents?|stocking|stuffers?|souvenirs?|buy)\b/.test(nq), isRecip = function (t) { return RECIP.test(t) && (giftQ || !/^(?:birthday|wedding|housewarming|christmas|anniversary|valentines?|graduation|retirement|santa|secret|white|elephant|exchange|swap|dogs?|pets?|puppy|lovers?)$/.test(t)); };
    /* a booking word with nothing else ("private tour", "book", "tour tickets") asks for our tours, not for a listing that happens to say it */
    if (tokens.length && tokens.every(function (t) { return /^(?:private|guided|group|groups|school|book|booking|bookings|books|reserve|reservations?|tickets?|deals?|outing|excursions?|sightseeing|people|persons|saturday|sunday|friday|weekend|today|tonight|tomorrow)$/.test(t); }) && tokens.some(function (t) { return !/^(?:saturday|sunday|friday|weekend|today|tonight|tomorrow)$/.test(t); })) tokens = [];
    var padT = tokens.filter(function (t) { return PAD.test(t); });
    if (tokens.some(function (t) { return !PAD.test(t) && !isRecip(t); })) tokens = tokens.filter(function (t) { return !PAD.test(t); });
    var order = { conditions: 6, events: 5, picks: 4, book: 3, shop: 2, guides: 1 };
    var specific = Object.keys(I).some(function (k) { return I[k] && k !== 'book'; }), cheap = /\b(cheap|cheapest|affordable|budget|inexpensive|cheaper)\b/.test(nq);
    var monQ = (nq.match(/\b(january|february|march|april|june|july|august|september|october|november|december)\b/) || [])[1] || '';
    /* Subject words (kayak, ghost, cruise) must appear in a result; modifier words (kids, cheap, weekend, a town) only re-rank. */
    var needQ = NEED_KINDS.filter(function (k) { return k.test(nq.replace(/hot dogs?/g, '')); });
    /* a dog in a gift search ("gift for a dog lover") is who it is for, not a pet rule */
    if (I.shop || /\bgifts?\b|\bpresents?\b/.test(nq)) needQ = needQ.filter(function (k) { return !k.test('dog'); });
    var MOD = /^(kids?|family|families|children|child|toddlers?|little|ones|cheap|cheaper|cheapest|affordable|budget|inexpensive|free|downtown|riverwalk|weekend|week|tonight|today|saturday|sunday|tomorrow|date|night|romantic|couples?|rainy|rain|rains|raining|rained|indoor|show|shows|indoors|gifts?|shop|buy|eat|food|dinner|lunch|brunch|events?|fun|something|our|two|wrightsville|carolina|kure|beach|wilmington|near|around|wanna|want|need|looking|ideas?|stuff|activities|activity|family|friendly|per|person|available|availability|open|teens?|january|february|march|april|june|july|august|september|october|november|december)$/;
    /* Only a word that names something in our listings (title, tags, keywords) can be a subject; filler such as "top", "local" or "are" never narrows. */
    vocab(src);
    /* who it is for ("gift for dad") ranks, but never narrows: a dad hat comes first, and other gifts still count */
    var subject = tokens.filter(function (t) { return !isRecip(t) && !(needQ.length && NEEDS.test(t)) && !/^(?:friendly|accessible|allowed|allow|bring)$/.test(t) && !MOD.test(t) && !FILLER[t] && (SUBJ[t] || SUBJ[t.replace(/s$/, '')] || SUBJ[t + 's']); });
    if (/\bpleasure island\b/.test(nq)) subject = subject.filter(function (t) { return t !== 'pleasure' && t !== 'island'; });
    var seasonQ = subject.some(function (t) { return SEASON[t]; });
    /* with a stated need, a word we cannot read (a typo, a place we do not list) is not dropped: the need alone never answers for it */
    var unread = needQ.length && tokens.some(function (t) { return !NEEDS.test(t) && !/^(?:friendly|accessible|allowed|allow|bring|hotdog)$/.test(t) && !MOD.test(t) && !FILLER[t] && !SYN[t] && !SUBJ[t] && !SUBJ[t.replace(/s$/, '')] && !SUBJ[t + 's']; });
    if (unread) return [];
    /* a word that names nothing we list ("helicopter", "zipline", a typo) means whatever we show is not an answer to it, so the caller labels it */
    var strayT = tokens.filter(function (t) { return !NEEDS.test(t) && !/^(?:friendly|accessible|allowed|allow|bring|hotdog|dollars?|bucks|usd|less|under|max|price|prices|cost|costs|adults?|people|persons|guests|group|party|than|each|per|person|more)$/.test(t) && !MOD.test(t) && !FILLER[t] && !SYN[t] && !SUBJ[t] && !SUBJ[t.replace(/s$/, '')] && !SUBJ[t + 's']; }), stray = strayT.length > 0;
    var need = subject.length && (needQ.length || p.town || p.max != null || p.when || Object.keys(I).some(function (k) { return I[k] && k !== 'book'; }));
    /* a question with no word to search on and nothing else to go by ("what should i do") gets the same starting points as an empty box */
    /* a bare number ("2026", "12345") matches only a listing that shows it, never the starting points */
    if (/^\d+(?: \d+)*$/.test(nq) && p.max == null) return src.filter(function (it) { return hasWord(norm(it.title || ''), nq); }).slice(0, n || 8);
    /* a plain tour search ("tours", "best tours", "water tours") shows every kind of tour we list, with our own bookable tours mixed in */
    if (/\btours?\b/.test(nq) && p.max == null && !p.when && !needQ.length && !nq.replace(/\b(?:tours?|best|top|rated|popular|guided|recommended|good|great|cool|fun|unique|sightseeing|near|nearby|me|in|around|wilmington|nc|what|which|are|is|the|do|you|have|a|an|of|any|some|all|list|show|watersport|outdoorsy|outdoor|outdoors|water|sports?|activities|things|to|on)\b/g, '').trim()) {
      var kidG = false, waterG = /watersport/.test(nq), outG = /outdoorsy/.test(nq);
      var CATS = waterG ? ['kayak-tours', 'river-cruises', 'sailboat-rides', 'wildlife-tours', 'jet-ski-rentals', 'fishing-charters', 'surf-lessons'] : outG ? ['wildlife-tours', 'kayak-tours', 'nature-walks', 'bike-tours', 'sailboat-rides', 'river-cruises', 'walking-tours', 'fishing-charters'] : ['wildlife-tours', 'ghost-tours', 'walking-tours', 'kayak-tours', 'river-cruises', 'film-tours', 'bike-tours', 'nature-walks', 'sailboat-rides', 'fishing-charters'];
      var cl = CATS.map(function (c) { return src.filter(function (it) { return it.t === 'cat' && (it.url || '').indexOf('/things-to-do/' + c) === 0; })[0]; }).filter(Boolean);
      var bt = waterG ? [] : src.filter(function (it) { return it.t === 'tour' && !(kidG && /\b21\b|happy hour|speakeasy|dive bar/.test(hayOf(it))) && !/sold out/.test(hayOf(it)); });
      if (outG) bt = [];
      var mix = [], ci = 0, bi = 0;
      while (ci < cl.length || bi < bt.length) { if (ci < cl.length) mix.push(cl[ci++]); if (ci < cl.length) mix.push(cl[ci++]); if (bi < bt.length) mix.push(bt[bi++]); }
      if (mix.length) return mix.slice(0, n || 8);
    }
    if (!tokens.length && !specific && !p.when && !p.town && p.max == null && !needQ.length) {
      var sg = suggestions(src);
      if (/\bteen|\bkids?\b|children|family|toddler|\bbab(?:y|ies)\b|infant|newborn/.test(nq)) sg = sg.filter(function (it) { return !/\b21\b|happy hour|speakeasy|dive bar/.test(hayOf(it)); });
      /* "things to do" names our guide page, so it leads the starting points */
      if (/\bthings to do\b|\bwhat to do\b/.test(nq)) { var guide = src.filter(function (it) { return it.t === 'page' && it.url === '/things-to-do'; }); sg = guide.concat(sg.filter(function (it) { return guide.indexOf(it) < 0; })); }
      return sg.slice(0, n || 8);
    }
    function run(strict) {
    scored = [];
    src.forEach(function (it) {
      var b = bucket(it), price = priceOf(it), hay = hayOf(it);
      /* A food guide for a named beach is not an exact downtown answer. The
         general food hubs stay available; unrelated family guides get no food boost. */
      if (I.picks && b === 'picks') {
        var placeText = norm((it.title || '') + ' ' + (it.area || '') + ' ' + (it.town || '') + ' ' + (it.url || ''));
        if (p.town && TOWNS.some(function (town) { return town[0] !== p.town && town[1].test(placeText); }) && !TOWNS.some(function (town) { return town[0] === p.town && town[1].test(placeText); })) return;
        if (/\bdinner\b/.test(nq) && /breakfast|brunch|coffee/.test(hay) && !/dinner|lunch|restaurants?/.test(hay)) return;
      }
      /* hard filters: a budget or a date the visitor typed is never ignored */
      if (p.max != null && (price == null || price > p.max)) return;
      if (p.max != null && (it.t === 'page' && !(I.picks && b === 'picks') || it.t === 'cat' && !subject.length)) return;   /* a guide page has no price, and a category alone is not a price, so neither answers a budget by itself */
      if (win && it.t === 'event' && !overlaps(it, win[0], win[1])) return;
      if (p.when === 'tonight' && it.t === 'event' && it.time && mins(it.time) != null && mins(it.time) < 900) return;
      if (I.shop && p.max != null && it.t !== 'shop') return;
      if (I.fishing && !/fishing|charter|pier|inshore|offshore|angler/.test(hay)) return;
      if (needQ.length && !needQ.every(function (k) { return k.test(hay); }) && !(I.picks && b === 'picks')) return;   /* an access, pet or diet need is matched only by a listing that says so */
      if (!I.shop && it.t === 'shop' && (I.kids || I.rain || I.romance || I.plan || I.events || I.conditions || I.picks)) return;
      var text = score(it, nq, tokens), s = text + boost(it, intent);
      /* gear only answers a search that names it: a town plus an activity, or "things to do", is not a shopping question */
      if (it.t === 'shop' && !I.shop && (p.town && subject.length && !subject.some(function (t) { var tt = norm(it.title || ''); return hasWord(tt, t) || hasWord(tt, t + 's') || hasWord(tt, t.replace(/s$/, '')); }) || /\bthings to do\b|\bwhat to do\b|\bactivities\b/.test(nq))) return;
      if (!subject.length && !strayT.length && /\btours?\b/.test(nq) && it.t === 'tour' && (!p.town || hay.indexOf(p.town) > -1)) s += 30;   /* "tour tickets for saturday": our bookable tours first */
      /* the ride or rental they named, in a listing that matches the rest ("boat ride" and Sailboat Rides), ranks first */
      if (text && padT.length && padT.some(function (w) { var tt = norm(it.title || ''); return hasWord(tt, w) || hasWord(tt, w + 's') || hasWord(tt, w.replace(/s$/, '')); })) s += 6;
      /* relevance floor: a plain search never pads results with listings that share no word with it */
      if (!text && tokens.length && !specific && !p.when && !p.town && p.max == null) return;
      if (strict && !(I.picks && b === 'picks' && /\beat\b|\bfood\b|restaurants?/.test(nq)) && !(I.plan && /day trip|itinerary/.test(nq) && it.t === 'page' && /plan your trip/.test(hay)) && !(p.town && seasonQ && it.t === 'page' && /\/events/.test(it.url || '') && hay.indexOf(p.town) > -1) && !subject.some(function (t) { return (p.town && SEASON[t] && SEASON[t].split(' ').some(function (a) { return hasWord(hay, a); })) || hasWord(hay, t) || hasWord(hay, t + 's') || (t.length > 3 && /s$/.test(t) && hasWord(hay, t.slice(0, -1))); })) return;
      if (it.t === 'cat' && text >= 14) s += 8;
      /* a title that holds every word they typed ("revolution walking tour") is the listing they mean */
      if (text && tokens.filter(function (t) { return !MOD.test(t); }).length > 1 && tokens.every(function (t) { if (MOD.test(t)) return true; var tt = norm(it.title || ''); return hasWord(tt, t) || hasWord(tt, t + 's') || hasWord(tt, t.replace(/s$/, '')); })) s += 14;
      if (cheap && (it.t === 'tour' || it.t === 'shop' || it.t === 'event') && price != null) s += price === 0 ? 16 : (price != null && price <= 40 ? 12 : (price != null && price > 90 ? -8 : 0));
      if (I.kids && /museum|nature|wildlife|family|kids|all ages|aquarium|garden|science|children/.test(hay)) s += 28;
      if (/sold out/.test(hay) && !subject.some(function (t) { return hasWord(norm(it.title || ''), t); })) s -= 60;   /* in a broad search, a sold-out listing still shows, below ones they can book */
      if ((I.kids || /\bteen|\bkids?\b|children|family|toddler|\bbab(?:y|ies)\b|infant|newborn/.test(nq)) && /\b21\b|happy hour|speakeasy|dive bar/.test(hay) ) { if (/speakeasy|happy|dive bar|\bbars?\b/.test(nq) && !/\bhappy tour\b/.test(nq)) s -= 40; else return; }   /* a kids, teen or family search never shows 21+ tours unless it names one */
      if (I.rain) { if (/museum|indoor|theater|theatre|market|shore picks|ghost|gallery/.test(hay)) s += 30; if (/surf|kayak|paddle|beach chair|fishing|jet/.test(hay) && !subject.some(function (t) { return hasWord(hay, t) || hasWord(hay, t + 's') || hasWord(hay, t.replace(/s$/, '')); })) s -= 40; }
      if (I.romance && b !== 'guides' && b !== 'conditions') { if (/sunset|riverwalk|downtown|wine|happy hour|music|dinner|garden|art|theatre|theater|cruise|21/.test(hay)) s += 30; if (/kids|children|santa|storytime|reading with/.test(hay)) s -= 30; if (/remembrance|memorial|vigil/.test(hay)) s -= 20; }
      if (I.fishing) { if (/fishing|charter|pier|inshore|offshore|angler/.test(hay)) s += 60; else s -= 6; }
      if (I.picks && b === 'picks' && (!/\btours?\b/.test(nq) || /\beat\b|food|dinner|lunch|brunch|restaurant/.test(nq))) s += 30;   /* "dive bar tour" asks for the tour, not the food guide */
      if (I.shop && b === 'shop') s += 34;
      if (I.shop && /gift/.test(nq) && it.t === 'shop') s += 10;
      if (I.shop && /gift|souvenir|present/.test(nq) && b !== 'shop') s -= 25;   /* a gift question is answered by the shop first */
      if (I.events && b === 'events') s += (p.when ? 34 : 18);
      if (I.book && (it.t === 'tour' || it.t === 'cat')) s += 14;
      if (I.plan && it.t === 'page' && /planner|plan my day|plan your trip/.test(hay)) s += 80;
      if (I.conditions && b === 'conditions') s += 40;
      if (p.town && hay.indexOf(p.town) > -1) s += 22;
      if (monQ && (it.t === 'event' && inMonth(it, monQ) || it.t === 'page' && /\bby month\b/i.test(it.title || '') && !p.town)) s += 26;   /* a month they name ("in december") ranks what is on then, and never narrows to listings that print the word */
      if (it.t === 'page' && /parking/.test(it.url || '') && !/\bpark/.test(nq)) s -= 30;   /* the parking guide answers parking, not every downtown question */
      if (p.max != null && price != null) s += 12;
      if (p.max != null && !subject.length && it.t === 'tour') s += 20;   /* a budget alone: bookable tours that fit come first */
      if (win && it.t === 'event') s += it.verified ? 8 : 4;
      if (s <= 0) return;
      if (CTX.rain && !I.conditions) { if (/museum|indoor|theater|theatre|gallery|market|ghost/.test(hay)) s += 8; if (/kayak|paddle|surf|jet ski|beach chair/.test(hay)) s -= 8; }
      if (!p.when && hour >= 16 && it.t === 'event' && win === null && it.start === todayNY()) s += 6;
      s += Math.min(aff[kindOf(it)] || 0, 6);
      s += (order[b] || 0) * 0.01;
      scored.push({ it: it, s: s });
    });
    }
    run(need);
    if (need && !needQ.length && !scored.length && !subject.some(function (t) { vocab(src); return known(t) || known(t.replace(/s$/, '')); })) run(false);
    /* a dated search for something we list but not on that date ("theatre tonight") shows what is on then, labeled as not an exact match */
    if (need && p.when && p.max == null && !needQ.length && !scored.length) { run(false); if (scored.length) CORE_FB = true; }
    /* an open question made only of everyday words ("where can i go", "how much") gets the best starting points, not an empty list */
    if (!scored.length && p.max == null && !p.when && !subject.length && !NEEDS.test(nq.replace(/hot dogs?/g, '')) && nq.split(' ').some(function (t) { return FILLER[t] || STOP[t]; })) {
      /* a leftover word we do not know ("pizza", "helicopter") means this is not an answer, so the caller says so */
      CORE_FB = nq.split(' ').some(function (t) { return t.length > 2 && !STOP[t] && !FILLER[t] && !MOD.test(t) && !/^\d+$/.test(t); });
      return suggestions(src).filter(function (it) { return !/\bteen|\bkids?\b|children|family|toddler|\bbab(?:y|ies)\b|infant|newborn/.test(nq) || !/\b21\b|happy hour|speakeasy|dive bar/.test(hayOf(it)); }).slice(0, n || 8);
    }
    scored.sort(function (a, b) { return b.s - a.s; });
    /* the food guide shown for "vegan restaurants" does not promise the need, so the caller labels it */
    if (needQ.length && scored.length && !needQ.every(function (k) { return k.test(hayOf(scored[0].it)); })) CORE_FB = true;
    /* with nothing else read, the results only fill space, so they are labeled; beside a word we did read, the caller tries a respelling first */
    if (stray && scored.length) {
      var top = scored.slice(0, n || 8);
      /* a word that names nothing we list and appears in none of the results shown means they answer only part of the question */
      var h0 = top.length ? hayOf(top[0].it) : '', subjHit = subject.length && subject.some(function (w) { return hasWord(h0, w) || hasWord(h0, w + 's') || hasWord(h0, w.replace(/s$/, '')); }) || (I.picks && top.length && bucket(top[0].it) === 'picks');
      var miss = strayT.some(function (t) {
        if (GENERIC.test(t) || isRecip(t)) return false;
        if (subjHit && COMMON[t]) return false;
        var pi = parse(t).intents;   /* a word that names a kind of thing ("souvenirs", "anniversary") is read as that kind, and the results are ranked for it */
        if (Object.keys(pi).some(function (k) { return pi[k] && k !== 'book' && I[k]; })) return false;
        var st = t.replace(/(?:ing|es|s)$/, '');
        return !top.some(function (x, k) { var h = hayOf(x.it); return hasWord(h, t) || hasWord(h, t + 's') || hasWord(h, t.replace(/s$/, '')) || (st.length > 3 && hasWord(h, st)) || (k < 3 && near(t, h)); });
      });
      if (miss) CORE_FB = true; else if (subject.length) CORE_STRAY = true;
    }
    /* gear for a town we have none for ("carolina beach hoodie") is not an answer, so another town's piece is labeled */
    var topAll = scored.slice(0, n || 8), shopTop = topAll.filter(function (x) { return x.it.t === 'shop'; });
    /* named a town and some of its own gear is here: other towns' gear steps aside */
    if (p.town && p.town !== 'downtown' && shopTop.some(function (x) { return hayOf(x.it).indexOf(p.town) > -1; })) scored = scored.filter(function (x) { return x.it.t !== 'shop' || !x.it.town || hayOf(x.it).indexOf(p.town) > -1; });
    /* only when the question is about gear: the best result is a shop item and most of what is shown is */
    else if (p.town && p.town !== 'downtown' && scored.length && scored[0].it.t === 'shop' && shopTop.length * 2 >= topAll.length && !shopTop.some(function (x) { return hayOf(x.it).indexOf(p.town) > -1; })) {
      /* the closest honest substitute is that town's own gear, still labeled as not an exact match */
      var tw = src.filter(function (it) { var pr = priceOf(it); return it.t === 'shop' && hayOf(it).indexOf(p.town) > -1 && (p.max == null || (pr != null && pr <= p.max)); });
      if (tw.length && (I.shop || /\b(?:hoodies?|hats?|caps?|beanies?|shirts?|tees?|t shirts?|crewnecks?|sweatshirts?|towels?|stickers?|ornaments?|ponchos?|mugs?|tumblers?|prints?|posters?|blankets?|pillows?|bottles?|totes?|gear|merch|apparel|clothes|clothing)\b/.test(nq))) {
        /* the piece they named, where it is not tied to another town (our only poncho), stays first */
        var named = scored.filter(function (x) { var h = hayOf(x.it); return x.it.t === 'shop' && !TOWNS.some(function (tn) { return tn[1].test(h); }) && subject.some(function (w) { return hasWord(h, w) || hasWord(h, w + 's') || hasWord(h, w.replace(/s$/, '')); }); });
        scored = named.concat(tw.filter(function (it) { return !named.some(function (x) { return x.it === it; }); }).map(function (it) { return { it: it, s: score(it, nq, tokens) }; }).sort(function (a, b) { return b.s - a.s; }));
      }
      CORE_FB = true;
    }
    /* a drinks tour search ("bar crawl", "brewery tour") shows all three of our 21+ drinks tours, the one it names first */
    if (/\bhappy\b/.test(nq) && /\btours?\b/.test(nq) && p.max == null && !I.kids && !/\bteen|\bkids?\b|children|family|toddler|\bbab(?:y|ies)\b|infant|newborn/.test(nq)) {
      var drinkT = function (it) { return it.t === 'tour' && /happy hour|speakeasy|dive bar/.test(hayOf(it)); };
      var dHave = scored.filter(function (x) { return drinkT(x.it); });
      var dAdd = src.filter(function (it) { return drinkT(it) && !dHave.some(function (x) { return x.it === it; }); }).map(function (it) { return { it: it, s: 0 }; });
      scored = dHave.concat(dAdd, scored.filter(function (x) { return !drinkT(x.it); }));
    }
    /* a search that asks for a tour ("city tour", "small group tour") always shows our bookable tours, unless what it names leads with tours of its own */
    if (/\btours?\b/.test(nq) && p.max == null && !needQ.length && !p.when && !giftQ) {
      var tourish = function (it) { return it.t === 'tour' || /\btours?\b|\bwalks?\b|\bwalking\b/.test(norm(it.title || '')); };
      var hard = subject.filter(function (t) { return !SOFT.test(t); }), top3 = scored.slice(0, 3);
      var named = top3.some(function (x) { var h = hayOf(x.it); return hard.some(function (t) { return hasWord(h, t) || hasWord(h, t + 's') || hasWord(h, t.replace(/s$/, '')); }); });
      if (!named) {
        if (hard.length && !scored.some(function (x) { var h = hayOf(x.it); return hard.some(function (t) { return hasWord(h, t); }); })) CORE_FB = true;   /* a word we could not match ("speakeasy tour for kids") means these are our other tours, so the caller says so */
        var kidQ = I.kids || /\bteen|\bkids?\b|children|family|toddler|\bbab(?:y|ies)\b|infant|newborn/.test(nq);
        var tl = src.filter(function (it) { return it.t === 'tour' && !(kidQ && /\b21\b|happy hour|speakeasy|dive bar/.test(hayOf(it))); });
        tl = tl.filter(function (it) { return !/sold out/.test(hayOf(it)); }).concat(tl.filter(function (it) { return /sold out/.test(hayOf(it)); }));
        /* tours that match the words first ("house tour" and the Burgwin-Wright House night tour), then the rest of our tours, then everything else */
        var lead = scored.filter(function (x) { return tourish(x.it); });
        lead = lead.concat(tl.filter(function (it) { return !lead.some(function (x) { return x.it === it; }); }).map(function (it) { return { it: it, s: 0 }; }));
        scored = lead.concat(scored.filter(function (x) { return !lead.some(function (y) { return y.it === x.it; }); }));
      }
    }
    return scored.slice(0, n || 8).map(function (x) { return x.it; });
  }
  function nyHour() {
    try { return +new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' }).format(new Date()); }
    catch (e) { return new Date().getHours(); }
  }
  function todayNY() {
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
    catch (e) { return new Date().toISOString().slice(0, 10); }
  }
  function utc(s) { var p = String(s || '').split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])); }
  function plus(s, n) { return new Date(utc(s).getTime() + n * 864e5).toISOString().slice(0, 10); }
  function mins(time) {
    var m = /^(\d+):(\d\d)\s*([AP])M$/i.exec(time || '');
    if (!m) return null;
    return ((+m[1] % 12) + (/p/i.test(m[3]) ? 12 : 0)) * 60 + +m[2];
  }
  function overlaps(e, a, b) { return e.start && e.start <= b && (e.end || e.start) >= a; }
  function areaOk(it, area) {
    if (!area || area === 'any') return true;
    var hay = norm((it.area || '') + ' ' + (it.town || '') + ' ' + (it.title || '') + ' ' + (it.url || ''));
    return hay.indexOf(norm(area)) > -1;
  }
  function budgetOk(it, band) {
    if (!band || band === 'any') return true;
    var p = priceOf(it);
    if (band === 'free') return p === 0;
    if (p == null) return false;
    if (band === 'under25') return p <= 25;
    if (band === 'under75') return p <= 75;
    return true;
  }
  function stop(it, time, why) {
    return {
      time: time || 'Suggested',
      name: it.title,
      description: why,
      tags: [it.area || it.town || it.cat || ''].filter(Boolean).slice(0, 2),
      links: linksFor(it)
    };
  }
  function itinerary(opts) {
    var list = items || [], o = opts || {}, mode = o.mode || 'day';
    var today = todayNY(), dow = utc(today).getUTCDay();
    var fri = plus(today, (5 - dow + 7) % 7), sun = plus(fri, 2);
    if (dow === 5) fri = today;
    if (dow === 6) { fri = plus(today, -1); sun = plus(today, 1); }
    if (dow === 0) { fri = plus(today, -2); sun = today; }
    var pool = list.filter(function (it) {
      if (!areaOk(it, o.area)) return false;
      if (!budgetOk(it, o.budget)) return false;
      return true;
    });
    var chosen = [], seen = {};
    function take(it, time, why) {
      if (!it || seen[it.url] || chosen.length >= 6) return;
      seen[it.url] = 1;
      chosen.push(stop(it, time, why));
    }
    if (mode === 'tonight') {
      pool.filter(function (it) {
        return it.t === 'event' && overlaps(it, today, today) && mins(it.time) != null && mins(it.time) >= 960;
      }).sort(function (a, b) { return (b.verified - a.verified) || ((mins(a.time) || 0) - (mins(b.time) || 0)); })
        .forEach(function (it) { take(it, it.time, 'Evening listing' + (it.tickets ? '. Listing note: ' + it.tickets : '') + '.'); });
    } else if (mode === 'weekend') {
      pool.filter(function (it) { return it.t === 'event' && overlaps(it, fri, sun); })
        .sort(function (a, b) { return (b.verified - a.verified) || String(a.start).localeCompare(String(b.start)); })
        .forEach(function (it) { take(it, it.time || 'Listed', (it.start || '') + (it.tickets ? '. Listing note: ' + it.tickets : '') + '.'); });
    }
    var base = pool;
    if (mode === 'rain') {
      base = pool.filter(function (it) {
        var hay = norm((it.title || '') + ' ' + (it.kw || '') + ' ' + (it.url || '') + ' ' + (it.cat || ''));
        if (/surf|kayak|paddle|fishing|jet-ski|beach-chair/.test(hay)) return false;
        return /museum|indoor|theater|theatre|market|shore-picks|ghost|walking|downtown|shop/.test(hay);
      });
      base.forEach(function (it) { take(it, 'Suggested', 'Indoor or covered stop from the ShoreList index. Confirm hours on the page.'); });
    }
    if (o.move === 'walking') {
      base.filter(function (it) { return /downtown|riverwalk|ghost|walking/.test(norm((it.url || '') + ' ' + (it.area || '') + ' ' + (it.title || ''))); })
        .forEach(function (it) { take(it, it.time || 'Suggested', 'Walkable from downtown listings. Confirm hours on the page.'); });
    }
    var slots = ['9:00 AM', '11:00 AM', '1:00 PM', '3:00 PM', '5:00 PM', '7:00 PM'];
    if (mode === 'tonight' || mode === 'weekend') {
      list.filter(function (it) { return it.t === 'page' && /shore-picks|wilmington-weather|\/events$|\/downtown|\/things-to-do$/.test(it.url || ''); })
        .forEach(function (it) { take(it, 'Suggested', 'ShoreList page. No price or start time is invented here.'); });
    }
    var fill = (mode === 'tonight' || mode === 'weekend') ? [] : search(base.length ? base : pool, mode === 'rain' ? 'rainy day' : (o.like || 'wilmington'), 8);
    fill.forEach(function (it) {
      take(it, it.time || slots[chosen.length] || 'Suggested', it.t === 'event'
        ? 'From the events list' + (it.tickets ? '. Listing note: ' + it.tickets : '') + '.'
        : 'Suggested stop from the ShoreList index. Confirm hours on the page.');
    });
    if (chosen.length < 4) {
      list.filter(function (it) { return it.t === 'page' && /shore-picks|wilmington-weather|\/events$|\/downtown/.test(it.url || ''); })
        .forEach(function (it) { take(it, 'Suggested', 'ShoreList page. No price or start time is invented here.'); });
    }
    if (chosen.length < 4) return null;
    var title = mode === 'tonight' ? 'Tonight from the ShoreList calendar' : mode === 'weekend' ? 'This weekend from the ShoreList calendar' : mode === 'rain' ? 'A rain plan from ShoreList pages' : 'A day from ShoreList pages';
    var narrative = 'These stops are pages and listings already on ShoreList. Event times are the times on those listings. Any time marked Suggested is not an opening hour.';
    if (mode === 'tonight' && !chosen.some(function (s) { return /Evening listing/.test(s.description); })) narrative = 'No timed evening events on the calendar yet. The stops below are ShoreList pages you can open now.';
    if (o.budget && o.budget !== 'any') narrative += ' A budget filter hid listings whose listed price is above that band, and listings with no price.';
    return { title: title, narrative: narrative, items: chosen.slice(0, 6) };
  }

  window.ShoreFront = { remember: remember, read: read, load: load, search: search, cta: cta, itinerary: itinerary, chips: CHIPS, parse: parse, understand: understand, clean: clean, lastFix: lastFix, lastFallback: lastFallback, needs: needs, prime: function (l) { vocab(l); }, setContext: setContext, learn: learn, forget: forget };
})();
