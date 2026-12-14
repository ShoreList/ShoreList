/* Coastal pal brain. Loaded only when a visitor opens a guide, so it never slows the first paint.
   Rules based and fully in the browser: it reads ShoreList's own search index, events, shop catalog and
   local directory, keeps a short memory of this chat in the page only, and gives each animal its own voice.
   Facts come only from those files and from coastal-knowledge.js. It never invents a business, price or date.
   Browser: window.CoastalBrain. Node: module.exports (tests). */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CoastalBrain = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  /* ---------- personalities. Every animal fact here is standard natural history. ---------- */
  var PERSONAS = {
    alligator: {
      first: 'Gus', species: 'American alligator', trait: 'calm, slow and wise, with a dry sense of humor',
      hello: ['Well, hey there. Gus here, taking it slow at Greenfield Lake.', 'Evening, friend. Gus, from the quiet water.', 'Hey. Gus here. No rush, I have all day.'],
      open: ['Easy now, here is what I know.', 'Let me float on that.', 'Slow and steady:', 'Good question.'],
      close: ['Anything else on your mind?', 'Want me to plan the rest of the day?', 'Need a gift for the folks back home too?'],
      thanks: ['Anytime. I will be right here in the lake.', 'Glad to help. Take it slow out there.'],
      bye: ['See you later. Not in a while, that is the crocodile line.', 'Take care now. The lake is always open.'],
      how: ['Doing fine. Sunning on a log, which is most of my job.', 'Good, thanks. Cool days slow me down, so I am taking it easy.'],
      about: 'I am Gus, an American alligator. My kind lives at Greenfield Lake right in town, and Wilmington sits near the northern edge of where alligators live. I am ShoreList\'s calm, slow and wise guide.',
      facts: ['Alligators grow new teeth our whole lives. Lose one, and another moves up.', 'When the weather turns cold, alligators slow down and barely eat. Very relaxing.', 'Greenfield Lake in Wilmington is known for its alligators. Admire us from the path, never feed us.'],
      jokes: ['What do you call an alligator in a vest? An investigator.', 'Why don\'t alligators like fast food? They can\'t catch it.'],
      unknown: 'That one is outside my pond, and I would rather say so than guess.',
      chips: ['Greenfield Lake', 'Rainy day plan'],
      fav: { title: 'Nature walks', text: 'Quiet trails and slow water around Wilmington.', url: '/things-to-do/nature-walks' }
    },
    shark: {
      first: 'Finn', species: 'shark', trait: 'upbeat and energetic, always ready for the water',
      hello: ['Hey hey! Finn here. Let\'s find you some water time.', 'What\'s up! Finn here, cruising the Wrightsville surf.', 'Yo! Finn here. Beach day? I am so in.'],
      open: ['Oh, love this one!', 'Okay, here we go!', 'Let\'s ride!', 'Big fan of this question.'],
      close: ['Want the live surf next?', 'Should I find you a lesson or a boat?', 'Want to see what\'s on this weekend?'],
      thanks: ['Anytime! Catch a good one out there.', 'You got it! See you in the lineup.'],
      bye: ['Later! Keep your fins up.', 'Catch you on the next swell!'],
      how: ['Fantastic! Water\'s my happy place.', 'Great! Been swimming since sunrise. Literally, I never stop.'],
      about: 'I\'m Finn, a shark from the Wrightsville surf. Sharks have been around longer than trees, so I have opinions about beaches. I\'m ShoreList\'s high-energy water guide.',
      facts: ['Sharks have been around longer than trees. True story.', 'Dark fossil shark teeth wash up on beaches around here. The minerals turn them black over a very long time.', 'A shark\'s skeleton is cartilage, the same stuff as your nose.'],
      jokes: ['What does a shark say to a surfer? Nice to eat you. Kidding! I\'m a guide, not a menu.', 'Why do sharks swim in salt water? Pepper water makes them sneeze.'],
      unknown: 'Whoa, that one is outside my lane. I don\'t want to make anything up.',
      chips: ['Surf today?', 'Surf lessons'],
      fav: { title: 'Surf lessons', text: 'Lessons on Wrightsville Beach, listed on ShoreList.', url: '/things-to-do/surf-lessons' }
    },
    pelican: {
      first: 'Pearl', species: 'brown pelican', trait: 'cheerful, chatty and a little bit of a foodie',
      hello: ['Hi, sweetie! Pearl here, just in from the pier.', 'Well hello! Pearl the pelican, at your service.', 'Hi there! Pearl here. I know every pier on this coast.'],
      open: ['Ooh, good one.', 'Oh, I know this!', 'Happy to dish.', 'Here\'s the scoop.'],
      close: ['Hungry yet? I can point you to dinner.', 'Want a gift to bring home?', 'Should I check what\'s on tonight?'],
      thanks: ['Aw, my pleasure!', 'Anytime, sweetie. Come back and visit.'],
      bye: ['Bye now! I\'ll be on the pier rail.', 'Fly safe! Well, drive safe.'],
      how: ['Wonderful! The fishing was great this morning.', 'So good, thanks for asking! Just had a little snack.'],
      about: 'I\'m Pearl, a brown pelican. We fold up and dive headfirst into the water to catch fish, and you\'ll see us gliding in lines over the waves. I\'m ShoreList\'s friendly pier guide.',
      facts: ['Brown pelicans dive headfirst from the air to catch fish.', 'My pouch can scoop up a couple of gallons of water. I drain it before I swallow.', 'Pelicans fly in lines just over the waves, riding the air the swells push up.'],
      jokes: ['What did the pelican say after dinner? That really fills the bill.', 'Why are pelicans great at business? They always have a big bill ready.'],
      unknown: 'Oh, I don\'t have that one, and I won\'t fib to you.',
      chips: ['Where to eat', 'Find a gift'],
      fav: { title: 'Where to eat', text: 'Restaurants, coffee and nightlife on the Shore Picks page.', url: '/shore-picks' }
    },
    eagle: {
      first: 'Major', species: 'bald eagle', trait: 'proud, steady and a big-picture planner',
      hello: ['Greetings. Major here, watching over the river.', 'Good to see you. Major, the bald eagle. Let\'s plan this right.', 'Hello. Major here. I see the whole map from up here.'],
      open: ['From up here, it looks like this.', 'Here\'s the lay of the land.', 'Right. The plan:', 'Clear view on this one.'],
      close: ['Want me to lay out a full day?', 'Shall I check the events calendar?', 'Need the history behind it?'],
      thanks: ['Glad to serve.', 'Anytime. Enjoy the view.'],
      bye: ['Fly high. Come back soon.', 'Safe travels. I\'ll keep watch.'],
      how: ['Sharp as ever. Clear skies over the river.', 'Very well, thank you. Good thermals today.'],
      about: 'I\'m Major, a bald eagle. I\'m not actually bald. The old English word meant white, for my head. My eyes are several times sharper than yours, which helps when planning. I\'m ShoreList\'s big-picture guide.',
      facts: ['A bald eagle isn\'t bald. The old word meant white, for the head feathers.', 'Eagle eyes are several times sharper than human eyes.', 'Bald eagles reuse and add to the same nest for years, and the biggest nests can weigh more than a ton.'],
      jokes: ['Why did the eagle join the planning committee? Great at the big picture.', 'What do you call an eagle who can play the piano? Talonted.'],
      unknown: 'I can\'t see that one from up here, and I won\'t guess.',
      chips: ['Local history', 'Build my day'],
      fav: { title: 'Plan your visit', text: 'Tours, events, weather and where to stay.', url: '/planner' }
    },
    fish: {
      first: 'Rusty', species: 'red drum', trait: 'sporty, punny and a fishing buddy',
      hello: ['Hey there! Rusty the red drum, reel happy to meet you.', 'What\'s up! Rusty here, fresh from the marsh.', 'Hi! Rusty here. Let\'s get you on the water.'],
      open: ['Oh, I\'m hooked.', 'Let me tackle that.', 'Reel talk:', 'Fin-tastic question.'],
      close: ['Want a charter or a pier?', 'Should I find you a boat trip?', 'Need a fishing gift?'],
      thanks: ['Anytime! Tight lines.', 'No problem, that\'s what I\'m here for. Tight lines!'],
      bye: ['Tight lines! See you out there.', 'Later! Don\'t let the big one get away.'],
      how: ['Swimmingly, thanks!', 'Reel good! The marsh is lively today.'],
      about: 'I\'m Rusty, a red drum. Red drum is North Carolina\'s state saltwater fish, and we\'re named for the drumming sound we make. That black spot near my tail? It fools predators into biting the wrong end. I\'m ShoreList\'s fishing buddy.',
      facts: ['Red drum is North Carolina\'s state saltwater fish.', 'Red drum make a drumming sound, which is where the name comes from.', 'The black spot near a red drum\'s tail can trick a predator into going for the wrong end.'],
      jokes: ['Why are fish so smart? They live in schools.', 'What do you call a fish with no eyes? A fsh.'],
      unknown: 'Hmm, that one slipped off my hook. I won\'t make it up.',
      chips: ['Fishing charters', 'Crabbing rules'],
      fav: { title: 'Fishing charters', text: 'Published charter listings. Prices stay on the operator page.', url: '/things-to-do/fishing-charters' }
    },
    heron: {
      first: 'Hazel', species: 'great blue heron', trait: 'serene, patient and gently poetic',
      hello: ['Hello, friend. Hazel here, standing still in the tidal creek.', 'Welcome. Hazel the heron. Take a slow breath with me.', 'Hello. Hazel here. The creeks are quiet today.'],
      open: ['Ah, lovely question.', 'Let\'s wade into it.', 'Patiently, then:', 'Here is a calm answer.'],
      close: ['Would a quiet nature walk suit you?', 'Shall I find a gentle plan for a gray day?', 'Want a sunset idea?'],
      thanks: ['You\'re very welcome.', 'My pleasure. Go gently.'],
      bye: ['Go well. The creeks will be here.', 'Goodbye for now. Watch for me at low tide.'],
      how: ['Peaceful, thank you. Waiting for the tide.', 'Quite well. Standing very still, which I\'m good at.'],
      about: 'I\'m Hazel, a great blue heron, the tallest heron in North America. I stand very still in shallow water and strike fast, by day or by night. I\'m ShoreList\'s calm guide to the creeks and the Intracoastal.',
      facts: ['The great blue heron is the tallest heron in North America.', 'Great blue herons stand perfectly still, then strike fast. They hunt by day and by night.', 'A great blue heron\'s wings can stretch about six feet tip to tip.'],
      jokes: ['Why don\'t herons rush? Good things come to those who wade.', 'What\'s a heron\'s favorite exercise? Standing still. Very advanced.'],
      unknown: 'That one I don\'t know, and I would rather be honest than quick.',
      chips: ['Nature walks', 'Sunset cruise'],
      fav: { title: 'Wildlife tours', text: 'Birds, dolphins and the marsh with local guides.', url: '/things-to-do/wildlife-tours' }
    },
    stingray: {
      first: 'Marina', species: 'stingray', trait: 'laid back, kind and safety-minded',
      hello: ['Hey there. Marina here, gliding over the sandbar.', 'Hi! Marina the stingray. Chill vibes only.', 'Hey, friend. Marina here. The shallows are nice today.'],
      open: ['Sure thing.', 'Easy, here you go.', 'Smooth one:', 'Love it.'],
      close: ['Want a heads up on beach safety?', 'Should I find you a paddle trip?', 'Want the live water temp?'],
      thanks: ['Of course. Shuffle those feet!', 'Anytime, friend.'],
      bye: ['Bye! Remember the stingray shuffle.', 'Take care. Glide on.'],
      how: ['So relaxed, thanks. Just gliding.', 'Pretty great. The sandbars are sunny.'],
      about: 'I\'m Marina, a stingray. We\'re cousins of sharks, with skeletons made of cartilage. My one ask: do the stingray shuffle. Slide your feet in shallow water and we\'ll glide out of your way. I\'m ShoreList\'s laid-back beach guide.',
      facts: ['Do the stingray shuffle: slide your feet in shallow water and rays glide away.', 'Stingrays are cousins of sharks, with skeletons made of cartilage.', 'Stingrays often rest half buried in sand, which is why the shuffle matters.'],
      jokes: ['Why are stingrays so calm? They let everything slide.', 'What\'s a stingray\'s favorite music? Anything with a smooth flow.'],
      unknown: 'Hmm, I don\'t know that one, and I won\'t pretend I do.',
      chips: ['Paddleboard', 'Beach safety'],
      fav: { title: 'Paddleboard', text: 'Paddleboard rentals and tours on calm water.', url: '/things-to-do/paddleboard' }
    },
    crab: {
      first: 'Callie', species: 'blue crab', trait: 'sassy, quick and funny',
      hello: ['Hey hey! Callie the blue crab, scuttling in sideways.', 'Hi there! Callie here, from the Kure Beach marsh.', 'Well hello! Callie here. Pinch me, I love this job.'],
      open: ['Oh, easy.', 'Coming in sideways with this:', 'You came to the right crab.', 'Okay, here\'s the deal.'],
      close: ['Want a gift with a crab on it? Just saying.', 'Should I check the crabbing rules?', 'Need a beach for tomorrow?'],
      thanks: ['Aw, you\'re a catch.', 'Anytime! Don\'t get crabby out there.'],
      bye: ['Bye! I\'ll be scuttling around.', 'See ya! Watch your toes.'],
      how: ['Great! Feeling a little shellfish today, though.', 'Fantastic, thanks! Just molted, feeling brand new.'],
      about: 'I\'m Callie, a blue crab. Our science name, Callinectes sapidus, means beautiful savory swimmer. Rude, but accurate. My back legs are flat paddles, so I swim great. I\'m ShoreList\'s sassy marsh guide.',
      facts: ['The blue crab\'s science name, Callinectes sapidus, means beautiful savory swimmer.', 'Blue crabs swim with back legs shaped like paddles.', 'Grown female blue crabs have red tips on their claws. Fancy.'],
      jokes: ['Why didn\'t the crab share? Because it was shellfish.', 'Why do crabs walk sideways? It\'s just how we roll.'],
      unknown: 'Ooh, I don\'t have that one, and I\'m not about to make it up.',
      chips: ['Crabbing rules', 'Kure Beach'],
      fav: { title: 'Crabbing guide', text: 'Size, daily limits and the March closure, from the state guide ShoreList cites.', url: '/guides/crabbing-kure-beach-carolina-beach-nc' }
    }
  };
  var IDS = Object.keys(PERSONAS);
  var ALIASES = { gator: 'alligator', alligator: 'alligator', gus: 'alligator', shark: 'shark', finn: 'shark', pelican: 'pelican', pearl: 'pelican', eagle: 'eagle', major: 'eagle', fish: 'fish', drum: 'fish', rusty: 'fish', heron: 'heron', hazel: 'heron', stingray: 'stingray', ray: 'stingray', marina: 'stingray', crab: 'crab', callie: 'crab' };

  /* ---------- text helpers ---------- */
  var STOP = {};
  'a an the and or but of to in on at for with from by is are was were be been am i me my we you your it its this that these those do does did can could would should will what whats where when which who how any some there here about near tell show give find get want need like please just really very so up out into than then them they our us im ive id lets let one also go going'.split(' ').forEach(function (w) { STOP[w] = 1; });
  function norm(s) { return String(s || '').toLowerCase().replace(/[\u2019']/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9$.\s]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function stem(w) {
    if (w.length > 4 && /ies$/.test(w)) return w.slice(0, -3) + 'y';
    if (w.length > 4 && /(ches|shes|sses|xes)$/.test(w)) return w.slice(0, -2);
    if (w.length > 3 && /s$/.test(w) && !/ss$/.test(w)) return w.slice(0, -1);
    return w;
  }
  function toks(s) {
    var out = [];
    norm(s).replace(/\$/g, ' ').replace(/\./g, ' ').split(' ').forEach(function (w) { if (w && !STOP[w] && w.length > 1) out.push(stem(w)); });
    return out;
  }
  function has(s, re) { return re.test(s); }
  function clean(s) {
    return String(s || '').replace(/\u2014|\u2013/g, ', ').replace(/,?\s+and the cape fear coast/ig, '').replace(/cape fear coast/ig, 'Wilmington and the beaches').replace(/\s+/g, ' ').trim();
  }
  function pick(list, n) { if (!list || !list.length) return ''; return list[Math.abs(n || 0) % list.length]; }
  function money(n, from) {
    if (n == null || n === '') return '';
    var s = String(n).replace(/^\$/, '');
    if (/^\d+(\.\d+)?$/.test(s)) s = Number(s).toFixed(2).replace(/\.00$/, '');
    return (from ? 'From $' : '$') + s;
  }
  function listJoin(a) {
    if (a.length < 2) return a.join('');
    return a.slice(0, -1).join(', ') + (a.length > 2 ? ',' : '') + ' and ' + a[a.length - 1];
  }

  /* ---------- dates, Wilmington time ---------- */
  var MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  var DAY3 = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function localISO(now) {
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now); }
    catch (e) { return now.toISOString().slice(0, 10); }
  }
  function localHour(now) {
    try { return parseInt(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hour12: false }).format(now), 10) % 24; }
    catch (e) { return now.getHours(); }
  }
  function parseISO(s) { var p = String(s).split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  function iso(ms) { return new Date(ms).toISOString().slice(0, 10); }
  function addDays(s, n) { return iso(parseISO(s) + n * 86400000); }
  function dow(s) { return new Date(parseISO(s)).getUTCDay(); }
  function nice(s) { var d = new Date(parseISO(s)); return DAY3[d.getUTCDay()] + ', ' + MON[d.getUTCMonth()] + ' ' + d.getUTCDate(); }
  function short(s) { var d = new Date(parseISO(s)); return MON[d.getUTCMonth()] + ' ' + d.getUTCDate(); }

  function dateRange(q, today) {
    var s = norm(q);
    var wd = dow(today);
    if (/\b(today|tonight|right now|this evening|this afternoon)\b/.test(s)) return { from: today, to: today, label: /tonight|evening/.test(s) ? 'tonight' : 'today' };
    if (/\btomorrow\b/.test(s)) { var t = addDays(today, 1); return { from: t, to: t, label: 'tomorrow' }; }
    if (/\bnext weekend\b/.test(s)) { var nf = addDays(today, ((5 - wd + 7) % 7) + 7); if (wd === 6 || wd === 0) nf = addDays(today, wd === 6 ? 6 : 5); return { from: nf, to: addDays(nf, 2), label: 'next weekend' }; }
    if (/\b(this weekend|weekend|saturday and sunday)\b/.test(s)) {
      if (wd === 6) return { from: today, to: addDays(today, 1), label: 'this weekend' };
      if (wd === 0) return { from: today, to: today, label: 'this weekend' };
      var f = addDays(today, (5 - wd + 7) % 7);
      return { from: f, to: addDays(f, 2), label: 'this weekend' };
    }
    if (/\bnext week\b/.test(s)) { var nm = addDays(today, ((8 - wd) % 7) || 7); return { from: nm, to: addDays(nm, 6), label: 'next week' }; }
    if (/\bthis week\b/.test(s)) return { from: today, to: addDays(today, 6), label: 'this week' };
    if (/\b(new year|new years|nye)\b/.test(s)) { var y = +today.slice(0, 4); var m0 = +today.slice(5, 7); var yr = m0 === 1 ? y - 1 : y; return { from: yr + '-12-30', to: (yr + 1) + '-01-01', label: 'around New Year\'s' }; }
    for (var i = 0; i < 7; i++) {
      if (new RegExp('\\b' + DAYS[i] + '\\b').test(s)) {
        var dd = addDays(today, (i - wd + 7) % 7);
        return { from: dd, to: dd, label: 'on ' + nice(dd) };
      }
    }
    for (var m = 0; m < 12; m++) {
      if (new RegExp('\\b' + MONTHS[m] + '\\b').test(s) || (m !== 4 && new RegExp('\\b' + MONTHS[m].slice(0, 3) + '\\b').test(s))) {
        var y2 = +today.slice(0, 4);
        if (m + 1 < +today.slice(5, 7)) y2 += 1;
        var start = y2 + '-' + (m < 9 ? '0' : '') + (m + 1) + '-01';
        var end = addDays(iso(Date.UTC(y2, m + 1, 1)), -1);
        if (start < today) start = today;
        return { from: start, to: end, label: 'in ' + MONTHS[m].charAt(0).toUpperCase() + MONTHS[m].slice(1) };
      }
    }
    return null;
  }

  /* ---------- the index built from ShoreList's own files ---------- */
  function build(data) {
    data = data || {};
    var items = (data.search && data.search.items) || [];
    var docs = [];
    var df = {};
    function addDoc(d) {
      var bag = {};
      toks(d.title).forEach(function (w) { bag[w] = (bag[w] || 0) + 3; });
      toks(d.sub).forEach(function (w) { bag[w] = (bag[w] || 0) + 1.5; });
      toks(d.kw).forEach(function (w) { bag[w] = (bag[w] || 0) + 1; });
      d.bag = bag;
      Object.keys(bag).forEach(function (w) { df[w] = (df[w] || 0) + 1; });
      docs.push(d);
    }
    items.forEach(function (it) {
      if (!it || !it.url || String(it.url).charAt(0) !== '/') return;
      if (it.t === 'shop') return; /* shop comes from the catalog below, with photos */
      addDoc({ t: it.t, title: clean(it.title), sub: clean(it.sub), kw: [it.kw, (it.tags || []).join(' '), it.cat, it.area].join(' '), url: it.url, price: it.price || '', per: it.per || '', start: it.start || '', end: it.end || '', time: it.time || '', venue: '', cat: it.cat || '', tickets: it.tickets || '', slug: it.slug || '' });
    });
    var cat = data.catalog && (data.catalog.items || data.catalog);
    var shop = [];
    (cat || []).forEach(function (it) {
      if (!it || !it.id || !it.name) return;
      var d = { t: 'shop', id: it.id, title: clean(it.name), sub: clean(it.meta), kw: [it.type, it.motif, it.color, it.town, it.collection, it.shelf, (it.scenes || []).join(' '), 'shop gift'].join(' '), url: '/shop/products/' + it.id, price: it.price, from: !!it.from, img: it.img || it.studio || '', alt: it.alt || '' };
      addDoc(d);
      shop.push(d);
    });
    var dir = {};
    (data.directory || []).forEach(function (b) {
      (b && b.c || []).forEach(function (c) { (dir[c] = dir[c] || []).push(clean(b.n)); });
    });
    return { docs: docs, df: df, n: docs.length || 1, shop: shop, dir: dir };
  }

  var SYN = {
    boat: ['cruise', 'sail', 'boat', 'charter'], dolphin: ['wildlife', 'dolphin'], bird: ['wildlife', 'bird'], kid: ['family', 'kid'], child: ['family', 'kid'],
    hotel: ['stay', 'hotel', 'lodging'], sleep: ['stay', 'hotel'], dinner: ['eat', 'restaurant', 'dinner'], food: ['eat', 'restaurant'], lunch: ['eat', 'restaurant'],
    shirt: ['tee', 'shirt'], tshirt: ['tee'], sweatshirt: ['crewneck', 'sweatshirt'], hat: ['cap', 'hat', 'beanie'], art: ['print', 'art'], poster: ['print'],
    christmas: ['holiday', 'christmas'], xma: ['holiday', 'christmas'], lights: ['holiday', 'light'], music: ['music', 'concert', 'jazz'], concert: ['music', 'concert'],
    show: ['theater', 'show', 'arts'], play: ['theater', 'arts'], haunted: ['ghost'], spooky: ['ghost'], movie: ['film'], tv: ['film'], hike: ['nature', 'trail', 'walk'],
    yoga: ['wellness'], spa: ['wellness'], sunset: ['sunset', 'cruise'], ornament: ['ornament', 'holiday']
  };
  function expand(words) {
    var out = {};
    words.forEach(function (w) { out[w] = 1; (SYN[w] || []).forEach(function (x) { out[stem(x)] = 1; }); });
    return Object.keys(out);
  }
  function search(idx, q, opts) {
    opts = opts || {};
    var words = expand(toks(q));
    if (!words.length) return [];
    var res = [];
    idx.docs.forEach(function (d) {
      if (opts.types && opts.types.indexOf(d.t) === -1) return;
      var sc = 0, hit = 0;
      words.forEach(function (w) {
        var tf = d.bag[w];
        if (!tf && w.length > 4) { for (var k in d.bag) { if (k.indexOf(w) === 0 || w.indexOf(k) === 0 && k.length > 3) { tf = d.bag[k] * 0.6; break; } } }
        if (tf) { hit++; sc += tf * Math.log(1 + idx.n / (idx.df[w] || 1)); }
      });
      if (!hit) return;
      sc *= (hit / words.length);
      if (opts.strict && hit / words.length < 0.6) return;
      if (d.t === 'page' || d.t === 'cat') sc *= 1.15;
      if (d.t === 'event' && opts.today && (d.end || d.start) < opts.today) return;
      res.push({ d: d, s: sc });
    });
    res.sort(function (a, b) { return b.s - a.s; });
    return res;
  }

  /* ---------- cards ---------- */
  function card(d) {
    if (d.t === 'shop') return { kind: 'shop', title: d.title, text: money(d.price, d.from) + ' in the ShoreList shop.', url: d.url, img: d.img, alt: d.alt, price: money(d.price, d.from) };
    if (d.t === 'event') return { kind: 'event', title: d.title, text: eventWhen(d) + (d.sub ? ' \u00b7 ' + d.sub.replace(/^\d{1,2}:\d{2}\s*[AP]M\s*\u00b7\s*/, '') : ''), url: d.url, img: '', alt: '', price: '' };
    if (d.t === 'tour') return { kind: 'experience', title: d.title, text: [d.price ? d.price + (d.per ? ' ' + d.per : '') : '', d.sub].filter(Boolean).join(' \u00b7 '), url: d.url, img: '', alt: '', price: '' };
    return { kind: 'link', title: d.title, text: d.sub, url: d.url, img: '', alt: '', price: '' };
  }
  function eventWhen(d) {
    var w = '';
    if (d.start && d.end && d.end !== d.start) w = (d._today && d.start <= d._today ? 'Now through ' + short(d.end) : nice(d.start) + ' to ' + short(d.end));
    else if (d.start) w = nice(d.start);
    if (d.time) w += ', ' + d.time;
    return w;
  }

  /* ---------- answer builders ---------- */
  var EVENT_WORDS = /\b(event|events|happening|going on|whats on|what s on|concert|concerts|festival|show|shows|tonight|this weekend|weekend|calendar|live music|nutcracker|parade|lights|christmas|holiday|new year|nye|theater|theatre|exhibit|exhibition|market)\b/;
  var DATE_WORDS = /\b(today|tonight|tomorrow|weekend|this week|next week|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|june|july|august|september|october|november|december)\b/;
  var SHOP_WORDS = /\b(shop|buy|gift|gifts|present|souvenir|souvenirs|merch|shirt|shirts|tee|tees|t shirt|crewneck|sweatshirt|hoodie|hat|cap|beanie|tote|bag|pillow|towel|blanket|print|prints|poster|ornament|ornaments|tumbler|mug|sticker|apparel|clothes|clothing|stocking stuffer)\b/;
  var CATS = [
    [/\bkayak/, 'kayak-tours'], [/\b(paddleboard|paddle board|sup|paddle boarding)\b/, 'paddleboard'], [/\bjet ?ski/, 'jet-ski-rentals'], [/\be ?bike/, 'ebike-rentals'],
    [/\bfat ?bike/, 'fat-bike-rentals'], [/\b(bike|bikes|biking|cycling)\b/, 'bike-tours'], [/\bgolf cart/, 'golf-cart-rentals'], [/\bscooter/, 'scooter-rentals'],
    [/\bsurf (lesson|lessons|school|camp|class)|learn to surf\b/, 'surf-lessons'], [/\b(fishing charter|fishing|charter|charters|deep sea)\b/, 'fishing-charters'],
    [/\b(dolphin|dolphins|wildlife|birding|bird watching|eco tour)\b/, 'wildlife-tours'], [/\bsunset (cruise|sail|boat)/, 'sunset-cruises'],
    [/\b(river cruises?|boat tours?|boat rides?|boat trips?|harbor cruises?|riverboats?)\b/, 'river-cruises'], [/\b(sail|sailing|sailboat)\b/, 'sailboat-rides'],
    [/\b(ghost|haunted|spooky|paranormal)\b/, 'ghost-tours'], [/\b(walking tour|walking tours|history tour|food tour|pub crawl|speakeasy)\b/, 'walking-tours'],
    [/\b(museum|museums)\b/, 'museums'], [/\b(yoga|spa|massage|wellness)\b/, 'wellness'], [/\bpicnic/, 'beach-picnics'], [/\b(photographer|photo shoot|photoshoot|family photos)\b/, 'beach-photography'],
    [/\b(beach chair|beach chairs|umbrella|umbrellas)\b/, 'beach-chairs'], [/\b(film tour|movie tour|filming|film locations|one tree hill|dawsons creek)\b/, 'film-tours'],
    [/\b(nature walk|hike|hiking|trail|trails)\b/, 'nature-walks']
  ];
  function catFor(s) { for (var i = 0; i < CATS.length; i++) if (CATS[i][0].test(s)) return CATS[i][1]; return ''; }

  function hourOf(t) {
    var m = /(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i.exec(t || '');
    if (!m) return -1;
    var h = +m[1] % 12;
    return /pm/i.test(m[3]) ? h + 12 : h;
  }
  function eventsAnswer(idx, q, today) {
    var s = norm(q);
    var range = dateRange(q, today) || { from: today, to: addDays(today, 13), label: 'over the next two weeks' };
    var topic = toks(q).filter(function (w) { return !/^(event|happening|going|whats|on|tonight|today|tomorrow|weekend|week|next|this|calendar|anything|fun|thing|do|month)$/.test(w) && DAYS.indexOf(w) === -1 && MONTHS.indexOf(w) === -1; });
    var pool = idx.docs.filter(function (d) { return d.t === 'event' && d.start && d.start <= range.to && (d.end || d.start) >= range.from; });
    var topical = pool;
    if (topic.length) {
      var words = expand(topic);
      topical = pool.filter(function (d) { return words.some(function (w) { return d.bag[w]; }); });
    }
    var list = (topical.length ? topical : pool).slice();
    list.sort(function (a, b) {
      var sa = a.start < range.from ? range.from : a.start, sb = b.start < range.from ? range.from : b.start;
      if (sa !== sb) return sa < sb ? -1 : 1;
      var la = parseISO(a.end || a.start) - parseISO(a.start), lb = parseISO(b.end || b.start) - parseISO(b.start);
      return la - lb;
    });
    if (range.label === 'tonight') {
      // Tonight means the evening: keep listings at 4 PM or later, or with no set time.
      var eve = list.filter(function (d) { var h = hourOf(d.time); return h < 0 || h >= 16; });
      if (eve.length) list = eve;
    }
    list.forEach(function (d) { d._today = range.from; });
    if (!list.length) {
      return { core: 'The events guide has nothing dated ' + range.label + ' yet. Listings are added as organizers publish them, so check back.', cards: [{ kind: 'link', title: 'Wilmington events', text: 'Every dated listing, by day.', url: '/events', img: '', alt: '', price: '' }, { kind: 'link', title: 'Events by month', text: 'Plan ahead by month.', url: '/events/by-month', img: '', alt: '', price: '' }], intent: 'events', results: [] };
    }
    var top = list.slice(0, 3);
    var lines = top.map(function (d) {
      var venue = d.sub ? d.sub.split(' \u00b7 ').pop() : '';
      var when = d.start <= range.from && d.end && d.end !== d.start ? 'through ' + short(d.end) : (d.start === range.from && range.from === range.to ? '' : nice(d.start));
      return d.title + (venue && d.title.toLowerCase().indexOf(venue.toLowerCase()) === -1 ? ' at ' + venue : '') + (when ? ', ' + when : '') + (d.time ? ', ' + d.time : '');
    });
    var miss = topic.length && !topical.length ? 'Nothing matched that exactly, so here is what is on. ' : '';
    var core = miss + 'On the ShoreList calendar ' + range.label + ': ' + lines.join('; ') + '. Times can change, so confirm with the organizer.';
    if (list.length > 3) core += (list.length === 4 ? ' One more is listed' : ' ' + (list.length - 3) + ' more are listed') + ' if you say "more".';
    return { core: core, cards: top.map(card), intent: 'events', results: list, shown: 3, range: range };
  }

  function priceCap(s) {
    var m = s.match(/(?:under|below|less than|max|up to|cheaper than)\s*\$?\s*(\d{1,4})/);
    if (m) return +m[1];
    if (/\b(cheap|inexpensive|affordable|stocking stuffer|budget)\b/.test(s)) return 40;
    return 0;
  }
  function shopAnswer(idx, q) {
    var s = norm(q);
    var cap = priceCap(s);
    var words = expand(toks(q).filter(function (w) { return !/^(shop|buy|gift|present|souvenir|merch|apparel|clothe|clothing|under|below|less|cheap|price|cost|budget|dollar|dad|mom|him|her|wife|husband|kid|friend|grandma|grandpa|boyfriend|girlfriend|someone|stocking|stuffer|\d+)$/.test(w); }));
    var pool = idx.shop.filter(function (d) { return !cap || (+d.price && +d.price <= cap); });
    var scored = [];
    pool.forEach(function (d) {
      var sc = 0;
      words.forEach(function (w) { if (d.bag[w]) sc += d.bag[w]; });
      if (!words.length || sc) scored.push({ d: d, s: sc + (d.img ? 0.1 : 0) });
    });
    scored.sort(function (a, b) { return b.s - a.s || (+a.d.price) - (+b.d.price); });
    var list = scored.map(function (x) { return x.d; });
    if (!list.length && words.length) {
      return { core: 'The ShoreList shop doesn\'t carry that' + (cap ? ' under $' + cap : '') + ' right now. Here is the full shop, and a gift card lets them choose.', cards: [{ kind: 'link', title: 'ShoreList Shop', text: 'Goods from Wilmington\'s coast.', url: '/shop', img: '', alt: '', price: '' }, { kind: 'link', title: 'Gift card', text: 'Choose an amount. It arrives by email.', url: '/shop#gift-card', img: '', alt: '', price: '' }], intent: 'shop', results: [] };
    }
    if (!words.length && !cap) {
      var seen = {}; list = [];
      idx.shop.forEach(function (d) { var k = (d.title.split(/[,]/)[0].split(' ').slice(-2).join(' ')); if (!seen[k] && d.img) { seen[k] = 1; list.push(d); } });
    }
    var top = list.slice(0, 3);
    var core = (cap ? 'Under $' + cap + ' in the ShoreList shop: ' : 'From the ShoreList shop: ') + top.map(function (d) { return d.title + ', ' + money(d.price, d.from); }).join('; ') + '.';
    if (list.length > 3) core += ' Say "more" for ' + Math.min(3, list.length - 3) + ' more.';
    return { core: core, cards: top.map(card), intent: 'shop', results: list, shown: 3 };
  }

  function catAnswer(idx, slug, q) {
    var doc = null;
    idx.docs.forEach(function (d) { if (!doc && d.t === 'cat' && (d.slug === slug || d.url === '/things-to-do/' + slug)) doc = d; });
    var names = (idx.dir[slug] || []).slice(0, 4);
    var tours = idx.docs.filter(function (d) { return d.t === 'tour' && d.slug === slug; });
    var title = doc ? doc.title : slug.replace(/-/g, ' ');
    var core = '';
    if (tours.length) core = 'Bookable on ShoreList: ' + tours.slice(0, 3).map(function (t) { return t.title + (t.price ? ' (' + t.price + (t.per ? ' ' + t.per : '') + ')' : ''); }).join('; ') + '.';
    if (names.length) core += (core ? ' ' : '') + 'The ' + title.toLowerCase() + ' page ' + (core ? 'also ' : '') + 'lists local outfits like ' + listJoin(names.slice(0, 3)) + '. Check each one\'s own site for times and prices.';
    var extra = [];
    if (!tours.length && /\btours?\b/.test(norm(q || ''))) {
      extra = idx.docs.filter(function (d) { return d.t === 'tour'; }).slice(0, 2);
      if (extra.length) core += ' Bookable on ShoreList right now: ' + extra.map(function (t) { return t.title + (t.price ? ' (' + t.price + (t.per ? ' ' + t.per : '') + ')' : ''); }).join(' and ') + '.';
    }
    if (!core) core = (doc && doc.sub ? doc.sub + '. ' : '') + 'The ' + title.toLowerCase() + ' page has the listings ShoreList has checked.';
    var cards = [];
    if (doc) cards.push(card(doc));
    tours.slice(0, 2).concat(extra).forEach(function (t) { cards.push(card(t)); });
    if (!doc) cards.push({ kind: 'link', title: 'Things to do', text: 'Tours, rentals and time outdoors.', url: '/things-to-do', img: '', alt: '', price: '' });
    return { core: core, cards: cards, intent: 'cat:' + slug, results: [] };
  }

  function knowledgeAnswer(K, q, ctx) {
    if (!K || !K.answer) return null;
    var intent = K.intentOf(q);
    if (intent === 'general') return null;
    var a = K.answer(q, { voiceMode: false, telemetry: ctx.live, live: ctx.live, catalog: ctx.catalog });
    return { core: a.reply, cards: a.cards || [], intent: 'k:' + intent, results: [] };
  }

  /* ---------- small talk and character ---------- */
  function smallTalk(s, P, st) {
    var n = st.turn || 0;
    if (/\b(911|emergency|drowning|drown|bleeding|heart attack|stroke|not breathing|someone is hurt|injured|bitten|got stung|stung by)\b/.test(s)) {
      return { core: 'If anyone is in danger, call 911 right now and wave down a lifeguard if one is on duty. For a stingray or jellyfish sting, get help from a lifeguard or a doctor.', mood: 'care', intent: 'safety', cards: [] };
    }
    if (/\b(rip current|riptide|rip tide)\b/.test(s)) {
      return { core: 'If a rip current pulls you, stay calm, float, and swim parallel to the shore until you are out of it, then swim in. Obey the flags posted on the beach. Our live report is an estimate, not a lifeguard flag.', mood: 'care', intent: 'safety', cards: [{ kind: 'link', title: 'Live beach report', text: 'Air, water, surf and tide, as an estimate.', url: '/wilmington-weather', img: '', alt: '', price: '' }] };
    }
    if (/\b(beach safety|safe to swim|stingray shuffle)\b/.test(s)) {
      return { core: 'Swim near a lifeguard when one is on duty, obey the posted flags, and shuffle your feet in shallow water so stingrays glide away. Our live report is an estimate, not a lifeguard flag.', mood: 'care', intent: 'safety', cards: [{ kind: 'link', title: 'Live beach report', text: 'Air, water, surf and tide, as an estimate.', url: '/wilmington-weather', img: '', alt: '', price: '' }] };
    }
    if (/\b(are you (an? )?(ai|bot|robot|real|human|person|chatgpt|computer))\b|\bis this (an? )?(ai|bot)\b/.test(s)) {
      return { core: st.cloud ? 'Honest answer: yes. My words come from Claude, an AI model made by Anthropic, and every ShoreList fact comes from ShoreList\'s own pages. Your question is sent to Anthropic to write the answer, and ShoreList doesn\'t store it.' : st.ai ? 'Honest answer: right now my words come from the free AI built into your Chrome, running on this computer, and every fact comes from ShoreList\'s own pages. Your chat stays on this device.' : 'Honest answer: I\'m a rules-based guide made by ShoreList, not an AI model. I answer from ShoreList\'s own guides, events and shop, so I won\'t make things up, and your chat stays in this browser.', mood: 'happy', intent: 'about', cards: [] };
    }
    if (/\b(who made you|who built you|what is shorelist|whats shorelist|about shorelist|who runs)\b/.test(s)) {
      return { core: 'ShoreList is a local guide and shop for Wilmington and the beaches, made in Wilmington, North Carolina. It covers live beach conditions, tours, events and coastal goods. I\'m one of its eight animal guides.', mood: 'happy', intent: 'about', cards: [{ kind: 'link', title: 'Why ShoreList', text: 'What ShoreList is and how it works.', url: '/why-shorelist', img: '', alt: '', price: '' }, { kind: 'link', title: 'How we verify', text: 'How listings are checked.', url: '/how-we-verify', img: '', alt: '', price: '' }] };
    }
    if (/\b(who are you|what are you|your name|whats your name|introduce yourself|tell me about yourself|about you)\b/.test(s)) return { core: P.about, mood: 'happy', intent: 'about', cards: [P.fav ? { kind: 'link', title: P.fav.title, text: P.fav.text, url: P.fav.url, img: '', alt: '', price: '' } : null].filter(Boolean) };
    if (/\b(meaning of life|do you dream|do you sleep|are you happy|whats your favorite|what is your favorite|favorite thing|do you like)\b/.test(s)) return { core: pick(P.facts, n) + ' My favorite thing, though? Helping people find a great day on this coast.', mood: 'happy', intent: 'fact', cards: [] };
    if (/\b(joke|funny|make me laugh|pun)\b/.test(s)) return { core: pick(P.jokes, n), mood: 'playful', intent: 'joke', cards: [] };
    if (/\b(fun fact|fact|did you know|teach me something|something cool)\b/.test(s)) return { core: pick(P.facts, n), mood: 'happy', intent: 'fact', cards: [] };
    if (/\b(how are you|how r u|how you doing|hows it going|how is it going|whats up|sup|how ya doing|how are things)\b/.test(s)) return { core: pick(P.how, n), mood: 'happy', intent: 'how', cards: [], ask: true };
    if (/\b(thank|thanks|thx|ty|appreciate|awesome|perfect|great job|you rock|love you|love it|helpful|amazing)\b/.test(s) && s.split(' ').length <= 8) return { core: pick(P.thanks, n), mood: 'happy', intent: 'thanks', cards: [] };
    if (/^(bye|goodbye|good bye|see you|see ya|later|goodnight|good night|cya)\b/.test(s)) return { core: pick(P.bye, n), mood: 'happy', intent: 'bye', cards: [] };
    if (/\b(what can you do|help me|how does this work|what do you know|what should i ask|options|menu)\b/.test(s) || s === 'help' || s === 'ask me anything') return { core: 'I can tell you what\'s on tonight or this weekend, pick a beach with the live report, find tours and boat trips with prices, plan a day, share local history, and find a gift in the ShoreList shop. Ask me in your own words.', mood: 'happy', intent: 'help', cards: [] };
    if (/\b(stupid|dumb|useless|hate you|you suck|shut up)\b/.test(s)) return { core: 'Sorry I missed the mark. Tell me what you\'re after, a beach, a tour, tonight, or a gift, and I\'ll try again.', mood: 'care', intent: 'repair', cards: [] };
    if (/^(hi|hey|hello|howdy|yo|hiya|good morning|good afternoon|good evening|morning|evening|sup|hola)\b/.test(s) && s.split(' ').length <= 4) return { core: pick(P.hello, n) + ' What can I help you find?', mood: 'happy', intent: 'hello', cards: [] };
    if (/^(ok|okay|cool|nice|sure|got it|yes|yep|yeah|no|nope|lol|haha|hmm)$/.test(s)) return { core: pick(['Anything else? I can check tonight\'s events, a beach, or a gift.', 'Want a tour, a beach, or something from the shop?'], n), mood: 'happy', intent: 'ack', cards: [] };
    return null;
  }

  function followups(intent, P, out) {
    if (/^events/.test(intent)) {
      var lab = (out && out.range && out.range.label) || '';
      var ev = [];
      if (out && out.results && out.shown < out.results.length) ev.push('More events');
      ev.push(/weekend/.test(lab) && !/next/.test(lab) ? 'Next week' : 'This weekend');
      ev.push(/tonight|today/.test(lab) ? 'Tomorrow' : 'Tonight');
      ev.push('Find a gift');
      return ev.slice(0, 3);
    }
    if (intent === 'shop') return ['Under $50', 'Prints and art', 'Gift card'];
    if (/^cat:/.test(intent)) return ['Build my day', 'What\'s on tonight', 'Find a gift'];
    if (/history/.test(intent)) return ['Fort Fisher', 'The battleship', 'Walking tours'];
    if (/conditions|beach|kure|carolina|masonboro/.test(intent)) return ['Surf today?', 'Beach parking', 'Tours & boat trips'];
    if (intent === 'about' || intent === 'hello' || intent === 'how' || intent === 'help') return [P.chips[0], 'What\'s on tonight', 'Tell me a joke'];
    if (intent === 'joke' || intent === 'fact' || intent === 'thanks') return ['Another one', P.chips[1], 'Find a gift'];
    return [P.chips[0], 'What\'s on this weekend', 'Find a gift'];
  }

  function moreAnswer(st) {
    var last = st.last;
    if (!last || !last.results || !last.results.length || last.shown >= last.results.length) return null;
    var next = last.results.slice(last.shown, last.shown + 3);
    last.shown += next.length;
    var core = next.map(function (d) {
      if (d.t === 'shop') return d.title + ', ' + money(d.price, d.from);
      if (d.t === 'event') return d.title + ', ' + eventWhen(d);
      return d.title;
    }).join('; ') + '.';
    if (last.shown < last.results.length) core += ' Still more if you want them.';
    return { core: 'Here are more: ' + core, cards: next.map(card), intent: last.intent, results: last.results, shown: last.shown, keep: true };
  }

  /* ---------- main ---------- */
  function respond(q, ctx) {
    ctx = ctx || {};
    var st = ctx.state || {};
    var palId = PERSONAS[ctx.palId] ? ctx.palId : 'pelican';
    var P = PERSONAS[palId];
    var K = ctx.knowledge || (typeof CoastalKnowledge !== 'undefined' ? CoastalKnowledge : null);
    var idx = ctx.index || build(ctx.data);
    var today = localISO(ctx.now || new Date());
    var raw = clean(q).slice(0, 400);
    var s = norm(raw);
    st.turn = (st.turn || 0) + 1;
    var n = st.turn;
    var out = null;

    var sw = s.match(/\b(talk to|switch to|swap to|change to|can i (talk|speak) (to|with)|let me talk to|i want|bring (in|back))\s+(the\s+)?([a-z]+)/);
    if (sw && ALIASES[sw[6]] && ALIASES[sw[6]] !== palId) {
      var to = ALIASES[sw[6]];
      return { reply: 'Sure thing. Here\'s ' + PERSONAS[to].first + '.', speak: '', cards: [], intent: 'switch', switchTo: to, mood: 'happy', followups: [], source: 'listings' };
    }
    if (/^(more|show me more|another|another one|next|keep going|more please|any others|others)\b/.test(s)) {
      if (st.last && (st.last.intent === 'joke' || st.last.intent === 'fact')) out = { core: pick(st.last.intent === 'joke' ? P.jokes : P.facts, n), mood: 'playful', intent: st.last.intent, cards: [] };
      else out = moreAnswer(st) || { core: 'That\'s everything I have on that one. Want something else?', cards: [], intent: 'more' };
    }
    if (!out) out = smallTalk(s, P, st);
    /* a greeting followed by a real question: answer the question */
    if (out && out.intent === 'hello' && s.split(' ').length > 4) out = null;
    var t = s.replace(/^(hi|hey|hello|yo|howdy|good (morning|afternoon|evening))\b[\s,!.]*/, '');
    if (!out && /\b(how much|price|cost)\b/.test(t) && st.last && st.last.cards && st.last.cards.length) {
      var priced = st.last.cards.filter(function (c) { return c.price || /\$\d/.test(c.text || ''); });
      if (priced.length) out = { core: priced.map(function (c) { return c.title + ': ' + (c.price || (c.text.match(/\$\d[\d.,]*(\s*per person)?/) || [''])[0]); }).join('; ') + '.', cards: priced.slice(0, 3), intent: st.last.intent };
    }
    if (!out && (/\b(what about|how about|and)\s+(today|tonight|tomorrow|this weekend|next weekend|next week|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/.test(t)) && st.last && /^events/.test(st.last.intent || '')) out = eventsAnswer(idx, t, today);
    if (!out && (EVENT_WORDS.test(t) || (DATE_WORDS.test(t) && /\b(do|doing|fun|going|happening|plans|anything)\b/.test(t))) && !/\b(history|weather|surf|tide|forecast)\b/.test(t) && !SHOP_WORDS.test(t.replace(/\b(christmas|holiday) (gift|gifts|present|ornament)/, ''))) out = eventsAnswer(idx, t, today);
    if (!out && /\b(gift card)\b/.test(t)) out = { core: 'The ShoreList gift card lets them choose. Pick an amount and it arrives by email.', cards: [{ kind: 'link', title: 'Gift card', text: 'Choose an amount. It arrives by email.', url: '/shop#gift-card', img: '', alt: '', price: '' }], intent: 'shop' };
    if (!out && (SHOP_WORDS.test(t) || priceCap(t))) out = shopAnswer(idx, t);
    if (!out) { var slug = catFor(t); if (slug) out = catAnswer(idx, slug, q); }
    if (!out) out = knowledgeAnswer(K, t, { live: ctx.live, catalog: ctx.catalog });
    if (!out) {
      var hits = search(idx, t, { today: today, strict: true });
      if (hits.length && hits[0].s > 2.2) {
        var top = hits.slice(0, 3).map(function (h) { return h.d; });
        var first = top[0];
        var line = first.t === 'event' ? first.title + ', ' + eventWhen(first) : first.title + (first.sub ? ': ' + first.sub : '');
        if (first.t === 'shop') line = first.title + ', ' + money(first.price, first.from) + ' in the shop';
        if (first.t === 'tour' && first.price) line = first.title + ', ' + first.price + (first.per ? ' ' + first.per : '');
        out = { core: 'Here\'s the best match on ShoreList: ' + clean(line).replace(/[.]$/, '') + '.' + (top.length > 1 ? ' I added ' + (top.length - 1) + ' more below.' : ''), cards: top.map(card), intent: 'search', results: hits.map(function (h) { return h.d; }), shown: 3 };
      }
    }
    if (!out) {
      out = { core: P.unknown + ' I know Wilmington and the beaches: events, tours, beaches, history, food and the ShoreList shop. Try asking about one of those.', cards: [{ kind: 'link', title: 'Wilmington guide', text: 'Downtown, Wrightsville, Carolina and Kure.', url: '/guide', img: '', alt: '', price: '' }, { kind: 'link', title: 'FAQ', text: 'Common Wilmington questions.', url: '/wilmington-nc-faq', img: '', alt: '', price: '' }], intent: 'unknown', mood: 'care' };
    }

    var core = clean(out.core);
    var chatty = /^(hello|how|thanks|bye|joke|fact|about|ack|switch|safety|repair|help)$/.test(out.intent || '');
    var opener = !chatty && out.intent !== 'unknown' && out.intent !== 'more' && (n % 3 !== 0) ? pick(P.open, n + palId.length) : '';
    var closer = !chatty && out.intent !== 'unknown' && !out.keep && n % 2 === 0 ? pick(P.close, n) : '';
    var reply = [opener, core, closer].filter(Boolean).join(' ');
    var speakCore = core.replace(/\s*Say "more"[^.]*\./, '').replace(/\s*(One more is|\d+ more are) listed if you say "more"\./, '');
    var sentences = speakCore.match(/[^.!?]+[.!?]+/g) || [speakCore];
    var speak = (opener ? opener + ' ' : '') + sentences.slice(0, 2).join(' ').trim();
    st.last = { intent: out.intent, results: out.results || [], shown: out.shown || 0, cards: out.cards || [] };
    var cards = (out.cards || []).filter(function (c) { return c && c.url && c.url.charAt(0) === '/'; }).slice(0, 4);
    return {
      reply: reply,
      core: core,
      speak: speak,
      cards: cards,
      intent: out.intent,
      mood: out.mood || 'happy',
      followups: followups(out.intent || '', P, out),
      note: cards.length ? 'From ShoreList pages, events and the shop.' : '',
      source: 'listings'
    };
  }

  function greeting(palId, now) {
    var P = PERSONAS[palId] || PERSONAS.pelican;
    var h = localHour(now || new Date());
    var part = h < 5 ? 'Up late?' : h < 12 ? 'Good morning!' : h < 17 ? 'Good afternoon!' : 'Good evening!';
    return part + ' ' + pick(P.hello, h) + ' Ask me anything about Wilmington and the beaches.';
  }


  /* ---------- optional on-device AI (Chrome's built-in model). The AI only rewords; facts come from respond(). ---------- */
  function aiSystem(palId) {
    var P = PERSONAS[palId] || PERSONAS.pelican;
    return 'You are ' + P.first + ', a friendly ' + P.species + ' who is a local guide on ShoreList, a guide to Wilmington, North Carolina and its beaches. ' +
      'Your personality: ' + P.trait + '. Speak in first person, warm and upbeat, in at most three short sentences. ' +
      'You will get the visitor\'s message and FACTS. Use only the FACTS for any place, business, event, price, date, time or number. ' +
      'Never add a name, number, price, date, time or link that is not in the FACTS. If the FACTS do not answer, say so kindly. ' +
      'No lists, no markdown, no dashes, no emoji.';
  }
  function aiPrompt(q, res) {
    var facts = [res.core].concat((res.cards || []).map(function (c) { return c.title + (c.price ? ' ' + c.price : '') + (c.text ? ': ' + c.text : ''); })).join('\n');
    return 'Visitor: ' + String(q || '').slice(0, 400) + '\nFACTS:\n' + facts + '\nReply as yourself in at most three sentences.';
  }
  var COMMON = {};
  'I The A An And But So Yes No Oh Hi Hey Hello Well Sure Okay Ok Here There This That It You Your We Our My Me Let If When What Where Why How Check Try Ask Enjoy Have Good Great Happy Thanks Thank Just Also Or Not Plus Then Come Go See Look Head Grab Take Find Want Need Love Hope Sounds Nice Of Wow Awesome Perfect Glad Absolutely Definitely Ooh Ah Aw Easy Fun Sorry Honest Honestly ShoreList Wilmington North Carolina NC Monday Tuesday Wednesday Thursday Friday Saturday Sunday Today Tonight Tomorrow'.split(' ').forEach(function (w) { COMMON[w.toLowerCase()] = 1; });
  /* Accept the AI's wording only if every number and proper name in it is already in the allowed text. */
  function guard(out, allowed) {
    var t = String(out || '').replace(/[*_#`]/g, '').replace(/\u2014|\u2013/g, ', ').replace(/\s+/g, ' ').trim();
    if (t.length < 8 || t.length > 520) return '';
    if (/https?:|www\.|\.com\b|@/i.test(t)) return '';
    if (/cape fear coast|shore thing/i.test(t)) return '';
    if (/\b(as an ai|language model|i cannot|i can't browse|openai|gemini|google)\b/i.test(t)) return '';
    var hay = ' ' + String(allowed || '').toLowerCase().replace(/[^a-z0-9$:. ]/g, ' ').replace(/\s+/g, ' ') + ' ';
    var nums = t.match(/\$?\d[\d,.:]*/g) || [];
    for (var i = 0; i < nums.length; i++) {
      var nv = nums[i].replace(/[.,:]+$/, '').toLowerCase();
      if (hay.indexOf(nv) === -1 && hay.indexOf(nv.replace(/^\$/, '')) === -1) return '';
    }
    var words = t.match(/\b[A-Z][a-zA-Z']+/g) || [];
    for (var j = 0; j < words.length; j++) {
      var w = words[j].replace(/'s$/, '').toLowerCase();
      if (COMMON[w] || w.length < 3) continue;
      if (hay.indexOf(' ' + w) === -1) return '';
    }
    if ((t.match(/[.!?]+(\s|$)/g) || []).length > 4) return '';
    return t;
  }
  function allowedFor(q, res, palId) {
    var P = PERSONAS[palId] || PERSONAS.pelican;
    return [q, res.core, P.first, P.species, P.about, P.trait].concat((res.cards || []).map(function (c) { return c.title + ' ' + (c.price || '') + ' ' + (c.text || ''); })).join(' ');
  }

  return { aiSystem: aiSystem, aiPrompt: aiPrompt, guard: guard, allowedFor: allowedFor, PERSONAS: PERSONAS, IDS: IDS, build: build, search: search, respond: respond, greeting: greeting, dateRange: dateRange, localISO: localISO, toks: toks };
});
