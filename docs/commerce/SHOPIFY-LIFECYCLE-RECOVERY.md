# ShoreList Commerce: Welcome, Cart Recovery, and Customer Retention

Updated: 2026-12-13 (America/New_York)

Evidence key: **VERIFIED** means inspected in a connected tool or official source, **UNKNOWN** means not tested or not accessible, **PROPOSED** means a decision to validate before activation. This document is not evidence that automations are enabled or that emails have been sent.

## 1. Store and existing infrastructure

- **VERIFIED** Shopify Basic store: connected Shopify Admin `shop.name = ShoreList`; primary Shopify checkout domain is `https://shorelist.myshopify.com`.
- **VERIFIED** Shopify Admin `appInstallations` includes **Messaging** (`shopify-messaging`); Shopify Forms is **not** in the returned installed-app list.
- **VERIFIED** `shop.html` on `main` has a shop email signup form posting to Formspree. Form receipt does **not** prove the address became a subscribed Shopify customer. PR #642 changes that form to require explicit consent and to label the action a signup *request*. Preserve that correction.
- **VERIFIED** `shop-cart.js` maintains the ShoreList shopping bag in browser `localStorage` and creates a Shopify cart permalink on checkout. Shopify cannot automatically see a bag that exists solely in browser storage on ShoreList's Netlify website.
- **UNKNOWN** Whether any live Shopify Messaging automation exists or is enabled; Admin GraphQL has no documented/available workflow status operation in this connection. Confirm through the app interface.
- **UNKNOWN** Whether the actual primary-domain checkout receives all abandoned-checkout events from the custom cart permalink. Verify with a controlled test.
- **VERIFIED** Shopify documentation: as of December 2026, paid-plan stores get 10,000 free Shopify Messaging marketing emails per month; additional emails are billed, while *abandoned checkout* emails are free. SMS messages incur per-message fees. See sources below.

## 2. Prioritize revenue without extra recurring spend

| Priority | Customer moment | Trigger source | Channel | Commercial purpose | Release prerequisite |
| --- | --- | --- | --- | --- | --- |
| P0 | Newsletter discount request | ShoreList's form | Email | Acquire new first-time customers | A verified path from form to consented Shopify subscriber |
| P0 | Buyer leaves after beginning Shopify checkout | Shopify checkout | Email | Recover an existing checkout with exact saved items | Shopify Messaging automation configured, tested and verified |
| P1 | Customer browses products but does not add | Shopify Online Store behavior | Email | Encourage qualified product exploration | Confirm the custom ShoreList page sends an eligible event; do not assume |
| P1 | Buyer adds to ShoreList's local bag but leaves | Only browser localStorage | On-site, no outbound messaging | Make it simple to resume buying on return | Accessible, dismissible local-only reminder; never imply an email was sent |
| P1 | First successful order | Real Shopify order | Transactional email | Reduce post-purchase anxiety and answer fulfillment questions | Verify live Shopify order notifications and claims |
| P2 | New products, gift ideas, and seasonal curation | Confirmed published catalog | Email | Earn repeat orders | Opted-in audience, source-verified inventory and sending limit |
| P2 | Same customer wants text offers | Separate explicit SMS opt-in | SMS | Qualified reminders and launches | Toll-free registration, consent audit, quiet hours and spend approval |

Never start an SMS campaign or any paid marketing send under this document alone.

## 3. Mandatory setup and verification

1. Open the **installed Messaging app** from ShoreList's Shopify Admin, then **Automations**. Look for existing enabled automations before creating anything; avoid duplicate welcomes or duplicate abandoned checkout emails.
2. Create or edit **Recover abandoned checkout** for the **Email** channel. Begin with the subscribed audience unless the owner and privacy/legal review explicitly choose a broader allowed checkout-notification audience. Select a short delay supported by the native template (PROPOSED: 2 to 4 hours; confirm a single send), and use Shopify's generated recovery URL, not a generic link to a different bag.
3. Test the email editor without sending to customers: brand logo, correct product photos/prices, clear subject, verified shipping terms, real checkout recovery link and clear sender identity. No countdown clock, fabricated shortage, unsupported free-shipping claims or coupon stacking.
4. For welcoming new subscribers, first ensure the **ShoreList Netlify form actually creates or updates an email-marketing-subscribed Shopify customer** with an auditable timestamp/source. Never use browser-side Shopify Admin tokens; the Formspree request alone is insufficient. Evaluate an explicitly authorized server integration or a Shopify-hosted form where it can truly load on the user's site. Preserve the unchecked consent checkbox and posted proof of consent. Test with a single internal address before promising enrollment.
5. Verify the `SHOREWELCOME10` code's current status and exact eligibility in Shopify Admin before including it in an email. Do not imply it combines with other promotions.
6. Enable **Convert abandoned product browse** or **Recover abandoned cart** only after confirming those events are actually observed by Shopify. The existing ShoreList `localStorage` bag is not a Shopify cart until checkout handoff, and inventing session-to-person identification to force retargeting is out of scope.
7. To enable **SMS**, go to Messaging Settings > SMS and confirm country eligibility, toll-free sender verification in the U.S., sender identity, legal terms, independent SMS marketing consent, quiet hours, message-billing rates and an owner-approved spending ceiling. SMS and email opt-in must be separate. STOP/unsubscribe must suppress future sends.
8. Review actual delivered/undelivered automation activity and conversions weekly. Prefer a conservative sequence to over-messaging customers. Stop follow-ups after purchase, unsubscribe, bounced address or customer complaint.

