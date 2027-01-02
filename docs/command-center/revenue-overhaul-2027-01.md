# ShoreList revenue overhaul audit (January 1, 2027)

Prepared for the coding agent. Read-only audit: nothing in the repo or on the live site was changed.
Audited live shorelist.net on Friday, January 1, 2027, about 10:35 to 11:15 PM ET. Crawl: all 277 sitemap URLs plus 12 guessed URLs, 332 distinct internal links checked. Mobile captures at 390x844 (fold and full page) and desktop at 1440x900 are in /workspace/shorelist/research/revenue-2027-01/shots/. Raw HTML is in pages/, per-page main-content links in main.json and cta-summary.txt.
Builds on /workspace/shorelist/research/conversion-brief-2026-12-29.md. Items from that brief that are now fixed are marked below; items still open are carried forward.

Labels: VERIFIED = seen on the live site, in a capture, or on the benchmark page today. ESTIMATE = reasoned from verified facts. HYPOTHESIS = plausible, untested. UNKNOWN = not measured. No conversion rates or revenue figures are claimed anywhere in this file.

## Executive summary

1. ShoreList earns from six streams (shop, $14 guides, gift cards, walking tour bookings, business advertising and sponsorships, The Shore Report list), but most inner pages route visitors to only one or none of them: 43 non-product pages have no shop, guide, tour, gift card, Shore Report or advertising link in their main content, including legal and utility pages, all 10 event detail pages, the 5 area event pages, /planner, /where-to-stay, /wilmington-weather and /cams. VERIFIED
2. The biggest untapped booking surface is experiences: 20 of 23 /things-to-do/ category pages say "Waitlist open, not bookable yet", and their operator links are labeled only "Source" (34 such links), so visitors who want a cruise, kayak or charter get no clear way to book, and those pages carry no ShoreList booking or tracked affiliate link. VERIFIED
3. The Shore Report signup still posts to Formspree on /weekly, the homepage, /guides and /shop, and /weekly tells visitors "Sending a request does not confirm your subscription", which weakens the list funnel RJ wants to grow. VERIFIED
4. Seasonal leftovers cost trust in January: 21 of 22 event pages still show "Christmas events" chips, 49 product pages still carry the "Past the Christmas order-by date?" gift card line, and the river cruise listings still describe December 2026 holiday lights cruises. VERIFIED
5. The fix is one reusable "Keep planning" revenue rail plus page-level booking and buy buttons, added after the homepage quick-launch row, showcase, header CTA and pop-ups already in build, so every page ends with a next paid step and a Shore Report signup.

## Already being built (referenced, not re-proposed)

- Homepage 8-tile quick-launch row under the hero (Things to Do, Events, Buy Tickets, Tours, Shop, Local Guides $14, Gift Cards, Advertise With Us).
- Rotating "Everything ShoreList" showcase with a button per stream.
- Header "Plan your visit / Get Tickets" CTA and grouped drawer.
- Shore Report signup pop-up (Substack) and /shop 15% welcome pop-up.
- Sitewide high-res image fix and RJ's beach photos as heroes.

Current homepage state for reference: at 390x844 the hero shows one button, "Shop the coast", plus the live conditions strip (shots/home_m_fold.png). VERIFIED

## 1. Page inventory

