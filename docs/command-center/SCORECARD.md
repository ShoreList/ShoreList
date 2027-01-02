# ShoreList scorecard

Standing target, RJ, January 2, 2027: every category scores 98 or higher. A category below 98 stays open. Scores use the evidence labels VERIFIED, ESTIMATE, HYPOTHESIS, and UNKNOWN.

Baseline commit: `main` at `29b22b31` (January 2, 2027). Product gallery, styled photo copy, and returns copy are in open PR #853 and are not counted as live until that pull request merges.

CI floor for now: keep the current Lighthouse floors in `tools/lighthouse-budget.mjs`. Raise a floor to 95 only after the measured pages already clear 95. The 98 floor comes after that. Do not fail a pull request for a score the baseline has not reached.

## Current scores

| Category | Score | Target | Label |
|---|---:|---:|---|
| 1. Speed | 78 | 98 | ESTIMATE |
| 2. Accessibility and best practices | 92 | 98 | ESTIMATE |
| 3. SEO | 82 | 98 | ESTIMATE |
| 4. AI search | 74 | 98 | ESTIMATE |
| 5. Navigation | 70 | 98 | ESTIMATE |
| 6. Design and brand | 80 | 98 | ESTIMATE |
| 7. Sales | 68 | 98 | ESTIMATE |
| 8. Engagement | 62 | 98 | ESTIMATE |

No category is at 98. The scores below are the baseline, not a release approval.

## 1. Speed

Target: Lighthouse performance 98 or higher on the top 30 pages, mobile and desktop. LCP under 1.8 s on mobile. CLS under 0.05. INP under 150 ms. Self hosted subset fonts, `font-display: swap`, hero preload, AVIF or WebP srcset, deferred non critical JS, and no render blocking CSS beyond critical inline CSS.

How measured: `node tools/lighthouse-budget.mjs` in CI job `speed`, mobile only, 12 pages. Desktop and the other top pages are not in that job yet. INP needs field data.

Baseline, VERIFIED from CI job `speed` on `29b22b31`, run 53263508936, mobile:

| Page | Performance | LCP | CLS |
|---|---:|---:|---:|
| `/` | 92 | 3.3 s | 0 |
| `/shop.html` | 92 | 3.2 s | 0.004 |
| `/events.html` | 97 | 2.6 s | 0 |
| `/things-to-do/ghost-tours.html` | 99 | 2.1 s | 0 |
| `/where-to-stay.html` | 99 | 2.0 s | 0.001 |
| `/wilmington-nc-faq.html` | 99 | 2.1 s | 0.001 |
| `/wilmington-weather.html` | 96 | 2.6 s | 0 |
| `/planner.html` | 96 | 2.7 s | 0.036 |
| Sloop crewneck product | 99 | 2.0 s | 0 |
| `/holiday-gift-guide.html` | 100 | 1.7 s | 0 |
| `/prints.html` | 97 | 2.6 s | 0 |
| `/gift-finder.html` | 99 | 2.1 s | 0 |

Local lab on the same commit, VERIFIED: homepage mobile performance 91, LCP 3.5 s, CLS 0. Homepage desktop performance 99, LCP 0.9 s, CLS 0. One local run, not a median.

Gaps: homepage and shop mobile performance are under 98. Most measured mobile LCP values are over 1.8 s. Only the gift guide cleared 1.8 s. INP is UNKNOWN. 223 HTML files still reference `fonts.googleapis.com`. Top 30 desktop scores are UNKNOWN except the local homepage run.

Third party note: Google Fonts and GA4 are the known third parties. GA4 loads after idle or the first pointer, so it is not the homepage LCP blocker by itself. Font CSS from Google is still requested on many pages. ESTIMATE: moving every page to the self hosted files already in `/fonts` is the first speed fix.

Automated check today: CI `speed` fails under the current floors, which start at performance 90. That floor is below the 95 start gate.

## 2. Accessibility and best practices

Target: Lighthouse accessibility 100 and best practices 100 on mobile and desktop. WCAG AA contrast on every page.

How measured: the same CI Lighthouse job. A sitewide contrast script is not in CI yet.

Baseline, VERIFIED, CI mobile on `29b22b31`: accessibility 100 on all 12 budget pages. Best practices 100 on 11 of those pages. `/gift-finder.html` best practices 96.

Gaps: gift finder best practices is under 100. Desktop accessibility and a sitewide contrast gate are UNKNOWN. Local homepage runs scored accessibility 100 and best practices 100 on mobile and desktop.

## 3. SEO

Target: Lighthouse SEO 100. Valid schema on every template: Organization, LocalBusiness, WebSite with SearchAction, BreadcrumbList, Product with offers, Event, FAQPage, Article with author, ItemList, TouristAttraction. Unique titles and descriptions. Canonical URLs. Sitemaps split by type with lastmod. No orphan pages, and at least 3 contextual links on each page. Open Graph and Twitter cards on every page. hreflang is not required.

How measured: CI Lighthouse SEO, `tools/check-site.mjs`, and a repo scan of public HTML.

Baseline:
- VERIFIED: CI Lighthouse SEO 100 on the 12 budget pages.
- VERIFIED: repo scan of 329 public HTML files on `29b22b31`. 25 public pages have no `twitter:card`, including visit, locals, kids, vacation, work trip, beach bars, 404, and the destination pages. Open PR #851 covers visit, locals, kids, vacation, work trip, for business, and beach bars.
- VERIFIED: homepage WebSite JSON-LD has no SearchAction. LocalBusiness appears on 6 pages. TouristAttraction appears on 4 pages. Article appears on 13 pages. BreadcrumbList appears on 285 files. Product appears on 142 files. Event appears on 52 files. FAQPage appears on 98 files. ItemList appears on 60 files.
- VERIFIED: `sitemap.xml` and `sitemap-business.xml` exist. A full split by guides, events, products, and places is not in the repo.
- UNKNOWN: orphan count and the 3 link rule. No CI check counts them yet.

