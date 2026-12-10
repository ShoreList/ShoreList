# CODEX_TASKS.md: prioritized engineering queue

Rules: `AGENTS.md`. Each task is independently testable. "Files" lists the only files the task may touch; two agents never hold overlapping files at once. Claim a task by adding `Owner: <agent>/<branch>` on your branch's copy. "Impact" is ESTIMATE or HYPOTHESIS unless stated. Launch: Thu 2026-11-26 5 PM ET.

Legend: P0 launch-critical (do before 5 PM Thu), P1 this week, P2 soon, P3 hygiene. Approval column: **none** (engineering, merge per AGENTS rule 1), **owner** (needs RJ), **authorized** (reversible Shopify copy/SEO/merchandising).

### T-hosted-by Candlelight subtitle
- Owner: Grok/cursor/hosted-by-operator-4b3e. The candlelight card subtitle changes from "Led by Amanda Leese" to "Hosted by Wilmington Walking Tours". Not checkout or Stripe.

### T-wwt-winter Align Wilmington Walking Tours with the operator calendar
- Owner: Grok/cursor/wwt-winter-listings-4b3e. Owner-approved Dec 5 2026.
- Files: `data/operators.json`, generated public files, `category-app.js`, `index.html`, `sw.js`, walking-tour copy, Shore Picks. Not checkout, Stripe, or `cancellationHours`. Museum House combo stays unpublished.

### T-candlelight Correct Holiday Victorians by Candlelight
- Owner: Grok/cursor/candlelight-schedule-4b3e. Owner-approved Dec 5 2026.
- Files: `data/operators.json`, `operators-public.json`, `category-app.js`, `netlify/functions/_shared.js` (empty default slots only), `index.html`, `sw.js`, walking-tour FAQ sources and their generated pages. Not checkout, Stripe, or `cancellationHours`.

## P0

### T-46 Confirm email waitlists only after provider acceptance
- Owner: Dot/fix/signup-confirmation-no-sms.
- Files: `waitlist.html`, `category-app.js`, `sw.js`, `tools/test-waitlist-signups.mjs`, `.github/workflows/check.yml`.
- Keep email capture on the existing endpoint. Hold new phone collection until a verified SMS enrollment and opt-out flow is available. No subscription or provider changes.

### T-01 Confirm deploy pipeline and live parity
- Why: L1 (live lagged merges). Files: none (investigation) plus an optional `docs/DEPLOY.md` note.
- Do: compare live `shorelist.net/shop` HTML, `sw.js` VERSION and `shop-catalog.json`-driven cards with `main` using `curl`/browser from a networked machine (the sandbox cannot reach the site). Record deploy time vs merge time for PR #317. Check whether a stale service worker or CDN cache is the cause (`Cache-Control` on `/shop`, `/shop.html`, `/shop-catalog.json`).
- Accept: written finding labeled VERIFIED with timestamps; if cache is the cause, a proposed `_headers`/SW fix (separate PR). Netlify dashboard access is owner-only: ask the owner for the deploy log if needed.
- Dependencies: none. Approval: none (read only). Impact: prevents customers seeing old prices, headline or banners on launch day.

### T-02 Homepage mobile performance (RESOLVED by other PRs; guard it)
- Status 2026-11-26 02:59Z: `/` scores 98, `speed` green (VERIFIED). Do not start new perf work; just keep every PR from lowering it. The original brief below is kept for history.

#### Original brief
- Why: L2, `speed` red; TBT 4,200 ms on `/`. Files: `index.html`, `home.js`, `home.css`, `scene.js`, `ambient.js`, `sound.js`, `luxe.js` (claim only what you touch), `sw.js`.
- Do: profile with Lighthouse trace; find long tasks (candidate culprits, HYPOTHESIS: decorative scene/ambient/weather scripts, third-party gtag). Defer or idle-split. **Do not change the homepage design or content** (AGENTS rule 6); performance-only.
- Accept: `node tools/lighthouse-budget.mjs` shows `/` >= 90 or a PR comment with before/after numbers and the remaining blocker; accessibility stays 100; screenshots before/after identical at 390 and 1280 widths; `check-site` green.
- Dependencies: none. Approval: none for perf-only; owner for any visible change. Impact: bounce rate and ranking on the highest-traffic page (HYPOTHESIS).

### T-03 Checkout handoff end-to-end test plan and instrumented run
- Why: L4. Files: `tools/` new test script only.
- Do: (a) write a Playwright script (Playwright is available in the dev container) that adds a product, opens the bag, verifies the Shopify permalink contains correct variant ids/quantities and reaches the Shopify checkout page with the correct subtotal, **stopping before payment**; (b) test each code (`SHOREWELCOME10`, `SHORE15`, BF/CM within their windows) reaches an accepted state on the Shopify checkout page without placing an order. Do not enter payment details. The owner performs the one real test order with the one-use test code.
- Accept: script exits 0 against live; evidence screenshots; failures listed with variant ids. If any step needs a purchase, hold and report.
- Dependencies: T-01. Approval: none for read-only runs; owner for any order. Impact: protects launch-day revenue (VERIFIED risk: never tested end to end).

### T-04 Shopify SEO titles, descriptions, alt text (authorized, reversible)
- Why: L6 (47 SEO titles, 39 alt texts, 1 empty description per earlier audit). Files: none in repo; Shopify Admin only; log in `CHANGELOG.md`.
- Do: re-query products with missing `seo.title`, `seo.description`, media `alt`; write plain, specific copy (town, item, material, color). No hype, no unsupported claims, no em/en dashes, no banned phrases, no "heritage", "est.", "handcrafted in", "made in usa" (banned list in `tools/ingest-shopify-products.mjs`). Record before and after for each product so it can be reverted.
- Accept: re-query shows zero missing fields among published products; sampled 10 products read correctly against their real images; change log committed.
- Dependencies: none. Approval: authorized. Impact: organic search and accessibility (HYPOTHESIS).