| Page type | URLs | Revenue CTAs present in main content | Missing cross-sells, dead ends, friction | Label |
|---|---|---|---|---|
| Home | / | Shop spread (4 products), gift card card, walking tours, 3 guides at $14, this weekend, Shore Report form (Formspree) | One hero button on mobile; no Events, Tickets, Advertise or Shore Report button above the fold (being fixed by the quick-launch row) | VERIFIED |
| Shop home | /shop | Collections, gift card ($25 to $200, Shopify), $14 guides, gift guide, 10% email signup at the bottom | Hero image is a soft pastel sunset (shots/shop_m_fold.png), covered by the image fix; signup says 10% while the planned pop-up says 15% | VERIFIED |
| Shop collections | /shop/wrightsville-beach, /carolina-beach, /kure-beach, /wilmington, /apparel, /gifts and others (16) | Product grids, category chips | Town collection pages open on a navy text panel with no photo, and chips fill the first mobile screen before any product (shots/coll_m_fold.png) | VERIFIED |
| Products | 128 /shop/products/ pages | "Pairs well with" rail on all 128 | 79 of 128 never mention the gift card; 101 of 128 have no /guides link; 49 still show the Christmas order-by gift card line; mobile buy button reads "Choose color and size" and sits below the description | VERIFIED |
| Books | /shop/books | 13 digital titles, $13.99 history books | First screen is text and tabs, no covers (shots/books_m_fold.png); disclosure lines use "AI" (copy rule) | VERIFIED |
| Tours (bookable) | 6 /tours/ pages, /things-to-do/walking-tours | Booking panel now on the tour page: "$25 per person, $26.75 total with 7% NC sales tax", next date, "Check dates and book" (Dec 29 brief item 1 fixed) | Tour pages still open on a flat navy panel with no photo; no sticky mobile booking bar; long plain date list | VERIFIED |
| Things to do categories | 23 /things-to-do/ pages | Shop product rail on most; walking tours hub books | 20 of 23 are waitlist only; operator links labeled "Source"; ghost tours $30 listed as "Waitlist. Not bookable." | VERIFIED |
| Things to do hub | /things-to-do | Links to walking tours, events | No shop, guides or gift card link in main content | VERIFIED |
| Events calendar | /events, /events/this-weekend, area and month pages | Walking tour dates on /events and /events/this-weekend | Area pages (/events/downtown-wilmington and 4 others) and month pages have no paid next step; dark hero with chips and photo credits fills the mobile first screen on /events/this-weekend | VERIFIED |
| Event detail | 10 in sitemap, more linked | "Organizer page and tickets" button (outbound, untracked), add to calendar | Button sits below the first screen after the detail list; no ShoreList revenue link at all; "Christmas events" chip still shown | VERIFIED |
| Tickets | no /tickets page (/tickets and /events/tickets return 404) | none | A "Buy Tickets" tile needs a real destination: /events or /events/this-weekend filtered to ticketed events | VERIFIED |
| Guides ($14) | /guides | 3-pack $35, bundle $39, Buy for $14 buttons, tours, shop, gift card links | Strong page; free sampler capture is Formspree | VERIFIED |
| Gift cards | /shop#gift-card, Shopify product (200) | On /shop, /guides, /gift-guide, dog guide | /gift-cards returns 404; gift guide shows it as a plain outlined link, not a featured card | VERIFIED |
| Gift guide | /gift-guide, /wilmington-nc-gifts | Gift card, guides, shop | Gift card not visually featured | VERIFIED |
| Advertise and business | /advertise, /business, /business/ai, /why-shorelist, /wilmington-nc-web-design, /wilmington-nc-logo-design | Packages: $49 video placement, $149 five-placement pilot, $299 Local Search Foundation (New Year founding offer through Jan 31, 2027); Shore Picks "Get Featured" monthly placement; /join operator program (15 to 20% commission) | /marketing and /advertising return 404; offers are spread across 4 pages with overlapping prices; "AI" appears in headings and links | VERIFIED |
| Shore Report | /weekly | Email form | Form posts to Formspree; copy says the request does not confirm the subscription; consent checkbox required | VERIFIED |
| Dog guide | /dog-friendly-wilmington | Shop, gift card, $14 guides, a tour link | Tour link points to the Carolina Beach Dive Bar Tour, which "Returns in April" | VERIFIED |
| Free guides and stories | /guides/<topic>, /guide/*, /shore-picks*, beaches and town pages | Mixed: free guide pages link shop products, gift card and $14 guides | /shore-picks/january, /wilmington-beach-bars, /planner, /where-to-stay have no revenue link in main content | VERIFIED |
| Printables | 5 /printables/ cards | "Print this card" only | Dead ends: no link back to the site at all | VERIFIED |
| Utility | /live, /cams, /surf/*, /map, /planner | /live links walking tours | /cams, /surf subpages, /planner have no paid next step | VERIFIED |
| 404 page | guessed URLs | Links to events | No shop, guides or gift card link on the 404 page | VERIFIED |

Broken links: none found. All 332 distinct internal links returned 200 (some via redirect, for example /guide/events to /events). Guessed short URLs /tickets, /gift-cards, /marketing, /advertising, /dog-guide, /blog and /stories return 404. VERIFIED

Copy rule findings (not revenue items, but they touch sales pages): The pirate history book title ends with the banned two-word coast phrase, on its product page, /shop/wilmington and /shop/collections/gifts-under-50. "AI" appears in customer copy on /shop/books and several book product pages, and on /advertise, /business and /business/ai. Several Wrightsville product descriptions name "the Loop" as a landmark without recommending walking it. No em or en dashes and no banned casual address found. VERIFIED

## 2. Benchmark: how top destination and experience sites route and monetize

| Site | What it does | Source | Label |
|---|---|---|---|
| Explore Charleston | Top nav "Plan Your Trip" hub with itineraries (First Timer's Guide, Luxurious Getaway, Family Playcation, Romantic Retreat), "Special Offers" and themed packages (Foodie, Beach, Family Fun), newsletter signup plus a digital visitors guide request, seasonal gift guides by recipient, a Business to Business section | https://www.charlestoncvb.com/ | VERIFIED (homepage HTML fetched Jan 1) |
| NYC Tourism | Homepage sections for Things to Do, Maps and Guides, Eat and Drink, Where to Stay, a newsletter block ("deals on Broadway show tickets"), and a separate "Business in NYC" site for partners | https://www.nyctourism.com/ | VERIFIED |
| Time Out | Nav links to its Shop and Newsletter; a newsletter prompt with a clear "No thanks" dismiss; city guides monetized by shop, markets and partners | https://www.timeout.com/usa | VERIFIED |
| Airbnb Experiences | Experiences homepage groups cards into rails such as "Experiences this weekend", "Airbnb Originals" and "Popular"; gift cards in the account menu | https://www.airbnb.com/experiences | VERIFIED (page data) |
| GetYourGuide | Cards show duration, "From" price, star rating and review count, and tags like "Skip the line" and "Small group"; partner program lets publishers place activity widgets or links and earn commission on bookings made on GetYourGuide | https://www.getyourguide.com/ and https://www.getyourguide.supply/affiliation/partner | VERIFIED (homepage via fetch; partner page via search excerpt) |
| Viator | Affiliate program for travel publishers exists; the site refused automated fetches today, so page patterns were not inspected | https://reverbico.com/blog/viator-affiliate-program/ | UNKNOWN for page layout; program existence from search excerpt |
| Conde Nast Traveler | Magazine layout with newsletters hub; homepage fetch returned script-heavy markup, so layout details were not verified | https://www.cntraveler.com/newsletter | UNKNOWN for layout |
| Local guide plus sponsor hybrid | Like A Local Guide sells a sponsored editorial feature ($125 one time) and paid listings ($75 a year), with the listing linking to the business's own site or booking page | https://likealocalguide.com/advertise/ | VERIFIED as stated in search excerpt |

Patterns applied below: a planning hub that routes to every offer (Charleston), "this weekend" rails (Airbnb), price plus rating plus duration on bookable cards (GetYourGuide), affiliate widgets for inventory the site does not sell itself (GetYourGuide partner program), labeled sponsored placements (Like A Local Guide, and ShoreList's own Shore Picks rule "Featured spots are always labeled"), gift guides by recipient and gift cards (Charleston, Airbnb), and newsletter capture with an easy dismiss (Time Out).

## 3. Ranked backlog

Ranking weighs revenue reach (how many pages and streams), evidence strength and effort. Effort: S = under a day, M = a few days, L = larger or depends on an outside account.

### Build Batch 1 (highest impact, S or M)

**1. "Keep planning" revenue rail at the end of every content page**
- Pages: all event detail and area event pages, /events/by-month and month pages, /planner, /where-to-stay, /wilmington-weather, /cams, /surf/*, /shore-picks/january, /wilmington-beach-bars, /things-to-do, free guide pages, town pages, and the 404 page.
- Change: one shared component, placed after the page's own content and before the footer. Four to six cards with a sharp photo each: "Book a downtown walking tour" (/things-to-do/walking-tours), "This weekend in Wilmington" (/events/this-weekend), "$14 local guides" (/guides), "Shop the coast" (/shop), "Give a ShoreList gift card" (/shop#gift-card). Under the cards, one inline Shore Report signup. Pick the order by page context (event pages lead with tours and this weekend; weather pages lead with guides and shop). Keep it to one row on desktop and a swipe row on mobile, no clutter.
- Lever: every stream; time on site.
- Evidence: 43 non-product pages have no revenue link in main content (inventory above). Charleston's planning hub and Airbnb's rails route visitors onward. VERIFIED finding.
- Effort: M. Label: VERIFIED (gap), HYPOTHESIS (lift).

**2. Make the 20 waitlist experience pages bookable in intent: clear operator booking links plus the tours that are bookable now**
- Pages: /things-to-do/river-cruises, /kayak-tours, /fishing-charters, /surf-lessons, /ghost-tours, /wildlife-tours, /sailboat-rides, /jet-ski-rentals and the other waitlist categories.
- Change: in each operator table, rename the "Source" link to "Visit operator and book" and style it as a button. Above the table add "Book a guided walk today" linking the history and architecture tour. Keep the waitlist form as the secondary action. Refresh stale operator notes (river cruises still describe December 2026 holiday lights cruises). Later, swap these links for tracked affiliate links (Batch 2 item 17).
- Lever: tour and ticket bookings, affiliate commissions later, operator sign-ups via /join.
- Evidence: 20 of 23 category pages say "Waitlist open"; 34 links labeled "Source". GetYourGuide cards make the booking action explicit with price and duration. VERIFIED.
- Effort: S. Label: VERIFIED (gap), HYPOTHESIS (lift).

**3. Event detail pages: ticket button in the first screen, sticky mobile bar, ShoreList next steps**
- Pages: all /events/<slug> pages (for example /events/tig-notaro-2027-01-08).
- Change: move the red "Organizer page and tickets" button up beside the date and venue chips and relabel it "Tickets and event details". On screens under 768 px, show a sticky bottom bar with the date and that button after the hero scrolls away. Add a "Make a night of it" block: downtown walking tours, Shore Picks dinner spots, this weekend. Keep outbound ticket links as they are until an affiliate or ticketing partnership exists.
- Lever: ticket clicks (future affiliate), tours, shop, time on site.
- Evidence: ticket button sits below the detail list on mobile (shots/event_tig_crop.png); no ShoreList revenue link on any of the 10 event detail pages. Prior brief sources recommend sticky booking bars. VERIFIED.
- Effort: M. Label: VERIFIED (gap), HYPOTHESIS (lift).

**4. Point every Shore Report form to the Substack signup and fix the discouraging copy**
- Pages: /weekly, homepage Shore Report block, /guides sampler form, /shop, /guides/masonboro-island-visitor-guide, and the rail in item 1.
- Change: use the on-site Substack subscribe being built for the pop-up as the single form handler everywhere. Replace "Sending a request does not confirm your subscription. Your email goes to ShoreList through Formspree." with "Free every week. Unsubscribe anytime." Show an inline success state. Keep the consent line short.
- Lever: newsletter growth as the funnel to tours, guides and shop.
- Evidence: forms on /weekly, home, /guides and /shop post to formspree.io/f/xeevzzqd; /weekly copy quoted above; shots/weekly_m_fold.png. VERIFIED.
- Effort: S. Label: VERIFIED.

**5. Remove January leftovers that make the site look out of date**
- Pages: 21 of 22 /events* pages ("Christmas events" chip), 49 /shop/products/ pages ("Past the Christmas order-by date? Give the ShoreList Gift Card"), /things-to-do/river-cruises operator notes, /wilmington-christmas-events-2026 links elsewhere.
- Change: drop the Christmas chip from event navigation (keep New Year's Eve only while its dates are current). Change the product line to "Need it today? Send a ShoreList gift card by email." Update operator notes to current schedules from the operators' own pages, with a new checked date.
- Lever: trust on shop and event pages, gift card sales.
- Evidence: counts above. VERIFIED.
- Effort: S. Label: VERIFIED.

**6. Tour pages: real photo hero and sticky mobile booking bar**
- Pages: all 6 /tours/ pages.
- Change: carry forward Dec 29 brief items 3 and 4. Add a sharp, bright photo of each walk (1600px or wider, passes the hero quality gate), and a bottom bar on mobile showing "$25 per person" and "Check dates and book" once the booking panel scrolls away. Do not cover the chat button.
- Lever: tour bookings.
- Evidence: booking panel is now on the page (fixed since Dec 29), but the top is still a flat navy panel (shots/tour_m_fold.png) and no sticky bar exists. VERIFIED.
- Effort: M. Label: VERIFIED (gap), HYPOTHESIS (lift).

**7. Product pages: sticky mobile buy bar and gift card plus guide cross-sell**
- Pages: 128 /shop/products/ pages.
- Change: on mobile, a sticky bottom bar with price and "Add to bag" once the buy button scrolls away. Under "Pairs well with", add a small two-card block: "Send a ShoreList gift card" and "Add a $14 local guide". Keep the $10 net profit floor in mind when choosing which guides or add-ons to feature.
- Lever: shop sales, gift cards, guides.
- Evidence: 79 of 128 products never mention the gift card; 101 of 128 have no /guides link; buy control sits below the description on mobile (shots/product_m_fold.png). VERIFIED.
- Effort: M. Label: VERIFIED (gap), HYPOTHESIS (lift).

**8. One welcome offer across /shop**
- Pages: /shop (bottom signup), planned /shop 15% welcome pop-up.
- Change: the inline shop signup says "get a welcome code for 10% off". Align it with the 15% welcome pop-up being built so visitors see one offer, or state plainly which orders each applies to. Confirm the code and discount with the shop owner before changing any Shopify discount.
- Lever: shop email list, shop sales.
- Evidence: /shop text "Request ShoreList product news by email and get a welcome code for 10% off one eligible order". VERIFIED.
- Effort: S. Label: VERIFIED (mismatch), UNKNOWN (which code the pop-up will issue).

**9. Short URLs for the revenue streams the new tiles and buttons will name**
- Pages: /tickets, /gift-cards, /marketing, /advertising (all 404 today).
- Change: 301 redirects: /tickets to /events/this-weekend (or /events filtered to ticketed events), /gift-cards to /shop#gift-card, /marketing and /advertising to /advertise. Use them in social bios, the Shore Report and QR codes.
- Lever: tickets, gift cards, advertising.
- Evidence: curl status 404 for each. VERIFIED.
- Effort: S. Label: VERIFIED.

**10. Advertise page: one clear package ladder and links from high-traffic pages**
- Pages: /advertise, /business, /why-shorelist, /shore-picks, /events.
- Change: on /advertise, show one ladder of the current offers (video placement, five-placement pilot, Local Search Foundation, Shore Picks featured placement, operator listing) with price, what is included and one "Request" button each. Link "For local businesses" from the rail in item 1 on Shore Picks and events pages. Remove "AI" from headings and link text on these pages.
- Lever: local business advertising and sponsorships.
- Evidence: offers spread across /advertise, /business, /why-shorelist and Shore Picks with overlapping prices ($49, $59, $149, $199, $299, $399); Like A Local Guide sells clearly priced sponsored features. VERIFIED.
- Effort: M. Label: VERIFIED (gap), HYPOTHESIS (lift).

**11. Shop collection pages: photo first, products sooner on mobile**
- Pages: /shop/wrightsville-beach, /shop/carolina-beach, /shop/kure-beach, /shop/wilmington and other collection pages.
- Change: replace the navy text panel with a bright town photo (RJ's beach photos fit), shorten the intro to one line, and collapse the "Shop by" chips into one scrollable row so products appear in the first mobile screen.
- Lever: shop sales.
- Evidence: shots/coll_m_fold.png shows no product in the first 844 px. VERIFIED.
- Effort: S. Label: VERIFIED (gap), HYPOTHESIS (lift).

**12. Gift guide and gift card presentation**
- Pages: /gift-guide, /wilmington-nc-gifts, /shop.
- Change: make the gift card a featured card at the top of /gift-guide with the four amounts as buttons, and group gifts by recipient the way seasonal gift guides do. Add "Gift card" to the product cross-sell (item 7).
- Lever: gift cards, shop sales.
- Evidence: /gift-guide shows "Choose a digital gift card" as a plain outlined link (shots/giftguide_m_fold.png); Charleston publishes gift guides by recipient. VERIFIED.
- Effort: S. Label: VERIFIED.

**13. Printable cards and utility pages: add a way back in**
- Pages: 5 /printables/ cards, /cams, /surf/first-surfboard, /surf/paddleboard-and-kayak, /surf/know-before-you-go, /planner.
- Change: add the site header if missing and a short footer block: matching $14 guide, shop, Shore Report signup. /planner results should end with "Book this walk", "Get the $14 guide" and "Shop for the beach".
- Lever: guides, shop, newsletter.
- Evidence: printable cards have only "Print this card"; /planner main content links only weather, events, Shore Picks, beaches, downtown and map. VERIFIED.
- Effort: S. Label: VERIFIED.

**14. Dog guide: replace the out-of-season tour link**
- Pages: /dog-friendly-wilmington.
- Change: the tour link points to the Carolina Beach Dive Bar Tour, which says "Returns in April". Point it to the history and architecture walking tour, which has dates this weekend, or to /things-to-do/walking-tours.
- Lever: tour bookings.
- Evidence: link list for /dog-friendly-wilmington. VERIFIED.
- Effort: S. Label: VERIFIED.

### Build Batch 2

**15. "This weekend" rail on the homepage and town pages, fed by the events data**
- Pages: /, /wrightsville-beach, /carolina-beach, /kure-beach, /downtown.
- Change: a swipe rail of this weekend's dated events with a ticket or details button, plus the bookable walking tours running that weekend. Only show events verified as still scheduled.
- Lever: tickets, tours, repeat visits.
- Evidence: Airbnb Experiences groups cards under "Experiences this weekend"; prior brief homepage idea. VERIFIED benchmark, HYPOTHESIS (lift).
- Effort: M.

**16. Bundles across streams**
- Pages: /guides, tour confirmation page, /shop.
- Change: offer a guide plus shop pairing and a gift card plus guide pairing where checkout supports it. Price each so every item stays above the $10 net profit floor. Tour plus guide bundles only if the tour checkout can include a digital item.
- Lever: guides, shop, gift cards.
- Evidence: /guides already sells a 3-pack for $35 and a four-guide bundle for $39, so bundles are an established pattern on the site. VERIFIED. UNKNOWN whether tour checkout can add digital items.
- Effort: M.

**17. Affiliate links or widgets for experiences ShoreList does not sell**
- Pages: the 20 waitlist category pages, /things-to-do, event pages for ticketed shows.
- Change: after item 2, replace operator links with tracked affiliate links or an activity widget where the operator is listed on an affiliate marketplace, labeled as partner links.
- Lever: affiliate commissions.
- Evidence: GetYourGuide partner program offers widgets and links with commission on bookings. VERIFIED from search excerpt. Joining an affiliate program is an account change and needs RJ's yes.
- Effort: M, plus account approval.

**18. Sponsored placements inventory for local businesses**
- Pages: /shore-picks, category pages, the Shore Report.
- Change: define a small set of labeled placements (Shore Picks featured card already offered as a monthly feature, category sponsor, Shore Report sponsor slot) and list them on /advertise.
- Lever: advertising and sponsorships.
- Evidence: Shore Picks already offers a monthly featured placement and says paid spots are labeled; Like A Local Guide sells sponsored features. VERIFIED. Selling or outreach to businesses needs RJ's yes.
- Effort: M.

**19. Shore Report signup inside guides and after purchase**
- Pages: free guide pages, order and booking confirmation pages.
- Change: a single-line signup "Get the 5 best things to do this weekend" on free guides, and a signup plus cross-sell on confirmation pages.
- Lever: newsletter growth, repeat sales.
- Evidence: Charleston pairs newsletter signup with a visitors guide request; Time Out uses a dismissible newsletter prompt. VERIFIED benchmark, HYPOTHESIS (lift).
- Effort: S.

**20. Related content rails on free guides and Shore Picks lists**
- Pages: /guides/<topic>, /shore-picks-2026/*, /shore-picks.
- Change: "More from ShoreList" row of three related guides or lists, each with one paid next step.
- Lever: time on site, guides, shop.
- Evidence: free guide pages already link one related guide (Masonboro links On the Water). VERIFIED.
- Effort: S.

**21. Real reviews and social proof on tour pages**
- Pages: /tours/*, /things-to-do/walking-tours.
- Change: show reviews only once real guest reviews are collected and stored. Until then, keep the guide introduction ("Amanda Leese hosts this walk") as the trust element.
- Lever: tour bookings.
- Evidence: GetYourGuide shows rating and review count on cards; ShoreList stores no public ratings today. VERIFIED.
- Effort: M.

**22. Post-booking and post-purchase cross-sell**
- Pages: tour booking success page, shop order confirmation (Shopify).
- Change: one guide suggestion and one other experience on the tour success page; gift card and guide suggestion on shop confirmation where Shopify allows.
- Lever: guides, shop, tours.
- Evidence: prior brief item 9. VERIFIED as a prior finding.
- Effort: M.

**23. Books pages: covers first, copy rule cleanup**
- Pages: /shop/books and book product pages.
- Change: show cover images in the first screen; rewrite disclosure lines so customer copy does not use "AI"; rename the pirate history book whose title ends with the banned coast phrase.
- Lever: book sales.
- Evidence: shots/books_m_fold.png; copy findings above. VERIFIED.
- Effort: S.

**24. Measurement before and after**
- Pages: sitewide.
- Change: track clicks on rail cards, ticket buttons, operator booking buttons, gift card buttons and Shore Report signups as GA4 events, so later ranking uses real data. Microsoft Clarity remains pending from the prior brief.
- Lever: all.
- Evidence: no revenue numbers are available for this audit. UNKNOWN baseline.
- Effort: S.

## Suggested copy (checked against copy rules)

- Rail heading: "Keep planning your Wilmington weekend"
- Operator button: "Visit operator and book"
- Event ticket button: "Tickets and event details"
- Product gift card line: "Need it today? Send a ShoreList gift card by email."
- Shore Report line: "The 5 best things to do in Wilmington this weekend. Free every week."

## Files

- Captures: /workspace/shorelist/research/revenue-2027-01/shots/ (56 images)
- Crawl: /workspace/shorelist/research/revenue-2027-01/pages/, inventory.json, main.json, cta-summary.txt, crawl-status.json
- Benchmark captures: /workspace/shorelist/research/revenue-2027-01/bench/
