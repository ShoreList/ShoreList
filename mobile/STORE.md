# Publishing the ShoreList app

Listing text: `fastlane/metadata` (iOS and Android). Screenshots: the `store-screenshots` workflow.
Signed builds and uploads: the `mobile-release` workflow (Actions tab, Run workflow). Nothing in this repo
submits for review or accepts terms; those steps belong to the account holder.

## App Store (Apple account: Team ID 9UT9NMRGZ5)

Account holder steps, once:

1. **Bundle ID.** developer.apple.com, Certificates, Identifiers & Profiles, Identifiers, +, App IDs, App.
   Description `ShoreList`, explicit Bundle ID `net.shorelist.app`, tick App Groups, Associated Domains
   and Sign In with Apple. (The widget and Watch IDs are registered by the build itself.)
2. **App record.** App Store Connect, Apps, +, New App: iOS, name `ShoreList`, English (U.S.),
   Bundle ID `net.shorelist.app`, SKU `shorelist-app`, Full Access.
3. **API key for the build robot.** App Store Connect, Users and Access, Integrations, App Store Connect API,
   +, name `ShoreList CI`, access **Admin** (needed so the build can make its own signing certificate).
   Download the .p8 file (only offered once) and note the Key ID and Issuer ID.
4. **GitHub secrets** (repository Settings, Secrets and variables, Actions, New repository secret):
   `ASC_KEY_ID`, `ASC_ISSUER_ID`, and `ASC_KEY_P8` = the output of `base64 -i AuthKey_XXXX.p8` on a Mac.

Then the build lead runs `mobile-release` with `ios-testflight` (build to TestFlight) and `ios-listing`
(text and screenshots). Last, in App Store Connect: answer App Privacy and Age Rating from the tables
below, set the price to Free, add a phone number under App Review Information, pick the build, press
**Add for Review**, then **Submit**.

### App Privacy answers

Tracking: **No**, the app does not track. No advertising, no analytics SDKs.

| Data type | Linked to the person | Used for | Why |
|---|---|---|---|
| Name, Email Address, Phone Number | Yes | App Functionality | Tour bookings (sent to the operator and Stripe) |
| User ID | Yes | App Functionality | Sign in with Apple, only for writing reviews |
| Purchase History | Yes | App Functionality | Booked tours, verified-visit reviews |
| Other User Content | No | App Functionality | Public reviews, shown with no name |
| Search History | No | App Functionality | Questions asked in Ask. With AI answers on, sent to Anthropic to write the answer; not stored |

Saved places, trips and the chosen town stay on the device and are not collected.
Privacy policy: `https://shorelist.net/legal.html#app`. Account deletion: You, Delete account.

### Age Rating answers

User-generated content: **Yes** (reviews, moderated, with report and hide). Alcohol references:
**Infrequent/Mild** (happy hour, speakeasy and dive bar tours). AI assistant: **Yes**, opt-in, answers about
local places. Everything else: None / No. Unrestricted web access: **No**.

## Google Play

Account holder steps, once:

1. **Create app** in Play Console: name `ShoreList: Wilmington NC Coast`, English (United States), App, Free.
2. **Upload key** on a Mac (keep the file and passwords safe; losing them needs a Google reset):
   `keytool -genkeypair -v -keystore shorelist-upload.jks -alias shorelist -keyalg RSA -keysize 2048 -validity 10000`
   Then GitHub secrets: `ANDROID_KEYSTORE_B64` (= `base64 -i shorelist-upload.jks`), `ANDROID_KEYSTORE_PASSWORD`,
   `ANDROID_KEY_ALIAS` (`shorelist`), `ANDROID_KEY_PASSWORD`.
3. The build lead runs `mobile-release` with `android-internal`; it leaves a signed `.aab` on the run.
   Google only accepts the **first** bundle by hand: Testing, Internal testing, Create new release, upload it.
4. Optional, for automatic uploads after that: a Google Cloud service account with release access in Play
   Console, its JSON key saved as the `PLAY_JSON_KEY` secret.
5. App content: privacy policy URL above, Ads **No**, Data safety and content rating as below, target audience 18+.
   A personal (not organization) developer account made after Nov 2023 must run a closed test with
   12 testers for 14 days before Production opens.

Wear OS: add the Wear OS form factor under Advanced settings, then run `android-wear`.

### Data safety answers

Data is encrypted in transit: **Yes**. People can request deletion: **Yes** (in the app and by email).
Collected, not shared (Stripe and Anthropic act as service providers), all for App functionality:
Personal info (Name, Email, Phone number, User IDs), Financial info (Purchase history),
App activity (Other user-generated content, In-app search history). Nothing is used for ads or analytics.

### Content rating (IARC)

Category: Reference, News or Educational / Travel. Users interact (public reviews): **Yes**.
References to alcohol: **Yes** (tours visiting bars). No violence, sexuality, gambling or purchases of digital goods.
