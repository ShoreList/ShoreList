import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { BRAND_CRITERIA, coastalBrandIssues, productScoreIssues } from './coastal-brand-review.mjs';
import { harborReleaseIssues } from './supplier-expansion.mjs';

const root = new URL('../', import.meta.url);
const load = (path) => JSON.parse(readFileSync(new URL(path, root), 'utf8'));
const catalog = load('shop-catalog.json');
const records = catalog.items;
const { pending, reviews, allowedGenerators } = load('docs/shop-photo-review.json');
const acceptedGenerator = (name) => Array.isArray(allowedGenerators) && allowedGenerators.includes(name);
const pendingIds = new Set(pending.map(({ id }) => id));
const asset = (url) => String(url ?? '').split('?')[0].replace(/_\d+x(?=\.)/, '');
const hash = (value) => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const documented = (value) => typeof value === 'string' && Boolean(value.trim());

function photoFields(item) {
  return [item.img, item.lookbook, item.studio, item.alt, item.gallery ?? [], item.lookbookGenerator ?? null];
}

function photoPairValid({ img, lookbook, studio }) {
  return Boolean(asset(lookbook) && asset(studio) && asset(lookbook) !== asset(studio) &&
    asset(img) === asset(lookbook));
}

const landingPages = ['gift-guide.html', 'shop/carolina-beach.html', 'shop/kure-beach.html',
  'shop/wilmington.html', 'shop/wrightsville-beach.html'];
const productCards = (html) => html.match(/<li><a [^>]+data-item-id="[^"]+"[^>]*>[\s\S]*?<\/a><\/li>/g) ?? [];
const lookbookDisclosure = '<small class="gg-line">AI-generated lookbook</small>';

function photoRevision(item, lookbookSha256, studioSha256) {
  return createHash('sha256')
    .update(JSON.stringify([...photoFields(item), lookbookSha256, studioSha256])).digest('hex');
}

function photoReviewIssues(item, review = {}) {
  const issues = [];
  if (!photoPairValid(item)) issues.push('distinct lookbook lead and exact studio photo');
  const { lookbookSha256, studioSha256, blindPhotoReview, coastalBrandReview } = review;
  if (!hash(lookbookSha256) || !hash(studioSha256) || lookbookSha256 === studioSha256) {
    issues.push('distinct image content digests');
  }
  if (!acceptedGenerator(review.generator) || !documented(review.generationId)) issues.push('Higgsfield job provenance');
  if (!acceptedGenerator(item.lookbookGenerator)) issues.push('Higgsfield storefront disclosure');
  for (const field of ['variant', 'fidelityEvidence', 'realismEvidence', 'studioEvidence', 'disclosureEvidence']) {
    if (!documented(review[field])) issues.push(field);
  }
  const revision = photoRevision(item, lookbookSha256, studioSha256);
  if (coastalBrandReview?.reviewedRevision !== revision || review.ownerApproval?.reviewedRevision !== revision ||
      review.ownerApproval?.approved !== true || !documented(review.ownerApproval?.reviewer)) {
    issues.push('brand and owner approvals of this exact image revision');
  }
  issues.push(...coastalBrandIssues(coastalBrandReview), ...productScoreIssues(review.scores, review.scoreEvidence));
  if (blindPhotoReview?.independent !== true || blindPhotoReview.blind !== true ||
      !documented(blindPhotoReview.reviewer) || !documented(blindPhotoReview.evidence) ||
      !Number.isFinite(blindPhotoReview.score) || blindPhotoReview.score < 8 || blindPhotoReview.score > 10 ||
      blindPhotoReview.reviewedRevision !== revision) {
    issues.push('independent blind photo score of at least 8/10');
  }
  return issues;
}

test('the storefront has no untracked photo-pair gaps', () => {
  assert.equal(pendingIds.size, pending.length, 'pending items are unique');
  for (const item of records) {
    // A digital book uses the merchant gallery. It is not a print lookbook pair.
    if (item.digital === true && !asset(item.lookbook)) continue;
    if (!photoPairValid(item)) assert.ok(pendingIds.has(item.id), item.id + ' is missing an approved pair');
  }
});

test('a missing lookbook or duplicate image fails release review', () => {
  assert.equal(photoPairValid({ img: '/a_640x.jpg', lookbook: '/a_1000x.jpg', studio: '/a.jpg' }), false);
  assert.equal(photoPairValid({ img: '/studio.jpg', lookbook: '/coast.jpg', studio: '/studio.jpg' }), false);
  assert.ok(photoReviewIssues({ img: '/coast.jpg', lookbook: '/coast.jpg', studio: '/studio.jpg' }).length);
});

