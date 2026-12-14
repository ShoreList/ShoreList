# Google Play Console: what to paste

Ready for the day the Play Console account exists. Answers match the Android app
at the commit that last changed this file. On Android today there is no sign-in:
reviews are read-only, so no account is created and no user ID leaves the phone.
When Google sign-in arrives, update the Data safety answers and add the account
deletion link below.

## Store listing

| Field | Value |
| --- | --- |
| App name (30 max) | ShoreList: Wilmington Coast |
| Package | net.shorelist.app |
| Category | Travel & Local |
| Contact email | shorelistwilmington@gmail.com |
| Website | https://shorelist.net |
| Privacy policy | https://shorelist.net/legal#app |

**Short description (80 max)**

Today on the Cape Fear coast, tours to book, and The List, ranked by guests.

**Full description**

Use the description in `app-store.md`, with these Android changes:

- Replace "Home Screen, Lock Screen and Apple Watch" with "home screen widget and Wear OS tile".
- Replace the Siri line with: "A home screen widget and a Wear OS tile show today on the coast at a glance."
- Replace the last sentence of PRIVATE BY DESIGN with: "Saved places and trips stay on your phone."

## Data safety

- Does the app collect or share user data? **Yes, collects. Shares: No.**
- Is all data encrypted in transit? **Yes** (HTTPS only).
- Can people request deletion? **Yes**, by email (see the privacy policy). No in-app account exists on Android yet.

| Data type | Collected | Optional | Processed ephemerally | Purpose |
| --- | --- | --- | --- | --- |
| Personal info: Name | Yes | Yes (only when booking) | No | App functionality |
| Personal info: Email address | Yes | Yes (only when booking) | No | App functionality |
| Personal info: Phone number | Yes | Yes (only when booking) | No | App functionality |
| App activity: In-app search history | Yes | Yes | **Yes** (answered, not stored) | App functionality |

Not collected: location, photos, contacts, app interactions, crash logs, device IDs, financial info (Stripe takes cards on its own page), audio (Google's speech service turns speech into text on the phone or its own servers; ShoreList receives only the text).

## Content rating (IARC questionnaire)

- Category: **All Other App Types**.
- Violence, sexuality, language, controlled substances, gambling: **No** to all.
- Users can interact or exchange content: **No** on Android today (reviews are read-only there). Change to **Yes** with "moderated" once Android can post reviews.
- Shares the user's location with others: **No**.
- Digital purchases: **No**. Tour bookings are real-world services paid through Stripe.

## Target audience and ads

- Target age: **18 and over** (booking and payments).
- Contains ads: **No**.

## Release

- New personal developer accounts must run a closed test with at least 12 testers for 14 days before production. An organization account (needs a D-U-N-S number) skips it.
- Upload the Android App Bundle (`bundleRelease`), not the debug APK from CI. Signing uses Play App Signing with an upload key that RJ creates in the console.
