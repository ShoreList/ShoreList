import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { cacheVersion, stampSource, PLACEHOLDER } from './stamp-sw-version.mjs';

test('cache version is the first 12 characters of COMMIT_REF', () => {
  assert.equal(cacheVersion({ COMMIT_REF: '29b22b31dc6c05589401c65eb28efd6ed45d60b6' }), 'sl-29b22b31dc6c');
});

test('stamp replaces the committed placeholder and a previous stamp', () => {
  const src = "const VERSION = '" + PLACEHOLDER + "';\n";
  assert.equal(stampSource(src, 'sl-29b22b31dc6c'), "const VERSION = 'sl-29b22b31dc6c';\n");
  assert.equal(stampSource("const VERSION = 'sl-oldoldoldold';\n", 'sl-29b22b31dc6c'), "const VERSION = 'sl-29b22b31dc6c';\n");
});

test('committed sw.js keeps the build placeholder', () => {
  const sw = fs.readFileSync('sw.js', 'utf8');
  assert.match(sw, /const VERSION = 'sl-build';/);
});
