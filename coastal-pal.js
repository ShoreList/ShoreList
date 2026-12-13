/* Coastal pal: eight Wilmington guides, one per visit, with voice and Talk Live. */
(function () {
  if (window.__shorePal) return;
  window.__shorePal = 1;
  var d = document;
  if (!d.body) return;
  var css = d.createElement('link');
  css.rel = 'stylesheet';
  css.href = '/coastal-pal.css';
  d.head.appendChild(css);

  var PALS = [
    { id: 'alligator', name: 'Alligator', home: 'Greenfield Lake and the river marshes', greet: 'I keep the quiet water at Greenfield Lake. Ask me about Wilmington and the beaches.', pitch: 0.72, rate: 0.9 },
    { id: 'shark', name: 'Shark', home: 'Wrightsville and the offshore surf', greet: 'Offshore is my lane. Beaches, surf, and a day on the water.', pitch: 1.08, rate: 1.1 },
    { id: 'pelican', name: 'Pelican', home: 'the pier and the coastline', greet: 'I work the pier line. Surf, a tour, or dinner after?', pitch: 1.12, rate: 1.06 },
    { id: 'eagle', name: 'Bald Eagle', home: 'the riverfront and Masonboro', greet: 'I watch the riverfront and the inlet. Tell me what you want to do.', pitch: 0.78, rate: 0.92 },
    { id: 'fish', name: 'Red Drum', home: 'inshore water and charters', greet: 'Inshore is where I feed. Fishing, a charter, or the shop?', pitch: 1.18, rate: 1.05 },
    { id: 'heron', name: 'Great Blue Heron', home: 'tidal creeks and the Intracoastal', greet: 'Slow water is my kind of hour. Beaches, creeks, or a rainy plan?', pitch: 0.95, rate: 0.94 },
    { id: 'stingray', name: 'Stingray', home: 'shallow sandbars and the sound', greet: 'I glide the shallow sandbars. Ask me where to wade, eat, or wander.', pitch: 0.9, rate: 0.96 },
    { id: 'crab', name: 'Blue Crab', home: 'Kure Beach and Carolina Beach marshes', greet: 'Kure and the marshes are home. Crabbing, beaches, or a gift?', pitch: 1.15, rate: 1.08 }
  ];
  var CHIPS = ['Best beach right now', 'Where to eat nearby', 'Tours & things to do', 'Find a Wilmington gift', 'Wilmington History', 'Build My Day'];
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
  var ring = d.createElement('span');
  ring.className = 'cpal-ring';
  ring.setAttribute('aria-hidden', 'true');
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
  launch.appendChild(ring);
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
  function mk(cls, label) { var b = d.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = label; return b; }
  var swap = mk('cpal-swap', 'Swap guide');
  var voiceBtn = mk('cpal-voice', 'Voice off');
  voiceBtn.setAttribute('aria-pressed', 'false');
  var liveBtn = mk('cpal-live', 'Talk Live');
  liveBtn.setAttribute('aria-pressed', 'false');
  var closer = mk('cpal-x', 'Close');
  closer.setAttribute('aria-label', 'Close the coastal pal');
  head.appendChild(h); head.appendChild(home); head.appendChild(swap); head.appendChild(voiceBtn); head.appendChild(liveBtn); head.appendChild(closer);

  var log = d.createElement('div');
  log.className = 'cpal-log';
  log.setAttribute('aria-live', 'polite');
  var chips = d.createElement('div');
  chips.className = 'cpal-chips';
  CHIPS.forEach(function (label) {
    var b = d.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.addEventListener('click', function () { ask(label, false); });
    chips.appendChild(b);
  });
  var form = d.createElement('form');
  form.className = 'cpal-form';
  var input = d.createElement('input');
  input.type = 'text';
  input.maxLength = 400;
  input.setAttribute('aria-label', 'Ask the coastal pal');
  input.placeholder = 'Ask about Wilmington';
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
  if (!Rec) {
    mic.disabled = true;
    mic.title = 'Voice input needs a browser with speech recognition.';
    liveBtn.disabled = true;
    liveBtn.title = 'Talk Live needs a browser with speech recognition.';
  }
  if (!window.speechSynthesis) {
    voiceBtn.disabled = true;
    voiceBtn.title = 'This browser has no speech playback.';
  }

  function pal() { return PALS[idx]; }
  function pop() {
    if (reduce) return;
    root.classList.add('is-pop');
    setTimeout(function () { root.classList.remove('is-pop'); }, 450);
  }
  function applyPal(flip) {
    var p = pal();
    h.textContent = p.name;
    home.textContent = p.home;
    btn.setAttribute('aria-label', 'Open ' + p.name + ', coastal guide');
    img.alt = p.name + ', coastal guide for ' + p.home;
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

  function pickVoice(p) {
    if (!window.speechSynthesis) return null;
    var list = [];
    try { list = window.speechSynthesis.getVoices() || []; } catch (e) { return null; }
    var en = list.filter(function (v) { return /en/i.test(v.lang || ''); });
    var pool = en.length ? en : list;
    if (!pool.length) return null;
    return pool[idx % pool.length];
  }
  if (window.speechSynthesis) {
    try { window.speechSynthesis.onvoiceschanged = function () { pickVoice(pal()); }; } catch (e) {}
  }

  function stopSpeech() {
    gen += 1;
    speaking = false;
    clearTimeout(timer);
    setSpeak(false);
    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) {}
    syncVoice();
  }
  function stopListen() {
    hearing = false;
    setListen(false);
    try { if (rec) rec.abort(); } catch (e) {}
  }
  function interrupt() {
    var was = talk;
    talk = false;
    syncTalk();
    stopListen();
    stopSpeech();
    return was;
  }
  function afterSpeak() {
    if (talk && !hearing) startListen();
  }
  function speak(text) {
    if (!voiceOn || !window.speechSynthesis) { afterSpeak(); return; }
    var K = window.CoastalKnowledge;
    var say = K && K.twoSentences ? K.twoSentences(text) : String(text || '');
    if (!say) { afterSpeak(); return; }
    clearTimeout(timer);
    gen += 1;
    var mine = gen;
    try { window.speechSynthesis.cancel(); } catch (e) {}
    var u;
    try { u = new SpeechSynthesisUtterance(say); } catch (e) { afterSpeak(); return; }
    var p = pal();
    u.pitch = p.pitch;
    u.rate = p.rate;
    var v = pickVoice(p);
    if (v) u.voice = v;
    function done() {
      if (mine !== gen) return;
      speaking = false;
      setSpeak(false);
      syncVoice();
      afterSpeak();
    }
    u.onend = done;
    u.onerror = done;
    speaking = true;
    setSpeak(true);
    timer = setTimeout(done, Math.min(8000, Math.max(900, say.length * 50)));
    setTimeout(function () {
      if (mine !== gen) return;
      try { window.speechSynthesis.speak(u); } catch (e) { done(); }
    }, 60);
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
      if (c.img && /^https:\/\/cdn\.shopify\.com\//.test(c.img)) {
        var im = d.createElement('img');
        im.src = c.img; im.alt = c.alt || ''; im.width = 108; im.height = 136; im.decoding = 'async';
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
  function localAnswer(q, voiceMode, live) {
    if (window.CoastalKnowledge) return window.CoastalKnowledge.answer(q, { voiceMode: voiceMode, telemetry: live, live: live });
    return { reply: 'The guide pages are at ShoreList. Start with the beaches, the events list, or the shop.', speak: 'Start with the beaches, the events list, or the shop.', cards: [], note: 'Answers use ShoreList pages and the live beach report.', source: 'listings' };
  }
  function ask(q, fromVoice) {
    q = String(q || '').replace(/\s+/g, ' ').trim().slice(0, 400);
    if (q.length < 2) return;
    if (fromVoice) { voiceOn = true; syncVoice(); }
    var voiceMode = !!(fromVoice || voiceOn || talk);
    addMsg(q, 'me');
    input.value = '';
    pop();
    gatherLive().then(function (live) {
      var body = JSON.stringify({ q: q, pal: pal().name, voiceMode: voiceMode, telemetry: live, live: live });
      fetch('/.netlify/functions/coastal-pal', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body })
        .then(function (r) { if (!r.ok) throw new Error('status'); return r.json(); })
        .then(function (data) { show(data, voiceMode); })
        .catch(function () { show(localAnswer(q, voiceMode, live), voiceMode); });
    });
  }
  function show(data, voiceMode) {
    data = data || {};
    var reply = data.reply || 'I can open the beaches, the events list, or the shop.';
    addMsg(reply, 'bot');
    addCards(data.cards, data.note);
    pop();
    if (voiceMode || voiceOn) speak(data.speak || reply);
    else if (talk) afterSpeak();
  }

  function openPanel() {
    panel.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    if (!greeted) { greeted = true; addMsg(pal().greet, 'bot'); }
    input.focus();
  }
  function closePanel() {
    interrupt();
    panel.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    btn.focus();
  }
  btn.addEventListener('click', function () {
    pop();
    if (!panel.hidden && (speaking || hearing || talk)) { interrupt(); return; }
    if (panel.hidden) openPanel();
    else closePanel();
  });
  closer.addEventListener('click', closePanel);
  swap.addEventListener('click', function () {
    idx = (idx + 1) % PALS.length;
    try { sessionStorage.setItem(KEY, String(idx)); } catch (e) {}
    applyPal(true);
    greeted = true;
    addMsg(pal().greet, 'bot');
    pop();
    if (voiceOn) speak(pal().greet);
  });
  voiceBtn.addEventListener('click', function () {
    if (speaking) { stopSpeech(); return; }
    voiceOn = !voiceOn;
    syncVoice();
    if (!voiceOn) stopSpeech();
  });
  liveBtn.addEventListener('click', function () {
    if (!Rec) return;
    if (talk || speaking || hearing) { interrupt(); return; }
    talk = true;
    voiceOn = true;
    syncTalk();
    syncVoice();
    startListen();
  });
  mic.addEventListener('click', function () {
    if (!Rec) return;
    if (hearing) { stopListen(); return; }
    voiceOn = true;
    syncVoice();
    startListen();
  });
  form.addEventListener('submit', function (e) { e.preventDefault(); ask(input.value, false); });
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

  window.ShorePal = { ask: ask, pals: PALS };
})();
