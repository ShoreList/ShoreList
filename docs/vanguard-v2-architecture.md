# Project Vanguard V2: implementation contract
Date: 2026-12-09. Status: proposed architecture, not production functionality.
Evidence: VERIFIED = observed source or executed test; ESTIMATE = author judgment; HYPOTHESIS = untested outcome; UNKNOWN = unavailable evidence.

## Product audit

The former author-assigned concept scores have been retired. They did not measure technical delivery, demand or profit. RJ's December 9, 2026 instruction requires a demonstrated AI delivery workflow before advertising that capability. The same twelve products remain in scope; the table defines what evidence would earn a stronger claim. None of these objectives is a release approval.

| Product | Evidence needed before its proposed commercial claim |
|---|---|
| Shore Intelligence | Factual answers have sources and dates, unknowns are explicit, and the next action works. A rules-based selector is labeled as such. |
| Digital Twin | Useful list/map tasks, licensed maintained location data, working fallback, lazy loading and measured cost. |
| Studio | An approved brief becomes a tested deployed website and portable handoff. A fictional showroom alone is partial evidence. |
| ShoreScore | Findings are reproducible from the inspected page; proposed repairs are implemented and retested. Existing work remains with PR #554. |
| ShoreConnect | Permission to share details, real counterparties, successful matching and response tracking. |
| ShoreAds | Confirmed inventory, preview exclusion, verified metric receipt, honest definitions and a delivered campaign report. |
| ShoreBrand | Actual editable exports, quality and contrast checks, authorized inputs, manageable revisions and customer acceptance. |
| ShoreDesk | Real per-customer authorization, isolation, recovery and delivery tests before calling it a secure portal. |
| ShoreMarket | Source dates, geographic units, coverage and suppression limits, and useful reports that customers value. |
| ShoreBook | Partner-authorized inventory and complete booking, payment, cancellation and support paths. |
| Business Journal | Original sourced reporting, rights, correction process, sponsor separation and actual distribution evidence. |
| My ShoreList | Saving, retrieval, export and deletion work, with clear local storage limits and no sensitive public data. |

Current execution evidence and the three-platform verification protocol live in [AI-DELIVERY-PROOF.md](command-center/AI-DELIVERY-PROOF.md). Provider documentation supports capability; it does not prove account configuration or a completed ShoreList run. Independent ChatGPT agents are not Claude or Grok executions.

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
