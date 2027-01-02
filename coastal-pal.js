/* Coastal pal: eight Wilmington animal guides, each with its own name, personality and voice. Answers come from
   ShoreList's own pages through coastal-brain.js, which loads only when a visitor opens a guide and runs in the browser,
   so nothing a visitor types leaves the page. Where Chrome's built-in on-device AI is already installed it rewords the
   answer in the guide's voice, checked so it adds no fact. Voice uses the browser's own speech and starts only on a tap. */
(function () {
  if (window.__shorePal) return;
  window.__shorePal = 1;
  var d = document;
  if (!d.body) return;
  if (d.body.classList.contains('sl-advertise') && window.matchMedia && matchMedia('(max-width:820px)').matches) return;
  var css = d.createElement('link');
  css.rel = 'stylesheet';
  css.href = '/coastal-pal.css';
  d.head.appendChild(css);

  var PALS = [
    { id: 'alligator', first: 'Gus', name: 'Alligator', home: 'Greenfield Lake and the river marshes', greet: 'Gus here, taking it slow at Greenfield Lake. What can I find for you?', pitch: 0.7, rate: 0.88, voice: /(daniel|arthur|fred|ralph|aaron|guy|davis|google uk english male|\bmale\b)/i },
    { id: 'shark', first: 'Finn', name: 'Shark', home: 'Wrightsville and the offshore surf', greet: 'Finn here, cruising the Wrightsville surf! Beach day, boat, or something fun tonight?', pitch: 1.05, rate: 1.12, voice: /(alex|tom|evan|nathan|aaron|andrew|google us english|\bmale\b)/i },
    { id: 'pelican', first: 'Pearl', name: 'Pelican', home: 'the pier and the coastline', greet: 'Pearl here, just in from the pier! Ask me about beaches, dinner, or a gift.', pitch: 1.15, rate: 1.05, voice: /(samantha|ava|allison|jenny|aria|zira|google us english|female)/i },
    { id: 'eagle', first: 'Major', name: 'Bald Eagle', home: 'the riverfront and Masonboro', greet: 'Major here, watching over the river. Tell me what kind of day you want and I will map it out.', pitch: 0.8, rate: 0.92, voice: /(daniel|arthur|oliver|george|ryan|google uk english male|guy|\bmale\b)/i },
    { id: 'fish', first: 'Rusty', name: 'Red Drum', home: 'inshore water and charters', greet: 'Rusty the red drum, reel happy to meet you! Fishing, a boat trip, or the shop?', pitch: 1.2, rate: 1.08, voice: /(fred|alex|tom|evan|christopher|eric|google us english|\bmale\b)/i },
    { id: 'heron', first: 'Hazel', name: 'Great Blue Heron', home: 'tidal creeks and the Intracoastal', greet: 'Hazel here, standing still in the tidal creek. Beaches, quiet trails, or a rainy plan?', pitch: 0.98, rate: 0.9, voice: /(moira|serena|fiona|tessa|libby|sonia|google uk english female|female)/i },
    { id: 'stingray', first: 'Marina', name: 'Stingray', home: 'shallow sandbars and the sound', greet: 'Marina here, gliding over the sandbar. Where to wade, eat, or wander?', pitch: 0.92, rate: 0.95, voice: /(karen|tessa|natasha|catherine|emma|michelle|google us english|female)/i },
    { id: 'crab', first: 'Callie', name: 'Blue Crab', home: 'Kure Beach and Carolina Beach marshes', greet: 'Callie the blue crab, scuttling in sideways! Crabbing, beaches, or a gift?', pitch: 1.18, rate: 1.1, voice: /(victoria|samantha|ava|jenny|aria|zira|susan|female)/i }
  ];
  var CHIPS = ['What\'s on this weekend', 'Best beach right now', 'Build my Wilmington day', 'Tours & boat trips', 'Find a coastal gift', 'Tell me a joke'];
  function track(n, p) { try { if (typeof window.gtag === 'function') window.gtag('event', n, p || {}); } catch (e) {} }
  var RULES_LABEL = 'Rules-based guide \u00b7 answers from ShoreList pages';
  var AI_LABEL = 'Chrome on-device AI \u00b7 facts from ShoreList';
  var CLOUD_LABEL = 'AI by Claude (Anthropic) \u00b7 chats not stored by ShoreList';
  var KEY = 'sl-coastal-pal';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var idx = 0;
  try {
    var saved = sessionStorage.getItem(KEY);
    if (saved == null) { saved = String(Math.floor(Math.random() * PALS.length)); sessionStorage.setItem(KEY, saved); }
    var n = parseInt(saved, 10);
    if (n >= 0 && n < PALS.length) idx = n;
  } catch (e) {}

  var root = d.createElement('div');
  root.className = 'cpal';
  var btn = d.createElement('button');
  btn.type = 'button';
  btn.className = 'cpal-btn';
  btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('aria-controls', 'cpal-panel');
  var fig = d.createElement('span');
  fig.className = 'cpal-fig';
  var img = d.createElement('img');
  img.width = 256;
  img.height = 256;
  img.alt = '';
  img.decoding = 'async';
  fig.appendChild(img);
  btn.appendChild(fig);
  var launch = d.createElement('div');
  launch.className = 'cpal-launch';
  launch.appendChild(btn);

  var panel = d.createElement('section');
  panel.className = 'cpal-panel';
  panel.id = 'cpal-panel';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-labelledby', 'cpal-name');
  var head = d.createElement('header');
  head.className = 'cpal-head';
  var h = d.createElement('h2');
  h.id = 'cpal-name';
  var home = d.createElement('p');
  home.className = 'cpal-home';
  var status = d.createElement('p');
  status.className = 'cpal-status';
  status.textContent = RULES_LABEL;
  var wave = d.createElement('span');
  wave.className = 'cpal-wave';
  wave.setAttribute('aria-hidden', 'true');
  for (var wi = 0; wi < 4; wi++) wave.appendChild(d.createElement('i'));
  function mk(cls, label) { var b = d.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = label; return b; }
  var swap = mk('cpal-swap', 'Swap guide');
  var voiceBtn = mk('cpal-voice', 'Voice off');
  voiceBtn.setAttribute('aria-pressed', 'false');
  var liveBtn = mk('cpal-live', 'Talk Live');
  liveBtn.setAttribute('aria-pressed', 'false');
  var newChat = mk('cpal-new', 'New chat');
  newChat.setAttribute('aria-label', 'Start a new chat');
  var closer = mk('cpal-x', 'Close');
  closer.setAttribute('aria-label', 'Close the coastal pal');
  head.appendChild(h); head.appendChild(home); head.appendChild(status); head.appendChild(wave);
  head.appendChild(swap); head.appendChild(voiceBtn); head.appendChild(liveBtn); head.appendChild(newChat); head.appendChild(closer);

  var log = d.createElement('div');
  log.className = 'cpal-log';
  log.setAttribute('aria-live', 'polite');
  var chips = d.createElement('div');
  chips.className = 'cpal-chips';
  chips.setAttribute('aria-label', 'Suggested questions');
  function setChips(list) {
    chips.textContent = '';
    (list && list.length ? list : CHIPS).slice(0, 6).forEach(function (label) {
      var b = d.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.addEventListener('click', function () { ask(label, false, 'chip'); });
      chips.appendChild(b);
    });
  }
  setChips(CHIPS);
  var form = d.createElement('form');
  form.className = 'cpal-form';
  var input = d.createElement('input');
  input.type = 'text';
  input.maxLength = 400;
  input.setAttribute('aria-label', 'Ask the coastal pal');
  input.placeholder = 'Ask about Wilmington, the beaches, or anything...';
  input.autocomplete = 'off';
  var mic = d.createElement('button');
  mic.type = 'button';
  mic.className = 'cpal-mic';
  mic.textContent = 'Mic';
  mic.setAttribute('aria-label', 'Speak your question');
  var send = d.createElement('button');
  send.type = 'submit';
  send.textContent = 'Ask';
  form.appendChild(input); form.appendChild(mic); form.appendChild(send);
  panel.appendChild(head); panel.appendChild(log); panel.appendChild(chips); panel.appendChild(form);
  root.appendChild(launch); root.appendChild(panel);
  d.body.appendChild(root);

  var Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  var rec = null, hearing = false, speaking = false, talk = false, voiceOn = false, timer = 0, gen = 0, greeted = false;
  var history = [], thinkEl = null, askCtrl = null, reqGen = 0, ttsCtrl = null, audioEl = null, audioReady = false;
  if (!Rec) {
    mic.disabled = true;
    mic.title = 'Voice input needs a browser with speech recognition.';
    liveBtn.disabled = true;
    liveBtn.title = 'Talk Live needs a browser with speech recognition.';
  }

  function pal() { return PALS[idx]; }
  function pop() {
    if (reduce) return;
    root.classList.add('is-pop');
    setTimeout(function () { root.classList.remove('is-pop'); }, 450);
  }
  function applyPal(flip) {
    var p = pal();
    h.textContent = p.first + ' the ' + p.name;
    home.textContent = p.home;
    btn.setAttribute('aria-label', 'Chat with ' + p.first + ' the ' + p.name + ', coastal guide');
    img.alt = p.first + ' the ' + p.name + ', coastal guide for ' + p.home;
    if (flip && !reduce) {
      root.classList.add('is-flip');
      setTimeout(function () { img.src = '/assets/coastal-pals/pal-' + p.id + '.webp'; root.classList.remove('is-flip'); }, 180);
    } else img.src = '/assets/coastal-pals/pal-' + p.id + '.webp';
  }
  applyPal(false);

  function setListen(on) { root.classList.toggle('is-listen', !!on); }
  function setSpeak(on) { root.classList.toggle('is-speak', !!on); voiceBtn.textContent = on ? 'Stop' : (voiceOn ? 'Voice on' : 'Voice off'); }
  function syncVoice() { voiceBtn.setAttribute('aria-pressed', voiceOn ? 'true' : 'false'); if (!speaking) voiceBtn.textContent = voiceOn ? 'Voice on' : 'Voice off'; }
  function syncTalk() { liveBtn.setAttribute('aria-pressed', talk ? 'true' : 'false'); liveBtn.textContent = talk ? 'Stop live' : 'Talk Live'; }

  function pushHist(role, content) {
    var text = String(content || '').replace(/\s+/g, ' ').trim().slice(0, 500);
    if (!text || (role !== 'user' && role !== 'assistant')) return;
    history.push({ role: role, content: text });
    if (history.length > 8) history = history.slice(history.length - 8);
  }

  function pickVoice(p) {
    if (!window.speechSynthesis) return null;
    var list = [];
    try { list = window.speechSynthesis.getVoices() || []; } catch (e) { return null; }
    var en = list.filter(function (v) { return /^en/i.test(v.lang || ''); });
    var pool = en.length ? en : list;
    if (!pool.length) return null;
    // Each guide prefers its own kind of voice, and the clearer neural voices when the device has them.
    var best = null, bestScore = -1;
    pool.forEach(function (v, i) {
      var nm = (v.name || '') + ' ' + (v.voiceURI || '');
      var sc = 0;
      if (p && p.voice && p.voice.test(nm)) sc += 10;
      if (/(natural|neural|enhanced|premium|online)/i.test(nm)) sc += 3;
      if (/en[-_]us/i.test(v.lang || '')) sc += 1;
      if (/(whisper|bad news|bells|boing|bubbles|cellos|jester|organ|trinoids|zarvox|albert|hysterical|superstar|wobble|bahh|deranged|good news|pipe)/i.test(nm)) sc -= 20;
      sc -= (i % 7) * 0.01;
      if (sc > bestScore) { bestScore = sc; best = v; }
    });
    return best || pool[idx % pool.length];
  }
  if (window.speechSynthesis) {
    try { window.speechSynthesis.onvoiceschanged = function () { pickVoice(pal()); }; } catch (e) {}
  }

  function unlockAudio() {
    try {
      if (!audioEl) audioEl = new Audio();
      if (audioReady) return;
      var raw = atob('UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=');
      var bytes = new Uint8Array(raw.length);
      for (var bi = 0; bi < raw.length; bi++) bytes[bi] = raw.charCodeAt(bi);
      var url = URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }));
      audioEl._silent = url;
      audioEl.src = url;
      var played = audioEl.play();
      audioReady = true;
      if (played && played.then) {
        played.then(function () {
          try { if (audioEl && !audioEl._url) audioEl.pause(); } catch (e) {}
        }).catch(function () {});
      }
    } catch (e) {}
  }
  function stopAudio() {
    if (ttsCtrl) { try { ttsCtrl.abort(); } catch (e) {} ttsCtrl = null; }
    if (audioEl) {
      try { audioEl.pause(); } catch (e2) {}
      if (audioEl._url) { try { URL.revokeObjectURL(audioEl._url); } catch (e3) {} audioEl._url = ''; }
    }
    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e4) {}
  }
  function stopSpeech(opts) {
    gen += 1;
    speaking = false;
    clearTimeout(timer);
    stopAudio();
    setSpeak(false);
    syncVoice();
    if (!(opts && opts.silent)) afterSpeak();
  }
  function stopListen() {
    hearing = false;
    setListen(false);
    try { if (rec) rec.abort(); } catch (e) {}
  }
  function abortAsk() {
    reqGen += 1;
    if (askCtrl) { try { askCtrl.abort(); } catch (e) {} askCtrl = null; }
    if (thinkEl && thinkEl.parentNode) thinkEl.parentNode.removeChild(thinkEl);
    thinkEl = null;
  }
  function interrupt() {
    var was = talk;
    talk = false;
    syncTalk();
    stopListen();
    abortAsk();
    stopSpeech({ silent: true });
    return was;
  }
  function afterSpeak() {
    if (talk && !hearing) startListen();
  }
  function finishSpeak(mine) {
    if (mine !== gen) return;
    speaking = false;
    setSpeak(false);
    syncVoice();
    afterSpeak();
  }
  function fallbackSpeak(say, mine) {
    if (mine !== gen) return;
    if (!window.speechSynthesis) { finishSpeak(mine); return; }
    var u;
    try { u = new SpeechSynthesisUtterance(say); } catch (e) { finishSpeak(mine); return; }
    var p = pal();
    u.pitch = p.pitch;
    u.rate = p.rate;
    var v = pickVoice(p);
    if (v) u.voice = v;
    function done() { finishSpeak(mine); }
    u.onend = done;
    u.onerror = done;
    timer = setTimeout(done, Math.min(8000, Math.max(900, say.length * 50)));
    setTimeout(function () {
      if (mine !== gen) return;
      try { window.speechSynthesis.speak(u); } catch (e) { done(); }
    }, 60);
  }
  function speak(text) {
    if (!voiceOn) { afterSpeak(); return; }
    var K = window.CoastalKnowledge;
    var say = K && K.twoSentences ? K.twoSentences(text) : String(text || '');
    say = String(say || '').slice(0, 420);
    if (!say) { afterSpeak(); return; }
    gen += 1;
    var mine = gen;
    clearTimeout(timer);
    stopAudio();
    speaking = true;
    setSpeak(true);
    fallbackSpeak(say, mine);
  }

  function ensureRec() {
    if (rec || !Rec) return rec;
    try { rec = new Rec(); } catch (e) { rec = null; return null; }
    rec.lang = 'en-US';
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = function (ev) {
      var text = '', final = false;
      for (var i = ev.resultIndex; i < ev.results.length; i++) {
        text += ev.results[i][0].transcript;
        if (ev.results[i].isFinal) final = true;
      }
      input.value = text;
      if (final && text.trim()) {
        hearing = false;
        setListen(false);
        ask(text.trim(), true);
      }
    };
    rec.onerror = function (ev) {
      hearing = false;
      setListen(false);
      if (ev && ev.error === 'aborted') return;
      if (talk && !speaking) setTimeout(startListen, 400);
    };
    rec.onend = function () { hearing = false; setListen(false); };
    return rec;
  }
  function startListen() {
    var r = ensureRec();
    if (!r || speaking) return;
    try { r.abort(); } catch (e) {}
    try { r.start(); hearing = true; setListen(true); pop(); }
    catch (e) { hearing = false; setListen(false); }
  }

  function addMsg(text, who) {
    var p = d.createElement('p');
    p.className = 'cpal-msg ' + who;
    p.textContent = text;
    log.appendChild(p);
    log.scrollTop = log.scrollHeight;
    return p;
  }
  function addThinking() {
    var p = d.createElement('p');
    p.className = 'cpal-msg bot cpal-think';
    p.setAttribute('role', 'status');
    p.setAttribute('aria-label', 'Thinking');
    var label = d.createElement('span');
    label.textContent = 'Thinking';
    var dots = d.createElement('span');
    dots.className = 'cpal-dots';
    dots.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < 3; i++) dots.appendChild(d.createElement('i'));
    p.appendChild(label);
    p.appendChild(dots);
    log.appendChild(p);
    log.scrollTop = log.scrollHeight;
    return p;
  }
  // Ask Shopify's CDN for a small copy: card photos show at 54x68, so 200px covers 3x screens.
  function shopifyThumb(url, w) {
    if (/[?&]width=/.test(url)) return url;
    return url + (url.indexOf('?') === -1 ? '?' : '&') + 'width=' + w;
  }
  function addCards(cards, note) {
    if (note) { var n = d.createElement('p'); n.className = 'cpal-note'; n.textContent = note; log.appendChild(n); }
    if (!cards || !cards.length) return;
    var box = d.createElement('div');
    box.className = 'cpal-cards';
    cards.forEach(function (c) {
      if (!c || !c.url || c.url.charAt(0) !== '/') return;
      var a = d.createElement('a');
      a.className = 'cpal-card';
      a.href = c.url;
      a.addEventListener('click', function () { track('pal_card_click', { pal: pal().id, card_kind: c.kind || 'link', link_url: c.url }); });
      if (c.img && /^https:\/\/cdn\.shopify\.com\//.test(c.img)) {
        var im = d.createElement('img');
        im.src = shopifyThumb(c.img, 200); im.alt = c.alt || ''; im.width = 108; im.height = 136; im.decoding = 'async';
        a.appendChild(im);
      }
      var t = d.createElement('span');
      var b = d.createElement('b'); b.textContent = c.title || 'ShoreList';
      var s = d.createElement('span'); s.textContent = c.price || c.text || '';
      t.appendChild(b); t.appendChild(s); a.appendChild(t);
      box.appendChild(a);
    });
    log.appendChild(box);
    log.scrollTop = log.scrollHeight;
  }
  function cellText(k) {
    var hud = d.querySelector('.hero-hud');
    var b = hud && hud.querySelector('[data-hud="' + k + '"]');
    var v = b ? b.textContent.replace(/\s+/g, ' ').trim() : '';
    if (!v || v.indexOf('--') === 0) return '';
    return v;
  }
  function liveFromHud() {
    var hud = d.querySelector('.hero-hud');
    var verdict = hud && hud.querySelector('[data-hud="verdict"]');
    var summary = verdict ? verdict.textContent.replace(/\s+/g, ' ').trim() : '';
    if (summary === 'Reading the live beach feed.') summary = '';
    return { air: cellText('air'), water: cellText('water'), surf: cellText('surf'), tide: cellText('tide'), summary: summary };
  }
  function liveFromWx(x) {
    if (!x || x.temp == null) return liveFromHud();
    function tm(ms) {
      try { return new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' }); }
      catch (e) { return ''; }
    }
    var next = x.tide && x.tide.next;
    var tide = next && next.t ? ((x.tide.rising ? 'High ' : 'Low ') + tm(next.t)) : '';
    return {
      air: Math.round(x.temp) + '\u00b0F',
      water: x.waterF != null ? Math.round(x.waterF) + '\u00b0F' : '',
      surf: x.waveFt != null ? x.waveFt.toFixed(1) + ' ft' : '',
      tide: tide,
      summary: ''
    };
  }
  function gatherLive() {
    var hud = liveFromHud();
    if (hud.air || hud.surf || hud.tide || hud.water) return Promise.resolve(hud);
    if (window.ShoreWX && window.ShoreWX.get) {
      return window.ShoreWX.get(0).then(liveFromWx).catch(function () { return hud; });
    }
    return Promise.resolve(hud);
  }
  /* ---------- the brain, loaded on first open ---------- */
  var brainP = null, index = null, state = {}, aiSession = null, aiTried = false, aiOn = false, cloudP = null, cloudOn = false;
  var CLOUD_URL = '/.netlify/functions/pal-ai';
  // Paid cloud AI (RJ's yes, Dec 13, 2026). One free probe asks whether it is switched on; nothing is sent until the visitor asks.
  function postJSON(body, ms) {
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var t = setTimeout(function () { if (ctl) { try { ctl.abort(); } catch (e) {} } }, ms);
    return fetch(CLOUD_URL, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined })
      .then(function (r) { clearTimeout(t); return r.ok ? r.json() : null; })
      .catch(function () { clearTimeout(t); return null; });
  }
  function prepCloud() {
    if (cloudP) return cloudP;
    cloudP = postJSON({ probe: true }, 4000).then(function (j) {
      cloudOn = !!(j && j.ready);
      state.cloud = cloudOn;
      if (cloudOn) { status.textContent = CLOUD_LABEL; status.title = 'Your question and the last few messages go to Anthropic, which runs Claude, to write the answer. ShoreList adds facts from its own pages and does not store the chat.'; }
      return cloudOn;
    });
    return cloudP;
  }
  function cloudAsk(q, palId, live) {
    if (!cloudOn) return Promise.resolve('');
    var past = history.slice(0, -1).slice(-8);
    return postJSON({ q: q, palId: palId, history: past, live: live || null }, 11000).then(function (j) {
      if (j && j.ok && j.reply) return String(j.reply);
      if (j && /^(not_configured|site_cap)$/.test(j.reason || '')) { cloudOn = false; state.cloud = false; status.textContent = aiOn ? AI_LABEL : RULES_LABEL; }
      return '';
    });
  }
  function getJSON(u) {
    return fetch(u, { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error('status'); return r.json(); }).catch(function () { return null; });
  }
  function loadBrain() {
    if (brainP) return brainP;
    brainP = new Promise(function (resolve) {
      function go() {
        Promise.all([getJSON('/search-index.json'), getJSON('/shop-catalog.json'), getJSON('/local-directory.json')]).then(function (r) {
          try { index = window.CoastalBrain.build({ search: r[0], catalog: r[1], directory: r[2] }); } catch (e) { index = null; }
          resolve(index);
        });
      }
      if (window.CoastalBrain) { go(); return; }
      var sc = d.createElement('script');
      sc.src = '/coastal-brain.js';
      sc.async = true;
      sc.onload = function () { if (window.CoastalBrain) go(); else resolve(null); };
      sc.onerror = function () { resolve(null); };
      d.head.appendChild(sc);
    });
    return brainP;
  }
  // Chrome's built-in model runs on the visitor's own computer. Use it only when it is already installed; never start a download.
  function prepAI() {
    if (aiTried) return;
    aiTried = true;
    try {
      if (typeof window.LanguageModel === 'undefined' || !window.LanguageModel.availability) return;
      window.LanguageModel.availability({ expectedInputs: [{ type: 'text', languages: ['en'] }], expectedOutputs: [{ type: 'text', languages: ['en'] }] }).then(function (a) {
        if (a === 'available') { aiOn = true; state.ai = true; if (!cloudOn) status.textContent = AI_LABEL; }
      }).catch(function () {});
    } catch (e) {}
  }
  function aiReword(q, res) {
    var B = window.CoastalBrain;
    if (!aiOn || !B || !B.guard || /^(switch|safety|joke)$/.test(res.intent || '')) return Promise.resolve('');
    var p = pal();
    function withSession() {
      if (aiSession && aiSession._pal === p.id) return Promise.resolve(aiSession);
      if (aiSession) { try { aiSession.destroy(); } catch (e) {} aiSession = null; }
      return window.LanguageModel.create({
        initialPrompts: [{ role: 'system', content: B.aiSystem(p.id) }],
        expectedInputs: [{ type: 'text', languages: ['en'] }],
        expectedOutputs: [{ type: 'text', languages: ['en'] }]
      }).then(function (s) { s._pal = p.id; aiSession = s; return s; });
    }
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timeout = new Promise(function (r) { setTimeout(function () { if (ctl) { try { ctl.abort(); } catch (e) {} } r(''); }, 7000); });
    var work = withSession().then(function (s) {
      return s.clone ? s.clone({ signal: ctl ? ctl.signal : undefined }) : s;
    }).then(function (s) {
      return s.prompt(B.aiPrompt(q, res), { signal: ctl ? ctl.signal : undefined }).then(function (out) {
        if (s !== aiSession) { try { s.destroy(); } catch (e) {} }
        return B.guard(out, B.allowedFor(q, res, p.id));
      });
    }).catch(function () { return ''; });
    return Promise.race([work, timeout]);
  }
  function localAnswer(q, voiceMode, live) {
    if (window.CoastalKnowledge) return window.CoastalKnowledge.answer(q, { voiceMode: voiceMode, telemetry: live, live: live });
    return { reply: 'The guide pages are at ShoreList. Start with the beaches, the events list, or the shop.', speak: 'Start with the beaches, the events list, or the shop.', cards: [], note: 'Answers use ShoreList pages and the live beach report.', source: 'listings' };
  }
  function show(data, voiceMode) {
    data = data || {};
    var reply = data.reply || 'I can open the beaches, the events list, or the shop.';
    var bubble = thinkEl;
    thinkEl = null;
    askCtrl = null;
    if (bubble && bubble.parentNode) {
      bubble.className = 'cpal-msg bot';
      bubble.removeAttribute('role');
      bubble.removeAttribute('aria-label');
      bubble.textContent = reply;
    } else addMsg(reply, 'bot');
    pushHist('assistant', reply);
    addCards(data.cards, data.note);
    if (data.followups) setChips(data.followups);
    // Keep the start of the new reply in view; cards sit below it.
    var top = bubble && bubble.parentNode ? bubble : log.lastChild;
    while (top && top.className && top.className.indexOf('cpal-msg bot') === -1) top = top.previousSibling;
    log.scrollTop = top ? Math.max(0, top.offsetTop - log.offsetTop - 8) : log.scrollHeight;
    pop();
    if (voiceMode || voiceOn) speak(data.speak || reply);
    else if (talk) afterSpeak();
  }
  function ask(q, fromVoice, via) {
    q = String(q || '').replace(/\s+/g, ' ').trim().slice(0, 400);
    if (q.length < 2) return;
    if (fromVoice) { voiceOn = true; syncVoice(); }
    var voiceMode = !!(fromVoice || voiceOn || talk);
    stopListen();
    stopSpeech({ silent: true });
    abortAsk();
    if (voiceMode) unlockAudio();
    pushHist('user', q);
    addMsg(q, 'me');
    input.value = '';
    pop();
    var mine = ++reqGen;
    thinkEl = addThinking();
    askCtrl = {};
    var t0 = Date.now();
    var asPal = pal().id;
    Promise.all([loadBrain(), gatherLive()]).then(function (r) {
      if (mine !== reqGen) return;
      var live = r[1];
      var B = window.CoastalBrain;
      if (!B || !r[0]) { finish(localAnswer(q, voiceMode, live), 'rules'); return; }
      var res = B.respond(q, { palId: asPal, index: r[0], state: state, live: live, knowledge: window.CoastalKnowledge });
      if (res.switchTo) {
        for (var i = 0; i < PALS.length; i++) if (PALS[i].id === res.switchTo) idx = i;
        try { sessionStorage.setItem(KEY, String(idx)); } catch (e) {}
        applyPal(true);
        if (aiSession) { try { aiSession.destroy(); } catch (e2) {} aiSession = null; }
        res.reply = pal().greet;
        res.speak = pal().greet;
        res.followups = null;
        finish(res, 'rules');
        return;
      }
      if (res.intent === 'safety') { finish(res, 'rules'); return; }
      prepCloud().then(function () { return cloudAsk(q, asPal, live); }).then(function (said) {
        if (mine !== reqGen) return;
        if (said) { res.reply = said; res.speak = said; finish(res, 'cloud'); return; }
        aiReword(q, res).then(function (said2) {
          if (mine !== reqGen) return;
          if (said2) { res.reply = said2; res.speak = said2; }
          finish(res, said2 ? 'ai' : 'rules');
        });
      });
    }).catch(function () {
      if (mine !== reqGen) return;
      finish(localAnswer(q, voiceMode, null), 'rules');
    });
    function finish(data, mode) {
      // a short, natural pause so the guide reads as thinking, never longer than half a second in total
      var wait = Math.max(0, Math.min(500, 260 + q.length * 4) - (Date.now() - t0));
      setTimeout(function () {
        if (mine !== reqGen) return;
        track('pal_ask', { pal: pal().id, intent: String(data.intent || 'general').slice(0, 40), mode: mode, input: fromVoice ? 'voice' : (via || 'text') });
        show(data, voiceMode);
      }, wait);
    }
  }

  function dayPart() {
    var hr = 12;
    try { hr = parseInt(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hour12: false }).format(new Date()), 10) % 24; } catch (e) {}
    return hr < 5 ? 'Up late? ' : hr < 12 ? 'Good morning! ' : hr < 17 ? 'Good afternoon! ' : 'Good evening! ';
  }
  function openPanel() {
    panel.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    loadBrain();
    prepAI();
    prepCloud();
    track('pal_open', { pal: pal().id });
    if (!greeted) { greeted = true; addMsg(dayPart() + pal().greet, 'bot'); }
    input.focus();
  }
  function closePanel() {
    interrupt();
    panel.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    btn.focus();
  }
  function resetChat() {
    talk = false;
    syncTalk();
    stopListen();
    abortAsk();
    stopSpeech({ silent: true });
    history = [];
    state = { ai: aiOn };
    log.textContent = '';
    thinkEl = null;
    greeted = true;
    setChips(CHIPS);
    addMsg(dayPart() + pal().greet, 'bot');
    input.focus();
  }
  btn.addEventListener('pointerenter', function () { loadBrain(); }, { once: true });
  btn.addEventListener('focus', function () { loadBrain(); }, { once: true });
  btn.addEventListener('click', function () {
    pop();
    if (!panel.hidden && (speaking || hearing || talk || askCtrl || ttsCtrl)) { interrupt(); return; }
    if (panel.hidden) openPanel();
    else closePanel();
  });
  closer.addEventListener('click', closePanel);
  newChat.addEventListener('click', resetChat);
  swap.addEventListener('click', function () {
    idx = (idx + 1) % PALS.length;
    try { sessionStorage.setItem(KEY, String(idx)); } catch (e) {}
    applyPal(true);
    if (aiSession) { try { aiSession.destroy(); } catch (e2) {} aiSession = null; }
    greeted = true;
    addMsg(pal().greet, 'bot');
    setChips(CHIPS);
    track('pal_swap', { pal: pal().id });
    pop();
    if (voiceOn) { unlockAudio(); speak(pal().greet); }
  });
  voiceBtn.addEventListener('click', function () {
    if (speaking || ttsCtrl) { stopSpeech({ silent: true }); return; }
    voiceOn = !voiceOn;
    syncVoice();
    if (voiceOn) unlockAudio();
    else stopSpeech({ silent: true });
  });
  liveBtn.addEventListener('click', function () {
    if (!Rec) return;
    if (speaking || ttsCtrl) {
      stopSpeech({ silent: true });
      talk = true;
      voiceOn = true;
      syncTalk();
      syncVoice();
      unlockAudio();
      startListen();
      return;
    }
    if (talk || hearing) { interrupt(); return; }
    talk = true;
    voiceOn = true;
    syncTalk();
    syncVoice();
    unlockAudio();
    startListen();
  });
  mic.addEventListener('click', function () {
    if (!Rec) return;
    if (speaking || ttsCtrl) {
      stopSpeech({ silent: true });
      voiceOn = true;
      syncVoice();
      unlockAudio();
      startListen();
      return;
    }
    if (hearing) { stopListen(); return; }
    voiceOn = true;
    syncVoice();
    unlockAudio();
    startListen();
  });
  input.addEventListener('input', function () {
    if (speaking || ttsCtrl) stopSpeech({ silent: true });
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    ask(input.value, false);
  });
  d.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !panel.hidden) closePanel();
  });
  if (!reduce) {
    btn.addEventListener('pointermove', function (e) {
      var r = btn.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width - 0.5;
      var y = (e.clientY - r.top) / r.height - 0.5;
      img.style.transform = 'rotateY(' + (x * 16).toFixed(2) + 'deg) rotateX(' + (-y * 12).toFixed(2) + 'deg)';
    });
    btn.addEventListener('pointerleave', function () { img.style.transform = ''; });
  }

  // Phones and small tablets: the guide steps aside while the visitor scrolls down a page, so it never sits over
  // product names, prices or buttons, and comes back on the first scroll up, at the top of the page or on focus.
  var narrow = window.matchMedia ? matchMedia('(max-width: 900px)') : null;
  var lastY = window.pageYOffset || 0, tickY = false;
  function tuck(on) { root.classList.toggle('is-tucked', !!on && panel.hidden); }
  window.addEventListener('scroll', function () {
    if (tickY) return;
    tickY = true;
    requestAnimationFrame(function () {
      tickY = false;
      var y = window.pageYOffset || 0;
      if (!narrow || !narrow.matches || !panel.hidden) { tuck(false); lastY = y; return; }
      if (y < 160) tuck(false);
      else if (y > lastY + 6) tuck(true);
      else if (y < lastY - 6) tuck(false);
      lastY = y;
    });
  }, { passive: true });
  root.addEventListener('focusin', function () { tuck(false); });

  window.ShorePal = { ask: ask, pals: PALS };
})();
