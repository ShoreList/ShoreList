'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '..', 'signup-popups.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'signup-popups.css'), 'utf8');
const plus = fs.readFileSync(path.join(__dirname, '..', 'shore-plus.js'), 'utf8');

test('popup script stays off checkout paths and loads from shore-plus after idle', () => {
  assert.match(source, /success\|guide-success\|goods-success/);
  assert.match(source, /checkout\|\\\/cart\\b\|\\\/bag\\b/);
  assert.match(source, /dialog\[open\]/);
  assert.match(source, /path === '\/shop'/);
  assert.match(source, /subscribe-substack/);
  assert.match(source, /subscribe-shop/);
  assert.match(source, /SHOREWELCOME15/);
  assert.match(source, /The 5 best things to do in Wilmington this weekend/);
  assert.match(source, /14 \* 24 \* 60 \* 60 \* 1000/);
  assert.match(source, /Escape/);
  assert.match(source, /aria-modal/);
  assert.match(plus, /signup-popups\.js/);
  assert.doesNotMatch(source, /[\u2013\u2014]/);
  assert.doesNotMatch(css, /[\u2013\u2014]/);
});

test('popup CSS keeps the sheet off the document flow and gives a 44px close control', () => {
  assert.match(css, /position:fixed/);
  assert.match(css, /\.sl-pop-close\{[^}]*width:44px;height:44px/);
  assert.match(css, /max-height:min\(52vh,420px\)/);
});

test('signup sheet stacks above sticky ticket and offer bars', () => {
  const z = css.match(/\.sl-pop\{[^}]*z-index:(\d+)/);
  assert.ok(z, 'signup sheet needs a z-index');
  assert.ok(Number(z[1]) > 500, 'signup sheet must sit above sticky bars');
});