### Proposed email cadence (not enabled)

- **Welcome:** one useful note with the verified first-order code and links to real ShoreList coastal apparel, gear, home and gift cards. One follow-up 3 to 5 days later only for subscribed shoppers and only after checking the first note's engagement.
- **Abandoned checkout:** one helpful email about 2 to 4 hours after a recoverable checkout; Shopify's original item list and recovery URL. Add a second contact only if the platform supports purchase/unsubscribe suppression and real test evidence supports it.
- **Retention:** no more than one curated product email per month as a default until measurable engagement supports increasing frequency.
- **SMS:** 0 sends until all approval, registration and billing gates are met.

## 4. Sample email copy (draft only)

### Welcome

**Subject:** Welcome to ShoreList. Your coastal edit starts here.

Thank you for joining ShoreList. Explore apparel inspired by Wilmington and the beaches, thoughtful gifts, and pieces for home.

When your 10% first-order offer is confirmed as eligible, use the code provided in your welcome message at Shopify checkout. Discounts cannot be combined. Shipping and taxes are calculated at checkout.

Explore: https://shorelist.net/shop

ShoreList, Wilmington, North Carolina. You can unsubscribe from promotional email at any time.

### Recover checkout

**Subject:** Your ShoreList picks are still here

You were looking at a few things from the ShoreList Shop. If you are still interested, you can return to the secure checkout with the items you selected.

**Resume your checkout:** [Insert Shopify's customer-specific abandoned checkout recovery link at send time, using the native editor.]

Your order total, available options, shipping and tax are confirmed at checkout. Need help before you buy? Visit https://shorelist.net/shipping-returns.

Do not hard-code a shared cart URL or fabricate remaining inventory.

### New product announcement

**Subject:** The latest from the ShoreList Shop

A new selection of coastal goods is available. See the real products, colors and prices in the ShoreList Shop.

Browse: https://shorelist.net/shop

Send this only after the exact products have passed the independent ShoreList merchandising quality gate and are actually published.

## 5. Required QA evidence before claiming live

- [ ] Confirm the sending domain/address identity and whether Shopify Messaging's welcome and recovery automations are currently enabled.
- [ ] Test signup with an unchecked box: no POST, no subscriber created; with a checked box: exactly one POST and a **verified subscribed Shopify customer** with evidence of source and consent; use an internal test identity only.
- [ ] Submit duplicate signup and unsubscribe: no duplicate promotional sequence, unsubscribe stops sends.
- [ ] Test the first-order code on a real eligible, unpaid checkout; do not place an order without an explicit controlled purchase approval.
- [ ] Open and abandon an actual Shopify checkout after entering an internal test email, then inspect **Messaging automation activity** and recovered URL. Prove no further email after successful purchase.
- [ ] Check the custom site's bag separately: returning localStorage contents are *not* called a recovered Shopify cart unless actual Shopify state confirms it.
- [ ] Independently review mobile 320 and 390, desktop 1440, keyboard, reduced motion, analytics and performance without losing working checkout or pricing.
- [ ] Verify SMS carrier registration, independent opted-in phone, unsubscribe, quiet hours, rates and owner-approved budget before first SMS send.
- [ ] Record dates, screenshots, actual delivery status, privacy review, and 90/100 independent brand review in a release PR.

## 6. Sources and related work

- Shopify Messaging automation creation: https://help.shopify.com/en/manual/promoting-marketing/create-marketing/shopify-messaging/marketing-automations/create
- Abandoned checkout recovery: https://help.shopify.com/en/manual/promoting-marketing/create-marketing/abandoned-checkouts
- Shopify Messaging email pricing: https://help.shopify.com/en/manual/promoting-marketing/create-marketing/shopify-messaging/email/pricing
- SMS sender registration: https://help.shopify.com/en/manual/promoting-marketing/create-marketing/shopify-messaging/sms/setup
- SMS marketing campaign guidelines: https://help.shopify.com/en/manual/promoting-marketing/create-marketing/shopify-messaging/sms/create-campaigns
- Shop glass design / explicit email-consent PR: https://github.com/ShoreList/ShoreList/pull/642
- Marketing implementation tracking issue: https://github.com/ShoreList/ShoreList/issues/646

**No accounts, automations, marketing contacts, emails, text messages, discounts, product listings, or live storefront assets are changed by this runbook.**
