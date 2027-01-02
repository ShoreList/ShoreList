/* Homepage audience switcher, showcase, and phone bar. */
(function () {
  'use strict';
  var tabs = document.querySelectorAll('[data-audience]');
  var panels = document.querySelectorAll('[data-audience-panel]');
  function show(id) {
    for (var i = 0; i < tabs.length; i++) {
      var on = tabs[i].getAttribute('data-audience') === id;
      tabs[i].setAttribute('aria-selected', on ? 'true' : 'false');
      tabs[i].tabIndex = on ? 0 : -1;
    }
    for (var j = 0; j < panels.length; j++) {
      panels[j].hidden = panels[j].getAttribute('data-audience-panel') !== id;
    }
  }
  for (var t = 0; t < tabs.length; t++) {
    tabs[t].addEventListener('click', function () {
      show(this.getAttribute('data-audience'));
      try { if (typeof window.gtag === 'function') window.gtag('event', 'switcher_tab', { tab: this.getAttribute('data-audience'), page_path: location.pathname }); } catch (e) {}
    });
    tabs[t].addEventListener('keydown', function (event) {
      var key = event.key;
      if (key !== 'ArrowRight' && key !== 'ArrowLeft' && key !== 'Home' && key !== 'End') return;
      event.preventDefault();
      var i = Array.prototype.indexOf.call(tabs, this);
      if (key === 'ArrowRight') i = (i + 1) % tabs.length;
      else if (key === 'ArrowLeft') i = (i - 1 + tabs.length) % tabs.length;
      else if (key === 'Home') i = 0;
      else i = tabs.length - 1;
      show(tabs[i].getAttribute('data-audience'));
      tabs[i].focus();
    });
  }

  var root = document.getElementById('shore-showcase');
  if (!root) return;
  var slides = root.querySelectorAll('[data-show-slide]');
  var dots = root.querySelectorAll('[data-show-dot]');
  var index = 0;
  var timer = null;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function paint(next) {
    index = (next + slides.length) % slides.length;
    for (var i = 0; i < slides.length; i++) {
      slides[i].hidden = i !== index;
      if (dots[i]) dots[i].setAttribute('aria-current', i === index ? 'true' : 'false');
    }
  }
  function stop() {
    if (timer) { clearInterval(timer); timer = null; }
  }
  function start() {
    stop();
    if (reduce || slides.length < 2) return;
    timer = setInterval(function () { paint(index + 1); }, 4000);
  }
  root.addEventListener('pointerdown', stop, { passive: true });
  root.addEventListener('focusin', stop);
  root.addEventListener('mouseenter', stop);
  root.addEventListener('mouseleave', start);
  for (var d = 0; d < dots.length; d++) {
    dots[d].addEventListener('click', function () {
      paint(Number(this.getAttribute('data-show-dot')));
      stop();
    });
  }
  paint(0);
  start();

  var hero = document.getElementById('hero');
  if (hero && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      document.body.classList.toggle('show-home-bar', !entries[0].isIntersecting);
    }, { threshold: 0.2 }).observe(hero);
  } else {
    document.body.classList.add('show-home-bar');
  }
})();