## 4. AI search

Target: `llms.txt` and `llms-full.txt`. A 40 to 60 word direct answer on every guide and hub. FAQ blocks with real questions. An entity page for ShoreList: who, where, what, contact, author RJ Brideau. Machine readable events JSON and beach conditions JSON linked from `llms.txt`. IndexNow on deploy. robots.txt allows the major AI crawlers.

Baseline:
- VERIFIED: `llms.txt` and `llms-full.txt` exist. `llms.txt` links `https://shorelist.net/events-data.json` and `llms-full.txt`.
- VERIFIED: `robots.txt` allows GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, Claude-SearchBot, Claude-User, PerplexityBot, Google-Extended, and Applebot-Extended.
- VERIFIED: `.github/workflows/indexnow.yml` pings on pushes to `main`.
- VERIFIED: no beach conditions JSON file is in the repo, and `llms.txt` does not link one.
- UNKNOWN: whether every guide and hub opens with a 40 to 60 word answer. No dedicated ShoreList entity page was found in this baseline scan. `why-shorelist.html` is a marketing comparison page.

## 5. Navigation

Target: every core offer reachable in 2 taps or fewer from any page. Fast on site search across guides, events, and products, from a static index, with no paid account. Consistent header and breadcrumbs. Drawer grouped by audience. Back to top on long pages.

Baseline:
- VERIFIED: `search-index.json` exists, and pages load search through `shore-plus.js`.
- VERIFIED: Pagefind is not in the repo.
- VERIFIED: a repo search found no back to top control.
- VERIFIED: the homepage has an audience switcher. Whether the drawer is grouped by audience on every page is UNKNOWN.
- UNKNOWN: the 2 tap claim. It has not been crawled.

Pagefind is free and needs no account, so it can be added without a new subscription. Record the compressed size before adding it.

## 6. Design and brand

Target: one type scale and spacing scale in tokens. Brand fonts everywhere. Harbor Navy, sand, and brass only, using the existing palette tokens. Bright heroes that pass the image gate. No leftover off brand components. Every page at 390 and 1440 reads as a coastal flagship.

Baseline:
- VERIFIED: `tokens.css` defines Harbor Navy, Sailcloth, Dune Sand, Sea Glass, Weathered Teak, and the brand fonts.
- VERIFIED: `tools/image-quality-gate.mjs` runs in CI.
- UNKNOWN: a named reviewer has not scored this baseline at 390 and 1440. The score 80 is an ESTIMATE from the open visual defects, including the product photo cap on `main`.
- Open PR #829 changes heroes on many pages. This scorecard does not treat that work as merged.

## 7. Sales

Target: full bleed product gallery, sticky add to bag on mobile, honest trust box, Complete the look and Locals also bought from real collection data, free shipping over $75 progress in the bag, gift card where it fits, bookable tours and $14 guides on content pages, and no dead end pages.

Baseline on `main` at `29b22b31`:
- VERIFIED: Gear and Home product CSS caps the phone photo at `14svh`. On a 390 by 844 screen that is about 118 px wide.
- VERIFIED: product pages still say "Lookbook image created with AI from the real product photo" and "Returns depend on the maker".
- VERIFIED: the shipping page says Gear and Home returns depend on the maker and asks the customer to contact ShoreList first. It does not offer 30 day returns on unused items.
- VERIFIED: mobile product pages already show a sticky add to bag bar after the buy button scrolls away. Local check on the hammock page after this baseline: the bar appeared once the page was scrolled past the buy button. That check was on the #853 branch, not on `main`.
- VERIFIED: a repo search found no "Complete the look" or "Locals also bought" rows.
- VERIFIED: Keep planning rails are on 9 pages on `main`. Many content pages still end without a paid next step.
- Open PR #853 changes the gallery, the styled photo line, and the returns line. Those changes are not on `main` yet.

## 8. Engagement

Target: an endless Keep exploring feed, about 60 percent content and 40 percent revenue. Up next. Recently viewed. A This weekend in Wilmington module. Inline magazine revenue cards. GA4 scroll and click events.

Baseline:
- VERIFIED: "Keep exploring" appears on 28 HTML files.
- VERIFIED: `shore-plus.js` already sends `scroll_depth` at 25, 50, 75, and 90 after that script loads.
- VERIFIED: Keep planning card clicks, homepage switcher tabs, and pop up signups are not separate GA4 events on `main`. Open PR #853 adds those events.
- UNKNOWN: recently viewed and Up next as sitewide modules. A text search found "recently" in 2 scripts, which is not proof of a recently viewed rail.
- The endless feed and the 60/40 mix are not built.

## Next work

1. Merge or finish PR #853, then rescore Sales and Engagement.
2. Speed: self host fonts on the pages that still call Google Fonts, then remeasure homepage and shop LCP.
3. SEO: SearchAction, missing Twitter cards not already in #851, schema gaps, sitemap split.
4. AI search: entity page, beach conditions JSON, answer first blocks.
5. Navigation: back to top, audience drawer check, search coverage.
6. Sales: collection rows from real catalog data, shipping progress, cross sells.
7. Engagement: weekend module, recently viewed, Keep exploring mix.

Items that need RJ are listed in `docs/command-center/needs-rj.md`.
