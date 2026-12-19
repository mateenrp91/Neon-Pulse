# Nomora — iOS Build, Signing & Distribution Guide

Repository: `https://github.com/mateenrp91/Neon-Pulse`  
Recommended release branch: `ios-release-preparation`  
App Name: `Nomora`  
iOS Bundle Identifier: `ir.neonpulse.nomora`  
Android Application ID (preserved unchanged): `ir.neonpulse.numberrush`

> **Status Notice**: This project was prepared and validated on **Linux**. No macOS/Xcode build or `.ipa` export has been executed yet. Follow the GitHub Actions workflow (`.github/workflows/ios-build.yml`) or a local macOS/Xcode build below to compile, archive, and generate a real `.ipa`.

---

## 1. Platform & Toolchain Requirements

| Requirement | Version / Note |
| --- | --- |
| **macOS** | macOS 15 (GitHub Actions `macos-15` runner or local Apple Silicon/Intel Mac) |
| **Xcode** | **Xcode 16.3+ (Swift 6.1+)** — required because `@capacitor-firebase/authentication@8.7.0` declares `swift-tools-version: 6.1` and SwiftPM `traits` (`Google`, `Facebook`) |
| **Node.js** | Node.js 22+ |
| **npm install flag** | `npm install --legacy-peer-deps` — required because `@capacitor-firebase/authentication@8.7.0` expects `peerOptional firebase@"^12.6.0"` while `package.json` uses `firebase@"^13.4.0"` |
| **iOS Deployment Target** | `15.0` (matches `CapApp-SPM/Package.swift` and `project.pbxproj`) |
| **Device Family** | Universal iPhone & iPad (`TARGETED_DEVICE_FAMILY = "1,2"`, `arm64`) |
| **Dependency Manager** | Swift Package Manager (`ios/App/CapApp-SPM/Package.swift`) — no CocoaPods required |

---

## 2. Distribution Types (Important for Iranian iOS Marketplaces)

Do **not** treat every build artifact as publicly distributable. Understand the exact difference:

| Artifact Type | How It Is Built | Where It Runs / Installs | Suitable for Public Distribution? |
| --- | --- | --- | --- |
| **1. Simulator build** (`Nomora-iOS-Simulator.app.zip`) | `xcodebuild -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO` | macOS iOS Simulator **only** | **No** (cannot run on real iPhones/iPads) |
| **2. Unsigned archive** (`Nomora-iOS-Unsigned.xcarchive.zip`) | `xcodebuild archive -destination 'generic/platform=iOS' CODE_SIGNING_ALLOWED=NO` | Compile/bundle verification only; **not** directly installable on iOS | **No** (unless a store explicitly asks for an unsigned `.xcarchive` to re-sign with its own profile) |
| **3. Development-signed IPA** (`method: development`) | Signed with Apple Development cert + Development provisioning profile | Up to 100 registered test device UDIDs per device class; short-lived | **No** (internal testing only) |
| **4. Ad Hoc IPA** (`method: ad-hoc`) | Signed with Apple Distribution cert + Ad Hoc provisioning profile | Up to 100 registered UDIDs per device class per membership year | **No** (limited beta/QA only; expires with profile/cert) |
| **5. Marketplace-compatible distribution IPA** | Signed via Apple Developer **App Store Connect** (`app-store-connect`), **In-House / Enterprise** (if owned), **or** re-signed by the Iranian iOS marketplace per its developer portal specs | Public end users on iOS (App Store / TestFlight, or third-party Iranian iOS stores such as Sibche, Anardoni, SibApp) | **Yes, only after meeting the target marketplace's signing, review, and device-testing requirements** |

> **Critical**: Nomora is **NOT yet ready for marketplace publication** until (a) the Xcode build succeeds on macOS, (b) a properly signed archive/IPA is generated using real Apple credentials or the marketplace's required re-signing workflow, and (c) the build is tested on a physical iPhone/iPad.

---

## 3. Building an IPA via GitHub Actions (No Local Mac Required)

Workflow file: `.github/workflows/ios-build.yml`

### Step A — Push the branch to GitHub

Because this workspace has no `.git` remote, export/push the changes to a dedicated branch:

```bash
git checkout -b ios-release-preparation
git add .
git commit -m "Prepare Nomora iOS configuration and macOS CI build workflow"
git push -u origin ios-release-preparation
```

### Step B — Run an unsigned compile/archive check (no secrets needed)

1. Open `https://github.com/mateenrp91/Neon-Pulse/actions`.
2. Select **Build iOS App**.
3. Click **Run workflow** on branch `ios-release-preparation`.
4. Choose `build_mode`:
   - `unsigned-archive` — verifies compilation, SPM resolution, assets, and produces `Nomora-iOS-Unsigned-XCArchive` (NOT installable on devices).
   - `simulator` — builds `Nomora-iOS-Simulator-Build` for macOS iOS Simulator testing.
5. Download the build artifact and `Nomora-iOS-Build-Logs` after completion.

### Step C — Configure GitHub Secrets for a Real Signed IPA

