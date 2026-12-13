# ShoreList marketing: operating guide

Date: December 13, 2026. Scope: the 13 enquiry offers in `advertise.html`, the Business hub and the existing website/logo enquiry routes. Source checked at `6bbfdffb00384d0c33eba17d857c15f920da6093`.

This guide turns an enquiry into a defined, reviewable piece of work. It is not another task board, pricing master or record of fulfilled orders. Keep current decisions and release status in the [Atlantic record](https://app.notion.com/p/4358fab71d6681d9ba1eca6866d056dc), and follow the [ShoreList Rulebook](../command-center/SHORELIST-STANDARDS.md), [engineering instructions](../../AGENTS.md) and [release gates](../../RELEASE_GATES.md). Use the [client scope template](CLIENT-SCOPE-TEMPLATE.md) for each accepted project.

## What is established

- **VERIFIED in source:** the candidate exposes 13 offers plus a help-selection option. `/business` retains the $199 five-placement pilot and its fixed-service enquiry form. Other priced work requires a written quote. A directory review request has no charge.
- **VERIFIED in source:** enquiries use the existing Formspree endpoint and the shared `business.js` handler. No enquiry creates a booking, subscription, invoice or payment.
- **UNKNOWN for a new client:** actual inbox receipt, delivery capacity, account publishing permissions, merchant readiness and customer acceptance until evidenced for that engagement. Source tests and a successful HTTP response cannot prove those facts.
- **HYPOTHESIS:** clearer services and intake may produce useful enquiries. Revenue, conversion lift and campaign results need actual records; no result is assumed here.

Only the pilot has an established public fixed price: **USD 199 for five total approved placements**, initially one qualified business. The older broader review's prices are proposals and are not a rate card. Use the current [public offer source](../../advertise.html) and [pilot source](../../business.html); check the release receipt before calling either candidate live.

## Offer routing and acceptance evidence

The selector values below are exact, case-sensitive source strings. Store the original value in the private project record. A combination of services gets distinct deliverable lines, with no implied bundle or price.

| Exact `service` value | Agree before accepting | Evidence of completion |
| --- | --- | --- |
| `Spotlight founding pilot` | Five total placements; one qualified business; each is one supplied finished vertical video up to 30 seconds, published once on one agreed Instagram or TikTok account. Both channels use two placements. Confirm all pilot readiness conditions. | Five item-level publication records with approved asset, account, date, URL or capture, and dated available metrics. |
| `Instagram Reel placement` | Account, number of Reels, supplied finished video, caption, disclosure, destination route, dates and reporting. Content preparation is separate unless included explicitly. | Approved Reel asset/caption; actual publication link/capture and available results. |
| `TikTok video placement` | Account, count, compatibility, commercial audio/assets, caption, disclosure, available destination route, dates and reporting. | Approved video and rights record; actual post link/capture and available results. |
| `Instagram Story placement` | Frame count, format, asset, disclosure, scheduling, duration and supported link/features. Do not imply permanent availability. | Per-frame publication capture and timestamp, available destination evidence, results captured within the agreed reporting window. |
| `Social campaign planning` | Each placement, account, asset, approval, date and reporting window; clarify whether the quote covers planning, publication or both. | Approved schedule plus each contracted planning document or delivered publication. New periods need a new agreement. |
| `Sponsored website placement` | Eligible ShoreList page and position, start/end dates, inventory, labeled sponsor copy/image, destination link and reporting. | Approved preview, live page/placement capture, working destination, publication/removal dates and actual available metrics. |
| `Directory listing review` | Business facts, location, category and useful public information. Review request is free; listing, ranking and endorsement are not promised. | Dated facts/source review and decision. If listed, published URL and correction contact. Keep editorial judgment independent of paid work. |
| `Content and social graphics` | Piece count, dimensions, source facts/assets, editable/export formats, captions/image descriptions and review rounds. Specify who publishes. | Approved versioned files and delivery receipt; posting evidence only if publication was separately included. |
| `Website or landing page` | Page/section count, content owner, forms, integrations, source access, hosting/domain responsibility, acceptance checks and handover. | Review URL, source files, agreed functional/mobile/accessibility checks and handover receipt. Deployment only to the authorized target. |
| `Website improvement` | Reproduced defect, affected pages, access, proposed remedy, acceptance criteria and rollback. Diagnose before promising a fix or score. | Before/after reproduction, exact patch/version, test record, approved deployment and rollback reference. |
| `Logo and brand project` | Concepts, revisions, intended uses, final formats, asset/font rights and usage-guide extent. Trademark clearance is outside the published scope. | Approved direction and exact final files, license notes and usage handover. |
| `Local search content` | Locations/pages, verified business facts, drafts and handover; identify whether authorized account edits are included. | Source-backed facts sheet, approved text/metadata and delivery receipt; actual edit evidence if separately authorized. No ranking/indexing guarantee. |
| `Business workflow tool` | One defined workflow, users, input/output, data boundaries, compatibility, integrations, acceptance examples and handover/support. | Working artifact/source, agreed example tests, data-flow notes and handover. No unapproved live customer data or paid integration. |

`Help choosing a service` is the default triage choice, not a fourteenth paid offer. Keep it valid and help narrow the brief. The website and logo pages retain the legacy routing values `Website project enquiry` and `Logo project enquiry`; map them to the corresponding work above while preserving the received value.

## One engagement, one operating record

Create a private client record only after a real enquiry is observed. Do not place names, emails, customer assets, rights documents, payment details or completed scope forms in this repository. `/docs/*` is blocked by the site's hosting configuration, but that is not a reason to put client information in Git. This repository holds blank procedures and templates only.

| Stage | Action and exit condition | Record |
| --- | --- | --- |
| Received | Confirm a real provider/inbox receipt, source and selected service; check for duplicate or test requests. | Receipt time/reference, exact service/source, assigned operator. |
| Qualifying | Clarify the outcome, fit, required assets and timing. Check compatibility and available delivery capacity. | Short brief; unanswered questions; accept, hold or decline decision. |
| Scoped | Name deliverables, exclusions, revisions, ownership/licenses, approval points, dates, quote and cancellation/rescheduling terms. | Versioned written scope with open fields resolved. |
| Accepted | Obtain the client's explicit acceptance of that exact version. Verify operational and payment prerequisites before invoicing. | Acceptance reference; readiness checklist; confirmed merchant/invoice authority. |
| In progress | Build or prepare only the agreed work. Review the exact asset/version before a public release. | Asset register, preview, tests and independent review when required. |
| Ready to publish or hand over | Confirm client approval, final destination/account, rights/disclosure, schedule and release ownership. | Final approval reference; asset digest/version; release or delivery instruction. |
| Delivered | Verify the actual output: working files/tool, approved site change or published placement. | Delivery log; live URL or file receipt; exceptions and correction record. |
| Reported and closed | Report the agreed observations, unresolved items and any remaining deliverables; reconcile completion/payment status. | Dated report, final handover and closure record. |

Use `On hold` at any stage when a concrete prerequisite is missing. Record who owns it and the next action. Do not represent a draft schedule as published, a quote as accepted, an invoice as paid or a form request as a customer order.

## Qualify capacity, access and rights

For each job, name the responsible operator, estimated work/review hours, existing commitments, target dates and fallback. The pilot retains its one-business acceptance limit. More enquiry choices do not create unlimited capacity.

For social work, verify the exact ShoreList account and format using the authorized account interface. Current public scopes name Instagram `@shorelist` and TikTok `@shorelist`. Account connection metadata alone does not prove publishing or commercial-disclosure capability. Check the requested link feature, asset compatibility, platform restrictions and availability of the required reporting. Do not substitute Facebook, X, YouTube or another brand's account.

Record who owns every image, video, logo, font and music track, what commercial uses are permitted, any necessary person/location permission and which file version the client approved. Supplied content is not automatically licensed. The pilot requires finished videos, captions and required in-video disclosures; filming, footage editing, caption burning, reformatting and ad spend are excluded.

For website or tool work, identify the actual repository/site, owner, deployment route, data handled and required access before committing. Use existing authorized access; never ask for passwords in the public form. New accounts, permissions, paid tools and recurring costs are not assumed. Use recorded standing owner authorization where it applies; follow the canonical decision record for external communication, invoices, publication, spending or account changes.

## Quote the work before promising it

For every non-pilot quote, prepare a private cost estimate and a clear client total. Use the agreed scope rather than the historical proposal prices. Label estimates and actual costs separately.

**Estimated contribution before overhead** = service revenue excluding collected tax − payment fees − incremental vendor/tool/fulfillment costs − estimated delivery and administration labor − a justified revision/support reserve.

Use estimated hours × an explicitly stated internal labor rate. Record any sales/administration time and allocation of existing tools separately; already-paid tools may have no incremental cash charge but do not make work or staff time free. Where revenue is positive, contribution margin = estimated contribution ÷ service revenue. Do not silently omit costs to make a quote look profitable.

For the pilot, **199 ÷ 5 = USD 39.80 gross service revenue per placement**. This is neither profit nor a verified payout, and is not an automatic contractual refund amount. Payment fees, labor, applicable costs and agreed remedy terms still matter. If estimated contribution is insufficient, revise the proposed scope or decline before acceptance; do not silently reduce the five promised placements.

No new recurring cost is authorized by this guide. List any hosting, domain, third-party license or client account charge, who would pay it, and the existing approval before including it. Do not start a subscription to fulfill a quote without that authority.

## Invoicing and payment readiness

Before any invoice, establish the accepted scope/version, customer identity, exact amount/currency, applicable tax treatment, payment schedule, merchant identity, working authorized invoice route, fees and operational ability to deliver. Resolve cancellation, rescheduling and undelivered-work terms in writing. Do not invent fixed legal terms or imply an unverified refund mechanism works.

The page and form do not collect card details or charge customers. A provider response, acceptance email, invoice link or browser checkout view is not proof of payment. Record payment only from authorized merchant evidence. Do not perform a live money movement as a QA test. Existing approved internal/sandbox checks remain subject to the actual account's capabilities and the canonical owner decision.

## Intake and source-routing contract

**VERIFIED from [`business.js`](../../business.js) and the four native forms.** Existing endpoint: `https://formspree.io/f/xeevzzqd`. Native forms use POST. Enhanced requests use JSON POST with `Accept: application/json`, `Content-Type: application/json` and `redirect: error`. A 15-second submission timeout is not an operator response-time promise.

| Field or behavior | Contract |
| --- | --- |
| `name`, `email` | Required; limits 100 and 254 characters. Email validation is retained. Do not put these values in URLs or analytics. |
| `business`, `message` | Optional; limits 150 and 2,000 characters. Public links and brief details only. |
| `service` | `/advertise` uses an exact selector value above, including the help choice. `/business` is fixed to `Spotlight founding pilot`. Website/logo forms keep their fixed legacy values. |
| `list` | Exactly `Business inquiry`. It is routing metadata, not newsletter consent. |
| `source` | Native hidden value is the originating canonical route: `/advertise`, `/business`, `/wilmington-nc-web-design` or `/wilmington-nc-logo-design`. Enhanced JSON uses the actual `location.pathname`; preserve the original value if an alternate path such as `.html` was used. |
| `_subject` | Enhanced: `ShoreList business inquiry: ` plus exact selected service. Native Advertise: `ShoreList advertising and business enquiry`; native fixed forms name their fixed service. Do not route exclusively by subject. |
| `_gotcha` | Native honeypot; must remain empty. The enhanced handler rejects a filled honeypot before a request. It does not add that field to JSON. |
| `phone`, `budget` | Enhanced JSON includes these as empty strings when controls are absent. They are not required fields on these pages. |
| Submission state | Pending/success guards prevent repeat submissions on the current page instance. This is not permanent or server-side deduplication. A timeout can mean uncertain delivery; check for receipt before retrying. |

Canonical-origin analytics may emit `business_offer_select` with the fixed selector value, and `business_enquiry_request_accepted` with `form: business_inquiry`, `service` and `page` after HTTP acceptance. The latter means form-service acceptance only. Native fallback does not promise that JavaScript event. Neither event proves inbox delivery, qualified demand, an order, payment, GA4 receipt or campaign results. Names, email, business names and message text must stay out of analytics.

## Review, delivery and truthful reporting

Keep each asset/version with its approval reference. Apply the existing independent quality/release gates to the exact material being shipped. For websites, preserve other agents' work, record source revision and rollback, and verify the deployed customer path. For social, inspect the exact rendered post and required disclosure before scheduling, then verify actual publication. Scheduling success is not publication evidence.

The delivery log should identify the contracted item, asset/version, destination, approval, planned date/time/timezone, actual date, URL or capture, verification time and exception. Log corrections/removals as new entries; retain the original evidence. Do not replace a promised placement with another channel, date or format without the client's agreement.

Report each measure with source, platform, content ID, observation time, reporting window and organic/paid scope. Keep **views, impressions, reach, clicks, enquiries and sales separate**. Missing metrics are `unavailable`, not zero. A combined exposure total is not deduplicated people. Sales require actual order/attribution evidence; a click does not establish a purchase. Client project files and verified function tests are delivery evidence, not sales-performance claims.

Follow up on agreed revisions and reporting dates through the authorized communication route. Ask whether completed work meets the written acceptance criteria; do not filter review requests for only happy clients or invent testimonials. Later work and repeat campaigns require a new written scope/quote, explicit client approval and a separate invoice. No automatic renewal follows from an enquiry or this operating guide.

## Record locations and evidence labels

Maintain one private engagement folder/record containing the brief, scope revisions, rights/asset register, approvals, readiness checks, invoice/payment references, delivery log and dated report. Keep links in the existing authorized command center; do not create a parallel client master or store secrets in task comments.

Use the existing evidence labels consistently: **VERIFIED** for actual observed source/receipts/checks; **ESTIMATE** for costs, hours and reasoned review judgments; **HYPOTHESIS** for expected commercial benefit; **UNKNOWN** for unchecked access, delivery, metrics or outcomes. A blank field stays unresolved until supported.
