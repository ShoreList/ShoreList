# Customer navigation and project enquiry release review

Review updated: December 10, 2026, America/New_York. Repository baseline: `5eec9ece98462e215b2ee1d3399526638b7bf741`. This record separates observed behavior, tests, lab measurements and business outcomes. It does not claim revenue, conversion lift, field performance or national superiority.

## Customer benefit and scope

Visitors should immediately find experiences, food, events, shopping and local listings. Business owners should immediately find ShoreList's website, logo and site-care services. Browsing a local directory and buying ShoreList services are different tasks and now have distinct routes.

The existing vanilla site, published hero photography, product catalog, pricing, checkout and hosting remain the implementation foundation. This release adds no production dependency, paid API or recurring service. The homepage, shared inner-page header, guide navigation and search palette use the existing destination pages. The project planner builds a priced scope from the dated catalog and offers an explicit enquiry through the existing provider.

## Research and design decisions

Official primary references reviewed during this work:

- [Airbnb](https://www.airbnb.com/): separate visitor tasks and explicit search inputs. Applied as direct task routes, without implying that guide listings are live bookable inventory.
- [Aman](https://www.aman.com/): a restrained destination hierarchy and a persistent relevant action. Applied as a small navigation vocabulary and a clear next step.
- [Stripe](https://stripe.com/): distinguish products, audiences and the sales path. Applied as separate local-directory and business-service destinations.
- [City of Wilmington](https://www.wilmingtonnc.gov/Connect-With-Us/Community-Honors): geographic reference for Wilmington, North Carolina, Cape Fear and Atlantic coastal context. No generated local photography or invented landmark was added.

These are pattern references. Their conversion rates, device performance and award standing were not measured. The design inference is that clear choices, fast response, calm hierarchy and precise behavior are more useful here than adding another navigation system or a heavy visual dependency.

## Baseline defects observed

| Area | Before evidence | Customer consequence |
| --- | --- | --- |
| Guide hub | The navigation listener ran after an early return when the listing grid was absent. Live mobile Menu did not open. | A mobile visitor could not use the hub's primary navigation. |
| Local directory | A search for an absent trade reported zero listings while all 17 cards remained visible. | Result count and displayed choices contradicted each other. |
| Search index | `local businesses` favored ShoreList's agency services; the directory itself was absent. | A visitor seeking a local listing reached a sales offer. |
| Shared header | Business pages received a tour-booking action and lost their own business navigation. | The business enquiry path was harder to find. |
| Homepage search | First activation depended on deferred scripts; the menu implementation could redirect to tours after a wait. | An unrelated destination could replace the requested search. |
| Planner handoff | V1's complete export exceeded the old destination form's declared message limit. | A complete scope could not reliably pass through the proposed paste handoff. |
| Attraction hub | The top-list recommendation and ItemList still invited a visit to the closed Fort Fisher aquarium. | Visible recommendations contradicted the page's later closure notice. |

Baseline source and live observations were independently reviewed. The planner's original visual score was completed at 86/100 after the local-reference criterion was researched; this evidence completion is not counted as a design improvement.

## First build

The inner-page header now exposes Explore, Eat & drink, Events, Shop and For business, with visible Search. Business pages get a Plan a project action. The shop's own Search and Bag remain intact. Guide navigation initializes independently from filters; hidden cards and counts agree, and the card grid fits 320 px.

Search gains six direct routes, an explicit loading state, bounded index timeout, retry, useful empty results, destination validation and deduplicated links. The real search-index generator includes the directory and project planner. No trade provider was invented to fill a coverage gap.

The planner separates one-time prices from monthly care, defaults recurring care off, requires explicit selection, preserves a reviewed scope, and exports a complete local copy. Its enquiry form validates contact fields, prevents duplicate sends, aborts a stalled request and preserves input on failure. Provider acceptance is described separately from inbox delivery.

## Independent critique and second build

The second source review identified and corrected the following concrete defects:

1. Search without the optional ranking module could return duplicate destinations. Both search paths now deduplicate URLs.
2. Blank, loading or failed searches could retain refinement controls from the previous query. These states now clear them.
3. A new blank-state early return made the existing app-install action unreachable. Eligible installation is exposed as a keyboard-accessible button. Its automated test simulates eligibility and dismissal, not operating-system installation.
4. Business planning queries could display a visitor day-planner suggestion. Explicit business intent now suppresses that unrelated suggestion.
5. A late search retry could steal focus after Escape. Open-generation checks protect the retry, initial index load and weather callback; the browser test releases an actual held local response after closing.
6. Guide navigation still depended on JavaScript to expose mobile links. Collapse now starts only after enhancement, so blocked or disabled scripts leave links available. Short-screen menu height is constrained to the actual header.
7. Enquiry and accepted states needed to retain export access. Copy and Download now retain the exact reviewed/submitted brief without enabling a duplicate send.

The homepage pass preserves the authored hero and its actual picture sources. The first fold now has four direct intent links alongside the existing shop and visit actions. Its mobile menu distinguishes directory browsing from business services. First activation loads the existing search engine before the palette and offers a relevant guide fallback on failure.

The attraction hub now identifies Discovery Bay at Independence Mall as the alternative, states the Fort Fisher closure, and aligns the visible item with its structured data. Official references: [Discovery Bay](https://www.ncaquariums.com/discovery-bay) and [renovation FAQ](https://www.ncaquariums.com/faqs-ncaff-renovation-expansion), checked December 9. No reopening date or ticket inventory is invented.

## Verification record

Before the integrated browser candidate, the exact local suites passed 34/34 checks with zero skips: planner 12, navigation 12, search 6 and attraction status 4. The attraction regression failed three of four checks on the old source and passed all four on the correction. The attribution suite passed 10/10 with mocked integrations; the shop analytics suite also passed. These are code and fixture results, not completed purchases or received client enquiries.

The prior planner browser round passed 23 of 24 checks. The remaining clipboard test was corrected to exercise actual granted clipboard permissions, foreground focus and readback; its denial path remains a separate test. That correction requires the next real Chromium run before it can be credited.

The integrated workflow retains exact source hashes, browser/version identifiers, mobile/desktop screenshots, axe results and Lighthouse reports. Search and navigation checks cover ten widths, keyboard behavior, slow and blocked dependencies, offline recovery and reduced motion. Touched-page lab measurements include the planner, homepage, guide hub, directory, attraction hub and representative business page. Tests do not submit live forms or payments.

### First integrated browser checkpoint: bb876c

Candidate `bb876c46bb5b9faaa372ae413fa3e3deda54faf4`, tested as PR merge revision `99e7d149ced30fe00eba5944070e10a156ecd212`, is **BLOCKED**. [Dedicated browser run](https://github.com/ShoreList/ShoreList/actions/runs/48471044887) and [general checks](https://github.com/ShoreList/ShoreList/actions/runs/48471044804) retain exact reports. The [separate site regressions](https://github.com/ShoreList/ShoreList/actions/runs/48471044688) passed.

| Observed result | Evidence and consequence |
| --- | --- |
| Planner | 25/25 actual Chromium checks passed. Mobile Lighthouse performance 99/100/100, with accessibility, best practices and SEO 100 on all three runs. Median LCP 753 ms, CLS 0. Two axe states had no violations; serious manual-review incompletes on generic named groups still required explicit group roles. Mocked provider responses are not inbox proof. |
| Search | 9/13 browser checks passed. An eager index request distorted retry/timeout behavior, and Escape could occur before focus entered the dialog. Initial fetch is now on demand; synchronous focus, a global Escape handler and generation protection address those measured failures. New query and analytics cases remain pending browser execution. |
| Navigation | Shared headers passed the ten-width matrix. Homepage first-fold/tap size checks, narrow directory overflow, the concurrent failed-script retry and original-header fallback did not all pass. The next source candidate addresses each instead of waiving them. |
| Directory | Actual CLS 0.726242 failed the 0.1 floor. Native initially closed details/summary navigation replaces the post-paint collapse. Long directory URLs now wrap. After-results remain pending. |
| Business page | Four label contrast failures measured 4.44:1. The already-authored sand-section color correction from saved PR #554 is applied without its unrelated catalog changes. |
| Homepage | Separate quality runs scored 83/94/94 performance, all other categories 100, CLS 0. H1 render delay was about 2.3–2.6 seconds. The new hero renders text immediately; actual improvement remains unmeasured. |
| General speed gate | Homepage median 94; shop median 88 from 88/92/88, events 98 and ghost tours 99. Shop source and hero image are identical to the prior candidate, but the current failed measurement remains a release blocker. |
| Sitemap | The general check rejected `/business-brief.html` under this repository's clean-route convention. Canonical, sitemap, search index and internal navigation now use `/business-brief`; the physical source remains `business-brief.html`. |

Independent review used the same five criteria in each 100-point gate. Planner checkpoint: visual 92, mobile 92, engineering 88, functionality 95, SEO/accessibility/commercial 89. Navigation checkpoint: 88, 66, 56, 74 and 75 respectively. These are review judgments, not automated scores or success probabilities; both decisions are blocked. No unmeasured before-navigation score is invented.

### Homepage directory and measurement follow-up

RJ then requested high-quality cards that immediately show ShoreList's range. The new candidate moves eight destination groups directly below a tighter hero: Explore Wilmington, Food & Drink, Events, Shop, Stay & Plan, Local Businesses, For Business, and Visitor Essentials. Each group has real source-backed destinations, readable descriptions and native links. The owner's existing photo remains unchanged. There are no new card image downloads or production dependencies.

The hero includes a labeled natural-language search form. It passes the typed query into the existing engine only after the modules are ready, retains input on failure, offers retry/cancel and a real guide fallback, and keeps the query out of the URL. Search remains deterministic over the current index; optional Chrome on-device model availability and a separate itinerary API are not represented as verified model execution.

Measured actions distinguish intent from completion. `home_section_select` contains only a static section identifier and same-origin destination pathname. `search_select` contains query length, item type and pathname, never the words typed. Generic form submission no longer creates a lead; the owning business/directory/signup form records provider acceptance. These events establish instrumentation behavior only. GA4 receipt, attribution, completed sales and conversion lift still require production evidence.

Business outcomes should be judged by qualified enquiry rate, product-to-checkout progression, relevant booking actions and return visits. Section clicks, successful searches and engaged time explain those outcomes. Extra clicks or longer visits alone do not prove success. [Baymard's homepage research](https://baymard.com/research-articles/inferring-product-catalog-from-homepage) supports communicating the breadth of an offering; it does not establish a ShoreList revenue lift. [Nielsen Norman Group's usability definition](https://www.nngroup.com/articles/usability-101-introduction-to-usability/) supports assessing task success and efficiency.

The next exact candidate must pass actual browser, performance and independent visual review before any release. No gate is credited from source alone.

## Eight-card browser checkpoint: b4f3d4

Candidate `b4f3d428ba2c75a03efd2cf78993efc779ca71ea` deployed to the PR preview. Direct HTTP verification returned 200 and exact source equality for the homepage, clean planner route and service worker. This is verified preview delivery, not production.

[Dedicated run 48472772019](https://github.com/ShoreList/ShoreList/actions/runs/48472772019) measured the following:

- Actual navigation: 41/41 browser checks passed, including the two typed phrases, retained query after failure, cancellation/retry, real directory/planner destinations, no-JavaScript links, native guide and the ten-width shared-header matrix.
- Search: 16/17 passed. The new signup-analytics test's isolated host omitted the signup region, so its selector timed out before exercising provider handling. The fixture is corrected to include the actual static form. The acceptance assertion remains and requires a fresh run.
- Planner: 25/25 browser checks passed; Lighthouse performance/accessibility/best-practices/SEO were all 100 on each of three runs. Median LCP 754 ms, CLS 0. Both axe states had no violations or incompletes.
- Touched-page quality: every measured run passed its configured floor. Homepage performance 92/94/94, guide 99, directory 99, attraction hub 91 and business 99; all seven runs measured 100 for accessibility, best practices and SEO. Directory CLS fell from 0.726242 to 0. The other page measurements remain lab evidence, not field performance.
- General repository checks, the existing speed gate and site regressions all passed. The existing speed run measured homepage median95, shop90, events98 and ghost tours95. The dedicated homepage LCP was about2.85–3.00 seconds, above the aspirational1.8-second target even though its score floor passed.

Independent source/hash and live desktop review confirmed both searches, eight cards, directory zero-results behavior and the actual planner handoff. Before the next corrections the same five review gates scored planner92/92/92/95/95 and navigation92/90/89/91/87; the integrated decision remained HOLD.

Manual review identified real remaining work despite zero automated violations. Small hero text over bright photo regions required bounded contrast; initially empty search results exposed a listbox without options; the custom homepage/card test matrix needed all mandatory widths and the requested screenshot heights. The next candidate hides empty result lists, preserves populated-result semantics, strengthens only the existing navy photo overlays, and expands homepage coverage to320,340,360,375,390,402,430,768,1024,1280,1440 and1920px, including390×844 and1280×800 captures.

Source-based worst-case photo bounds use an entirely white image, actual text color/alpha and the weakest authored overlay. Homepage body/label/credit calculate5.94/6.46/4.82:1; guide small kicker/credit4.935/5.486:1; business credit5.346:1 and attraction body8.152:1. These calculations support the change but do not replace the next computed-style browser checks and visual review.

The search heading's axe engine error was independently checked against actual live computed colors: #3C5263 on solid #F4F1EA, ratio7.218:1. The four Google Fonts CSP events were positively attributed to the uniquely named injected axe source during CSSOM preload; all remain retained as audit limitations. Production CSP was unchanged. Other photo/pseudo-element incompletes are assessed separately and are not dismissed merely because the automated violation list is empty.

## Contrast and full-width checkpoint: c50284

Candidate `c50284b803ac2b7ddb984819950faa489bdcc859`, tested as PR merge revision `77ee039f06a4e8f9c5ca9dca279cb187dddf3bb0`, remains **HOLD**. Source hashes confirm that the measured application files match this candidate. [Dedicated run 48473786909](https://github.com/ShoreList/ShoreList/actions/runs/48473786909), [site check 48473786886](https://github.com/ShoreList/ShoreList/actions/runs/48473786886) and [site regressions 48473786828](https://github.com/ShoreList/ShoreList/actions/runs/48473786828) retain the original outcomes.

| Evidence | Exact result |
| --- | --- |
| Navigation | 50/50 actual browser checks passed. The homepage matrix now includes all required widths, no horizontal overflow and the measured tap targets. Exact 390×844 and 1280×800 screenshots are retained. The next evidence pass also captures the entire card directory at 320 px. |
| Search | 17/17 actual browser checks passed. The corrected real-form fixture exercised rejected and accepted provider responses and safe analytics; no live enquiry was sent. |
| Planner | 25/25 actual browser checks passed. The planner's three Lighthouse runs scored 100 in all four categories; both axe states contained no violations or incompletes. |
| Dedicated page quality | Homepage performance 69/95/95, guide99, directory99, attraction91 and business99. Accessibility, best practices and SEO were100 in all seven runs. The first homepage run failed the unchanged90 floor. |
| General speed | Homepage80/94/94, median94; shop88/88/92, median88; events98; ghost tours99. The shop failed its unchanged90 floor. |
| Other repository gates | General check and site regressions passed. Those passes do not override failed performance gates. |

The homepage's failed first run recorded TBT1602ms and Lighthouse CPU benchmark1266.5, versus0ms and benchmarks2536.5/2535 on the following two runs. Each initial trace requested13 resources and328,862 measured bytes. Broad HTML parsing, style/layout and other work slowed together. This supports a host/cold-process contribution as a **HYPOTHESIS**, not a proven cause or a waiver. Later DOM audits counted1315 versus1152 elements; the delayed widget bootstrap can cross that later interval, so identical requests do not prove identical runtime state at every audit point. No raw traces were retained in this checkpoint.

The identified non-composited animation is the small HUD dot's box-shadow pulse. The photo's transform animation was not attributed as the cause, and the forced-reflow audit had no attributed entries. The inline stylesheet contains a real reduction opportunity, but deleting styles without deferred-state coverage would be speculative. Runtime remains frozen for the diagnostic comparison unless a separately established accessibility defect requires correction.

The next pass retains every original Lighthouse report, trace, DevTools log and host context. The established budget script remains untouched; its documented binary hook invokes an evidence wrapper with the same original arguments and the CLI's `--save-assets` flag. The touched-page harness keeps its independent every-run floors. No warm-up navigation, discarded first run, scoring adjustment, changed throttling or lowered threshold is permitted. [Lighthouse's variability guidance](https://developers.google.com/web/tools/lighthouse/variability) explains why repeated measurements need environment context; it does not establish the cause of these particular failures.

Independent manual review bounded the business hero's weakest credit text at4.628:1, attraction jump links at6.757:1 and the attraction live indicator at6.602:1 using conservative rounding and actual composed backgrounds. Guide hero labels/credits and the newsletter photo credit likewise have explicit bounds. Eighty-three solid-background homepage text pairs measured at least7.275:1. Other homepage photo families remain separately under review; zero axe violations alone does not dispose of those incomplete findings.

### Follow-up corrections selected for the diagnostic candidate

The manual review identified five further homepage photo families needing a guaranteed backing: planning tiles, category cards, town cards, the restaurant band and day-planner band. The next source raises only their minimum existing navy overlays, preserving stronger stops, photos, dimensions, typography, content and links. The restaurant pill description becomes opaque Sailcloth on hover/focus because its existing lighter hover backing otherwise reduced the contrast bound to4.203:1. The newsletter keeps its genuine image with an86%-Sailcloth backing behind the text, and uses the already-established opaque secondary color#3C5263 for its placeholder. The shared injected newsletter styles match the homepage source; the already-passing credit backing stays unchanged.

The older glass planning tile also has a pointer-following glow. Its descriptions and chip labels now use opaque white within that tile only; the planning credit increases from60% to72% Sailcloth. This bounds interactive contrast without moving content or changing imagery.

These are independently identified accessibility corrections. They are not presented as a performance fix or as an unchanged-runtime repeat. HTML outside style elements is byte-identical to c502, and no first-load script logic was changed. The diagnostic pass will measure this exact next candidate and retain both the earlier failures and the new results. Actual screenshots and computed-style confirmation remain required before assigning a new review score.

## Full photo and diagnostic checkpoint: 3dabb18

Candidate `3dabb18cecbf49f1568426b0a44b0e297c215f53` was measured as PR merge revision `46d40931b4519cbc88f0100856d75d4214ed0d59`. The independent reviewer checked 24 artifact source hashes against the candidate. The preview returned HTTP 200 with exact matching homepage, stylesheet, search module and service-worker bytes.

| Actual evidence | Result |
| --- | --- |
| Customer journeys | Navigation 50/50, search 17/17 and planner 25/25 passed in [run 48475422128](https://github.com/ShoreList/ShoreList/actions/runs/48475422128). |
| Planner quality | Performance 100/100/100; accessibility, best practices and SEO 100 in all runs. Median LCP 754.59 ms, median TBT 0, CLS 0. Both axe states had no violations or incompletes. |
| Existing speed budget | Homepage 95, shop 97, events 98 and ghost tours 98; all four other-category scores were 100. Each passed on its first measurement in [run 48475422142](https://github.com/ShoreList/ShoreList/actions/runs/48475422142). Every original report and Chrome trace is retained. |
| Dedicated page quality | Homepage 72/95/94; guide 99, directory 99, attraction 97 and business 99. All seven runs scored 100 for accessibility, best practices and SEO. The first homepage run still failed the unchanged 90 floor, with TBT 1197.67 ms. |
| Repository gates | General check and [site regressions](https://github.com/ShoreList/ShoreList/actions/runs/48475422126) passed. |
| Visual/manual | Exact 390×844 and 1280×800 first screens and the complete 320 px card directory were independently inspected with no layout blocker. Actual photo, newsletter and restaurant hover styles matched the reviewed corrections. |

The manual inventory accounts for all 220 unique homepage incomplete targets. The corrected photo/text groups have documented composited bounds and actual cascade checks; for example, restaurant hover 6.156:1, glass chip 4.598:1, planning credit 4.708:1 and newsletter placeholder 7.027:1. Seven ticker targets could not be dismissed as ordinary photo incompletes: actual keyboard focus landed fully outside the visible strip while a decorative duplicate label remained visible.

The ticker is a real inherited defect. Its native Fishing Charters link was focused at x=-700.28, width193.17, while the visible ticker spanned x0–1348. It moves for 48 seconds and only pauses while hovered/focused; no independent pause control exists. [W3C's guidance for SC2.2.2](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html) specifically explains why focus-only pause is insufficient. The next bounded correction retains the eight original destinations as stationary wrapped links, removes the duplicate/mask/movement, and adds actual keyboard-visibility regression coverage at 320, 390 and 1280 px.

The new raw trace narrows the performance finding. First-run renderer tasks spanned 895.609 ms of elapsed time but 174.020 ms of thread CPU time; the next runs spanned 175.765/158.683 ms and 188.694/174.407 ms respectively. Most excess elapsed time occurred while the renderer was off CPU. This is supported timing evidence, not proof of the specific scheduler, IPC or GPU cause. It does not turn the failed 72 into a passing observation. The small HUD animation remains an optimization opportunity, but the trace does not establish it as the cause of this failure.

The same five independent review gates scored the planner 92/92/92/95/95 and navigation 94/93/86/92/89. The integrated decision remains **HOLD** for the failed strict first-load measurement, ticker defect, missing matched no-regression comparison, and incomplete production verification. These are review judgments with the same 25 criteria, not success probabilities.

The next measurement plan also addresses G2's separate no-regression clause. Historical November scores and measurements on different hosts do not establish a comparison. A pinned production baseline and the candidate will be measured on the same runner using two real gzip/CSP servers, fresh browsers, three alternating homepage pairs and one alternating pair for each other touched route. Both sides' complete observations, raw artifacts and source identity are retained; lower candidate performance medians fail. Existing individual candidate floors, browser flags and general budget remain unchanged. No production baseline exists for the new planner.

## Stationary-link and matched-baseline checkpoint: 2c47feb

Candidate `2c47feb23aa4b1622866f1e706ce1011ee778399` was measured as PR merge revision `45c7c2731eef938f7e1579570edcb9bc88a1afd3`. The original eight experience links now remain stationary in a responsive grid. Independent live keyboard review confirmed visible links and a painted composite focus ring; the historical moving-strip negative control still detects the prior defect.

| Actual evidence | Result |
| --- | --- |
| Planner and search | Planner 25/25 and search 17/17 browser checks passed. Planner Lighthouse scores were 100 in all categories on all three runs, with no axe violations or incompletes. |
| Navigation | 51/54 passed. All three failed assertions measured only the dark outline and overlooked the opaque light outer ring. Actual live styles show a 3 px uninterrupted visible band with 14.746:1 contrast. The next test correction measures either a qualifying solid outline or a tightly bounded opaque, centered, zero-blur ring; real Tab order, occlusion, viewport and stationary-link checks remain unchanged. It requires a new browser run before crediting the corrected assertions. |
| Dedicated quality | Homepage performance 81/94/94; the first observation failed the unchanged 90 floor. All seven accessibility, best-practices and SEO measurements were 100. |
| General speed | Homepage 76/95/94, median 94; shop 93, events 98 and ghost tours 100. The existing median-based budget passed. This does not override the separate every-run quality floor. |
| Matched baseline | Homepage baseline 95/95/95 versus candidate 94/95/94: median 94 is below 95, so the no-regression requirement failed. Guide 99 versus 99, directory 99 versus 99, attractions 98 versus 98 and business 99 versus 99. Business accessibility improved from 96 to 100. |
| Source identity and retention | All 52 recorded files on each side matched their respective Git objects. All 14 paired measurements, traces, logs and environment records were retained. General checks and site regressions passed. |

Evidence: [dedicated and matched run 48477064640](https://github.com/ShoreList/ShoreList/actions/runs/48477064640), [general run 48477064283](https://github.com/ShoreList/ShoreList/actions/runs/48477064283) and [regressions 48477064309](https://github.com/ShoreList/ShoreList/actions/runs/48477064309).

The paired homepage reports identify the existing hero photograph as the candidate LCP element, compared with the heading on the baseline. Both sides requested the same 13 initial URLs and recorded zero TBT and CLS. Median simulated LCP was 2,854.2 ms baseline versus 3,003.5 ms candidate; observed unthrottled median LCP was 98 ms versus 88 ms. These distinct measurements do not support a claim of broad CSS or JavaScript slowdown. The candidate compressed HTML increased by 3,108 bytes.

The shared 151,579-byte AVIF has an explicit estimated compression opportunity. The bounded follow-up encodes the same approved photograph at identical dimensions and crop, retains the existing asset, and adds the independently reviewed derivative `shorelist-owner-coast-82045d232118-864-bd82eacf310b.avif`. It is 128,531 bytes: 23,048 bytes or 15.205% smaller, with the same 864×1152 dimensions and sRGB/YUV420 color metadata. Full-photo, 390 px display and 100% texture comparisons found slight fine-texture softening without a material scene, framing or color change. Preload and picture references stay aligned, and the photo-preservation test whitelists only the exact reviewed path and source/output hashes. This is web-file compression, not generated photography or an image redesign. The byte saving is not credited as a measured page-speed or conversion improvement before the next run.

The dedicated first-run trace separately records 599.620 ms of aggregate renderer task span with 104.433 ms of thread CPU, compared with 101.964/94.245 ms and 128.874/121.422 ms in the following runs. The approximately 495 ms aggregate off-CPU interval is evidence of elapsed wait, not proof of a specific host, scheduler, IPC or GPU cause. The largest individual task spans 210.089 ms with 14.735 ms of thread CPU; its empty arguments and the recorded lifecycle flows do not identify a synchronous wait cause. Image compression is not represented as its cure. Both performance failures remain release blockers, and all earlier failed observations remain part of the record.

## Reviewed compression and focus checkpoint: 0fbe814

**VERIFIED:** candidate `0fbe81448b6bf63efb165810fb0ca52c8b846e1d` was measured as PR merge revision `57b9603292f59f5c7217032087813a4ca5a7858a`. All 97 actual browser checks passed: navigation 55/55, search 17/17 and planner 25/25. The planner scored 100 in all four Lighthouse categories on all three runs, with median LCP 755.55 ms, TBT 0, CLS 0 and no axe violations or incompletes in either tested state.

| VERIFIED observation | Exact result |
| --- | --- |
| Dedicated homepage | 79/95/95; first run fails the recorded every-run 90 floor, with TBT 729.39 ms. |
| Existing general budget | Homepage 69/96/96, median 96; shop 95, events 98 and ghost tours 95. The established median policy passes; the 69 remains retained. |
| Matched homepage | Baseline 95/95/95 versus candidate 95/96/96, medians 95 to 96. All six runs record TBT 0 and CLS 0. |
| Other matched pages | Guide 99 to 99, directory 99 to 99, attractions 98 to 98 and business 99 to 99. Business accessibility improves 96 to 100. One pair per route is not a stability estimate. |
| Source and requests | All 52 recorded files per revision match their Git objects. The new 128,531-byte AVIF is requested in all three paired candidate runs and the first dedicated run, with HTTP 200 and no disk/service-worker cache. |
| LCP sample | Matched median 2,855.3 ms baseline to 2,704.7 ms candidate. The baseline LCP is the heading; the candidate LCP is its photograph. |
| Preview and manual review | Exact homepage, SW438 and AVIF bytes returned HTTP 200. Required 390 by 844 and 1280 by 800 screens, all eight cards at 320 and stationary links at 320/390/1280 were reviewed. All 24 native Tab/focus checks pass. |

Evidence: [dedicated and comparison run 48478758614](https://github.com/ShoreList/ShoreList/actions/runs/48478758614), [general run 48478758602](https://github.com/ShoreList/ShoreList/actions/runs/48478758602) and [regressions 48478758571](https://github.com/ShoreList/ShoreList/actions/runs/48478758571).

**ESTIMATE (independent quality judgments):** the same 25 criteria yield planner 92/92/92/95/95 and homepage/navigation 94/95/88/92/94, in Visual, Mobile, Engineering, Functionality and SEO/accessibility/commercial order. Engineering stays below 90. The reviewer accounts for all 213 remaining homepage incomplete targets through the previously reviewed unchanged groups; no new target is introduced. These scores are not success probabilities or blanket accessibility certification.

**VERIFIED timing, UNKNOWN mechanism:** the failed first dedicated trace contains 672.432 ms aggregate renderer task span and 173.542 ms reported thread CPU, approximately 498.890 ms off CPU. The largest individual task spans 218.713/19.623 ms. Existing trace flows do not establish a scheduler, GPU or synchronous IPC cause. The smaller image did not cure this behavior.

The original G2 text references the existing budget and no-regression requirement. The stricter every-run floor is a recorded task/harness commitment, which remains unchanged. G10 is a post-merge verification obligation. Actual enquiry receipt is a distinct acceptance item in T-ai-delivery-proof and BUSINESS-DELIVERY-OPERATIONS; it is not an invented new checkout/payment requirement.

### Bounded continuation after RJ's instruction to keep working

**VERIFIED opportunity:** Lighthouse and the raw trace identify the decorative `.hero-static .hud-live i` as a non-composited `hudping` animation of `box-shadow`. The next source changes only that selector to `animation:none`, preserving the dot, label and linked HUD. Shared keyframes remain for the separate `.pv-live` indicator. Four normal/reduced-motion computed/layout checks and a historical negative control supplement the existing checks; the pending HUD stays hidden and no live-weather availability is claimed.

**HYPOTHESIS under investigation:** the first-run delay involves first-process/host state or unobserved CPU throttling. The dedicated harness reuses one browser; the matched harness starts fresh browsers only after earlier page measurements. Configured simulated throttling does not itself prove the actual CDP CPU-rate state. A separate, bounded diagnostic branch observes the unchanged 0fbe runtime and original quality harness, recording selected throttle commands/acknowledgements and available Linux scheduling/cgroup counters with identity, timing and overhead checks. Its observations cannot substitute for release scores. No warm-up page, discarded result, automatic retry, privilege escalation or threshold reduction is allowed.

**UNKNOWN until measured:** the stationary dot's effect on performance, the diagnostic's ability to identify a cause, and the next candidate's release scores. The current release decision remains HOLD.

## Stationary indicator checkpoint: 1e1ec741

**VERIFIED:** candidate `1e1ec7415673d9fe10c2a040147de77a634061ca` was measured as PR merge `767bad9fee1ffc0533ebf36015ed77b4ed24c5e9`; their Git trees are identical. Navigation passes 60/60, search 17/17 and planner 25/25: **102/102**, preserving all 97 previous checks and all 12 homepage viewport checks. The five added checks cover the stationary dot in normal/reduced motion at 390/1280 and detect the historical animated defect. Pending weather data stays hidden. Navigation/search used Chrome 131.0.6778.204; planner and Lighthouse used Chrome 158.0.8127.88.

| VERIFIED observation | Exact result and limit |
| --- | --- |
| Targeted animation | All six homepage reports have no non-composited-animation items, and their retained traces have no unsupported box-shadow event. This establishes the specific correction, not the cause of all first-load variation. |
| Dedicated homepage | 93/95/95; every recorded individual floor passes. Guide/directory/attractions/business score 99/99/98/99. |
| General budget | Homepage 83/95/95, median 95; shop 93, events 98, ghost tours 98. The median-based job passes. The cold 83 and its 496.03 ms TBT remain recorded. |
| Matched comparison | Homepage median 95 to 96; guide 99 to 99, directory 99 to 99, attractions 98 to 97, business 99 to 99. The attractions pair fails the unchanged no-regression rule. |
| Attractions interpretation | Simulated FCP is 1,245.895 to 1,527.464 ms; raw trace FCP is 110.765 to 95.835 ms. Simulated LCP differs by only 0.535 ms, with TBT zero in both. One pair does not establish a specific new slowdown or justify excluding its failed result. |
| Planner | All four Lighthouse categories are 100 on all three runs. Median LCP is 753.76 ms, TBT is 0/20/0 ms, CLS is zero, and both axe states have no violations or incompletes. |
| Preview | Homepage, home.css and SW439 return HTTP 200 and the exact reviewed bytes. |

Evidence: [dedicated and comparison run 48483720193](https://github.com/ShoreList/ShoreList/actions/runs/48483720193), [general run 48483720295](https://github.com/ShoreList/ShoreList/actions/runs/48483720295), and [regressions 48483720220](https://github.com/ShoreList/ShoreList/actions/runs/48483720220).

**ESTIMATE:** the independent reviewer retains the same 25-criterion scores: planner 92/92/92/95/95 and homepage/navigation 94/95/88/92/94. The dedicated pass is credited, but the matched failure and unresolved general first-load concern do not support promoting Engineering above its existing 88. Release remains HOLD.

The separately reviewed diagnostic is committed as `80974208cfe092fc1537970132015700bbb02430` on `chatgpt/cold-load-observation`; [run 48484601358](https://github.com/ShoreList/ShoreList/actions/runs/48484601358) observes the unchanged 0fbe runtime. Actual resolved core 23.11.1/24.43.1 source hashes are checked before browser launch; historical nested dependency parity remains UNKNOWN. The original measurement order, all reports, missing-data limits and per-trace observer overhead are retained. Diagnostic results cannot replace release evidence.

**First diagnostic outcome: INCOMPLETE.** The original seven Lighthouse and ten axe measurements complete, with homepage 80/95/96 and original exit 1. All 91 selected CDP commands are acknowledged. Seven observed CPU-rate commands are rate 1 cleanup commands after their respective traces; no command above 1 is recorded by either instrumented controller. Effective initial CPU state remains UNKNOWN. All seven monotonic anchors align, but zero renderer samples were captured, and kernel runqueue accounting is explicitly disabled. Reported synchronous observation work is 0.572–0.733% per trace, excluding the intended renderer sampling that never occurred.

The collector incorrectly assumed Chromium's internal trace name must equal Linux `/proc` comm. [Chromium's Linux naming implementation](https://chromium.googlesource.com/chromium/src/+/main/base/threading/platform_thread_linux.cc) does not rename a process main thread through that path. The prior artifact does not retain rejected comm values, so exact runtime names cannot be reconstructed. A separately labeled, independently reviewed collector repair is bounded to one new observation with the same pinned application and original measurement order. No release rerun, kernel setting change, CPU reset or gate waiver follows from this diagnostic failure.

**Rejected optimization:** two conservative compression candidates for the existing 121,834-byte attractions hero grew to 146,151 and 126,965 bytes. They also changed encoding metadata. The existing image is retained; a Lighthouse byte-saving estimate alone does not establish a valid replacement or a correction to the attractions comparison.

## Premium gateway candidate, December 10

**VERIFIED build, visual result pending:** authored index SHA256 `9198fbaa318925e9aceacf76aeb2a41ae5fdebacab5a90b2cf921d2cbfa142f5` changes the existing eight-card gateway. Original vector pictograms, restrained sea-glass/sailcloth surfaces, 14px links, shorter natural card spacing and a navy business card clarify the available routes. The existing Plan a project link becomes a 48px primary action without changing its destination or label. Cards use two columns at 360px and above; below that width a single card column contains two link columns, with the primary action spanning both. No external assets, dependencies, generated photography or ongoing decorative animation are added. The total addition is 998 gzip bytes.

**Evidence-informed choices:** [Baymard's mobile discovery research](https://baymard.com/research-articles/mobile-ecommerce-search-and-navigation) supports visible categories and usable search; its older retail context does not prove ShoreList sales impact. [NN/G's credibility research](https://www.nngroup.com/articles/trustworthy-design/) supports organized navigation, appropriate imagery and upfront information. [NN/G's information architecture guidance](https://www.nngroup.com/articles/3-ia-mistakes/) supports descriptive paths. The official [Faro travel template](https://www.framer.com/marketplace/templates/faro/) and [Linear site](https://linear.app/) are design references for restrained hierarchy and clear contextual actions, not empirical conversion evidence. No template code, imagery or paid service was acquired. Applying these ideas to ShoreList is an **ESTIMATE** design judgment; measurable conversion/revenue impact is **UNKNOWN**.

The new runtime receives the same existing browser and release checks once. Prior 1e measurements remain historical evidence and do not certify this changed design. Source checks preserve the eight groups, 29 native destinations, H1/search structures and original hero picture/preload; actual desktop/mobile screenshots and independent exact-revision scores are required before release. The owner's requested premium standard includes observed image sharpness/cropping and resolved typography, spacing and interactions. No award or universal superiority claim is made.

Diagnostic expansion is stopped at the owner's efficiency direction. The corrected collector remains an unapproved local draft whose ownership fixture failed; no corrected observation was run. Its results cannot change the release decision. The original incomplete observation remains retained above.

## Remaining operational evidence (current)

### Card checkpoint and subsequent image correction

**VERIFIED card checkpoint:** `e5b15871a5e4c12a86018f5d8c51fc87b27c158c` and its measured merge `357014ca7f3408ebc51e3f8e854c0508a876b1f2` have the same tree. The actual 320/390/1280 screenshots show the new card hierarchy and project action, and all102 browser checks pass. General homepage Lighthouse is90 with all other categories100; planner scores100 in all four categories on all three runs. The separate dedicated first-load score is75 (median95), and the matched attractions result is95 to92. These failed observations remain retained and block release; the cards' visual improvement does not waive them. [Dedicated/browser run48487446665](https://github.com/ShoreList/ShoreList/actions/runs/48487446665) and [general run48487446759](https://github.com/ShoreList/ShoreList/actions/runs/48487446759).

**Concrete image defect:** the desktop picture filled1280CSSpx even though its largest native source is1152px wide. A live preview at1363px also selected the1152px source and painted it about1377.5px wide during its old drift. Its responsive hint understated the full-width slot; dense navy shading separately suppressed visible detail. No compression defect is inferred from those observations.

**VERIFIED source correction, rendered results pending:** index SHA256 `ea99e9e9b2f28f5b7a4c98b3ded73ada88a6110322a0f8c83f55c9a9b544c94a` presents the same photograph as an uncropped3:4 portrait capped372CSSpx on desktop, beside opaque navy copy. At1280 the image's designed dimensions are372×496, establishing a640px hero floor before any additional copy height. Picture/preload hints match. No new image or artificial upscale is introduced. Photo drift stops, while mobile geometry and its contrast-protecting scrim stay intact. Reserved HUD tracks handle valid long-form values before and after data loads.

**Requested interaction finish:** CSS-only hover cues lift cards3px/scale1.01, lift primary actions2px/scale1.012 and move destination arrows3px. They apply only to devices with a fine pointer and hover capability; reduced motion disables their transforms and transitions. Search receives a visible focus-within treatment. [Google's animation guidance](https://web.dev/articles/animations-guide) and [MDN's hover](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/hover) and [reduced-motion](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion) documentation inform this implementation. Actual smoothness and commercial benefit are not inferred from those references alone.

The same102 original behavior checks remain. The existing browser harness adds the821px boundary, actual decoded source-pixel coverage at2x, the historical full-width negative case, a hidden formatted-HUD fixture and fine-pointer/reduced-motion/touch hover checks. Only the exact newly approved size hint and earlier AVIF substitution are allowed in historical photo-markup comparisons. Desktop contrast is proven against the actual opaque copy surface; the original mobile gradient proof and4.5:1 text floor remain. These are targeted checks for concrete changes, with no new framework or lowered gate. Exact new screenshots, CI results and independent scores remain pending.


- Actual provider acceptance and arrival in the owner's inbox are not yet verified. Inbox access requested reauthentication. Mocked success proves browser handling only.
- Field Core Web Vitals and production analytics receipt remain unknown. Lab results cannot substitute for those observations.
- Existing tour refund wording conflicts across some pages, checkout and receipts. This release does not invent a cancellation policy or silently change commercial terms.

## December10: measured photo/hover checkpoint and source-selection correction

**VERIFIED checkpoint, HOLD:** `0bb2f693eaefb07ba7c3a7429d4a31aa7ccb08be`, measured as merge `bb74bd52b29cd4c499ee59b70cb189dd3ea7f784`, retains all102 prior browser check names. The actual expanded total is116: navigation73/74, search17/17 and planner25/25. The extra width coverage also exercises shared navigation and guide filtering. At821px/DPR2, the browser chose a576×768 resource for a344.8125×459.75CSSpx photo. This fails the unchanged native-pixel coverage requirement; the long-format HUD fixture at that width does not run after that assertion. Actual1280/1920px density coverage and all fine-pointer, touch and reduced-motion hover checks pass. The desktop photograph remains uncropped and naturally colored, with a640px hero at1280; the390px first screen retains its contrast-protecting mobile treatment.

All numerical performance gates pass for this checkpoint: dedicated homepage92/96/95, guide99, directory99, attractions97 and business99; general home91, shop90, events98 and ghost tours99. Accessibility, best practices and SEO score100 on those runs. The matched comparison against then-main5eec records home95→96, guide99→99, directory99→99, attractions91→91 and business99→99. One-pair non-home comparisons are observations, not stability estimates. The image failure is retained and is not waived by the performance results. Evidence: [browser/dedicated run48489001559](https://github.com/ShoreList/ShoreList/actions/runs/48489001559) and [general run48489001568](https://github.com/ShoreList/ShoreList/actions/runs/48489001568).

**VERIFIED source correction, new runtime result pending:** the same photograph now has desktop density-specific AVIF/WebP sources1x/2x/3x, using the existing576/864/1152 assets. A matching desktop preload and its complementary mobile preload prevent conflicting selections; mobile width-based fallback sources remain byte-identical. The exact new index hash is `236794d648d88574e20c17fcc4bcb6d0f7c59831615bd83f6d8d90260ab29797`. All inline CSS is unchanged and the markup adds85gzip bytes. The exact historical-photo guard permits only these reviewed additions; deliberately altered alt text, density and preload media fail its local negative controls. Existing2x checks retain their strict decoded-pixel threshold and now record initial resource requests before the explicit test decoding fetch.

**Fresh-main coordination:** PR554 reached main as `2eb8816c0d1aafd892c0d9b11936739760447dcf` after the0bb measurements. Its18-file business update merges cleanly. Both sides of the final matched comparison are pinned to this current main base with the same measurement protocol and thresholds. The merged service catalog introduces time-limited founding prices, so planner totals, visible conditions, export and submission payload must reconcile with those published offers and their January31,2027 expiry. Previous results do not certify this combined runtime.

**VERIFIED catalog source review:** Starter Website is $1,250 founding/$1,450 standard; Logo Refresh is $375/$450; optional Site Care is $129/month and off by default. The planner and actual shared business helper now use the exclusive cutoff `2027-02-01T05:00:00.000Z`. The planner refreshes visible rates, totals, exports and enquiry payloads together, requires another review if prices expire before sending, and preserves captured pending/accepted briefs. Independent reviewer `ChatGPT/final_review` found no source blocker. All14 local unit tests pass, including the actual helper at cutoff minus1ms and at cutoff. The25 original browser cases are retained with one added expiry review/export/payload case; execution remains pending the integrated CI run. PR558's separate ten-file AI removal work is untouched.

The twelve newly supplied photos were decoded, hashed and independently reviewed for composition, sharpness and native size in the delivery evidence. None was silently inserted or upscaled. The existing owner photograph remains the homepage image. Suggested candidates are bounded by their actual resolution and suitable aspect ratio, with no invented location attribution.
- The existing service catalog includes fulfillment promises that need their own delivery proof; this navigation release does not establish past clients, physical filming, client acceptance or recurring-service delivery.

## Release and rollback

RJ confirmed that neither Claude nor Grok was actively editing the shared homepage/release files. Their open branches and saved changes are preserved. The task registry records file ownership.

The shared service-worker version is advanced for changed cached assets. The sitemap includes the new project planner and published business routes; the repository last-modification updater is used with full git history. A final run after the candidate commit updates modified-page dates from that commit.

After every hard gate passes, merge the reviewed revision and verify the public files, version, navigation and enquiry states. Until that verification, use the PR preview as the review destination and describe it as a preview. Rollback is `git revert <release commit>`, followed by a fresh service-worker version and the same post-deploy verification.