Never commit certificates, private keys, passwords, or provisioning profiles to the repository. Add these under **GitHub → Settings → Secrets and variables → Actions**:

| Secret Name | Value | How to Generate |
| --- | --- | --- |
| `IOS_BUILD_CERTIFICATE_BASE64` | Base64-encoded `.p12` certificate (Apple Development or Apple Distribution) | `base64 -i Certificates.p12 \| tr -d '\n'` |
| `IOS_P12_PASSWORD` | Password protecting the `.p12` file | Chosen when exporting from Keychain Access |
| `IOS_PROVISIONING_PROFILE_BASE64` | Base64-encoded `.mobileprovision` profile matching `ir.neonpulse.nomora` | `base64 -i Nomora.mobileprovision \| tr -d '\n'` |
| `IOS_KEYCHAIN_PASSWORD` | Random password for the temporary CI keychain | Any strong random string (`openssl rand -base64 24`) |
| `APPLE_TEAM_ID` | Your 10-character Apple Developer Team ID | Apple Developer portal → Membership details |
| `GOOGLE_SERVICE_INFO_PLIST_BASE64` *(optional)* | Base64-encoded Firebase `GoogleService-Info.plist` for `ir.neonpulse.nomora` | `base64 -i GoogleService-Info.plist \| tr -d '\n'` |

Optional GitHub Actions **Variables** (non-secret):
- `VITE_API_BASE_URL` — backend API origin (leave empty for standalone offline-first play).
- `VITE_REWARDED_ADS_ENABLED` — `false` (default on iOS since Tapsell plugin is Android-only).

### Step D — Export a Signed IPA

1. Open **Actions → Build iOS App → Run workflow** on `ios-release-preparation`.
2. Choose `build_mode`:
   - `development` (Development-signed IPA for registered test devices)
   - `ad-hoc` (Ad Hoc IPA for registered UDIDs)
   - `app-store-connect` (Distribution IPA for App Store Connect / TestFlight / marketplace re-signing submission if requested)
3. When the job succeeds, download **`Nomora-iOS-<mode>-IPA`** from the run's **Artifacts** section.
4. Note: `Nomora-iOS-Build-Logs` is always uploaded even if a build fails.

---

## 4. Building Locally on macOS with Xcode

```bash
npm install --legacy-peer-deps
npm run lint
npm test
npm run build
npx cap sync ios
npx cap open ios
```

Inside Xcode:
1. Select the **App** project → **App** target → **Signing & Capabilities**.
2. Confirm **Bundle Identifier** is `ir.neonpulse.nomora`.
3. Select your **Team** (enable **Automatically manage signing** for local testing).
4. Wait for Swift Package Manager (`ios/App/CapApp-SPM/Package.swift`) to finish resolving packages.
5. Select an iPhone/iPad Simulator or physical device and press **Run (⌘R)**, or select **Any iOS Device (arm64)** → **Product → Archive** to export an IPA.

---

## 5. Optional: Enabling Native Firebase Google Sign-In on iOS

Currently, if `GoogleService-Info.plist` is absent, `@capacitor-firebase/authentication` logs a warning and safely skips `FirebaseApp.configure()` — the app **does not crash**, and single-player gameplay plus local IndexedDB/`localStorage` persistence work normally.

To enable native Google Sign-In on iOS:
1. In **Firebase Console**, register an iOS app with Bundle ID `ir.neonpulse.nomora`.
2. Download `GoogleService-Info.plist`.
3. Add it to `ios/App/App/` in Xcode (or provide `GOOGLE_SERVICE_INFO_PLIST_BASE64` in GitHub Secrets).
4. Copy `REVERSED_CLIENT_ID` from `GoogleService-Info.plist` and add it under **Info → URL Types** (`CFBundleURLTypes` → `CFBundleURLSchemes`) in `ios/App/App/Info.plist`.
5. Update `src/services/sync/cloudSyncService.ts` to enable native `FirebaseAuthentication.signInWithGoogle()` for `isNativeIos()` once `GoogleService-Info.plist` is bundled and verified on a physical device.
6. Test sign-in, token refresh, sign-out, and cloud sync end-to-end on a real iPhone.

> **Important Note on Apple App Store Review**: If you ever submit to Apple's official App Store with third-party social login (Google Sign-In), Apple generally requires offering **Sign in with Apple** as an equivalent option (Guideline 4.8).

---

## 6. Known Limitations & Preserved Android Config

- **Android ID unchanged**: `ir.neonpulse.numberrush` remains untouched in `capacitor.config.ts` and `android/app/build.gradle`.
- **Rewarded Ads**: `TapsellRewardedPlugin.java` is Android-only (`Capacitor.getPlatform() === 'android'`); on iOS `TapsellRewardedAdAdapter` safely reports unavailable.
- **Audio & Silent Mode**: Web Audio unlocks on first tap (`soundEngine.ts`); verify hardware Silent/Ring switch behavior on a physical iPhone.
- **Service Worker**: `registerPwa.ts` skips web SW registration when `Capacitor.isNativePlatform()` is true.
