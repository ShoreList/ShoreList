/* Phone product gallery: swipe the photo, dots show the place. Desktop still uses the thumbnail row. */
(function () {
  var gal = document.querySelector('.pp-gal');
  var main = document.getElementById('ppImg');
  var thumbs = document.querySelector('.pp-th');
  if (!gal || !main || !thumbs) return;
  var buttons = [].slice.call(thumbs.querySelectorAll('button[data-src]'));
  if (buttons.length < 2) return;

  var dots = document.createElement('div');
  dots.className = 'pp-dots';
  dots.setAttribute('role', 'tablist');
  dots.setAttribute('aria-label', 'Photos');
  buttons.forEach(function (button, index) {
    var dot = document.createElement('button');
    dot.type = 'button';
    dot.setAttribute('aria-label', button.getAttribute('aria-label') || ('Photo ' + (index + 1)));
    dot.addEventListener('click', function () { button.click(); });
    dots.appendChild(dot);
  });
  thumbs.insertAdjacentElement('afterend', dots);

  function current() {
    for (var i = 0; i < buttons.length; i++) if (buttons[i].getAttribute('aria-pressed') === 'true') return i;
    return 0;
  }
  function paint() {
    var i = current();
    [].forEach.call(dots.children, function (dot, n) {
      if (n === i) dot.setAttribute('aria-current', 'true');
      else dot.removeAttribute('aria-current');
    });
  }
  function go(step) {
    var next = (current() + step + buttons.length) % buttons.length;
    buttons[next].click();
  }
  thumbs.addEventListener('click', function () { setTimeout(paint, 0); });
  document.addEventListener('slbagvariant', function () { setTimeout(paint, 0); });
  paint();

  var startX = 0;
  var startY = 0;
  main.addEventListener('touchstart', function (event) {
    if (!event.changedTouches || !event.changedTouches[0]) return;
    startX = event.changedTouches[0].clientX;
    startY = event.changedTouches[0].clientY;
  }, { passive: true });
  if (!window.__slScrollDepth) {
    window.__slScrollDepth = 1;
    var marks = [25, 50, 75, 90], seen = {};
    addEventListener('scroll', function () {
      var root = document.documentElement, max = root.scrollHeight - innerHeight;
      if (max <= 0) return;
      var pct = Math.round((scrollY / max) * 100);
      marks.forEach(function (mark) {
        if (pct >= mark && !seen[mark]) {
          seen[mark] = 1;
          try { if (typeof window.gtag === 'function') window.gtag('event', 'scroll_depth', { percent: mark, page_path: location.pathname }); } catch (e) {}
        }
      });
    }, { passive: true });
  }
  main.addEventListener('touchend', function (event) {
    if (!event.changedTouches || !event.changedTouches[0]) return;
    var dx = event.changedTouches[0].clientX - startX;
    var dy = event.changedTouches[0].clientY - startY;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
    go(dx < 0 ? 1 : -1);
  }, { passive: true });
})();
