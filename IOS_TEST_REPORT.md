# Nomora — iOS Test & Readiness Report

Date: 2026-12-19  
Repository: `https://github.com/mateenrp91/Neon-Pulse`  
Target branch: `ios-release-preparation` (not pushed — no `.git` remote in this container)  
iOS Bundle Identifier: `ir.neonpulse.nomora`  
Android Application ID (preserved): `ir.neonpulse.numberrush`  
**Real IPA generated in this environment?** **NO** (Linux container; no macOS, Xcode, Swift, or Apple signing credentials)

---

## 1. Environment & Inspection Scope

- **Environment**: Linux `4.19.0-gvisor x86_64`, Node `v22.24.0`, npm `10.9.9`
- **Available tools**: `git` (no `.git` directory/remote), Python 3, ImageMagick (`convert`/`identify`)
- **Unavailable tools**: macOS, `xcodebuild`, `swift`, `pod`, `java`, `javac`, Android SDK
- **Files inspected**:
  - `package.json`, `capacitor.config.ts`, `vite.config.ts`, `index.html`, `src/index.css`
  - `ios/App/App.xcodeproj/project.pbxproj`, `ios/App/App/Info.plist`, `ios/App/App/AppDelegate.swift`, `ios/App/App/SceneDelegate.swift`, `ios/App/App/capacitor.config.json`, `ios/App/App/config.xml`, `ios/App/CapApp-SPM/Package.swift`, `ios/debug.xcconfig`
  - `ios/App/App/Base.lproj/Main.storyboard`, `ios/App/App/Base.lproj/LaunchScreen.storyboard`
  - `ios/App/App/Assets.xcassets/AppIcon.appiconset/*`, `ios/App/App/Assets.xcassets/Splash.imageset/*`
  - `node_modules/@capacitor-firebase/authentication/Package.swift`, `ios/Plugin/FirebaseAuthenticationPlugin.swift`, `ios/Plugin/FirebaseAuthentication.swift`
  - `node_modules/@capacitor/ios/Capacitor/Capacitor/CAPApplicationDelegateProxy.swift`
  - `android/app/build.gradle`, `.github/workflows/android-apk.yml`, `.github/workflows/nomora-ai-testers.yml`
  - `src/lib/firebase.ts`, `src/services/sync/cloudSyncService.ts`, `src/services/native/androidBridge.ts`, `src/services/ads/tapsellRewardedAdapter.ts`, `src/services/pwa/registerPwa.ts`, `src/engines/audio/soundEngine.ts`

---

## 2. Configuration Changes Made

| File | Change | Reason |
| --- | --- | --- |
| `ios/App/App/Info.plist` | Changed `UIRequiredDeviceCapabilities` from `armv7` to `arm64`; added `CFBundleLocalizations` (`fa`, `en`) | `armv7` is obsolete 32-bit legacy on iOS 15+; declares Persian/English support |
| `ios/App/App.xcodeproj/xcshareddata/xcschemes/App.xcscheme` | Created shared Xcode scheme `App` | Required for deterministic `xcodebuild -scheme App` CI/CD builds and archiving |
| `ios/App/App.xcodeproj/project.pbxproj` | Updated `CODE_SIGN_IDENTITY` from `"iPhone Developer"` to `"Apple Development"` (Debug) and `"Apple Distribution"` (Release) | Replaces deprecated Xcode signing identity names |
| `ios/App/App/AppDelegate.swift` | Added `application(_:open:options:)` and `application(_:continue:restorationHandler:)` forwarding to `ApplicationDelegateProxy.shared` | Complete deep-link and Universal Link fallback alongside existing `SceneDelegateProxy` |
| `src/services/sync/cloudSyncService.ts` | Branched Firebase config error message for `isNativeIos()` | Prevents showing Android `google-services.json / SHA-1` error copy on iOS |
| `.github/workflows/ios-build.yml` | Created macOS 15 / Xcode 16.3+ GitHub Actions workflow | Automates web build, `cap sync ios`, SPM resolution, Simulator build, unsigned `.xcarchive`, signed `.ipa` export (when secrets provided), and log artifact upload |
| `IOS_BUILD_GUIDE.md` | Created complete iOS build, signing, Firebase, and Iranian marketplace distribution guide | Documents requirements, secrets, and all 5 distribution types |

> **Preserved unchanged**: Game UI, gameplay logic, scoring, levels, audio, fonts, PWA configuration, Android `applicationId`/`namespace` (`ir.neonpulse.numberrush`), `android/app/build.gradle`, and `.github/workflows/android-apk.yml`.

---

## 3. Tests Actually Executed

### Passed Tests

| Check / Command | Status | Details |
| --- | --- | --- |
| `npm run lint` (`tsc --noEmit`) | **Passed** | Zero TypeScript errors |
| `npm test` (`tsx --test tests/*.test.ts`) | **Passed** | `32/32` tests passed (`fail 0`, `duration_ms 1793.04`) |
| `npm run build` (`vite build`) | **Passed** | Production bundle built cleanly into `dist/` with relative asset/font paths and deduplicated PWA manifest/SW |
| `npx cap sync ios` | **Passed** | Synced `dist/` into `ios/App/App/public/` and updated `ios/App/CapApp-SPM/Package.swift` (5 plugins) |
| `npx cap sync android` | **Passed** | Regression check confirming Android sync stays clean (5 plugins, ID `ir.neonpulse.numberrush`) |
| XML / Plist / JSON syntax & asset checks | **Passed** | Valid `Info.plist`, `App.xcscheme`, `LaunchScreen.storyboard`, `Main.storyboard`, `Contents.json`, `capacitor.config.json`, `AppIcon-512@2x.png` (1024×1024 opaque sRGB), and `splash-2732x2732*.png` (2732×2732) |
| Static compatibility audits | **Passed** | `viewport-fit=cover` + `env(safe-area-inset-*)` present; `touch-action: manipulation`; `AudioContext`/`webkitAudioContext` unlock/resume handlers present; `registerPwa.ts` skips SW inside native Capacitor; `TapsellRewardedAdAdapter` Android-only; `@capacitor-firebase/authentication` safely skips `FirebaseApp.configure()` when `GoogleService-Info.plist` is absent |

