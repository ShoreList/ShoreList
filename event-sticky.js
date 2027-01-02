(function () {
  'use strict';
  var bar = document.getElementById('ed-sticky');
  var hero = document.querySelector('.ev-hero');
  if (!bar || !hero || typeof IntersectionObserver !== 'function') return;
  var mq = window.matchMedia('(max-width:767px)');
  function sync() {
    if (!mq.matches) {
      bar.hidden = true;
      document.body.classList.remove('ed-sticky-on');
      return;
    }
  }
  var io = new IntersectionObserver(function (entries) {
    var show = mq.matches && entries[0] && !entries[0].isIntersecting;
    bar.hidden = !show;
    document.body.classList.toggle('ed-sticky-on', show);
  }, { threshold: 0 });
  io.observe(hero);
  if (mq.addEventListener) mq.addEventListener('change', sync);
  else if (mq.addListener) mq.addListener(sync);
  sync();
})();
