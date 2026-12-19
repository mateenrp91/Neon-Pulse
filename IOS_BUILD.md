# Nomora — iOS Build & Submission Guide

Nomora uses **Capacitor 8** with Swift Package Manager (`ios/App/CapApp-SPM/Package.swift`) to wrap the shared web build (`dist/`) for iPhone and iPad.

## Platform Identifiers

| Platform | App Name | Identifier | Notes |
| --- | --- | --- | --- |
| **Android** | `Nomora` | `ir.neonpulse.numberrush` | Preserved unchanged in `capacitor.config.ts` and `android/app/build.gradle`. |
| **iOS** | `Nomora` | `ir.neonpulse.nomora` | Configured in `ios/App/App.xcodeproj/project.pbxproj` (`PRODUCT_BUNDLE_IDENTIFIER`). |

> **Important**: `capacitor.config.ts` keeps `appId: 'ir.neonpulse.numberrush'` to protect existing Android installations and updates. Always keep `PRODUCT_BUNDLE_IDENTIFIER = ir.neonpulse.nomora` in the Xcode project for iOS builds.

## Requirements (Manual Step)

Compiling, signing, running on physical iOS devices, and uploading to TestFlight / the App Store require:

1. A **Mac** running a supported version of **macOS**
2. **Xcode** (latest stable release supporting iOS 15+ SDK / current App Store submission requirements)
3. **Node.js 22+** and **npm**
4. An **Apple Developer Program** account (for device signing, TestFlight, and App Store distribution; free Apple ID works only for short-term local Simulator/device testing)

> Note: This repository was prepared on Linux, so the Xcode project **has not been compiled with Xcode** in this environment.

## 1. Sync Web Assets into the iOS Project

Whenever the web app changes, rebuild and sync:

```bash
npm install --legacy-peer-deps
npm run cap:sync:ios
```

> Note: `--legacy-peer-deps` is required until the upstream `@capacitor-firebase/authentication` (`peerOptional firebase@"^12.6.0"`) / `firebase@"^13.4.0"` peer version mismatch is aligned.

To sync both Android and iOS together:

```bash
npm run cap:sync:all
```

To open the generated project in Xcode (on macOS):

```bash
npm run cap:open:ios
```

You can also open `ios/App/App.xcodeproj` directly in Xcode.

## 2. Project Configuration Already Applied

- **Bundle ID**: `ir.neonpulse.nomora` (Debug & Release)
- **Display Name**: `Nomora`
- **Target Devices**: Universal iPhone & iPad (`TARGETED_DEVICE_FAMILY = "1,2"`)
- **Minimum iOS Version**: `15.0`
- **Orientations**: Portrait and Landscape (plus Upside Down on iPad)
- **App Icon**: `ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png` (1024×1024 opaque RGB PNG)
- **Splash Screen**: `ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732*.png` (centered artwork on `#050814`)
- **Launch Screen Background**: `#050814` (prevents white flash at launch)
- **Export Compliance**: `ITSAppUsesNonExemptEncryption = false` (HTTPS only)
- **Status Bar**: `UIStatusBarStyleLightContent`
- **Safe Areas**: Handled via `viewport-fit=cover` and CSS `env(safe-area-inset-*)`
- **Capacitor Plugins Synced**: `@capacitor/app`, `@capacitor/haptics`, `@capacitor/splash-screen`, `@capacitor/status-bar`, `@capacitor-firebase/authentication`

## 3. Configure Apple Signing in Xcode

1. Open `ios/App/App.xcodeproj` in Xcode.
2. Select the **App** project in the left navigator, then choose the **App** target.
3. Open **Signing & Capabilities**.
4. Enable **Automatically manage signing** (recommended).
5. Select your **Team** (Apple Developer account).
6. Confirm **Bundle Identifier** is `ir.neonpulse.nomora`.
7. Register the App ID `ir.neonpulse.nomora` in your Apple Developer portal if Xcode prompts you.

## 4. Build & Test on Simulator or Device

1. Wait for Xcode to resolve Swift Package Manager dependencies (`Package.swift`).
2. Select an **iPhone** or **iPad** Simulator (or a connected physical device).
3. Press **Run (⌘R)**.
4. Verify:
   - Safe areas on notched/Dynamic Island iPhones and iPad layouts
   - Touch responsiveness and animations
   - Web Audio playback after first tap (check Silent Mode switch behavior on physical iPhones)
   - IndexedDB / `localStorage` persistence across app restarts
   - Portrait & landscape rotation behavior
   - API connectivity if `VITE_API_BASE_URL` is configured

## 5. Optional Native iOS Integrations

- **Google Sign-In (Firebase Auth)**: To enable native Google Sign-In on iOS, add your Firebase `GoogleService-Info.plist` to `ios/App/App/` in Xcode, configure the reversed client ID URL scheme in `Info.plist`, and match your Firebase iOS app bundle ID (`ir.neonpulse.nomora`).
- **Rewarded Ads**: The existing Tapsell plugin (`TapsellRewardedPlugin.java`) is Android-only and safely reports unavailable on iOS without breaking gameplay.

## 6. Archive & Upload to App Store Connect / TestFlight

1. Bump **Version** (`MARKETING_VERSION`) and **Build** (`CURRENT_PROJECT_VERSION`) in Xcode.
2. Set the run destination to **Any iOS Device (arm64)**.
3. Choose **Product → Archive**.
4. In the **Organizer** window, select the archive and click **Distribute App**.
5. Choose **App Store Connect → Upload** and follow the signing prompts.
6. Complete App Privacy disclosures, screenshots (iPhone & iPad), and metadata in App Store Connect before submitting for review.
