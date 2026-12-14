# App Store Connect: what to paste

Everything App Store Connect asks for, ready for the day the Apple Developer
account exists. Each answer matches the code at the commit that last changed this
file. If the app starts sending something new, update this file, `legal.html#app`
and `ios/App/App/PrivacyInfo.xcprivacy` together.

## App information

| Field | Value |
| --- | --- |
| Name | ShoreList |
| Subtitle (30 max) | Wilmington's coast, planned |
| Bundle ID | net.shorelist.app |
| Primary category | Travel |
| Secondary category | Lifestyle |
| Content rights | Contains no third-party content it lacks rights to. Listing photos are ShoreList's own or credited. |
| Privacy policy URL | https://shorelist.net/legal#app |
| Support URL | https://shorelist.net/legal#contact-legal |
| Marketing URL | https://shorelist.net |
| Copyright | 2026 ShoreList |

## Version text

**Promotional text (170 max)**

Today on the Cape Fear coast: sunrise and sunset, what's on tonight, and tours you can book in a tap. Now with your trips on your Lock Screen and wrist.

**Keywords (100 max, comma separated, no spaces)**

wilmington,wrightsville,carolina beach,kure,tours,things to do,beach,events,nc coast,cape fear,kayak

**Description**

ShoreList is the local's guide to Wilmington and the Cape Fear beaches, made by people who live here.

TODAY ON THE COAST
Open the app to sunrise and sunset for your beach town, what's happening today, and what's on this week. It updates on its own, and it works on your Home Screen, your Lock Screen and your Apple Watch.

THE LIST
Beaches, tours and things to do, ranked by reviews from people who went. A review from someone who booked through ShoreList is marked as a verified visit and counts the most. Reviews from brand-new accounts count for less, and anything suspicious waits for a person. No paid placements.

BOOK LOCAL TOURS
Walking tours, ghost tours, river cruises, kayak trips, surf lessons and more from Wilmington's own operators. Pick a date and time, pay securely with Stripe, and your booking lands in Trips with directions to the meeting point and one tap to add it to your calendar.

ASK
Type or speak a question like "something to do tonight downtown" and ShoreList finds the matching places and events from its own listings. It is a search over real listings, not a chatbot, and it says so.

ON YOUR WRIST AND HOME SCREEN
Widgets for the Home Screen and Lock Screen, an Apple Watch app with complications, and Siri: "What's on today in ShoreList".

PRIVATE BY DESIGN
No ads, no ad tracking, no third-party analytics. Saved places and trips stay on your phone. Reviews use Sign in with Apple, and ShoreList asks Apple for no name and no email.

Wilmington, Wrightsville Beach, Carolina Beach and Kure Beach today, with more coastal towns to come.

**What's New (first release)**

The first ShoreList app: today on the coast, The List, tour booking, Trips, widgets and Apple Watch.

## App Privacy (the "nutrition label")

Tracking: **No**. The app has no ad or analytics SDK and links no data across other companies' apps.

Data collected, all for **App Functionality** only, none used for tracking:

| Data type | Linked to the person | Why |
| --- | --- | --- |
| Contact Info: Name | Yes | Booking: the operator needs the guest's name. |
| Contact Info: Email Address | Yes | Booking: Stripe receipt and confirmation. |
| Contact Info: Phone Number | Yes | Booking: day-of contact from the operator. |
| Identifiers: User ID | Yes | A one-way coded number made from Sign in with Apple, so reviews belong to one account. |
| User Content: Other User Content | Yes | Reviews (star rating and words). |
| Purchases: Purchase History | Yes | When signed in, a booking is noted against the account so a review of that tour can be a verified visit. |
| Search History | No | Ask questions are answered and not stored. |

Not collected: location, contacts, photos, health, financial info (Stripe handles cards on its own page), browsing history, diagnostics, audio (speech is turned into text by Apple; only the text reaches ShoreList).

These match `ios/App/App/PrivacyInfo.xcprivacy`.

## Age rating

Answer **None** to every content question (violence, sexual content, profanity, drugs, gambling, horror, medical). Then:

- Unrestricted web access: **No**. Links open specific ShoreList and operator pages in Safari View.
- User-generated content: **Yes**. Reviews are text only, held for a person when the filters or three reports flag them, and can be reported from every review.
- Messaging or chat between people: **No**.
- Advertising: **No**.

## App Review notes (paste in "Notes")

ShoreList is a local guide for Wilmington, North Carolina, with tour booking.

- No account is needed to browse, save places, ask questions or book. Sign in with Apple is used only to write or report a review, or to see your own reviews.
- Account deletion: tap the person icon at the top right, then Delete account. It removes the account's reviews and booking links on the server right away (guideline 5.1.1(v)).
- Tours are real-world services, so checkout is Stripe in Safari View, not In-App Purchase (guideline 3.1.3(e)). To see it without paying, open any tour, pick a date and stop at the Stripe page.
- Reviews (guideline 1.2): automatic filters hold suspect text for a person, three reports hold a live review, every review has Report, and contact is shorelistwilmington@gmail.com.
- Ask is a rules-based search over ShoreList's own listings, not a language model, and the screen says so.
- Native features: Home and Lock Screen widgets, an Apple Watch app with complications, Siri phrases, Add to Calendar, haptics and voice input.

## Screenshots needed

| Device | Size | Source |
| --- | --- | --- |
| iPhone 6.9 inch | 1320 x 2868 | Today, The List, place detail, booking, Trips, widgets on a Home Screen |
| Apple Watch | 422 x 514 (Ultra) or 416 x 496 | Watch app today screen |

The CI shots in `mobile-build.yml` are the drafts. Final store frames are the design lead's.
