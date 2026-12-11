# ShoreList customer operations: acceptance checklist and draft templates

**INTERNAL DRAFT — NOT SENT, PUBLISHED, OR AGREED WITH A CUSTOMER**

Prepared December 9, 2026, Eastern Time. No client project, payment, acceptance, or service delivery is represented by these templates. Replace bracketed fields and resolve the open decisions before use.

## Catalog baseline and operating owner

Source: current `main` version of `business.html`, retrieved for this draft; blob `023a27761404b02b7848fa88da002f8ee96e5714`: https://github.com/ShoreList/ShoreList/blob/5eec9ece98462e215b2ee1d3399526638b7bf741/business.html.

| Service | Current-main price | Published scope reference |
|---|---:|---|
| Starter Website | $1,450 once | Up to five pages, contact or booking form, local search basics, Google Business Profile setup or cleanup, two revision rounds, live site and handover |
| Logo Refresh | $450 once | Existing wordmark or simple mark, two directions, two revision rounds, specified vector/raster exports, favicon and social image |
| Site Care | $129/month | Hosting setup, monthly speed and broken-link checks, security settings, restorable version history, up to one hour of edits, monthly note |

These are catalog references, not a new quote. PR #554 proposes different introductory prices but is a separate unmerged proposal at the time of this draft. Check the live catalog at issuance and keep the quote, planner, invoice and customer email consistent.

**Proposed response and delivery owner:** RJ Brideau, ShoreList LLC. The published contact is `rj@shorelist.net`. A published address does not demonstrate a monitored inbox. Confirm that the assigned owner can receive and reply before activating the workflow. AI may prepare material and execute authorized steps; the project record must identify the actual responsible person and actual tools used.

## 1. Operations acceptance checklist

Use `NOT TESTED`, `PASS`, `FAIL`, or `BLOCKED` for each gate. Attach evidence and a date. A completed template is not evidence that a gate passed.

| Gate | Acceptance condition | Required record |
|---|---|---|
| Inquiry receipt | A controlled submission from each offered inquiry route arrives in the intended inbox with the correct fields; reply-to works; the assigned owner can retrieve it. Error recovery is tested. | Submission route, non-sensitive test identifier, receipt time, actual owner and recovery result |
| Initial response | Owner has reviewed the request, identified the service and missing inputs, and can honor the response date stated in the reply. | Prepared/sent status, owner, response date and missing information |
| Written scope | Parties agree the specific deliverables, exclusions, input responsibilities, revision allowance, price, third-party costs, schedule and acceptance process. | Versioned scope and explicit client acceptance |
| Invoice | Invoice matches the accepted scope and agreed payment schedule; the actual delivery channel and payment status are verified. | Invoice identifier, issue date and status; never infer payment from invoice creation |
| Ready to begin | Required payment condition, assets, permissions and account invitations are complete. Account ownership belongs to the client where promised. | Input register, access register and confirmed start date |
| Build and review | Work matches the agreed scope; internal checks pass; the client receives a functioning review link and the included revision rounds. | Version/commit, test results, feedback and revision record |
| Release approval | Required project release gates pass and the client explicitly approves the release version and destination. | Approved version, date, scope exceptions and approver |
| Launch verification | The published version matches approval; customer actions work; rollback is available. A website inquiry test reaches its intended recipient. | Live URL, deployed version, check results, receipt and rollback reference |
| Handover | Client can access the agreed files and accounts; export formats work; third-party licenses and dependencies are listed; a usable guide is delivered. | Delivery manifest, access acknowledgment and acceptance |
| Ongoing care | A real monthly cycle can be scheduled and owned; requests, time allowance, checks and report are recorded. Cancellation instructions are usable. | Service period, request log, time record, change report and renewal/cancellation status |

**Current open evidence:** the reviewed PR #554 states that Formspree delivery is untested end to end. This checklist does not change that status. Invoice delivery, payment handling, complete client fulfillment and the first maintenance cycle also need actual evidence before being described as demonstrated operations.

## 2. Initial inquiry response template

**Subject:** Your ShoreList project: [business name or project reference]

Hi [first name],

Thank you for getting in touch about [requested outcome]. Based on your enquiry, [service] looks like a useful starting point.