test('town and gift guide cards visibly disclose Higgsfield lookbooks', (t) => {
  const fixture = mkdtempSync(join(tmpdir(), 'shorelist-photo-disclosure-'));
  t.after(() => rmSync(fixture, { recursive: true, force: true }));
  mkdirSync(join(fixture, 'tools'));
  const generator = join(fixture, 'tools', 'build-store-pages.mjs');
  copyFileSync(new URL('../tools/build-store-pages.mjs', import.meta.url), generator);
  copyFileSync(new URL('../tools/shop-categories.mjs', import.meta.url), join(fixture, 'tools', 'shop-categories.mjs'));
  const catalog = load('shop-catalog.json');
  const item = catalog.items.find((entry) => entry.id === 'the-blue-crab-embroidered-crewneck-kure-beach');
  item.img = item.lookbook = '/fixtures/synthetic-lookbook.webp';
  item.lookbookGenerator = 'Higgsfield';
  writeFileSync(join(fixture, 'shop-catalog.json'), JSON.stringify(catalog));
  execFileSync(process.execPath, [generator]);
  for (const page of ['gift-guide.html', 'shop/kure-beach.html']) {
    const html = readFileSync(join(fixture, page), 'utf8');
    const cards = productCards(html);
    assert.match(cards.find((card) => card.includes('data-item-id="' + item.id + '"')),
      /<img src="\/fixtures\/synthetic-lookbook\.webp"[^>]*\/><small class="gg-line">AI-generated lookbook<\/small>/);
    assert.ok(cards.some((card) => !card.includes(item.id) && !card.includes('AI-generated lookbook')));
    assert.equal((html.match(/AI-generated lookbook/g) ?? []).length, 1);
  }
});

test('generated storefront cards match the catalog disclosure metadata', () => {
  const byId = new Map(records.map((item) => [item.id, item]));
  for (const page of landingPages) {
    const html = readFileSync(new URL('../' + page, import.meta.url), 'utf8');
    for (const card of productCards(html)) {
      const id = card.match(/data-item-id="([^"]+)"/)[1];
      assert.equal(card.includes(lookbookDisclosure), acceptedGenerator(byId.get(id)?.lookbookGenerator),
        page + ' has stale photo disclosure for ' + id + '. Run node tools/build-store-pages.mjs.');
    }
  }
});

test('only scored, approved evidence for both exact images passes', () => {
  const item = { img: '/lookbook_640x.jpg', lookbook: '/lookbook.jpg', studio: '/studio.jpg', lookbookGenerator: 'Higgsfield' };
  const lookbookSha256 = 'a'.repeat(64);
  const studioSha256 = 'b'.repeat(64);
  const reviewedRevision = photoRevision(item, lookbookSha256, studioSha256);
  const evidence = 'Synthetic evidence for this test only';
  const productCriteria = ['MOOD', 'ORIGINALITY', 'EMBELLISHMENT', 'PLACE', 'COLOR', 'TYPE',
    'SELL', 'MOCKUP QUALITY', 'AWARD', 'REALNESS'];
  const approvedReview = {
    lookbookSha256, studioSha256, generator: 'Higgsfield', generationId: 'synthetic-job',
    variant: 'Test Cream', fidelityEvidence: evidence,
    realismEvidence: evidence, studioEvidence: evidence, disclosureEvidence: evidence,
    scores: Object.fromEntries(productCriteria.map((name) => [name, 9])),
    scoreEvidence: Object.fromEntries(productCriteria.map((name) => [name, evidence])),
    coastalBrandReview: {
      reviewedRevision, reviewer: 'Synthetic brand reviewer', independent: true,
      localAccuracyVerified: true, hasHardFailure: false,
      references: [{ url: 'https://example.com/test', evidence }],
      criteria: Object.fromEntries(BRAND_CRITERIA.map((name) => [name, { score: 18, evidence }])),
    },
    blindPhotoReview: { reviewedRevision, independent: true, blind: true, reviewer: 'Synthetic photo reviewer', score: 8, evidence },
    ownerApproval: { reviewedRevision, approved: true, reviewer: 'Synthetic owner' },
  };
  assert.deepEqual(photoReviewIssues(item, approvedReview), []);
  assert.ok(photoReviewIssues({ ...item, lookbookGenerator: null }, approvedReview).includes('Higgsfield storefront disclosure'));
  assert.equal(photoReviewIssues(item, { ...approvedReview, generator: 'ChatGPT' }).includes('Higgsfield job provenance'), false);
  assert.equal(photoReviewIssues({ ...item, lookbookGenerator: 'ChatGPT' }, approvedReview).includes('Higgsfield storefront disclosure'), false);
  assert.ok(photoReviewIssues({ ...item, studio: '/new-studio.jpg' }, approvedReview).includes('brand and owner approvals of this exact image revision'));
  assert.ok(photoReviewIssues(item, { ...approvedReview, studioSha256: lookbookSha256 }).includes('distinct image content digests'));
  assert.ok(photoReviewIssues(item, { ...approvedReview, blindPhotoReview: { ...approvedReview.blindPhotoReview, score: 7 } }).includes('independent blind photo score of at least 8/10'));
});

