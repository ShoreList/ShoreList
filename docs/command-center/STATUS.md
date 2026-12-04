## Snapshot: Thursday, December 3, 2026, about 10:40 PM ET

Source: the ShoreList handoff recorded that evening. Older snapshots below are kept.

# ShoreList handoff (resume here)
Updated Thursday, December 3, 2026, about 10:40 PM ET (America/New_York).
Brand wall: ShoreList only. Spend nothing. Do not post, email, or DM. Leave the live TikTok ad campaign untouched.

This file is the resume for a fresh chat (or ChatGPT). Read it top to bottom, then refresh live state before you change anything. Older snapshots in `docs/command-center/GROK-HANDOFF.md` and `STATUS.md` (Nov 26) are stale on catalog counts and shop IA.

## Rules (hard)

1. Check before you build. No design is mocked up, built, or published until its art scores 90/100 against the benchmark brands (Kiel James Patrick, Southern Tide, Castaway Nantucket, Smathers & Branson, Serena & Lily, Ralph Lauren sailing): correct anatomy and rigging, fine-line marks, no blobs, no clip-art look.
2. Original art only. No real club flags, logos, or copied designer patterns. Use real ICS signal flags only for nautical flag details.
3. Honest copy: real prices, real dates, no fake claims, no em dashes. Do not say a product is AI-made in marketing.
4. Pricing floor after a 15% code: at least $15 profit on hats and $25 on everything else.
5. Spending, subscriptions, emails or DMs to people or businesses, and account changes need RJ's own yes.
6. Leave the running TikTok ad campaign untouched.
7. Women's release hard rule: true women's cuts only (examples named earlier: Bella+Canvas 6110, 6400, 7502 cropped fleece, 6008 racerback, 6882GD), with fine-line luxury motifs: shells, coastal flowers, sharks, dolphins, lobsters, starfish, and jellyfish. Nothing ships in this line that does not use those motifs and a true women's cut. Unisex tops are not a women's line.
8. Repo work: read `AGENTS.md`, `RELEASE_GATES.md`, and `CODEX_TASKS.md`. Fresh branch off `main`, one writer per file, bump `sw.js` VERSION when cached files change, run `node tools/check-site.mjs`, `node tools/check-keywords.mjs`, and `node tools/thin-content-gate.mjs`, open a PR, squash-merge when CI `check` is green and `speed` is not worse, then verify live at 390 px and 1280 px. File changes go through a cloud agent. Do not clash with the open design PRs listed below.

## Key paths and IDs

