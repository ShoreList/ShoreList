# Project Vanguard V2 — implementation contract
Date: 2026-12-09. Status: proposed architecture, not production functionality.
Evidence: VERIFIED = observed source or executed test; ESTIMATE = author judgment; HYPOTHESIS = untested outcome; UNKNOWN = unavailable evidence.

## Product audit
ESTIMATE: five equal 20-point dimensions (utility, differentiation, revenue, feasibility, ecosystem). The author's V1/V2 totals are concept judgments, not independent engineering or release scores.
| Product | V1 | V2 | Acceptance objective |
|---|---:|---:|---|
| Shore Intelligence |83|93| Every factual answer has source/date or explicitly says unknown; useful next action |
| Digital Twin |76|90| List alternative, reliable location data, source licenses, lazy map |
| Studio |87|95| Honest fictional examples, responsive previews, portable project brief |
| ShoreScore |89|96| Evidence-based findings, no invented scores, practical remediation |
| ShoreConnect |80|92| Consent-based introductions, abuse controls, no public personal contacts |
| ShoreAds |86|95| Inventory conflicts prevented, distinct preview events, measured campaign reports |
| ShoreBrand |77|91| Editable assets, contrast checks, documented fonts and export rights |
| ShoreDesk |85|94| Private per-client authorization, approvals, versioned deliverables |
| ShoreMarket |79|92| Source dates, geographic units, suppression and population limits |
| ShoreBook |82|93| Partner-authorized inventory, terms, payment and cancellation tests |
| Business Journal |84|93| Editorial/sponsor separation, corrections, original reporting |
| My ShoreList |81|93| Export/delete preferences, no sensitive data in public storage |

## Shared architecture
One immutable ShoreList business ID across verified public profiles, offers, events and content. Map external IDs separately and record source URL, observed date, license and field-level evidence. Never label imported records owner-verified. Private client projects, leads, payments and contact details belong in authorized server-side storage, not the public repository or JSON exports. Owner claims require identity/authority verification and moderation. Organic search results never sell editorial rank; sponsored inventory is labeled and separated.

## New connective capabilities
1. Business Passport: profile, source provenance and owner claim state; no authentication or claim capability until secure backend exists.
2. Growth Brief: goal-based deterministic service shortlist, posted scope, separate monthly and one-time price estimates; export locally, no lead submission. Never infer a diagnosis from a self-assessment.
3. Opportunity Exchange: consent-based requests for quotes and introductions; no scraped email outreach.
4. Evidence Ledger: report source, freshness, definition, numerator and denominator. Never equate a click with a lead or sale. Keep previews and real campaign activity separate.
5. Delivery Passport: acceptance checklist, rights, file versions, owner approvals and handover instructions; start as a document, move to authenticated portal only after security review.
6. City Pack: geography-specific data adapter and reusable service catalog, not automatic national expansion. Wilmington first.

## Implementation order
P0: lead receipt and invoicing verification (owner-authorized test), Studio #556, reporting #555, business brief prototype. Existing ShoreScore and /business changes owned by #554; no duplicate audit tool or editing its files.
P1: validate existing public directory fields and licenses, schema and deduplication, business passport/claim design, search and list discovery.
P2: consent-based RFQ, ad inventory and owner reports, original local editorial.
P3: private project workspace and commerce expansion only after security, operational and cost checks.
P4: optional browser analytics/map rendering based on measured value. No large libraries on initial homepage.
Each phase needs a user task, outcome metric, data definition, cost ledger, test evidence, rollback and independent reviewer.

## Research reviewed 2026-12-09
- https://docs.overturemaps.org/guides/places/ and https://docs.overturemaps.org/attribution/ : external stable IDs, confidence is existence signal, duplicate/incomplete data, source-specific attribution. Download/import not performed.
- https://developers.google.com/search/docs/appearance/structured-data/local-business : accurate public profiles, no rich result guarantee.
- https://duckdb.org/docs/clients/wasm/overview : browser engine, memory and threading constraints; defer until needed.
- https://www.census.gov/data/developers/data-sets/cbp-zbp/cbp-api.html : annual employer statistics, geographic units, API key requirement; no data retrieved.
- https://developer.chrome.com/docs/lighthouse/overview : automated lab checks, not a replacement for manual accessibility or field metrics.
- https://developer.mozilla.org/en-US/docs/Web/API/Web_Authentication_API : passkeys in secure contexts; backend authorization still necessary.
- https://stripe.com/connect/marketplaces : marketplace onboarding/payment infrastructure; pricing, existing account readiness and terms must be verified before expansion.

## Release contract
Follow AGENTS.md, CLAUDE.md, RELEASE_GATES.md and ShoreList Standards. No spend, subscriptions, account changes, outreach, new production deployment or protected-file edits without the applicable authorization/gates. V1 then V2. No claims of national superiority without evidence. Five independently reviewed gates >=90/100. No fabricated local imagery or testimonials. No live payment or lead submission in prototype. No new dependencies. UNKNOWN full production behavior until tested.