// Owner order, 2026-11-27: drop the Pepper lookbook on the Banks Channel crewneck
// (grey is a brand hard failure). That card stays studio-first on the True Navy
// photo until a scored lookbook pair exists. The Daymark beanie is studio-first
// because it has no lookbook. The ILM crewneck lookbook was removed because the
// lettering was about twice the size on the garment. That product is a Shopify
// draft and is off the shop, so it is no longer in the hold list.
// The Wrightsville sailfish crewneck lookbook showed a shoreline scene that
// did not match the white crewneck that is sold. The card stays on the studio
// photo until a matching lookbook passes review.
// Draft products taken off the shop on 2026-12-13 are no longer in this hold list.
const STUDIO_FIRST_HOLDS = new Set([
  'banks-channel-sunset-sail-crewneck',
  'daymark-cuffed-beanie-wrightsville-beach',
  'wrightsville-beach-sailfish-printed-crewneck-sweatshirt',
  'carolina-beach-lifeguard-stand-embroidered-crewneck-sweatshirt',
  'the-pelican-embroidered-crewneck-carolina-beach',
  'the-pelican-corduroy-cap-carolina-beach',
  'the-pelican-cuffed-beanie-carolina-beach',
  'carolina-beach-lifeguard-stand-printed-garment-dyed-tee',
  'brown-pelican-carolina-coast-printed-garment-dyed-tee',
  'the-blue-crab-embroidered-crewneck-kure-beach',
  'kure-beach-lifeguard-stand-printed-garment-dyed-tee',
  'airlie-oak-framed-art-print-wrightsville-beach-and-wilmington',
  'airlie-oak-wilmington-printed-garment-dyed-tee',
  'azalea-wilmington-printed-garment-dyed-tee',
  'blue-crab-carolina-coast-printed-garment-dyed-tee',
  'sea-oats-carolina-coast-printed-garment-dyed-tee',
  'camellia-wilmington-printed-garment-dyed-tee',
  'airlie-oak-wilmington-throw-pillow',
  'carolina-beach-scallop-shell-printed-crewneck-sweatshirt',
  'the-lifeguard-stand-dad-hat-carolina-beach',
  'the-lifeguard-stand-dad-hat-kure-beach',
  'kure-beach-sanderling-printed-garment-dyed-tee',
  'daymark-corduroy-cap-wrightsville-beach',
  'wrightsville-beach-scallop-shell-printed-garment-dyed-tee',
  'wrightsville-beach-oystercatcher-printed-garment-dyed-tee',
  'wild-venus-flytrap-cape-fear-printed-garment-dyed-tee',
  'carolina-beach-megalodon-tooth-framed-art-print',
  'carolina-beach-brown-pelican-framed-art-print',
  'kure-beach-sea-turtle-framed-art-print',
  'kure-beach-blue-crab-framed-art-print',
  'blue-crab-carolina-coast-insulated-stainless-water-bottle-20-oz',
  'wrightsville-beach-sailfish-framed-art-print',
  'wrightsville-beach-sea-oats-framed-art-print',
  'sea-oats-carolina-coast-insulated-stainless-tumbler-20-oz',
  'wrightsville-beach-blue-crab-embroidered-crewneck',
  'carolina-beach-blue-crab-embroidered-crewneck',
  'the-sloop-embroidered-crewneck-wrightsville-beach',
  'daymark-blue-crab-crewneck',
  'airlie-oak-wilmington-all-over-print-tote-bag',
  'carolina-beach-megalodon-tooth-printed-canvas-tote',
  'kure-beach-sea-turtle-printed-canvas-tote',
  'the-blue-crab-canvas-tote-kure-beach',
  'the-blue-crab-corduroy-cap-kure-beach',
  'the-blue-crab-cuffed-beanie-kure-beach',
  'the-blue-crab-dad-hat-kure-beach',
  'the-blue-crab-rope-cap-kure-beach',
  'wrightsville-beach-sailfish-printed-canvas-tote',
  'wrightsville-beach-sailfish-printed-garment-dyed-tee',
  'snows-cut-yacht-basin-framed-coastal-art-print-carolina-beach',
  'snows-cut-yacht-basin-contrast-handle-boat-tote-carolina-beach',
  'snows-cut-sportfisherman-heritage-dad-hat-carolina-beach',
  'snows-cut-yacht-basin-comfort-colors-tee-carolina-beach',
  'snows-cut-sportfisherman-embroidered-crewneck-carolina-beach',
  'boardwalk-pleasure-island-framed-coastal-art-print-carolina-beach',
  'boardwalk-pleasure-island-contrast-handle-boat-tote-carolina-beach',
  'pleasure-island-lifeguard-stand-rope-cap-carolina-beach',
  'boardwalk-pleasure-island-comfort-colors-tee-carolina-beach',
  'pleasure-island-lifeguard-stand-embroidered-crewneck-carolina-beach',
  'south-end-masonboro-inlet-framed-coastal-art-print-wrightsville-beach',
  'south-end-masonboro-inlet-contrast-handle-boat-tote-wrightsville-beach',
  'south-end-masonboro-inlet-embroidered-rope-cap-wrightsville-beach',
  'south-end-masonboro-inlet-comfort-colors-tee-wrightsville-beach',
  'south-end-masonboro-inlet-pelican-embroidered-crewneck-wrightsville-beach',
  'the-loop-harbor-walk-framed-coastal-art-print-wrightsville-beach',
  'the-loop-harbor-walk-contrast-handle-boat-tote-wrightsville-beach',
  'the-loop-sunwashed-embroidered-rope-cap-wrightsville-beach',
  'the-loop-harbor-walk-comfort-colors-tee-wrightsville-beach',
  'the-loop-harbor-walk-embroidered-quarter-zip-wrightsville-beach',
  'north-end-dawn-patrol-framed-art-print-wrightsville-beach',
  'north-end-dawn-patrol-canvas-tote-wrightsville-beach',
  'north-end-dawn-patrol-corduroy-cap-wrightsville-beach',
  'north-end-dawn-patrol-embroidered-crewneck-wrightsville-beach',
  'north-end-dawn-patrol-comfort-colors-tee-wrightsville-beach',
  'lumina-pavilion-stations-1-to-6-framed-art-print-wrightsville-beach',
  'lumina-stations-1-to-6-canvas-tote-wrightsville-beach',
  'lumina-pavilion-corduroy-cap-wrightsville-beach',
  'lumina-stations-1-to-6-comfort-colors-tee-wrightsville-beach',
  'lumina-pavilion-embroidered-crewneck-wrightsville-beach',
  'banks-channel-sloop-embroidered-crewneck-wrightsville-beach',
  'the-sloop-corduroy-cap-wrightsville-beach',
  'banks-channel-sailboats-framed-art-print-wrightsville-beach',
  'wrightsville-beach-sail-plan-canvas-tote',
  'banks-channel-sail-plan-comfort-colors-tee-wrightsville-beach',
  'wilmington-the-beaches-flagship-framed-coastal-art-print',
  'wilmington-the-beaches-flagship-contrast-handle-boat-tote',
  'wilmington-the-beaches-flagship-sloop-heritage-dad-hat',
  'wilmington-the-beaches-coastal-chart-comfort-colors-pocket-tee',
  'wilmington-the-beaches-flagship-sloop-embroidered-quarter-zip',
  'live-oak-coastal-estates-framed-art-print-wilmington',
  'live-oak-estates-contrast-handle-boat-tote-wilmington',
  'airlie-road-live-oak-corduroy-cap-wilmington',
  'live-oak-estates-comfort-colors-pocket-tee-wilmington',
  'airlie-road-live-oak-embroidered-quarter-zip-wilmington',
  'historic-riverwalk-port-city-framed-coastal-art-print-downtown-wilmington',
  'historic-riverwalk-contrast-handle-boat-tote-downtown-wilmington',
  'port-city-harbor-tug-heritage-dad-hat-downtown-wilmington',
  'historic-riverwalk-port-city-comfort-colors-tee-downtown-wilmington',
  'port-city-harbor-tug-embroidered-crewneck-downtown-wilmington',
  'fort-fisher-basin-trail-framed-coastal-art-print',
  'fort-fisher-basin-trail-contrast-handle-boat-tote',
  'fort-fisher-live-oak-heritage-dad-hat',
  'fort-fisher-basin-trail-comfort-colors-pocket-tee',
  'fort-fisher-wind-sculpted-live-oak-embroidered-crewneck',
  'kure-beach-pier-coquina-rocks-framed-coastal-art-print',
  'kure-beach-pier-coquina-rocks-contrast-handle-boat-tote',
  'coquina-rocks-loggerhead-corduroy-cap-kure-beach',
  'kure-beach-pier-coquina-rocks-comfort-colors-pocket-tee',
  'coquina-rocks-loggerhead-embroidered-quarter-zip-kure-beach',
  'masonboro-island-soundside-reserve-framed-art-print-wilmington',
  'masonboro-island-soundside-reserve-canvas-tote-wilmington',
  'masonboro-island-soundside-heron-corduroy-cap-wilmington',
  'masonboro-island-soundside-reserve-comfort-colors-tee-wilmington',
  'masonboro-island-soundside-heron-embroidered-crewneck-wilmington',
  // 2026-12-01: lookbooks rolled back pending the photo release gate (see docs/shop-photo-review.json audit20261201).
]);
// These three tees keep the same lookbook lead. Only the studio file changes,
// from the blank back to the Ivory front. That is not a new lookbook pair.
const STUDIO_FRONT_CORRECTIONS = new Set([
]);