To prepare a clear written scope, please send:

- Your current website or business profile, if you have one.
- The main action you want customers to take.
- The logo, copy, photographs or other files you already own or have permission to use.
- Any essential date, existing system or requirement we should account for.

The published starting scope is [brief description] at [verified catalog price]. I will confirm the exact deliverables, schedule and any additional costs in writing before work begins.

[Named owner] will review the details and return [a written scope / specific follow-up questions] by [date that owner has confirmed is achievable].

Best,
[Actual sender]
ShoreList LLC
[Verified reply address]

**Internal use:** Send only after the inquiry is actually received and the response is authorized. Do not promise a fixed reply deadline without an available owner. Remove questions already answered in the enquiry; never request passwords or payment-card details by email.

## 3. Shared written-scope cover

Use this cover with exactly one service scope below, or a clearly priced combination.

**Project:** [reference and descriptive title]  
**Client / authorized approver:** [legal or trading name; contact]  
**ShoreList contact:** [actual owner and verified reply address]  
**Scope version / issue date:** [version and date]  
**Objective:** [one concrete customer or business task]  
**Price:** [service fee; one-time and recurring amounts separated]  
**Third-party costs:** [itemized known costs, who pays, and any unresolved amounts]  
**Payment schedule:** [agreed timing and amounts; do not invent a deposit policy]  
**Schedule:** [input deadline, start, review windows, intended delivery]  
**Acceptance:** [named approver; how approval and requested changes are recorded]  
**Scope changes:** Additional work is described and priced in writing before it begins.

**Account control and files:** Client-owned domain, hosting and relevant service accounts remain in the client’s name. Access is provided by account invitation where supported. On completion of the agreed payment conditions, ShoreList supplies the custom deliverables listed in the scope. Third-party components retain their applicable licenses; the handover identifies them.

**Sequence:** accepted scope → invoice under the agreed schedule → confirmed payment/input condition → work → review and revisions → release approval → launch verification → handover. An invoice, a preview, and a live release are separate states.

**Client acceptance wording:** “I approve scope [version], its listed deliverables, exclusions, price, payment schedule and project schedule. I am authorized to approve this work for [business].” Record the actual acceptance; a prefilled field is not consent.

## 4. Starter Website written scope

### Customer-facing draft

**Service and fee:** Starter Website, $1,450 one time, subject to the verified catalog and this agreed scope.

**Included deliverables**

- Up to five agreed pages: [name each page].
- Responsive layouts for the agreed content and a customer action: [contact enquiry / booking enquiry request / another specifically approved form].
- Page copy prepared from your approved business facts and reviewed with you.
- Local search basics, including accurate page titles and descriptions and agreed business information.
- Google Business Profile setup or cleanup within the access and verification available: [exact tasks]. Owner verification and platform approval remain separate requirements.
- A review link and two consolidated rounds of changes to the agreed scope.
- Publication on [client domain] in the client’s hosting account, the agreed source files, and a one-page handover guide.

**You provide:** accurate name, services, service area, contact details and hours; authorized photos/logo; a designated approver; and necessary account invitations. Confirm the destination that will receive website inquiries.

**Scope boundaries:** A booking enquiry form requests a booking; it does not confirm inventory or take payment unless a specific supported integration is agreed. Custom booking engines, checkout, accounts, databases, new photography, unlimited revisions and guaranteed search rankings are outside this scope. Domain, hosting or other paid service charges are identified separately.

**Schedule:** The catalog planning allowance is three to four weeks once photos and details are complete. The actual start, review windows and delivery date are [agreed dates]. Changes or missing inputs are discussed before the schedule changes.

**Acceptance:** The named pages, content and form match the approved brief; key customer paths work on the agreed mobile/desktop checks and keyboard review; inquiry receipt is demonstrated; required internal release checks pass; the client approves the release version. Any unresolved item is recorded before acceptance.

### Internal activation checks

Identify the actual form provider and delivery owner. Prove receipt and error handling. Verify domain/hosting permissions and a restore path. Describe Google Business Profile tasks only after confirming permitted access. Do not substitute “Google setup complete” for an uncompleted owner-verification step. Record the real performance tests without promising an unapproved numerical guarantee.

