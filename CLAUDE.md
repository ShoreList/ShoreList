# CLAUDE.md: ShoreList rules for Claude Code

Read `AGENTS.md` first. It and `docs/command-center/SHORELIST-STANDARDS.md` stay binding; this file adds rules and never weakens a stricter one already there. Where two rules differ, the stricter one wins.

## Owner's hard rules (RJ Brideau, December 2, 2026, in his words)

- "Make sure we don't ruin the site, only improve it and every audit and fix passes rigorous testing visually and internally."
- "No AI slop."
- "Must be luxury brand worthy."
- "Like their board of directors would approve it."

What that means in practice:
- Nothing ships unless it is better than what is live. Before merging, compare against production: screenshots at the breakpoints below, CI `check` and `speed` green, an accessibility check, and no regression in any page Lighthouse category. If anything regresses, do not ship it.
- Keep a known-good rollback point for every batch (the previous `main` SHA, recorded in the PR) and verify production after each merge.
- No generated-looking imagery, generic AI copy, stock gradients, filler sections or invented details. Real local photography (owner-supplied or properly licensed and credited), specific human copy, restrained design.
- Visual gate test: would a luxury brand's board of directors approve this? An independent reviewer scores the exact commit; 90/100 or more with no hard failure, or it does not ship.

## Project Overdrive (master mandate, December 2, 2026), binding parts

**Money.** Additional one-time spend strictly under USD 10 (target USD 0) and USD 0 recurring. No paid trials, subscriptions, paid API or AI inference, hosting upgrades or new paid dependencies. Keep a cost ledger in the PR or evidence report. If affordability cannot be verified, use a free alternative or leave the feature off. One owner exception (Dec 13, 2026, his words: "Add paid AI"): the coastal pal may call Claude Haiku through `netlify/functions/pal-ai.js`, only with its per-visitor limits, day cap, hard monthly cap (`PAL_AI_MONTHLY_CAP`) and kill switch (`PAL_AI_OFF=1`). Second owner exception (Dec 15, 2026, his words: "Use paid AI"): the app concierge (`POST /api/app/v1/ask`) may call Claude Haiku through `netlify/functions/_app/ai.js`, only with its per-device day limit, day cap (`APP_AI_DAILY_CAP`), hard monthly cap (`APP_AI_MONTHLY_CAP`) and kill switch (`APP_AI_OFF=1`), falling back to the free rules answer. No other paid AI.

**Architecture.** Keep the current static stack unless measured evidence justifies change. Useful HTML before JavaScript; browser-native features first; any library must show measured value (record version, license, compressed size, browser support). Feature-flag risky work.

**Design constitution.** Quiet-wealth Carolina coastal luxury. Palette: Harbor Navy #0E1F33, Sailcloth #F4F1EA, Dune Sand #D9C7A3, Weathered Teak #8A5A3B, Sea Glass #9FC3B8, small Signal Red #B5362F accents. Refined classic serif with clean interface type. No neon, no heavy glassmorphism, no badges, shields, crests or invented club branding, no invented landmarks or inaccurate piers. Use design tokens and reusable components, never spectacle over usability.

**Honesty.** The concierge and any chat helper are rules-based on ShoreList's own listings and must say so; never present them as AI, except the coastal pal while its Claude model answers, which must say it is AI by Claude (Anthropic) and that questions go to Anthropic, and the app concierge while Claude answers (mode `ai`), whose label says the same. Their facts still come only from ShoreList's files, and the app concierge may name only places in ShoreList's listings. Live conditions show source, time and an estimate label, and are never presented as official lifeguard flags. Never invent products, stock, reviews, prices, availability or imagery.

**Commerce.** Preserve Shopify, Fourthwall and verified supplier integrations, variant IDs and checkout handoff. Verify checkout without placing an order.

**Performance budgets.** First-party initial JS under 150 KB compressed, initial CSS under 50 KB compressed, initial mobile transfer under 750 KB. Targets: LCP 1.8 s or less, INP 100 ms or less, CLS 0.05 or less, Lighthouse 100 where feasible. Report lab and field data separately; never manipulate the audit environment.

**Testing.** Check 320, 360, 375, 390, 402, 430, 768, 1024, 1440 and 1920 px; touch, keyboard, reduced motion, slow network, blocked external assets and back/forward. No horizontal overflow, no control under 44 px on touch, WCAG 2.2 AA oriented.

**Release gates.** Five independent gates, each 90/100 or more: visual craft and luxury brand fidelity; mobile UX; engineering and performance; functionality, security and reliability; SEO, accessibility and commercial effectiveness. A serious accessibility, security, checkout, fulfillment or navigation defect fails the release.

**Evidence.** Every release reports before and after commit SHAs, screenshots, test and Lighthouse results, dependencies and licenses, cost ledger, PR links, production smoke test and rollback steps. Label claims VERIFIED, ESTIMATE, HYPOTHESIS or UNKNOWN. Never call something live until production is checked.

**Security.** Never expose tokens, supplier or deployment credentials in bundles, logs, commits or screenshots. Safe public GET prefetch only; never prefetch checkout, cart, auth, admin or state-changing routes.

**Batches.** A baseline, defects, tokens, mobile shell, assets. B transitions, motion, predictive navigation. C concierge, search, trip builder, saved items. D map explorer, live dashboard, webcams. E shop, Journal, optional rendering lab. F full QA, SEO, security, cost review, production verification.
