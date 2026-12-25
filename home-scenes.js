/* The homepage topics are ordinary destination links until the tour initializes. */
(function () {
  'use strict';

  const header = document.getElementById('nav');
  const hero = document.getElementById('hero');
  const topics = document.getElementById('hero-topics');
  const playback = document.getElementById('hero-play');
  if (!header || !hero || !topics || !playback) return;

  let photo = hero.querySelector('.hero-photo');
  const credit = hero.querySelector('.lux-credit');
  const tabs = [...topics.querySelectorAll('[data-scene]')];
  const scenes = tabs.map(tab => document.getElementById('scene-' + tab.dataset.scene));
  if (!photo || !credit || !scenes.length || scenes.some(scene => !scene)) return;

  const originalPhoto = photo.cloneNode();
  const originalCredit = [...credit.childNodes].map(node => node.cloneNode(true));
  const playLabel = playback.querySelector('span');
  const interval = 8500;
  let selection = 0;
  let imageRequest = 0;
  let rotating = false;
  let timer;

  function updatePhoto(scene, index) {
    const ticket = ++imageRequest;
    const next = index === 0 ? originalPhoto.cloneNode() : new Image();
    if (index !== 0) {
      next.className = 'hero-photo';
      next.alt = scene.dataset.photoAlt;
      next.sizes = '100vw';
      next.srcset = scene.dataset.srcset;
      next.src = scene.dataset.src;
    }
    next.dataset.sceneImage = tabs[index].dataset.scene;

    function paint(loaded) {
      if (ticket !== imageRequest) return;
      if (loaded) next.classList.add('scene-arriving');
      next.hidden = !loaded;
      const refocusCredit = credit.contains(document.activeElement);
      const attribution = scene.querySelector('.scene-credit');
      credit.replaceChildren(...(index === 0 ? originalCredit.map(node => node.cloneNode(true)) : [attribution.content.cloneNode(true)]));
      credit.hidden = !loaded;
      photo.replaceWith(next);
      photo = next;
      if (refocusCredit) {
        const target = (loaded && credit.querySelector('a')) || tabs[index];
        target.focus({ preventScroll: true });
      }
    }

    function fallback() {
      if (ticket !== imageRequest) return;
      if (!next.getAttribute('srcset')) {
        paint(false);
        return;
      }
      next.removeAttribute('srcset');
      if (next.decode) next.decode().then(() => paint(true), () => paint(false));
    }

    if (next.complete && next.naturalWidth) paint(true);
    else if (next.decode) next.decode().then(() => paint(true), fallback);
    else {
      next.onload = () => paint(true);
      next.onerror = fallback;
    }
  }

  function choose(index, focus) {
    if (selection !== index) {
      selection = index;
      tabs.forEach((tab, i) => {
        const active = i === index;
        tab.setAttribute('aria-selected', String(active));
        tab.tabIndex = active ? 0 : -1;
        scenes[i].hidden = !active;
      });
      updatePhoto(scenes[index], index);
    }
    if (focus) tabs[index].focus();
  }

  function setRotation(on) {
    rotating = on;
    window.clearInterval(timer);
    header.classList.toggle('tour-playing', on);
    playback.setAttribute('aria-label', on ? 'Pause homepage tour' : 'Play homepage tour');
    playLabel.textContent = on ? 'Pause' : 'Play';
    if (on) timer = window.setInterval(() => choose((selection + 1) % tabs.length, false), interval);
  }

  topics.setAttribute('role', 'tablist');
  topics.setAttribute('aria-label', 'Homepage topics');
  tabs.forEach((tab, index) => {
    tab.id = 'topic-' + tab.dataset.scene;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', scenes[index].id);
    tab.setAttribute('aria-selected', String(index === 0));
    tab.tabIndex = index === 0 ? 0 : -1;
    scenes[index].setAttribute('role', 'tabpanel');
    scenes[index].setAttribute('aria-labelledby', tab.id);

    tab.addEventListener('click', event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      setRotation(false);
      choose(index, true);
    });
    tab.addEventListener('keydown', event => {
      const indexes = {
        ArrowLeft: (index + tabs.length - 1) % tabs.length,
        ArrowRight: (index + 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1,
        ' ': index
      };
      const next = indexes[event.key];
      if (typeof next !== 'number') return;
      event.preventDefault();
      setRotation(false);
      choose(next, true);
    });
  });

  playback.hidden = false;
  playback.addEventListener('click', () => setRotation(!rotating));
  document.addEventListener('focusin', event => {
    if (rotating && !playback.contains(event.target) && (header.contains(event.target) || hero.contains(event.target))) {
      setRotation(false);
    }
  });
  hero.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse' && rotating) setRotation(false);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && rotating) setRotation(false);
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      if (!entries[0].isIntersecting && rotating) setRotation(false);
    }, { threshold: .15 }).observe(hero);
  }
})();
