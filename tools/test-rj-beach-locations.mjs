import test from 'node:test';
import assert from 'node:assert/strict';
import { checkSite, findMismatches, loadMap } from './check-rj-beach-locations.mjs';

const map = loadMap();

test('water tower is recorded as Wrightsville Beach', () => {
  assert.equal(map.photos['water-tower'].location, 'Wrightsville Beach');
});

test('photos without a confirmed town stay unknown', () => {
  for (const id of ['dune-path', 'fog-pier', 'pier-surf', 'pelicans', 'lifeguard-wide', 'lifeguard-tall']) {
    assert.equal(map.photos[id].location, 'unknown');
  }
});

test('a Carolina Beach label on the Wrightsville water tower fails', () => {
  const html = `<a class="story" href="/carolina-beach"><img src="/img/hero/rj-beach/water-tower-1170.webp" alt="The Carolina Beach water tower against a clear blue sky. Photo: RJ Brideau / ShoreList"><span><b>Carolina Beach</b></span></a>`;
  const misses = findMismatches(html, map, 'fixture.html');
  assert.equal(misses.length, 2);
  assert.match(misses.join('\n'), /Carolina Beach/);
});

test('the corrected Wrightsville Beach card passes', () => {
  const html = `<a class="story" href="/wrightsville-beach"><img src="/img/hero/rj-beach/water-tower-1170.webp" alt="The Wrightsville Beach water tower against a clear blue sky. Photo: RJ Brideau / ShoreList"><span><b>Wrightsville Beach</b><span>The water tower over the beach town.</span></span></a>`;
  assert.deepEqual(findMismatches(html, map, 'fixture.html'), []);
});

test('the live site has no town mismatch on RJ beach photos', () => {
  assert.deepEqual(checkSite(), []);
});
