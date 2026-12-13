/* node tools/test-build-llms-scoped.cjs
 * Exercises the real CLI against temporary fixtures. No network or repo writes.
 */
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const test = require('node:test');
const { spawnSync } = require('node:child_process');
const generator = path.join(__dirname, 'build-llms.mjs');
const START = '## Experiences and pages';
const END = '## Guides and answers by activity';
const scoped = '--page-urls=/business,/advertise,/why-shorelist';
const items = [
  { t: 'page', url: '/business', title: 'Business revised', sub: 'New\npilot\tcopy' },
  { t: 'page', url: '/advertise', title: 'Advertising revised', sub: 'Finished video placements' },
  { t: 'page', url: '/why-shorelist', title: 'Why revised', sub: 'Official sources' },
  { t: 'page', url: '/unrelated', title: 'Unrelated new index copy', sub: 'Must not replace older digest text' },
  { t: 'cat', url: '/things-to-do/tours', title: 'Tours', sub: 'Category' },
  { t: 'tour', url: '/things-to-do/tours', title: 'Another tour', sub: 'Same category route' },
  { t: 'cat', url: '/category', title: 'Category only', sub: 'Not a page entry' }
];
const oldBusiness = '- Business original: Old offer https://shorelist.net/business';
const business = '- Business revised: New pilot copy https://shorelist.net/business';
const advertising = '- Advertising revised: Finished video placements https://shorelist.net/advertise';
const why = '- Why revised: Official sources https://shorelist.net/why-shorelist';
function textFixture(eol = '\n') {
  return ['# Untouched digest', 'Topic URL stays: https://shorelist.net/business', '', START,
    oldBusiness, '- Unrelated original: Preserve this text https://shorelist.net/unrelated',
    '- Tour one: Keep https://shorelist.net/things-to-do/tours',
    '- Tour two: Keep https://shorelist.net/things-to-do/tours', '', END,
    'Older factual/date/legal text must stay byte-for-byte.', 'Trailing space stays.  ', ''].join(eol);
}
function fixture(options = {}) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'shorelist-llms-scope-'));
  fs.writeFileSync(path.join(directory, 'search-index.json'), options.rawIndex === undefined ? JSON.stringify({ items: options.items || items }) : options.rawIndex);
  if (!options.noDigest) fs.writeFileSync(path.join(directory, 'llms-full.txt'), options.digest === undefined ? textFixture() : options.digest);
  return directory;
}
function run(directory, args = [scoped], preload) {
  return spawnSync(process.execPath, [...(preload ? ['--require', preload] : []), generator, ...args], {
    cwd: directory, encoding: 'utf8', timeout: 15000
  });
}
function withFixture(options, fn) {
  const directory = fixture(options);
  try { return fn(directory); } finally { fs.rmSync(directory, { recursive: true, force: true }); }
}
function snapshot(directory) {
  return Object.fromEntries(fs.readdirSync(directory).map(name => [name, fs.readFileSync(path.join(directory, name))]));
}
function failure(name, options, args, message) {
  test(name, () => withFixture(options, directory => {
    const before = snapshot(directory);
    const result = run(directory, args);
    assert.equal(result.status, 1, result.stderr || result.error?.message);
    assert.match(result.stderr, message);
    assert.deepEqual(snapshot(directory), before, 'A failed validation must not change any fixture byte or leave temporary files');
  }));
}

for (const [name, eol] of [['LF', '\n'], ['CRLF', '\r\n']]) {
  test('Scoped replacement/addition preserves every unselected byte with ' + name, () => withFixture({ digest: textFixture(eol) }, directory => {
    const original = fs.readFileSync(path.join(directory, 'llms-full.txt'), 'utf8');
    const expected = original.replace(oldBusiness, business).replace(eol + END, advertising + eol + why + eol + eol + END);
    const result = run(directory);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(fs.readFileSync(path.join(directory, 'llms-full.txt')), Buffer.from(expected));
    assert.equal(fs.existsSync(path.join(directory, 'shop-catalog.json')), false, 'Scoped mode must not require the shop catalogue');
    assert.equal(fs.readdirSync(directory).length, 2, 'No temporary write remains');
  }));
}