### Failed Tests

| Check / Command | Status | Cause |
| --- | --- | --- |
| `npm install` (strict peer deps) | **Failed (exit 1)** | `ERESOLVE`: `@capacitor-firebase/authentication@8.7.0` declares `peerOptional firebase@"^12.6.0"`, while `package.json` uses `firebase@"^13.4.0"` (`firebase@13.5.1`). Upgrading the plugin to `9.0.0` requires `@capacitor/core >= 9.0.0`. Workaround: `npm install --legacy-peer-deps` (already configured in `.github/workflows/ios-build.yml`). |

### Unverified Tests (Cannot Run on Linux)

The following **have NOT been executed** and must be verified on macOS/Xcode or a physical iPhone/iPad:

- Swift Package Manager dependency download & resolution (`xcodebuild -resolvePackageDependencies`, including Swift 6.1 `traits` in `@capacitor-firebase/authentication@8.7.0`)
- Native Xcode compilation (Debug Simulator & Release `generic/platform=iOS`)
- `.xcarchive` generation and `.ipa` export
- Code signing & provisioning profile verification
- App startup on real iPhone / iPad and iOS Simulator
- Touch latency, multi-touch edge cases, and rotation transitions on real iOS `WKWebView`
- Audio playback & iPhone physical Silent/Ring switch behavior
- Safe-area layout on Dynamic Island / notched iPhones & iPad multitasking layouts
- IndexedDB / `localStorage` persistence across force-quit and OS updates on iOS
- Native Firebase Google Sign-In (`GoogleService-Info.plist` + `REVERSED_CLIENT_ID` URL scheme)
- Deep links / Universal Links invocation on device
- Iranian iOS marketplace ingestion & installation test

---

## 4. Remaining Blockers Before a Public / Marketplace IPA

1. **macOS + Xcode 16.3+ build execution**: Must run `.github/workflows/ios-build.yml` on GitHub Actions (`macos-15`) or open `ios/App/App.xcodeproj` on a Mac with Xcode 16.3+ (Swift 6.1+).
2. **Apple signing credentials / marketplace signing flow**:
   - No `.p12` certificate, `.mobileprovision` profile, or Apple Developer Team ID is configured in this repository.
   - Required GitHub Secrets for signed `.ipa` export: `IOS_BUILD_CERTIFICATE_BASE64`, `IOS_P12_PASSWORD`, `IOS_PROVISIONING_PROFILE_BASE64`, `IOS_KEYCHAIN_PASSWORD`, `APPLE_TEAM_ID`.
   - For Iranian iOS marketplaces, confirm whether they require an unsigned `.xcarchive`, an `app-store-connect` `.ipa` for re-signing, or your own distribution certificate.
3. **Native iOS Google Sign-In**: `ios/App/App/GoogleService-Info.plist` and reversed client ID `CFBundleURLTypes` are not yet added, and `cloudSyncService.ts` currently keeps `isNativeIos()` on web popup auth fallback (unreliable inside standalone `WKWebView`). Guest/offline play and local persistence work without it.
4. **Unused Facebook SDK SwiftPM trait**: `@capacitor-firebase/authentication@8.7.0` enables `["Google", "Facebook"]` SwiftPM traits by default, so Xcode will fetch `facebook-ios-sdk` during SPM resolution even though Nomora only lists `providers: ['google.com']`. This does not block compilation on Xcode 16.3+, though it adds SPM fetch time and binary dependency weight.
5. **Firebase / Capacitor peer conflict**: `npm install` requires `--legacy-peer-deps` until a dedicated Capacitor 9 migration aligns `@capacitor/core` and `@capacitor-firebase/authentication@9.0.0` with `firebase@^13.4.0`.
6. **GitHub push**: This workspace has no `.git` repository or remote, so branch `ios-release-preparation` could not be created or pushed automatically.

---

## 5. Exact Steps to Obtain the IPA

1. Push these changes to branch `ios-release-preparation` on `https://github.com/mateenrp91/Neon-Pulse`:
   ```bash
   git checkout -b ios-release-preparation
   git add .
   git commit -m "Prepare Nomora iOS build configuration and CI workflow"
   git push -u origin ios-release-preparation
   ```
2. Go to **GitHub → Actions → Build iOS App → Run workflow** on `ios-release-preparation`.
3. First run with `build_mode: unsigned-archive` to confirm Xcode 16.3+ compilation and SPM resolution succeed (check `Nomora-iOS-Build-Logs` if anything fails).
4. Add the 5 signing secrets listed in `IOS_BUILD_GUIDE.md` under **Settings → Secrets and variables → Actions**.
5. Re-run **Build iOS App** with `build_mode: development`, `ad-hoc`, or `app-store-connect`.
6. Download **`Nomora-iOS-<mode>-IPA`** from the successful run's **Artifacts** panel.