## 5. Logo Refresh written scope

### Customer-facing draft

**Service and fee:** Logo Refresh, $450 one time, subject to the verified catalog and this agreed scope.

**Included deliverables**

- A refinement of your existing wordmark or simple mark: [identify supplied mark and objective].
- Two design directions, followed by selection of one direction.
- Two consolidated rounds of changes to that selected direction.
- SVG, PDF and transparent PNG exports in full color, one color and reversed versions.
- A favicon and social profile image at the agreed dimensions.

**You provide:** the best available original logo files, exact business wording, permission to use the supplied mark, intended uses, and a designated approver. Identify any colors or elements that must remain.

**Scope boundaries:** A new brand strategy, detailed illustration, additional concepts or revision rounds, printing, merchandise production and trademark clearance are outside this refresh. Fonts or other licensed components are identified in the handover. No unrestricted third-party rights are implied.

**Schedule:** The catalog planning allowance is about two weeks. The agreed milestones are [direction review, revision reviews, delivery dates], dependent on complete inputs and approvals.

**Acceptance:** The final artwork matches the approved direction and wording; the listed files open and render correctly; transparent backgrounds and color variants work; the mark remains usable at the agreed small sizes; source and export files are delivered with relevant usage notes.

### Internal activation checks

Demonstrate an actual editable vector/export workflow before selling it as proven. Do not call an image-only output a vector master. Confirm font licensing and test the exports in a second viewer. Say “rebuilt as editable vector artwork”; do not claim hand drawing unless that is what happened.

## 6. Site Care written scope

### Customer-facing draft

**Service and fee:** Site Care, $129 per month, subject to the verified catalog and this agreed scope. This is an optional separate service; accepting a website or logo project does not enroll you.

**Covered website / service period:** [domain, repository/hosting scope, first period and billing date].

**Included work**

- Hosting setup in your own account, as applicable to the agreed website.
- Monthly speed and broken-link checks and review of the agreed security settings.
- Restorable version history for the covered site files.
- Up to one hour of agreed edits each service month, with a review link before publication.
- A short monthly note recording checks, changes and any outstanding issue.

**Requests and approval:** Send requests to [verified channel]. [Named owner] confirms the scope and schedule. Changes beyond the monthly allowance are quoted before work begins. No additional paid work is assumed from an email request.

**Timing:** The current catalog says most edits are completed within two business days. Confirm a workable request-response and delivery schedule in this agreement: [defined schedule]. Do not interpret this as continuous emergency coverage.

**Scope boundaries:** New features, redesigns, custom application support, continuous monitoring, incident response and third-party service charges are not included unless specifically listed. Define whether the backup covers only site code or also any data; do not imply it covers external databases or services.

**Cancellation:** The current catalog is month to month and asks clients to email before the next month starts. Confirm the exact renewal date and cancellation destination in this agreement: [date and verified address]. Document receipt and the final service period.

**Monthly acceptance record:** [checks performed and dates], [changes and approved versions], [edit time used], [open issues], [client-facing report delivered]. Record any unavailable measurement as unavailable rather than zero.

### Internal activation checks

Resolve how edit time is counted, whether unused time rolls over, what hosting setup includes, what is backed up, who handles urgent faults, and the actual response owner. Verify one restore and complete a full monthly service cycle. Do not advertise unattended or round-the-clock maintenance based only on access to AI subscriptions.

## 7. Open decisions before these drafts can be used

1. Verify the inquiry inbox, reply path, response owner and backup coverage.
2. Confirm the real invoice sender, accepted payment methods, payment schedule and how payment status is checked.
3. Reconcile any current promotion with main catalog prices; do not borrow unmerged PR prices.
4. Approve exact scope boundaries for booking enquiries and Google Business Profile work.
5. Confirm review-round definitions, client approval method, supported account access and file handover.
6. Confirm care allowance accounting, backup coverage, cancellation timing and response capacity.
7. Demonstrate complete delivery and required release gates for each service before describing it as proven.

**Draft status:** These materials make the operating path explicit. They do not establish that the unresolved steps are functioning, authorize messages or invoices, or create customer commitments.