- Site: https://shorelist.net and https://shorelist.net/shop. Host: Netlify site `stellular-yeot-4f4d8a`. Live service worker on Dec 3, 2026, 10:30 PM ET: `sl-v407-2026-12-02` (VERIFIED).
- Repo: `ShoreList/ShoreList`. Main head observed Dec 3, 2026, 9:39 PM ET: `83b226a4` (PR #512).
- Shopify: `shorelist.myshopify.com` (Admin also `hqtt4j-vb.myshopify.com`). Theme: Radiant, role MAIN, last updated Nov 21, 2026, 11:39 PM ET. No theme file change after Nov 28 (VERIFIED). Shop UX lives on shorelist.net, not in the Shopify theme.
- Fourthwall shop: https://shorelist-shop.fourthwall.com. Site section: https://shorelist.net/shop/harbor-goods. Checkout is on Fourthwall. Shopify sale codes do not apply.
- Shopify collections (published Nov 27, 2026, 10:40 PM ET):
  - Men's `mens` gid://shopify/Collection/308458553428, 53 products, updated Dec 2, 2026, 1:56 AM ET
  - Women's `womens` gid://shopify/Collection/308458586196, 53 products, updated Dec 2, 2026, 1:56 AM ET
  - Unisex `unisex` gid://shopify/Collection/308458618964, 89 products, updated Dec 2, 2026, 1:56 AM ET
  - Accessories `accessories` gid://shopify/Collection/308458651732, 36 products, updated Nov 30, 2026, 12:17 AM ET
- Blue Crab crews (live on /shop, VERIFIED HTTP 200 on Dec 3): Wrightsville https://shorelist.net/shop/products/wrightsville-beach-blue-crab-embroidered-crewneck and Carolina Beach https://shorelist.net/shop/products/carolina-beach-blue-crab-embroidered-crewneck. Shopify IDs from the Nov 27 ship log: 10484001996884 (WB) and 10484002127956 (CB). Current site prices are $68 / $75 2XL / $83 3XL (PR #453, live HTML on Dec 3). They launched at $88 on Nov 27 and were later cut to match Kure Beach. Do not quote $88 as the live price.
- Local working files: `/workspace/shorelist/` (ship-log.md, BOT-BOARD.md, specs/shop-nav-gender-spec.md, specs/fit-map.json, work-nav/, research/, social/usage-post-draft.md).
- Blanks study path from the Nov 27 task, `/workspace/shorelist/research/coastal-luxury-blanks-2026-11-27.md`, was not found. Research folder only has Fourthwall live-catalog captures from Nov 27, 10:45 to 10:46 PM ET. Related briefs exist: `/workspace/shorelist/briefs/mens-coastal-luxury-handoff-2026-11-27.md` and `/workspace/shorelist/luxury/MENS-COASTAL-LUXURY-BRIEF.md`. Top 5 overall and top 5 women's blanks: UNKNOWN (file missing).

## State at stop (Nov 27 to 28) and what is live now

Work on the gender shop nav stopped when plan usage hit 100% around Nov 27 to 28, 2026. A lot has shipped since then. Refresh against this section, not the Nov 27 bot board.

### Still true from that night (VERIFIED)

- PR #404 merged Nov 27, 2026, 10:45 PM ET: Wrightsville varsity hoodie and tee handles and prices synced; Blue Crab WB and CB crewnecks added to the site catalog. Those two crab pages are live on /shop today.
- PR #402 merged Nov 27, 2026, 9:48 PM ET: 14 weak Shopify products hidden (set to draft) and the 1925 date removed from Carolina Beach varsity art.
- Shopify Men's, Women's, Unisex, and Accessories collections were created and published that night and are still published, with the counts above. Women's still shows unisex-cut tops until a true women's line exists. There is no evidence of a later true women's-cut drop.
- Sloop CB and Sloop KB crew clones were stopped after two lettering failures. They still need the original Wrightsville Beach lettering file, or RJ's OK to set the initials in the Graduate font. No later PR shipped those clones (searched Dec 3).
- The coastal-luxury blanks study file was never written to the expected path.

### Shop nav: not the gender nav (VERIFIED)

- Cloud agent `bc-736503ed` (the Nov 27 shop-nav job): no pull request, commit, or GitHub search hit was found under that id. Treat that job as not landed.
- PR #405 (Nov 27, 10:49 PM ET) tagged Harbor Goods with `cut` and `dept` and said, at the time, "The Men's and Women's shop nav code is not on main yet."
- Live https://shorelist.net/shop on Dec 3, 2026, 10:30 PM ET: the primary shop nav is Wrightsville Beach, Carolina Beach, Kure Beach, Wilmington, Gear and Home, Gifts, and Art prints, plus Search and Bag. A "Shop by" row links Christmas, Azalea Fest, Summer, Gear and Gifts, Home Decor, and Winter Gear. The page is two stores in one bag: ShoreList Originals and Gear and Home. Filters on the Originals grid are "by town and product type" only. There is no Men's, Women's, Unisex, or Accessories link or filter on the live page. `fit-c` in the HTML is CSS `object-fit: cover`, not a fit filter.
- Public Shopify collection URLs (`/collections/mens` and the rest) returned HTTP 403 from this box (storefront bot check). Admin API confirms the four collections are published. They are not wired into the site nav.

### Fourthwall (VERIFIED)

- Harbor Goods is live at https://shorelist.net/shop/harbor-goods (PR #403, then the Yacht & Beach Club tote was removed as unavailable in commit `e3c15032`, Nov 27, 2026, 11:21 PM ET).
- Seven live link-out cards, all marked Unisex fit, checkout on Fourthwall:
  1. Salt Wash Sloop Garment-Dyed Tee, from $52
  2. Salt Wash Organic Crewneck, from $78
  3. Wrightsville Golf Tee, from $52
  4. Wrightsville Beach Tennis Garment-Dyed Tee, from $52
  5. Wrightsville Beach Pickleball Garment-Dyed Tee, from $52
  6. Carolina Beach Boardwalk Garment-Dyed Tee, from $52
  7. Salt Wash Organic Cotton Market Tote, $58
- Later Fourthwall work (research and staging, not all buyable on /shop): PRs #406, #408, #409, #412, #413, #415, #420, #433 (Cannonball Jelly and Coquina polos registered for private staging), #434, #435, #437 (public Fourthwall audit vs Harbor Goods, Nov 29).

## RJ's upgrades since Nov 28, 2026 (VERIFIED)

Repo: more than 100 commits on `main` from Nov 27, 2026, 7:27 PM ET through Dec 3, 2026, 9:39 PM ET, almost all authored as ShoreList (plus routine "Refresh events feed" commits from the ShoreList events bot). Highlights, not a full list:

Shop and merch
- Two-store shop: ShoreList Originals first, then Gear and Home at `/shop/home-decor` (PR #468 and follow-ups). Live copy on Dec 3 says 20 Gear and Home pieces.
- Shop categories and town pages: Christmas, Azalea Festival, Summer, Gear and Gifts, Home Decor, Winter Gear, Surf (PRs #482, #483).
- Gift shop: gift note in the bag, gift guide by person and price, gift sets at 10% off, free US shipping on $75+ with a bag progress bar (PRs #455, #466, #474, #480).
- On-site product pages with gallery and buy box, shipping and returns beside Add to bag, shop search that also finds Gear and Home, Search and Bag in the phone header (PRs #448, #450, #481, #490, #491, #492).
- Price sync: 29 site prices aligned to checkout (PR #465). Blue Crab WB and CB crews and related crews cut to the $68 / $75 / $83 ladder (PRs #453, #456, #459). Monday after Cyber Monday, Shop & Merch applied the under-margin price batch: 36 products, 57 variants, read back from Shopify (ship-log, Dec 1, 2026, 12:18 AM ET).
- Lookbooks: 43 Higgsfield lookbooks went to 24 products (PR #457), then a blind review scored 0 of 32 as a pass (PR #463), then unreviewed lookbooks were rolled back to studio images (PR #462).
- Carolina Beach Varsity Crewneck photos fixed when the old color photos were removed (PR #493).
- Shop hero now uses real ShoreList coast photography (PR #503). Editorial shop layout updates in #496.
- New Gear and Home actives named in merged PRs include the Ahlat pinstripe Turkish towel (#487), Camp Coast striped throw by Sackcloth & Ashes (#484), Cressi snorkel sets and a floating dry backpack (#479). Shopify Admin on Dec 3: 96 products created after Nov 28, 2026, 00:00 UTC (47 active, 49 draft). Many drafts look like unused supplier imports (towels, chairs, coolers, ornaments). The Shopify theme was not updated after Nov 21.

Site, guides, and app
- Homepage: live conditions, Plan your visit photo bento, self-hosted fonts, mobile menu fixes (PRs #469, #486, #494). Open, not merged: #495 (Tonight and this weekend panel), #497 (Aqua Splash chrome).
- Things to Do, beach and downtown guides: real credited Wilmington photos, design-standard palette (PRs #512, #513, plus catalog and category polish #499 to #506). Open: #507 (FAQ, weather, where to stay), #508 (planner), #518 (town guides).
- Concierge v2 and v3 (#470, #472). `CLAUDE.md` with RJ's hard rules (#471).
- ShoreList app work merged Dec 3: public app feed, dormant App API v1, iPhone/Android/widgets/Apple Watch/Siri, Wear OS Tile and Sign in with Apple (PRs #514, #516, #515, #517).
- SEO: beaches near Wilmington guide, canonical /things-to-do, crawl cleanup (PRs #451, #443, #444).

Social and ops logged in `/workspace/shorelist/`
- Nov 30, 2026, 7:10 PM ET: P8 Cyber Monday last-call Story went live on the Facebook Page only. Instagram was not posted (Business Suite not connected). Proof: `/workspace/shorelist/photo-posts/p8-cyber-monday-v2/p8-story-lastcall-fb-live-2026-11-30.png`.
- `ship-log.md` last entry: Dec 1, 2026, 12:18 AM ET (price batch). `BOT-BOARD.md` last update is still Nov 27, 10:55 PM ET and is stale.
- No new bot-file attachments were found at `/cursor/stores/store-916f9069-1ff6-4939-895b-57aa9f22790f/grok-bot/agents/734b776e-7cda-420a-bac2-9fd58711ecdd/attachments/` (path missing). The only post-Nov 28 files under `/workspace/shorelist/` were that Facebook proof, the ship-log append, and a mtime bump on existing `mascot-v2/research/caretta3d` .ply files (content dated Nov 27).

Shopify catalog counts on Dec 3, 2026, 10:35 PM ET (Admin API, VERIFIED): 251 products total, 159 active, 88 draft, 4 archived. The old "90 site vs 113 Shopify" reconcile target is stale. Recent site checks in PRs reported about 147 pages and 92 Originals products, plus Gear and Home pages on top of that (PR #490 rebuilt 112 product pages). Re-count before reconciling.

Still open from the Nov 27 list
- "Activewear example products" collection (`activewear-example-products`, gid://shopify/Collection/302119288916, 4 products) is still published. Last collection update Nov 25, 2026. Unpublish is still waiting on RJ or a Shop & Merch pass in Admin. This box cannot remove a collection from a sales channel through the connector.
- The three unpublished crewnecks from the Nov 27 list were not re-identified in this pass. There are now 88 drafts. Re-find those three by handle before publishing or deleting anything.
- Women's-only line: not started as a live collection of true women's cuts.

## Open pull requests (Dec 3, 2026, 10:35 PM ET)

Do not silently rebase or edit these unless you own the follow-up:

- #507 Guide pages: design standard and real photos (where to stay, FAQ, weather) : `design/standard-guides`
- #495 Homepage: finished Tonight and this weekend panel and Plan your visit tiles : `design/events-plan-polish`
- #508 Planner: honest day builder from real tour times, dated events and sunset : `feat/planner-day-builder`
- #518 Town guides: photo cards and house type scale : `design/beach-guides-2`
- #497 Homepage chrome: Aqua Splash accent, honest nav, cleaner footer : `design/chrome-aqua` (notes it should merge after #495)
- #336 Add a manual CJ catalog verification workflow (open since Nov 26)
- #321 ShoreList mobile web app foundation (open since Nov 25; later app PRs #514 to #517 have merged, so this may be stale)

## Next steps, in order

1. Men's, Women's, Unisex, and Accessories nav plus fit filters on the current two-store /shop, without breaking Search, Bag, Shop by category, or Gear and Home. Start from `/workspace/shorelist/specs/shop-nav-gender-spec.md` and `specs/fit-map.json`, then re-gate against the live page, not the Nov 27 layout. Shopify collections already exist.
2. Women's-only line, under the hard rule above. No unisex stand-in. Gate every mark to 90/100 before a mockup.
3. Sloop CB and KB crew clones, only if the original WB lettering file is in hand or RJ approves Graduate initials.
4. Unpublish "Activewear example products" in Shopify Admin (needs a path that can remove a sales-channel publication, or RJ in Admin).
5. Re-identify the three unpublished crews inside the 88 drafts; publish, keep, or remove with a named decision. Then reconcile the site catalog against the 159 active Shopify products (Originals vs Gear and Home vs leftover imports).
6. Only after that, resume Fourthwall additions that already passed the evidence rules (PRs #408, #412). Do not iframe Fourthwall.
7. Stay clear of the open homepage and guide PRs unless assigned to finish one. Do not restart lookbooks that already failed the Dec 1 blind review (0 of 32).

## ChatGPT paste block

Copy from here if a new chat needs the same brief:

You are the lead designer, developer, and merchandiser for ShoreList LLC, a luxury coastal lifestyle brand and Wilmington, NC guide and experience booking site owned by RJ Brideau. Brand wall: ShoreList only. Spend nothing. Do not post, email, or DM. Leave the live TikTok ad campaign untouched.

Read /workspace/shorelist/HANDOFF.md first, then refresh GitHub, shorelist.net/shop, and Shopify Admin before you change anything.

Repo: ShoreList/ShoreList, Netlify stellular-yeot-4f4d8a, live sw.js sl-v407-2026-12-02 as of Dec 3, 2026 10:30 PM ET. Shop is a static site on shorelist.net/shop that checks out with Shopify (shorelist.myshopify.com). Harbor Goods at /shop/harbor-goods links out to shorelist-shop.fourthwall.com (7 live cards; the Yacht tote was removed).

Hard rules: 90/100 art gate before any mockup or publish; original art only; honest copy and no em dashes; $15 profit on hats and $25 on everything else after a 15% code; RJ's yes for spend, DMs, emails, and account changes. Women's line hard rule: true women's cuts and only these motifs in fine-line luxury style: shells, flowers, sharks, dolphins, lobsters, starfish, jellyfish.

Live already: 14 weak products pulled; Blue Crab WB and CB crews on /shop (now $68 / $75 / $83, not the launch $88); 1925 removed from Carolina Beach varsity art; Shopify collections Men's (53), Women's (53), Unisex (89), Accessories (36). The gender nav is not on the site. The shop is now two stores (Originals, Gear and Home) with beach and category nav.

Do next, in order: (1) Men's / Women's / Unisex / Accessories nav and filters on the current /shop, (2) women's-only line, (3) Sloop CB/KB clones only with the WB lettering file or Graduate approval, (4) unpublish Activewear example products, (5) draft-crew and catalog reconcile (159 active, 88 draft). After every step, give the live URL and one line on what changed.

---

# ShoreList status and assignments

## Snapshot: Thu Nov 26, 2026, 11:15 PM ET (ShoreList Chief)

- **Hosting (VERIFIED):** shorelist.net and /shop are one Netlify site (`stellular-yeot-4f4d8a`). Apex A 75.2.60.5, www CNAME to the netlify.app host, DNS at Namecheap. Live `sw.js` VERSION `sl-v287-2026-11-26`, `index.html` and `shop.html` byte sizes match `main` at `adae375`. Merge to `main` deploys (ESTIMATE; Netlify build settings UNKNOWN).
- **Approval rule (RJ, Nov 26 10:53 PM ET):** bots publish gate-passed products, deploy through the normal pipeline and post scored content without asking. Spending, new subscriptions, DMs/emails, and account or permission changes still need RJ. Live IG and TikTok ads untouched (read-only reporting at most).
- **Promo:** SHOREFRIDAY15 Fri Nov 27 only, SHORECYBER15 Mon Nov 30 only, 15%, ET midnight to 11:59 PM. Checkout application: UNKNOWN until Shop & Merch confirms.
- **Connectors:** usable for ShoreList: GitHub (admin+push), ShoreList Gmail and Calendar, Drive, Sheets, Notion, Canva, vidIQ (no accounts linked), Firecrawl. Stripe plugin installed, needs sign-in. Not connected: Higgsfield, Meta/IG, TikTok, Shopify Admin, Printify, Netlify, Google Business Profile, Fourthwall, CJ. Search Console and GA4 connectors are on a non-ShoreList account. See [CONNECTORS.md](CONNECTORS.md) and [OPERATING-MANUAL.md](OPERATING-MANUAL.md).
- **Connect queue for RJ:** Higgsfield (USER-STATED paid through Sun Nov 29), Meta/IG, TikTok, Shopify, Printify, Netlify, Search Console + GA4 as ShoreList, Google Business Profile, Stripe (408), Fourthwall, CJ.
- **Assignments:** Shop & Merch: shop fallback check, BF banner, confirm both codes at checkout, log in ship-log. Social & Local: script 9 Reels (4 Fri, 1 Sat, 1 Sun, 3 Mon), hold code copy until checkout is confirmed and accounts are connected. Chief: keep STATUS and the manual current.
- **Command center PR:** #351 (draft, mergeable clean, CI green on c0595ad). Ops update branch: `docs/command-center-ops-1126`.


**Snapshot:** November 26, 2026, 10:13 PM Eastern. **Source:** `main` at `ad536ee611457ce326b8e5447f67988598c1e0ab`. Refresh GitHub and production before starting a new batch.

## Verified state

- The production homepage and shop returned HTTP 200. The live service worker matched `main` at `sl-v287-2026-11-26`, and the live cart script matched the Git SHA-256. The checkout reliability work and campaign attribution into Shopify are merged. The attribution PR records an owner-placed sticker order and confirmation. Shipment tracking and GA4 attribution remain unknown. [Checkout fixes](https://github.com/ShoreList/ShoreList/pull/335) · [Campaign attribution](https://github.com/ShoreList/ShoreList/pull/348)
- The live verifier checked 91 sitemap URLs, 339 image URLs, and 125 public Shopify products. It exited 1 for 23 Shore Picks restaurant photo 404s. It reported no failed sitemap routes or shop price or availability discrepancies. [Shore Picks task](../../CODEX_TASKS.md)
- The catalog has 107 entries, 106 Shopify rows and one Fourthwall listing. ShoreList Direct has zero live products. The 40 supplier candidates remain research-only. A successful read-only CJ search was recorded for the owner's authenticated session. Exact approved CJ SKUs, warehouse inventory evidence and freight for a release are still outstanding. [Supplier expansion](../SUPPLIER-EXPANSION.md) · [CJ variant and freight review](../CJ-VARIANT-REVIEW.md)
- Eight Higgsfield tote drafts are recorded. Four were rejected for sailboat repeat, Airlie Oak artwork, turtle anatomy, or Market Tote proportions. Four remain held for actual finished-sample provenance and independent review. The photo record contains 26 pending cases and zero approved pairs. Three inspected printed-tote galleries reused model poses and backgrounds across products, so their gallery metadata did not establish actual finished-sample photography. [Tote work](https://github.com/ShoreList/ShoreList/pull/345) · [Photo record](../shop-photo-review.json)
- Site, keywords, static shop, nine operator fixtures, 51 grouped regressions including the photo gate with a base, nine attribution checks, shop analytics, and 27 mocked checkout tests passed on a docs-only branch based on `5435c94`. GitHub then reported green site and regression checks on `ad536ee`. [Site check](https://github.com/ShoreList/ShoreList/actions/runs/45932590708) · [Regression checks](https://github.com/ShoreList/ShoreList/actions/runs/45932590644)
- Exact merchant-link checking merged in #349. Its first observed main run checked 107 cards across 105 destinations and received 14 HTTP 429 responses. A paced recheck verified all 14 exact destinations. The same workflow separately confirmed the 23 Shore Picks 404s. [Live workflow](https://github.com/ShoreList/ShoreList/actions/runs/45932590901)
- The direct Chromium checkout rerun in Codex stopped at the managed certificate boundary. The earlier checkout and owner-order evidence in [#348](https://github.com/ShoreList/ShoreList/pull/348) is distinct from that blocked rerun.
- The live collection filter defect still reproduces. At 390 px, Beach Setup starts with six products. Selecting Crewnecks and tees clears the collection URL parameter and shows 33 unrelated listings. The fix was tested separately at 320, 390, and 1280 px on an earlier baseline. Rebase and retest it on the current storefront branch before release.

## Agent assignments

| Priority and state | Owner and task | Evidence and next dependency |
| --- | --- | --- |
| **P0 — coordinate** | **Codex** to integrate the collection filter fix with the active storefront owner | Preserve collection context while filtering by town, type, or motif and on reload. Check keyboard focus, counts, SEO/canonical, and 320/390/1280 px. Several drafts edit `shop.html`. Coordinate one writer before changing it |
| **P1 — maintain** | **Codex** to tune recurring merchant-link verification | Keep the exact product route and metadata checks. Pace requests, honor `Retry-After`, and report remaining unverified URLs explicitly |
| **P0 — observe** | **Grok** to prepare sales briefs for the next eligible offer | Current shop code records Black Friday on Nov 27 and Cyber Monday on Nov 30, Eastern Time, for eligible Shopify orders. Verify the live checkout terms and timing before using them. Labels and promo code alone do not establish current eligibility. No ad spend or sending is part of this assignment |
| **P1 — review** | **Claude** to audit open storefront work | Check merge readiness and scope of [Fourthwall storefront #332](https://github.com/ShoreList/ShoreList/pull/332) and [launch draft #331](https://github.com/ShoreList/ShoreList/pull/331). Identify overlapping files, release evidence, CI deltas, and the one owner for each edit |
| **P1 — research** | **Dot** to supply CJ evidence for Dockside Dry Bag | Use the authenticated access where already working. Return exact SKU, variant image, stock, dates, and US ZIP coverage. Grok can compare likely demand, freight-adjusted contribution, and merchandising fit using that evidence |
| **P1 — hold** | **Grok** to audit one Higgsfield tote submission | Work from the eight existing drafts. Verify the exact variant and real studio source first. Route a complete pair to an eligible independent reviewer. Owner approval and independent gates apply before publication |
| **P1 — hold** | **Codex and Grok** to resolve the 23 Shore Picks 404s | Codex owns site changes. Grok may locate licensed, real photographs of the exact businesses and document rights. Source and brand proof are required before a replacement |
| **P2 — research** | **Grok** to validate Navy Daymark beanie opportunity | Earlier triage verified a $30 Shopify listing and responsive page, with $25.50 item revenue before costs at the 15% scenario. Confirm current SKU, landed cost, measured search demand, photograph provenance, and independent review for the exact version |

## Access at this snapshot

Codex verified GitHub API, production ShoreList reads, Shopify public reads, and the permitted image endpoints. Dot's or the owner's usable CJ connection does not imply a local key in Codex or Grok. This session has not connected to Grok, Claude, or Higgsfield directly. Higgsfield draft existence is verified from the repository, while individual tool permissions and credits must be checked in the intended agent session. GA4, Search Console, merchant admin, and payment-provider access depend on the actual connected session. [Connector checklist](CONNECTORS.md)