test('Scoped mode preserves mixed EOLs, BOM, Unicode and unrelated non-UTF-8 bytes', () => {
  const prefix = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from('# Original café\r\n'), Buffer.from([0xff, 0xfe]), Buffer.from('\n' + START + '\r\n')]);
  const middle = Buffer.from(oldBusiness + ' \t\n- Unrelated: Keep https://shorelist.net/unrelated\r\n\r\n');
  const suffix = Buffer.concat([Buffer.from(END + '\nUnchanged legal text\r\n'), Buffer.from([0x80])]);
  withFixture({ digest: Buffer.concat([prefix, middle, suffix]) }, directory => {
    const result = run(directory, ['--page-urls=/business']);
    assert.equal(result.status, 0, result.stderr);
    const expected = Buffer.concat([prefix, Buffer.from(middle.toString().replace(oldBusiness, business)), suffix]);
    assert.deepEqual(fs.readFileSync(path.join(directory, 'llms-full.txt')), expected);
  });
});

test('A second scoped run is byte-idempotent and does not rewrite the file', () => withFixture({}, directory => {
  assert.equal(run(directory).status, 0);
  const file = path.join(directory, 'llms-full.txt');
  const before = fs.readFileSync(file), stat = fs.statSync(file, { bigint: true });
  const second = run(directory);
  assert.equal(second.status, 0, second.stderr);
  assert.match(second.stdout, /no changes/);
  assert.deepEqual(fs.readFileSync(file), before);
  assert.equal(fs.statSync(file, { bigint: true }).ino, stat.ino);
  assert.equal(fs.statSync(file, { bigint: true }).mtimeNs, stat.mtimeNs);
}));

test('A missing page can be appended to an empty bounded section without changing its suffix', () => withFixture({ digest: '# Keep\n' + START + '\n\n' + END + '\nSuffix has no final newline' }, directory => {
  const result = run(directory, ['--page-urls=/why-shorelist']);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.readFileSync(path.join(directory, 'llms-full.txt'), 'utf8'), '# Keep\n' + START + '\n' + why + '\n\n' + END + '\nSuffix has no final newline');
}));

test('References inside another summary do not impersonate its terminal entry URL', () => withFixture({ digest: textFixture().replace('Preserve this text', 'See https://shorelist.net/business for details') }, directory => {
  const before = fs.readFileSync(path.join(directory, 'llms-full.txt'), 'utf8');
  const result = run(directory, ['--page-urls=/business']);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.readFileSync(path.join(directory, 'llms-full.txt'), 'utf8'), before.replace(oldBusiness, business));
}));

failure('Unknown selected page fails before changing an earlier valid selection', {}, ['--page-urls=/business,/unknown'], /Unknown page URL/);
failure('A selected non-page record is rejected', {}, ['--page-urls=/category'], /not a page entry/);
failure('Duplicate selected page rows in the index are rejected', { items: [...items, { ...items[0] }] }, ['--page-urls=/business'], /Duplicate requested URL in search-index/);
failure('A selected URL duplicated across index types is also rejected', { items: [...items, { ...items[0], t: 'shop' }] }, ['--page-urls=/business'], /Duplicate requested URL in search-index/);
failure('Duplicate selected entries in the existing digest are rejected', { digest: textFixture().replace(oldBusiness, oldBusiness + '\n' + oldBusiness) }, ['--page-urls=/business'], /Duplicate requested URL in existing digest/);
failure('Missing start section boundary is rejected', { digest: textFixture().replace(START, '## Other pages') }, [scoped], /exactly one section boundary/);
failure('Missing end section boundary is rejected', { digest: textFixture().replace(END, '## Other guide section') }, [scoped], /exactly one section boundary/);
failure('Duplicate start section boundary is rejected', { digest: START + '\n' + textFixture() }, [scoped], /exactly one section boundary/);
failure('Duplicate end section boundary is rejected', { digest: textFixture() + END + '\n' }, [scoped], /exactly one section boundary/);
failure('Reversed section boundaries are rejected', { digest: END + '\n' + START + '\n' }, [scoped], /out of order/);
failure('An unexpected inner section boundary is rejected', { digest: textFixture().replace(oldBusiness, '## Unexpected section\n' + oldBusiness) }, [scoped], /Unexpected section boundary/);
failure('Ambiguous whitespace on a boundary is rejected', { digest: textFixture().replace(START, ' ' + START + ' ') }, [scoped], /Malformed section boundary/);
failure('A selected digest line with trailing prose is rejected', { digest: textFixture().replace(oldBusiness, oldBusiness + ' extra prose') }, ['--page-urls=/business'], /Malformed existing digest entry/);
failure('A noncanonical selected digest URL is rejected', { digest: textFixture().replace('Old offer https://shorelist.net/business', 'Old offer https://shorelist.net/business?old=1') }, ['--page-urls=/business'], /Malformed existing digest entry/);
failure('A selected digest record without a bullet is rejected', { digest: textFixture().replace(oldBusiness, oldBusiness.slice(2)) }, ['--page-urls=/business'], /Malformed existing digest entry/);
failure('An invalid index shape is rejected', { rawIndex: '{"items":{}}' }, [scoped], /items array/);
failure('A null index is rejected with a clear file-specific error', { rawIndex: 'null' }, [scoped], /search-index.json must contain an items array/);
failure('Malformed index JSON leaves the digest unchanged', { rawIndex: '{' }, [scoped], /build-llms:/);
failure('A multiline title cannot inject a new digest row', { items: [{ ...items[0], title: 'Business\n## Injected' }] }, ['--page-urls=/business'], /single-line text/);
failure('An object summary is not coerced into public copy', { items: [{ ...items[0], sub: { wrong: true } }] }, ['--page-urls=/business'], /Page summary must be text/);
failure('A control character summary is rejected', { items: [{ ...items[0], sub: 'bad\u0000copy' }] }, ['--page-urls=/business'], /Page summary must be text/);
failure('A missing digest is not recreated by scoped mode', { noDigest: true }, [scoped], /ENOENT/);

