# Customer navigation and project enquiry release review

Review date: December 9, 2026, America/New_York. Repository baseline: `5eec9ece98462e215b2ee1d3399526638b7bf741`. This record separates observed behavior, tests, lab measurements and business outcomes. It does not claim revenue, conversion lift, field performance or national superiority.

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

**Current release decision: pending exact integrated browser, accessibility, performance and independent visual results.** No gate is marked passed from a source review alone.

## Remaining operational evidence

- Actual provider acceptance and arrival in the owner's inbox are not yet verified. Inbox access requested reauthentication. Mocked success proves browser handling only.
- Field Core Web Vitals and production analytics receipt remain unknown. Lab results cannot substitute for those observations.
- Existing tour refund wording conflicts across some pages, checkout and receipts. This release does not invent a cancellation policy or silently change commercial terms.
- The existing service catalog includes fulfillment promises that need their own delivery proof; this navigation release does not establish past clients, physical filming, client acceptance or recurring-service delivery.

## Release and rollback

RJ confirmed that neither Claude nor Grok was actively editing the shared homepage/release files. Their open branches and saved changes are preserved. The task registry records file ownership.

The shared service-worker version is advanced for changed cached assets. The sitemap includes the new project planner and published business routes; the repository last-modification updater is used with full git history. A final run after the candidate commit updates modified-page dates from that commit.

After every hard gate passes, merge the reviewed revision and verify the public files, version, navigation and enquiry states. Until that verification, use the PR preview as the review destination and describe it as a preview. Rollback is `git revert <release commit>`, followed by a fresh service-worker version and the same post-deploy verification.