### T-05 Reconcile Shopify (152) vs site catalog (110)
- Files: none (report), then `shop-catalog.json` only if a published, correct, photographed product is missing.
- Do: list the 42 products not in the site catalog with status, published flag, reason (draft, held low quality, retired in `docs/retired-items.json`, duplicate). Do not publish anything new.
- Accept: table in the PR; zero published-and-sellable Shopify products unexplained.
- Dependencies: none. Approval: none for report; owner to publish or delete anything. Impact: avoids selling items the site does not show, or showing items that are unavailable.

### T-20 Real photos for 23 Shore Picks restaurants
- Why: L11. Files: `shore-picks.html` (only the `src` of listed cards), uploaded assets.
- Do: owner supplies real photos (or licensed ones with credit); upload to Shopify Files or `shop-art/`; point each card at the new file; rerun `node tools/verify-live.mjs` from a networked machine or the Action.
- Accept: verifier reports zero image failures. Never generate pictures of real restaurants.
- Dependencies: owner supplies photos. Approval: owner.

### T-21 Triage the nightly verifier
- Owner: Codex/fix/shore-picks-live-photo-diagnostics (follow-up to merged #335).
- Files: `tools/verify-live.mjs` for verifier corrections.
- Do: read the `verify-live` Action summary each morning; fix `price`/`stock`/`page` findings the same day (price or availability mismatch is launch-critical), file `image` findings under T-20.


### T-23 Priced first screen on /shop (shop.html)
- Owner: ShoreList Shop & Merch/shop-merch/fix2-priced-first-screen. Assigned by ShoreList Chief, Nov 26 2026 11:21 PM ET (ranked fix 2). Shop & Merch is the sole writer on `shop.html`.
- Files: `shop.html`, `shop.css`, `tools/build-shop-static.mjs`, `sw.js`, `CODEX_TASKS.md`, `CHANGELOG.md`.
- Do: four priced gifts under $35 (real catalog prices, Wrightsville first where a real one exists), labeled "Gifts under $35" if that is honest otherwise "Start here" (never a sales-rank label), sit directly under the /shop headline and are visible on the first screen at 390 px. A short "Order by Dec 7 for Christmas" line may be added only if it matches the T-22 note wording and dates. Hero photo links to the Kure Beach Lifeguard Stand Embroidered Crewneck shown in it, not the unreleased $78 hoodie. Do not include the catalog title patch or the Banks Channel crewneck. Bump `sw.js` to `sl-v294-2026-11-27` (next above main's `sl-v293-2026-11-27`).
- Accept: `check-site`, `check-keywords`, `thin-content-gate` and shop tests pass; BF banner and collection filter still work; 390 and 1280 screenshots in `/workspace/shorelist/evidence-fix2/`.

### T-22 Collection filter fix and Christmas order-by note (shop.html, shop-promo.js)
- Owner: ShoreList Shop & Merch/shop-merch/collection-filter-xmas-banner. Assigned by ShoreList Chief, Nov 26 2026 11:12 PM ET. Merged to main as `14ab363` (#354), live `sl-v289`. Shop & Merch remains the sole writer on `shop.html` for follow-on shop work.
- Shipping claim: cursor/shop-collection-filter-xmas-ac26.
- Files: `shop.html`, `shop-promo.js`, `tools/test-shop-promo.mjs`, `sw.js`, `CODEX_TASKS.md`, `CHANGELOG.md`.
- Do: `setFilter` keeps the current collection when the chip handlers omit the 5th argument; chip handlers pass `coll`; chip counts are scoped to the open collection; add a `bags` type chip. Add a Christmas order-by note (recommended order-by Dec 7, dates vary by item, no guarantee) that shows only when no sale is active, from Dec 1 12:00 AM ET, and hides after Dec 7 11:59 PM ET.
- Accept: type chip change keeps `?collection=beach-setup`; BF/CM banners unchanged; `check-site`, `check-keywords`, `thin-content-gate` and the listed tests pass.

## P1

### T-06 Product fidelity audit, all 110 cards
- Owner: Dot/fix/wilmington-two-graphic-hold. Temporary two-product referral hold for immediate buyer quality; keep the existing drafts intact.
- Files: `shop-catalog.json` only.
- Do: for each item, open the lead image and confirm product type, color, text and design match the Shopify title/variants. Known good: see AGENTS section 8. Fix mismatches studio-first (same pattern as PRs #316, #317). Seven products without lifestyle photos stay studio-first until the owner supplies verified photos.
- Accept: audit table (item, lead image, verdict VERIFIED); `build-shop-static` re-run; `check-site` green; `sw.js` bumped.
- Dependencies: none. Approval: none. Impact: fewer returns and complaints (HYPOTHESIS).

### T-07 Add new lifestyle photos when the owner delivers them
- Files: `shop-catalog.json`, `shop-art/` assets (webp, sized), `sw.js`.
- Do: only add photos that show the real product (verify color/text); upload through the existing Shopify files pipeline if that is how current lookbooks are hosted (current lookbooks are `cdn.shopify.com` URLs); label AI-generated imagery honestly where it is lifestyle styling.
- Accept: each lead image viewed and verified; no baked-in fake titles.
- Dependencies: owner delivery. Approval: owner supplies images.

### T-08 Structured data and metadata pass for shop pages
- Files: `shop.html`, `shop/*.html`, `tools/build-shop-static.mjs`, `tools/check-site.mjs`.
- Do: confirm Product/Offer values (price, availability, URL, image) are generated from `shop-catalog.json` and match Shopify; validate with Google Rich Results test (networked) or a schema validator; ensure each town page has unique title/description; no `Organization.sameAs` until profiles verified.
- Accept: validator output attached; `check-site` extended with an assertion that every Product `offers.price` equals the catalog price.
- Dependencies: T-05. Approval: none. Impact: rich results eligibility (HYPOTHESIS).

### T-09 Sitemap freshness and coverage
- Files: `sitemap.xml`, `tools/update-sitemap-lastmod.mjs`, optionally `.github/workflows/`.
- Do: make shop URLs' `lastmod` update when `shop-catalog.json` changes; decide with owner whether to expose product pages (they live on `myshopify.com`, so they are not ours to list).
- Accept: after a catalog change the tool updates lastmod; IndexNow workflow still green.
- Dependencies: none. Approval: none.

### T-10 Accessibility and mobile pass on shop and bag
- Files: `shop.html`, `shop.css`, `shop-cart.js`, `shop-bot.css`, `shop-bot.js`.
- Do: keyboard-only walk (open bag, change qty, remove, checkout, close with Esc, focus return), screen-reader labels, 44px targets, 320/390/768 widths, reduced motion. Lighthouse a11y is already 100 on `/shop.html`; this is manual coverage Lighthouse cannot give.
- Accept: checklist in PR with VERIFIED per row; defects fixed or filed.
- Dependencies: none. Approval: none.

### T-11 Error handling and failure UX for shop
- Owner: Codex/fix/shorelist-shop-readiness.
- Files: `shop-cart.js`, `shop.html`, `netlify/functions/shop-product.js`, `sw.js`, `tools/test-goods-checkout.cjs`.
- Do: simulate offline, `shop-product` 500, variant sold out, empty bag, localStorage blocked; every case shows a visible, honest message and a working link. Confirm the hidden "could not load the shop" state is reachable only on real failure.
- Accept: scripted cases pass in Playwright with network interception.
- Dependencies: none. Approval: none.

### T-12 Tracking verification
- Files: `shop-analytics.js`, `purchase-analytics.js`, `shop-cart.js`.
- Do: in a real browser with GA4 DebugView (owner grants view access or runs it), verify `view_item`, add to bag, begin checkout fire once with correct values and no PII; confirm purchase tracking only fires on a real success page. Update the placeholder ID comment.
- Accept: DebugView screenshots; events table with VERIFIED. Without GA access, report UNKNOWN.
- Dependencies: owner for GA access. Approval: owner for any new tag.

### T-13 AI helper hardening (`plan-itinerary`, `shop-bot`, `concierge`)
- Files: `netlify/functions/plan-itinerary.js`, `shop-bot.js`, `concierge.js`, tests in `tools/`.
- Do: audit prompts; forbid invented venues, hours, prices, availability; validate model output server-side against `operators.json`/`shop-catalog.json` (shop-bot already validates picks against the catalog; confirm); add refusal for unsupported claims; keep caps and kill switch.
- Accept: test cases with adversarial inputs produce no invented venue or price; no secrets in logs.
- Dependencies: none. Approval: none (do not change model/spend settings without owner).

## P2

### T-14 Duplicate titles/descriptions cleanup (SEO debt)
- Files: page `<title>`/description in generator tools (`tools/seo-data.mjs`, `build-seo-pages.mjs`) not hand edits.
- Accept: `thin-content-gate` duplicate counts reduced (baseline 201/222); no ranking claims.

### T-15 Fix `test-operators` fixture drift
- Files: `tools/test-operators.mjs`, `tools/fixtures/legacy-operators-snapshot.json`.
- Do: normalize HTML entities in the comparison or refresh the snapshot (confirm the current `data/operators.json` text is the approved copy first). Wire into `check.yml` once green.
- Accept: `node tools/test-operators.mjs` exits 0.

### T-16 Unit tests for `shop-promo.js` windows and `shop-cart.js` bag logic
- Files: new `tools/test-shop-promo.mjs` (+ `check.yml` line).
- Accept: boundary cases at start/end instants, DST-free UTC math, preview params; exit 0.

### T-17 Merge-gate policy for `speed`
- Files: `.github/workflows/check.yml` (owner approval, CI policy).
- Do: propose making `speed` non-blocking on pages not touched by the PR, or ratcheting floors to current numbers, so real regressions are visible instead of a permanently red check.

## P3

### T-18 Split and de-duplicate owner project docs
Owner-side (`CLAUDE-MASTER-SHORELIST-TBM.md` mixes ShoreList and the other business, violating the brand wall in docs). Not a repo task; propose only.

### T-19 Custom checkout domain (owner decision)
Evaluate a Shopify custom domain/checkout on a shorelist.net subdomain (L3). Needs owner approval (account/DNS change). HYPOTHESIS: improves trust and conversion.

### T-24 Fishing pier visitor guide
- Owner: Grok/cursor/pier-visitor-guide-49e1
- Files: `johnnie-mercers-pier.html`, `tools/build-pier-guide.mjs`, plus the souvenirs-page link. Not `shop.html` or `shop-catalog.json`.

### T-23 Local gift guides (Wilmington and Wrightsville Beach)
- Owner: Grok/cursor/local-gift-guides-49e1
- Files: `wilmington-nc-gifts.html`, `wrightsville-beach-souvenirs.html`, `wrightsville-beach-christmas-ornament.html`, `tools/build-local-gift-guides.mjs`. Not `shop.html` or `shop-catalog.json`.

### T-shop-lead-order Shop lead order
- Owner: Grok/shop-merch/shop-lead-order
- Files: `shop-catalog.json`, `shop.html`, `tools/build-shop-static.mjs`, `sw.js`, `CHANGELOG.md`. Lead the catalog and the shop's first row with the eight named pieces. Move the thirteen named goods to the end.

### T-hide-14 Hide 14 pulled items from the site
- Owner: ShoreList Shop & Merch/shop-merch/hide-14-pulled-items. Assigned by ShoreList Chief, Nov 27 2026 (RJ approved). 14 Shopify products set to DRAFT on Nov 27; the site must stop listing them.
- Files: `shop-catalog.json`, `docs/retired-items.json`, `shop.html`, `shop/*.html` (town pages, per-product pages for the 14 handles), `gift-guide.html`, `sitemap.xml`, `llms-full.txt`, `search-index.json`, `sw.js`, `CHANGELOG.md`, plus the other pages that link the 14 handles (`holiday-gift-guide.html`, `wilmington-nc-gifts.html`, `gift-finder.html`, `wrightsville-beach-souvenirs.html`, `wrightsville-beach-christmas-ornament.html`) only for link removal. Also removes the "1925" line from the Carolina Beach varsity crewneck copy. No art, no Printify.

## Dependency map

T-01 -> T-03 -> owner test order. T-05 -> T-08. T-02 independent of everything else (own files). T-04, T-06, T-10, T-11, T-13 can run in parallel because file sets are disjoint (check before starting).

### Harbor Goods
- Owner: Grok/cursor/harbor-goods-4568. ShoreList Harbor Goods at /shop/harbor-goods. Fourthwall link-out only. Not the Shopify bag.

### T-fourthwall-legacy Restore Fourthwall collection links
- Owner: Codex/fix/fourthwall-legacy-shop-links. Limit changes to the two legacy Fourthwall redirects in `netlify.toml`. Verify both reach Harbor Goods while ordinary product routes retain their behavior.

### T-harbor-merchant-links Verify Harbor Goods shopping destinations
- Owner: Codex/fix/check-harbor-goods-merchant-links. Include Harbor Goods in the existing merchant link check and nightly Fourthwall coverage.

### T-retired-product-redirects Restore browsing from 14 retired product URLs
- Owner: Codex/fix/retired-product-redirects. Claim `netlify.toml` and `CHANGELOG.md` for permanent redirects from the 14 product pages removed in #402 to their town collections (ST11, OP6).

### T-overnight-2026-11-28 Run the one-night ShoreList work queue
- Owner: Codex/ops/shorelist-overnight-2026-11-28. Claim `.github/workflows/shorelist-overnight.yml` for read-only production checks, promo tests and a supplier evidence report on the night of Nov 28 ET.

### T-live-variant-parity Verify each public Shopify picker variant
- Owner: Codex/ops/verify-live-shop-variant-parity. Claim `tools/verify-live.mjs` and `tools/test-verify-live.mjs` to compare live picker prices and stock with the existing Shopify feed.

### T-featured-product-deep-links Repair the two Gifts Under $35 Quick View links
- Owner: Dot/fix/featured-product-deep-links. Claim netlify.toml for exactly two scoped compatibility redirects that preserve canonical product pages and checkout variants.

### T-gift-guide-regeneration Preserve current gift-guide delivery copy
- Owner: Codex/fix/preserve-generated-holiday-delivery. Claim the store-page generator and promo tests to preserve the released gift guide and its share image during regeneration.

### T-fourthwall-public-discovery Compare public Fourthwall products with Harbor Goods
- Owner: Codex/ops/discover-fourthwall-public-products. The manual audit verified 17 product pages. Seven were already linked and ten were retired from ShoreList. It found no 40 oz tumbler. [Live audit](https://github.com/ShoreList/ShoreList/actions/runs/46228065132)

### T-production-homepage Verify the published homepage photo
- Owner: Codex/ops/reconcile-shorelist-nov-29.
- Files: `tools/verify-live.mjs`, `tools/test-verify-live.mjs`. Compare the live hero with the current release source and verify image responses. A successful HTML response alone did not detect the delayed owner-photo deploy.

## November 29 release handoff

Production checkpoint: Netlify published `b843e00` for shorelist.net. The deployed homepage serves the owner's photo at phone and desktop widths. The same deploy includes Harbor Goods checkout and FAQ copy and the Tidebot update. [Production deploy](https://app.netlify.com/projects/stellular-yeot-4f4d8a/deploys/6b0bb29278673b73a81b7703) · [Release checks](https://github.com/ShoreList/ShoreList/actions/runs/46191964445)

| Priority | Work | Evidence and next action |
| --- | --- | --- |
| 1 | Holiday gifts under $25 | [#425](https://github.com/ShoreList/ShoreList/pull/425) now carries only its four-card section against current main. Existing shipping wording, social metadata and links outside the section stay intact. Check the hosted product routes and mobile layout, finish the required review and coordinate the shared service worker version before release. |
| 2 | Mobile shop navigation | [#429](https://github.com/ShoreList/ShoreList/pull/429) remains a draft. Reconcile the layout with the checkout and FAQ now in production and verify mobile browsing. Finish this before mixing in additional shelf navigation. |
| 3 | Existing-product shelves | [Home Decor #426](https://github.com/ShoreList/ShoreList/pull/426) and [Beach Day Essentials #428](https://github.com/ShoreList/ShoreList/pull/428) remain separate previews. Validate route handling, accessibility and visits to the exact products before the navigation release. Beach Day Essentials adds no supplier inventory. |
| 4 | Store and place photos | Two Sanderling thumbnails lack verified originals. Obtain a verified exact-variant pair before replacing product imagery. The separate [beach-background draft #400](https://github.com/ShoreList/ShoreList/pull/400) needs a rebase and exact approved source photos for the remaining places. The published homepage remains the baseline. |
| 5 | Supplier and artwork staging | [Knitwear #413](https://github.com/ShoreList/ShoreList/pull/413), [coastal artwork #415](https://github.com/ShoreList/ShoreList/pull/415), and [embroidered polos #433](https://github.com/ShoreList/ShoreList/pull/433) hold research and production evidence. Listings depend on the required supplier, product and photo evidence. [CJ verification #336](https://github.com/ShoreList/ShoreList/pull/336) remains Dot's workstream. |

Closed as superseded with branches and history preserved: signup privacy [#330](https://github.com/ShoreList/ShoreList/pull/330) and bag variant corrections [#416](https://github.com/ShoreList/ShoreList/pull/416) shipped in [#419](https://github.com/ShoreList/ShoreList/pull/419). The older hero preload [#430](https://github.com/ShoreList/ShoreList/pull/430) was replaced by the responsive owner-photo implementation in [#432](https://github.com/ShoreList/ShoreList/pull/432).

### T-overnight-assortment Prepare eligible additions for the 7 a.m. target
- Owner: Codex/docs/shorelist-overnight-assortment.
- Baseline verified on November 29: 92 distinct Shopify-backed ShoreList product pages and seven separate Harbor Goods entries. The target is 101 in the main shop by 7 a.m. ET. Count live product pages with an available merchant variant only. A sale shelf, an extra color, a merchant-only listing or a supplier template does not increase the number.
- Shopify returned 114 current products, including 22 absent from the main ShoreList catalog. Sixteen have recorded holds and two Wrightsville varsity listings were superseded. The other four are the Kure, Carolina, Wilmington and ILM Signature Crewnecks ($78, 30 available variants each). Review Kure and Carolina first. The navy sources visually match the retailer mockups; physical photography, the disclosed Higgsfield lookbooks and independent release reviews are still missing. Wilmington and ILM overlap with existing lines.
- Fourthwall verified seven exact Harbor Goods destinations and 53 total available offers. Ten additional merchant listings are prior retirements. Supplier research contains 26 Fourthwall and 16 CJ candidates, with none cleared for public sale. [Fourthwall audit](https://github.com/ShoreList/ShoreList/pull/437)

| Priority | Verified starting point | Next release work |
| --- | --- | --- |
| Holiday gifts | Wrightsville and Airlie Oak ornaments are live at $18. The four-card holiday preview verifies $18, $14, $6 and $6 items. | The guide can improve discovery of existing items. Fix the speed gate and coordinate the service worker before promoting it. [Holiday guide #425](https://github.com/ShoreList/ShoreList/pull/425) |
| Towels | The live $30 Sloop and Airlie Oak items are 18 × 30 inch kitchen tea towels. The Banks Channel beach-towel template is a 400 GSM cotton/polyester blend. Public base is $28.82 for 30 × 60 inches and $31.89 for 36 × 72 inches. | Verify the native Fourthwall artwork area and finished edge treatment, obtain landed costs and exact-product images, then review the pair. Do not revive the archived Sloop towel with inaccurate rigging. |
| Beach and outdoor | The 14-item Beach Day Essentials preview passed product, image, price and viewport checks. The draft contains existing carry and drinkware items. Fourthwall's separate Pinnacle 40 oz template has a Navy variant at a $19.95 public base. | Finish shelf review and decide on the sitemap and test harness changes. For the tumbler, verify finished laser contrast and real color, proof the lid and exact offer, and confirm fulfillment. CJ carts and tables stay with Dot until supplier evidence clears. [Shelf #428](https://github.com/ShoreList/ShoreList/pull/428) |
| Premium and luxury | Existing physical framed prints are available at $84–$124 by size. Home Decor passed current CI and has eight verified product links in preview. Research leads include the Red Oak finish 16 × 20 matted frame at a $44.83 public base and knit throws from a $38 public base. | Finish the Home Decor sitemap entry and independent exact-revision brand review. Verify material, finish, manufacturing and true landed cost for higher-end candidates before assigning a luxury claim. Link physical prints to their exact product pages. [Home Decor #426](https://github.com/ShoreList/ShoreList/pull/426) |
| Product photos | The Sanderling merchant has two usable Ivory reference angles for the broken extra slots. The front maps to all four available Ivory sizes. | Confirm actual studio provenance and document the exact Higgsfield pair before any gallery release. [Pending photo evidence](docs/shop-photo-review.json) |

As a worker finishes, record the result and assign the next unblocked task in priority order. Keep ownership disjoint and carry forward actual evidence. Recount only production additions at the deadline and report any shortfall.


### T-ai-delivery-proof Demonstrate the bounded AI delivery workflow
- Owner: ChatGPT/chatgpt/vanguard-business-brief. Assigned by RJ's December 9, 2026 ET request for a proven AI-led business plan and deliverable evidence.
- Files: new `business-brief.html`, `tools/test-business-brief.mjs`, `tools/test-business-brief-browser.mjs`, `tools/test-business-brief-quality.mjs`, `.github/workflows/business-brief-proof.yml`, `docs/vanguard-v2-architecture.md`, `docs/command-center/AI-DELIVERY-PROOF.md`, and `docs/command-center/BUSINESS-DELIVERY-OPERATIONS.md`.
- Scope: a deterministic project planner using the dated service catalog, local export, and an explicit customer enquiry through the existing provider. V2 adds bounded failure recovery and a reviewed-brief handoff. Tests use intercepted provider responses; a successful simulation is not proof of inbox delivery. No payment, account change, extra API spend, or unsupported production capability claim.
- Coordination: main `5eec9ece98462e215b2ee1d3399526638b7bf741`; inspected all 10 open PR file lists on December 9 ET. Preserve #554 business/score files, #555 sponsor files, #556 Studio, and #495 service worker ownership.
- Accept: catalog parity, no silent recurring enrollment, accurate totals/export/payload, keyboard/mobile/failure checks, touched-page Lighthouse evidence, and independent review. Production still requires the existing release gates, verified enquiry receipt, discoverability, sitemap coordination and a coordinated cache version.

### T-intent-navigation Make visitor goals easy to find
- Owner: ChatGPT/chatgpt/vanguard-business-brief. Assigned by RJ's December 9 ET follow-up for fast wayfinding, premium presentation and two build/review rounds.
- Files: `site-header.js`, `guide/guide.js`, `guide/guide.css`, `shore-plus.js`, `front-door.js`, `tools/build-search-index.mjs`, generated `search-index.json`, `tools/test-site-navigation.mjs`, `tools/test-site-navigation-browser.mjs`, `tools/test-search-journeys.mjs`, `tools/test-search-journeys-browser.mjs`, and `docs/command-center/NAVIGATION-REVIEW.md`.
- Scope: shared inner-page navigation and search, a functioning guide-hub mobile menu, separate paths for finding local businesses and buying business services, honest loading/empty/failure states, and accessible keyboard/mobile behavior. Keep the homepage's authored header and shop Bag flow intact. No unowned homepage, business-catalog, sitemap or service-worker edits.
- Coordination: all 11 current PR heads rechecked; these paths do not overlap their active file lists. Within this task, the navigation builder owns site-header/guide and their two tests; the root owns search modules, generated index and search tests.
- Accept: actual customer task checks, two recorded improvement rounds, exact-version independent design review, all ten required widths, browser error recovery and no regression in the existing release gates. Cache-version coordination remains required before production.

### T-attribution-fixture Keep the required regression gate aligned with real booking rules
- Owner: ChatGPT/chatgpt/vanguard-business-brief; separate reviewer confirmed unchanged-main failures.
- Files: `tools/test-attrib.mjs` only.
- Scope: derive the mocked checkout fixture from published availability and check attribution only on pages that actually initialize checkout. Preserve production booking guards, dates, prices and metadata assertions. Add a rejected-slot test that proves no checkout request is made.
- Accept: deterministic pass with mocked Stripe/notification calls; demonstrate the previous failures were stale fixtures on the exact main baseline. No live order or customer message.

### T-coordinated-release Integrate the customer journeys on the homepage
- Owner: ChatGPT/chatgpt/vanguard-business-brief. RJ confirmed in this session that neither Claude nor Grok is actively editing the homepage or shared release files, then requested more parallel building.
- Files: `index.html`, `home.css`, `sw.js`, `sitemap.xml`, and the existing owned navigation test/workflow files. The root owns cache and sitemap. The navigation builder owns the scoped homepage changes.
- Scope: preserve the existing authored hero and genuine imagery; expose clear visitor, shopping and business routes, and a reliable first-activation search. Keep current checkout and promotions intact. Coordinate the eventual cache/version and sitemap additions without discarding the saved changes on open branch #495.
- Accept: two reviewed navigation iterations, exact mobile/desktop screenshots, no homepage performance regression, functional keyboard/mobile/search, current source/preview parity, and all release gates before production.

### T-attraction-status Correct closed-attraction recommendations
- Owner: ChatGPT/chatgpt/vanguard-business-brief, source and implementation reviewer.
- Files: `things-to-do/index.html`, its actual generator if applicable after identifying and claiming the precise path, and new `tools/test-attraction-status.mjs`.
- Scope: reconcile the aquarium recommendation and structured data with the current official operating status. Do not change booking, refund rules, provider arrangements or invent substitute availability.
- Accept: official source recorded, visible and structured wording agree, no purchase invitation for the closed site, and a meaningful regression check.

### T-navigation-quality Measure the touched customer journeys
- Owner: ChatGPT/chatgpt/vanguard-business-brief, isolated quality harness builder.
- Files: new `tools/test-navigation-quality.mjs` only; the root integrates its existing owned workflow.
- Scope: actual Chromium, Lighthouse and axe measurements for the homepage, guide hub, local business directory and attraction hub with production CSP and repository assets. Retain reports, revision identifiers and all measurements; report dependency or startup failures explicitly.
- Accept: real page performance and accessibility evidence against the existing mandatory floors. No runtime changes or invented audit scores.

### T-native-guide-navigation Stabilize mobile navigation before first paint
- Owner: ChatGPT/chatgpt/vanguard-business-brief, guide implementation agent. The homepage builder handed off the two guide runtime files after the first integrated CI candidate.
- Files: `guide/guide.js`, `guide/guide.css`, `tools/build-guide-hubs.mjs`, and the navigation headers only in `guide/index.html`, `guide/businesses.html`, `guide/kids-families.html`, `guide/things-to-do.html`, `guide/beaches.html`, `guide/events.html`, `guide/running.html`, `guide/biking.html`, `guide/boat-rentals-rides.html`.
- Scope: fix the actual 0.726 directory layout shift and narrow-screen overflow using native disclosure behavior. Add a scoped navigation-only generation mode that preserves every existing page link, content region and sitemap; do not perform an unrelated full content regeneration.
- Accept: stable first paint, working native navigation with scripts blocked or disabled, the same keyboard and short-height checks, and actual browser/CLS evidence. The homepage builder retains ownership of the common navigation test files and integrates requested cases.
- Bounded follow-up after independent review: the same guide agent owns the introductory directory paragraph in `guide/businesses.html` and its generator source to replace implementation-focused wording with an accurate description of visitor services, tours, shops and attractions. Preserve the dated source checks and all listings. The quality-harness owner also separates page CSP failures from axe-injected CSSOM requests, retaining both in evidence without relaxing production CSP.

### T-navigation-accessibility-followup Correct measured presentation defects
- Owner: ChatGPT/chatgpt/vanguard-business-brief, root integrator.
- Files: `business.css` for the single sand-section label contrast rule already present in the saved #554 patch; `events.css` for native navigation fallback when scripts are disabled or the shared header fails; its generated inline copy in `events.html`. Regenerate only that existing inline style copy, preserving all other page content and pending branch changes.
- Scope: apply the already-authored contrast correction without importing #554 prices, promises or service content. Preserve normal enhanced-header geometry; expose original links only in the failed/disabled-script fallback state.
- Accept: exact browser contrast and fallback navigation checks; no new checkout, catalog, policy or service promise changes. The independent review identifies inherited defects separately from new behavior.
- Manual photo-background follow-up: root owns only the existing business hero scrim in `business.css` and a page-scoped attraction hero scrim in `things-to-do/index.html`. The homepage builder owns the equivalent scrim and required viewport coverage in its existing files; the guide builder owns the guide scrim in `guide/guide.css`. Bound text contrast against a fully white photo before measuring again. Preserve photography, geometry, source attribution and all commercial wording.
- Full-document manual follow-up: the homepage builder corrects the existing planning, category, town, restaurant and day-planner photo overlays in its owned `home.css` and page-local `index.html` styles. Keep category styling scoped to the homepage. Root mirrors the newsletter's opaque placeholder and light backing in the existing owned `shore-plus.js` injected styles. Preserve photos, text, dimensions and the already-passing credit backing; include hover/focus contrast in the review.

### T-performance-evidence Retain the failed measurements for diagnosis
- Owner: ChatGPT/chatgpt/vanguard-business-brief, root integrator for new `tools/lighthouse-budget-evidence.mjs` and the artifact-retention steps in `.github/workflows/check.yml`; the existing quality-harness owner retains its exact-run traces.
- Coordination: rechecked open PRs #508 and #545. Preserve #508's saved `tools/lighthouse-budget.mjs` changes by leaving that file untouched; #545 changes mobile app files only. No concurrent open PR changes the new wrapper or workflow file.
- Scope: keep all CLI Lighthouse reports, raw traces and host context through the existing `LIGHTHOUSE_BIN` hook. Preserve the original scoring, throttling, page order, browser settings, retry counts and median policy. The navigation-quality harness retains its separate every-run floor.
- Accept: record c502's failed first homepage run (69/95/95) and shop median 88, then make one diagnostic pass with the same runtime source unless an independently identified accessibility fix is required. Never erase a failure, warm the page to force a pass, or lower a threshold.

### T-visible-experience-navigation Keep every focused link visible
- Owner: ChatGPT/chatgpt/vanguard-business-brief, existing homepage/navigation builder.
- Files: owned `home.css`, `index.html`, and `tools/test-site-navigation-browser.mjs`.
- Evidence: exact 3dabb preview keyboard review found the focused Fishing Charters link fully clipped at x=-700.28 while a decorative duplicate label was visible. The 48-second auto-moving strip has only hover/focus pause, with no independent pause control.
- Scope: retain the eight native experience destinations in a stationary wrapped layout, remove the duplicate loop and edge mask, preserve the site's existing type/colors and 48 px targets. Verify actual keyboard traversal, visibility and no automatic motion at 320, 390 and 1280 px.

### T-matched-performance-baseline Verify the separate no-regression requirement
- Owner: ChatGPT/chatgpt/vanguard-business-brief, quality agent for new `tools/test-navigation-baseline.mjs`; root owns the existing workflow integration.
- Scope: G2 requires no regression against the production baseline as well as the score floor. Pin baseline `5eec9ece98462e215b2ee1d3399526638b7bf741`, use two real gzip/CSP servers on the same runner, and retain both sides' exact source identity, reports, traces and environment.
- Protocol set before measurement: three homepage pairs ordered baseline/candidate, candidate/baseline, baseline/candidate; one alternating-order pair for each other touched route. Use a fresh browser for every measurement with the same existing quality browser flags. No preparatory page load, discarded observation, retry, adjusted score or lowered floor. Compare complete per-route performance medians; a lower candidate median fails. Preserve the original every-run candidate floor and existing general budget unchanged.
- Accept: complete matched evidence for all five touched routes. Historical November scores and independent runs on different hosts cannot establish this requirement. The new planner has no production predecessor; its own browser/performance gates remain separate.

### T-hero-transfer Reduce only the measured approved-photo transfer
- Owner: ChatGPT/chatgpt/vanguard-business-brief, existing homepage builder for a new content-hashed AVIF derivative and exact picture/preload references; independent reviewer for fidelity, root for binary upload and cache version.
- Scope: measured candidate 2c47feb requests the unchanged 151,579-byte 864×1152 owner photograph as its LCP image. Test the existing codec at the same dimensions, crop and color without adding dependencies, replacing content, generating imagery or deleting the original.
- Accept: worthwhile byte reduction, independent original/candidate visual review, exact derivative hashes in the narrow photo-preservation assertion, matched preload and picture sources, and fresh unchanged browser/performance gates. Do not credit an unmeasured speed improvement or attribute the separate first-run off-CPU delay to image transfer.

### T-stationary-hero-indicator Remove a verified decorative paint animation
- Owner: ChatGPT/home_rendering_review owns `index.html` and additive coverage in `tools/test-site-navigation-browser.mjs`; root owns cache/version, generated sitemap and review records; ChatGPT/release_verification reviews independently.
- VERIFIED evidence: Lighthouse and the retained 0fbe trace identify `.hero-static .hud-live i` / `hudping` as a non-composited `box-shadow` animation. Its decorative dot is aria-hidden and already stationary under reduced motion.
- Scope: change only that selector to `animation:none`; preserve its 7 by 7 px geometry, color, adjacent Live label, weather link and the shared keyframes still used by `.pv-live`. No CSS deduplication, extra containment, image changes or production dependency.
- Accept: retain all 97 existing browser checks; add normal/reduced-motion checks at 390/1280 and a historical animation negative control. The pending HUD stays hidden with its loader blocked during these computed/layout checks. Verify the exact hero animation is absent from actual final measurements; no first-load score improvement is credited in advance.
- Separate diagnosis: `chatgpt/cold-load-observation` records and runs one bounded observation of unchanged `0fbe81448b6bf63efb165810fb0ca52c8b846e1d`, preserving the quality harness and its return code. Diagnostic scores never substitute for release results. The fresh open-PR inventory and main fetch show no intervening source changes; existing homepage ownership approval remains in force.
- VERIFIED result: candidate `1e1ec7415673d9fe10c2a040147de77a634061ca`, measured merge `767bad9fee1ffc0533ebf36015ed77b4ed24c5e9`, passes 102/102 browser checks with all 97 prior checks retained. Six actual homepage traces/reports no longer show the targeted unsupported shadow animation. Dedicated home 93/95/95 passes; general home 83/95/95 passes its median policy with the cold result retained. Matched attractions 97 versus 98 fails the unchanged rule; Engineering remains 88. Preview index/home.css/SW439 match reviewed bytes.
- First diagnostic outcome: run 48484601358 completed its original 7+10 observations and retained home 80/95/96, original exit 1. Command and clock evidence is retained, but its process-name assumption prevented renderer sampling and kernel runqueue accounting is disabled. A separately claimed, independently reviewed collector repair on the diagnostic branch permits one explicitly labeled corrected observation, preserving the first failure. No release score or runtime change follows automatically.
- Rejected follow-up: two same-size compression proposals for the attractions hero increased 121,834 bytes to 146,151 and 126,965. The original is retained; no application or cache change was made for those rejected proposals.

### T-homepage-card-polish Make the main gateway distinctive and quick to scan
- Owner: existing ChatGPT homepage builder owns `index.html` and `home.css`; independent reviewer checks visual/accessibility quality, source verifier checks preserved destinations, root owns Git, cache, sitemap and review records.
- Owner direction December 10: "focus and build efficiently" and "make the website god tier. award winning quality. high tech user friendly and eye catching." Diagnostic expansion is stopped. Its corrected collector is an unapproved draft with a failing ownership fixture; no corrected observation was run.
- Scope: improve the visible eight-section gateway with refined category pictograms, stronger coastal typography and surface hierarchy, deliberate spacing, readable compact mobile cards, and restrained hover/focus affordances. Keep the same eight groups, 29 native destinations, search behavior, actual hero photo/picture/preload, and existing content below.
- Constraints: no new production dependency, external image download, generated local photography, fake AI claim, continuous decorative motion or speculative performance-harness change. Maintain 44px links, readable contrast, visible keyboard focus, reduced motion and 320px support.
- Accept: independently review the actual design, preserve the existing behavior checks, and run one existing release-check round for the changed candidate. Reuse unchanged evidence; do not expand the audit framework or rerun an unchanged runtime to select better scores.
- VERIFIED build: the authored gateway now uses eight inline outline pictograms, coastal surfaces, clearer 14px destination links, natural card spacing and a distinct navy business card. Its existing Plan a project link is a 48px sailcloth action. Eight groups, all 29 native destinations, hero photo/preload and search contract are preserved. Final authored index SHA256: `9198fbaa318925e9aceacf76aeb2a41ae5fdebacab5a90b2cf921d2cbfa142f5`. The addition is 998 gzip bytes with no extra resource requests; local navigation tests pass 16/16 and inline CSS verification exits 0. Actual new browser/visual/performance results remain UNKNOWN until this revision is measured.
- Research applied: Baymard mobile discovery findings, NN/G credibility and information architecture guidance, and the official Faro travel template and Linear product site informed visible breadth, descriptive navigation, restrained hierarchy and a clear project enquiry action. This is a design inference; no ShoreList conversion or revenue uplift is established. The owner's latest direction makes visible photo quality and precise finishing part of the exact-candidate visual review.
- VERIFIED card checkpoint: candidate `e5b15871a5e4c12a86018f5d8c51fc87b27c158c` and measured merge `357014ca7f3408ebc51e3f8e854c0508a876b1f2` share tree `05e91a4923580b40ac791f076cf5df68bc30b700`. All 102 browser checks pass, with zero document overflow and all eight groups/29 links at all 12 checked widths. Actual 320/390/1280 captures show readable cards and a distinct project action. General homepage performance is 90, but dedicated first-load performance is 75 (median95), and the matched attractions pair is 95 to92. Both failures remain; this is not production-ready evidence.

### T-homepage-photo-and-hover Correct desktop image scale and add restrained click cues
- Owner: the existing homepage builder retains `index.html`/`home.css`; root owns the existing navigation browser harness, SW and records. Independent reviewers examine native image fit, mobile/desktop layout and source/test changes.
- Concrete defect: the old portrait photograph was stretched across a desktop viewport wider than its largest1152px native source, with most detail suppressed by an80–90% navy overlay. The owner's new direction also explicitly asks for enlargement on hover without sacrificing speed or usability.
- VERIFIED source build: index SHA256 `ea99e9e9b2f28f5b7a4c98b3ded73ada88a6110322a0f8c83f55c9a9b544c94a` contains the same photograph at native3:4 in a desktop slot capped372CSSpx, separate from opaque navy copy. Responsive picture/preload hints now match that slot. Photo drift stops; mobile layout/scrim rules remain. A reserved desktop HUD grid accommodates the real formatter without changing pending data visibility. Fine-pointer cards/actions grow slightly, arrows move, and search gains a focus cue; touch and reduced-motion paths remain stationary.
- Accept: retain all102 prior browser checks, add the821px boundary and bounded actual-byte2x photo coverage, historical stretch rejection, long-format hidden HUD and fine/reduced/touch hover checks. The existing numerical performance and accessibility thresholds are unchanged. Syntax and source reviews pass; actual new browser results and visual scores remain UNKNOWN until measured. A second runtime check round is justified by this specific image defect and the new interaction request, not by selection of favorable scores.
- VERIFIED checkpoint: `0bb2f693eaefb07ba7c3a7429d4a31aa7ccb08be` passes115/116 browser checks (73/74 navigation,17/17 search,25/25 planner). All102 prior checks remain. At821px/DPR2, Chromium selected576 native pixels for344.8125CSSpx, below the required689.625pixels; the later long-value HUD assertion at that width therefore did not execute. The1280/1920px density checks and fine/reduced/touch hover checks pass. Dedicated home92/96/95, general home91 and all five matched no-regression comparisons pass for this checkpoint. The image failure still holds release.
- Narrow correction: desktop AVIF/WebP sources explicitly map the same576/864/1152 assets to1x/2x/3x. Complementary desktop/mobile AVIF preloads match their respective source sets; existing mobile width-based fallback markup is retained. Index SHA256 `236794d648d88574e20c17fcc4bcb6d0f7c59831615bd83f6d8d90260ab29797`. The existing preservation guard recognizes only the exact reviewed additions. The existing2x checks also inspect the initial resource entries before their explicit byte-decoding fetch. No numerical gate is weakened.
- Fresh-main integration: Claude's PR554 merged as `2eb8816c0d1aafd892c0d9b11936739760447dcf` after the0bb run. Its18 files merge cleanly, retaining both the new business work and this branch's shared navigation. The matched comparison and its workflow explicitly pin this new main revision under the same predeclared order, sample counts and floors. Old5eec comparisons remain historical evidence. The project planner must also reconcile the newly published founding prices and their expiry before the integrated candidate is measured.
- VERIFIED catalog reconciliation: the planner now uses Starter Website $1,250 founding/$1,450 standard, Logo Refresh $375 founding/$450 standard and optional Site Care $129/month, off by default. The exclusive cutoff is `2027-02-01T05:00:00.000Z`. One timestamp governs visible rates, totals, exports and enquiry payloads. Expiry requires a fresh review before sending; pending/accepted briefs retain their captured rates. The actual shared business helper differs from main only at its one-second-early expiry constant. Independent source review found no blocker;14/14 unit tests and syntax/diff checks pass. All25 planner browser cases remain, with one expiry/export/payload case added. Integrated browser results remain UNKNOWN until the new commit runs. Fresh open-PR inventory includes558, whose ten files do not overlap this correction.