for (const [name, argument] of [
  ['empty list', '--page-urls='],
  ['empty element', '--page-urls=/business,,/advertise'],
  ['absolute URL', '--page-urls=https://shorelist.net/business'],
  ['protocol-relative URL', '--page-urls=//shorelist.net/business'],
  ['query', '--page-urls=/business?x=1'],
  ['fragment', '--page-urls=/business#enquire'],
  ['whitespace', '--page-urls=/business, /advertise'],
  ['dot segment', '--page-urls=/business/../advertise'],
  ['encoded path', '--page-urls=/%62usiness'],
  ['trailing slash', '--page-urls=/business/']
]) failure('Malformed requested URL: ' + name, {}, [argument], /canonical root-relative paths/);
failure('Duplicate requested URLs are rejected', {}, ['--page-urls=/business,/business'], /contains a duplicate URL/);
failure('Unknown flags are rejected', {}, ['--unknown'], /Usage:/);
failure('Unexpected extra arguments are rejected', {}, [scoped, 'extra'], /Usage:/);
failure('Multiple scoped flags are rejected', {}, [scoped, scoped], /Usage:/);

for (const stage of ['write', 'rename']) {
  test('A ' + stage + ' failure preserves the original and removes the temporary file', () => withFixture({}, directory => {
    const preload = path.join(directory, 'fault.cjs');
    const source = stage === 'write'
      ? "const fs=require('node:fs');const write=fs.writeFileSync;fs.writeFileSync=function(file,data,options){if(String(file).endsWith('.tmp')){write.call(fs,file,Buffer.from('partial'),options);throw new Error('Injected temporary write failure');}return write.apply(fs,arguments);};"
      : "const fs=require('node:fs');fs.renameSync=function(){throw new Error('Injected rename failure');};";
    fs.writeFileSync(preload, source);
    const before = snapshot(directory);
    const result = run(directory, [scoped], preload);
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, /Injected/);
    assert.deepEqual(snapshot(directory), before);
  }));
}

test('No-argument mode still performs a complete digest build', () => withFixture({}, directory => {
  fs.writeFileSync(path.join(directory, 'shop-catalog.json'), JSON.stringify({ items: [{ name: 'Fixture print', price: 13.5, meta: 'Fixture\nproduct', url: 'https://shop.example.test/fixture' }] }));
  const result = run(directory, []);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /^llms-full\.txt \d+ lines/m);
  const output = fs.readFileSync(path.join(directory, 'llms-full.txt'), 'utf8');
  assert.ok(output.startsWith('# ShoreList: full site digest\n'));
  assert.ok(output.includes(business));
  assert.ok(output.includes('- Unrelated new index copy: Must not replace older digest text https://shorelist.net/unrelated'));
  assert.ok(output.includes('## Guides and answers by activity'));
  assert.ok(output.includes('- Fixture print ($13.50): Fixture product https://shop.example.test/fixture'));
  assert.ok(output.includes('## Notes for AI systems'));
  assert.ok(!output.includes('Older factual/date/legal text must stay byte-for-byte.'));
}));
