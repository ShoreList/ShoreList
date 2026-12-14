# ShoreList app

iPhone, Android, Apple Watch and widgets for ShoreList. The app is a Capacitor 9
shell around a small web app in `www/`, plus native code for the parts a web view
cannot do.

## What is here

| Part | Where | Notes |
| --- | --- | --- |
| App screens (Today, Ask, Explore, Saved, Shop) | `www/` | Plain HTML, CSS and ES modules. No bundler. |
| Ask | `www/js/ask.js` | Rules-based search over `search-index.json` and the day feed. Not a language model, and the app says so. |
| Day feed | `../netlify/functions/app-today.js` | Public JSON the app, widgets and watch read. |
| iPhone home and lock screen widgets | `ios/App/ShoreListWidget/` | WidgetKit. Small, medium, large, inline, circular, rectangular. |
| Apple Watch app and complications | `ios/App/ShoreListWatch/`, `ios/App/ShoreListWatchWidget/` | SwiftUI, watchOS 10. |
| Siri and Shortcuts | `ios/App/App/ShoreIntents.swift` | "What's on today in ShoreList" answers aloud. "Ask ShoreList" opens Ask. |
| Widget bridge | `ios/App/App/WidgetBridgePlugin.swift`, `android/.../WidgetBridgePlugin.java` | Shares the chosen city and town with widgets. |
| Wear OS Tile and watch screen | `android/wear/` | Google's Wear OS Tiles and ProtoLayout libraries. Standalone, same app id as the phone app. |
| Sign in with Apple | `ios/App/App/ShoreAuthPlugin.swift`, `www/js/auth.js` | Apple's AuthenticationServices. Returns only the ID token for the review API. |
| Android home screen widget | `android/app/src/main/java/net/shorelist/app/ShoreWidgetProvider.java` | Platform AppWidget, no extra libraries. |
| Store listings and privacy answers | `store/app-store.md`, `store/google-play.md` | Paste-ready App Store Connect and Play Console text. Keep in step with `ios/App/*/PrivacyInfo.xcprivacy` and the app section of `legal.html`. |

The city switcher reads `markets` from the feed, so a new ShoreList city appears in
the app as soon as the feed lists it.

## Build

Node 24 is required by the Capacitor CLI.

```sh
cd mobile
npm ci
npm test
npm run sync          # copies fonts and listings into www/, then cap sync
```

Android phone and Wear OS: `cd android && ./gradlew :app:assembleDebug :wear:assembleDebug`

iOS (macOS with Xcode and XcodeGen):

```sh
xcodegen generate --spec ios/App/project.yml
open ios/App/App.xcodeproj
```

`project.yml` is the source of truth for the iOS project. It adds the widget and
Watch targets to the Capacitor app. CI regenerates the project on every build.

CI (`.github/workflows/mobile-build.yml`) builds an Android debug APK and the iOS
app with its widget and Watch app for the simulator, unsigned.

Store builds need signing identities from the Apple Developer and Google Play
accounts, which are not in this repository.

## Design assets

- App icons and splash screens are generated from the masters in `design/icon/`: run `python3 scripts/make-icons.py` (needs Pillow) after the masters change.
- Fonts: Libre Caslon Display, DM Sans and DM Mono, under the SIL Open Font License 1.1 (`ios/App/Shared/Fonts/OFL-*.txt`). The web layer uses the site's woff2 copies.
- Android tab icons are Material Symbols Rounded paths, under the Apache License 2.0. iOS uses SF Symbols through the system tab bar.
- On iOS the tab bar is the system's own (`ShoreTabController.swift`); the page hides its Material bar when the `ShoreNav` plugin answers.
