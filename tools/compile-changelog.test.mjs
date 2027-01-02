import test from 'node:test';
import assert from 'node:assert/strict';
import { compileChangelog, fragmentBody, listFragments } from './compile-changelog.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const base = [
  '# CHANGELOG.md',
  '',
  'Format: newest first. Each future entry: date, PR or action, what changed, evidence (command/exit code), rollback.',
  '',
  '## 2027-01-02',
  '',
  '- Earlier note.',
  '',
].join('\n');

test('fragments compile under the existing date and stay newest first', () => {
  const result = compileChangelog(base, [
    { text: '- Second note.\n' },
    { text: '- First note.\n' },
  ], '2027-01-02');
  assert.equal(result.compiled, 2);
  assert.match(result.changelog, /## 2027-01-02\n\n- Second note\.\n\n- First note\.\n\n- Earlier note\./);
});

test('a new date heading is added when the day changes', () => {
  const result = compileChangelog(base, [{ text: '- Next day.\n' }], '2027-01-03');
  assert.match(result.changelog, /rollback\.\n\n## 2027-01-03\n\n- Next day\.\n\n## 2027-01-02/);
});

test('empty fragments compile nothing', () => {
  const result = compileChangelog(base, [{ text: '  \n' }], '2027-01-02');
  assert.equal(result.compiled, 0);
  assert.equal(result.changelog, base);
});

test('listFragments skips the readme', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'changelog-'));
  fs.writeFileSync(path.join(dir, 'README.md'), 'notes\n');
  fs.writeFileSync(path.join(dir, '850.md'), '- Rail.\n');
  assert.deepEqual(listFragments(dir).map((file) => path.basename(file)), ['850.md']);
  assert.equal(fragmentBody('  - Rail.  \n'), '- Rail.');
});