function onlyStudioChanged(item, old) {
  if (!old) return false;
  const before = photoFields(old);
  const after = photoFields(item);
  before[2] = after[2] = null;
  return JSON.stringify(before) === JSON.stringify(after) && photoPairValid(item) &&
    asset(item.studio) !== asset(old.studio);
}

function studioFirstHold(item) {
  return STUDIO_FIRST_HOLDS.has(item.id) && pendingIds.has(item.id) &&
    !asset(item.lookbook) && !item.lookbookGenerator &&
    asset(item.img) && asset(item.img) === asset(item.studio);
}

const base = process.env.SHOP_PHOTO_BASE;
test('changed storefront media must ship as an approved complete pair', { skip: !base }, () => {
  assert.match(base, /^[a-f0-9]{40}$/);
  const previous = JSON.parse(execFileSync('git', ['show', base + ':shop-catalog.json'], { cwd: root, encoding: 'utf8' }));
  const prior = new Map(previous.items.map((item) => [item.id, item]));
  for (const item of records) {
    const old = prior.get(item.id);
    if (old && JSON.stringify(photoFields(old)) === JSON.stringify(photoFields(item))) continue;
    if (item.digital === true && !asset(item.lookbook)) continue;
    if (studioFirstHold(item)) continue;
    if (old && STUDIO_FRONT_CORRECTIONS.has(item.id) && onlyStudioChanged(item, old)) continue;
    assert.deepEqual(photoReviewIssues(item, reviews[item.id]), [], item.id + ' needs a reviewed photo pair');
  }
  for (const id of STUDIO_FIRST_HOLDS) {
    const item = records.find((row) => row.id === id);
    assert.ok(item, id + ' is missing from the catalog');
    assert.equal(studioFirstHold(item), true, id + ' must stay a pending studio-first hold with no lookbook');
  }
});

test('new or materially changed Harbor Goods listings require exact release evidence', { skip: !base }, () => {
  assert.match(base, /^[a-f0-9]{40}$/);
  const previous = JSON.parse(execFileSync('git', ['show', base + ':shop-catalog.json'], { cwd: root, encoding: 'utf8' }));
  const queue = load('docs/supplier-expansion-candidates.json');
  const prior = new Map((previous.harborGoods ?? []).map((item) => [item.id, item]));
  const productFields = (item) => [item.store, item.name, item.url, item.sku, item.price, item.meta, ...photoFields(item)];
  for (const item of catalog.harborGoods ?? []) {
    const old = prior.get(item.id);
    if (old && JSON.stringify(productFields(old)) === JSON.stringify(productFields(item))) continue;
    assert.deepEqual([
      ...harborReleaseIssues(item, queue),
      ...photoReviewIssues(item, reviews[item.id]),
    ], [], item.id + ' needs exact supplier, product and photo release evidence');
  }
});
