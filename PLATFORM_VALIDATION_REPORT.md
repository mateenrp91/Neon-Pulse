# Nomora — Cross-Platform Validation Report

Repository: `mateenrp91/Neon-Pulse` (`main`)  
Date: 2026-12-19  
App Name: `Nomora`  
Web Build Output: `dist/`

## Platform Status Summary

| Platform | Build status | Remaining issues |
| --- | --- | --- |
| **Web** | **Passed** (`vite build` + `build:server` + `tsc --noEmit` + `32/32` unit tests) | Strict `npm install` hits an `ERESOLVE` peer conflict (`@capacitor-firebase/authentication@8.7.0` expects `peerOptional firebase@"^12.6.0"`, while `package.json` uses `firebase@"^13.4.0"`); use `npm install --legacy-peer-deps`. Main JS chunk (`dist/assets/index-*.js`, 847.93 kB) exceeds Vite's 500 kB advisory warning. |
| **PWA** | **Passed** (`dist/manifest.webmanifest` + `dist/sw.js`, 37 unique precache entries, 0 duplicates) | Requires live HTTPS deployment to test browser install prompts (`beforeinstallprompt` / Safari Add to Home Screen) and offline reload behavior end-to-end. |
| **Android** | **Not built** (synced cleanly via `npx cap sync android`, 5 plugins) | This Linux container has no `java`/`javac` or Android SDK (`ANDROID_HOME`/`ANDROID_SDK_ROOT` unset), so Gradle compilation could not be executed here. Run `./gradlew assembleDebug` / CI workflow (`android-apk.yml`) on a machine with JDK & Android SDK. |
| **iOS** | **Not built** (synced cleanly via `npx cap sync ios`, 5 SPM plugins) | This Linux container has no macOS, `xcodebuild`, `pod`, or `swift`, so Xcode compilation and signing could not be executed here. Requires macOS + Xcode + Apple Developer account. Native Google Sign-In on iOS also requires adding `GoogleService-Info.plist` in Xcode. |

## Preserved Platform Identifiers

| Platform | Identifier | Location | Verified |
| --- | --- | --- | --- |
| **Android** | `ir.neonpulse.numberrush` | `capacitor.config.ts`, `android/app/build.gradle` (`namespace` & `applicationId`) | Unchanged (`versionCode 1`, `versionName "1.0.0"`) |
| **iOS** | `ir.neonpulse.nomora` | `ios/App/App.xcodeproj/project.pbxproj` (`PRODUCT_BUNDLE_IDENTIFIER`, Debug & Release) | Confirmed (`IPHONEOS_DEPLOYMENT_TARGET = 15.0`, `TARGETED_DEVICE_FAMILY = "1,2"`) |

## Environment & Available Toolchains

- **OS**: Linux `4.19.0-gvisor x86_64`
- **Node.js / npm**: `v22.24.0` / `10.9.9`
- **Available**: `git` binary (workspace has no `.git` directory or remote), Python, ImageMagick (`convert`/`identify`)
- **Unavailable**: `java`, `javac`, Android SDK (`ANDROID_HOME` / `ANDROID_SDK_ROOT`), macOS, `xcodebuild`, `pod`, `swift`

## Issues Fixed in This Validation Pass

1. **Duplicate PWA precache entries & update activation (`vite.config.ts`)**
   - Removed redundant `includeAssets` (previously duplicated 5 icons/favicons) and added `includeManifestIcons: false` (eliminated the remaining 3 manifest icon duplicates).
   - Added `skipWaiting: true` and `clientsClaim: true` alongside `cleanupOutdatedCaches: true` so updated service workers activate immediately and clear stale caches.
   - Added `firebaseio.com` alongside `firebaseapp.com`, `googleapis.com`, `identitytoolkit.googleapis.com`, and `securetoken.googleapis.com` in `NetworkOnly` `runtimeCaching`.
   - Replaced `__dirname` with `import.meta.dirname` to remove the Vite 8 native config loader warning.
2. **Documentation accuracy (`WEB_DEPLOYMENT.md`, `PWA_INSTALLATION.md`, `IOS_BUILD.md`)**
   - Corrected the Capacitor 8 SPM package path in `IOS_BUILD.md` (`ios/App/CapApp-SPM/Package.swift`).
   - Documented `npm install --legacy-peer-deps` and the exact peer conflict reason across web and iOS guides.
   - Updated `PWA_INSTALLATION.md` with immediate update behavior and deduplicated precache count.

## Commands Executed & Actual Results

| Command | Result | Key Output |
| --- | --- | --- |
| `npm install` | **Failed (exit 1)** | `ERESOLVE`: `peerOptional firebase@"^12.6.0"` from `@capacitor-firebase/authentication@8.7.0` conflicts with `firebase@"^13.4.0"` (`firebase@13.5.1`). Original repository used `bun.lock`. |
| `npm view @capacitor-firebase/authentication version peerDependencies` | **Passed** | Latest `9.0.0` requires `{ firebase: '^13.4.0', '@capacitor/core': '>=9.0.0' }` — upgrading would require a major Capacitor 9 migration, so Capacitor 8 + `8.7.0` was preserved. |
| `npm run build` | **Passed (exit 0)** | `vite v8.4.4`, `1734 modules`, built in `850ms`. `dist/manifest.webmanifest` (`0.65 kB`), `dist/sw.js` (`37 entries`, `12053.20 KiB`, `0 duplicates`), `dist/index.html` (`1.72 kB`). |
| `npm run build:server` | **Passed (exit 0)** | `esbuild` bundled `dist-server/server.mjs` (`81.4kb`) in `15ms`. |
| `npm test` | **Passed (exit 0)** | `32/32` unit tests passed (`fail 0`, `duration_ms 767.83`). |
| `npx cap sync android` | **Passed (exit 0)** | Synced `dist/` to `android/app/src/main/assets/public/` with 5 plugins (`@capacitor-firebase/authentication@8.7.0`, `@capacitor/app@8.1.2`, `@capacitor/haptics@8.0.2`, `@capacitor/splash-screen@8.0.2`, `@capacitor/status-bar@8.0.4`). |
| `npx cap sync ios` | **Passed (exit 0)** | Synced `dist/` to `ios/App/App/public/` and generated `ios/App/CapApp-SPM/Package.swift` with the same 5 SPM plugins. |
| `sha256sum` asset parity check | **Passed (exit 0)** | Identical `sw.js` hash (`a4e0c13c...47b5cc`) across `dist/`, `android/app/src/main/assets/public/`, and `ios/App/App/public/`. |
| XML / Plist / JSON / Image checks | **Passed** | Valid `Info.plist` (`CFBundleDisplayName=Nomora`, `ITSAppUsesNonExemptEncryption=false`, 3 iPhone & 4 iPad orientations), `LaunchScreen.storyboard`, `AndroidManifest.xml`, Capacitor JSONs, and PNG icon/splash dimensions (`192×192`, `512×512`, `180×180`, `1024×1024`, `2732×2732`). |
| Android Gradle build | **Not run** | No JDK (`java`/`javac`) or Android SDK in container. |
| iOS Xcode build | **Not run** | Linux container; no macOS/`xcodebuild`/`pod`/`swift`. |

## Verified PWA & Native Guardrails

- **Service worker isolation**: `src/services/pwa/registerPwa.ts` exits early when `Capacitor.isNativePlatform()` is `true`, so native Android and iOS WebViews never register a web service worker.
- **No sensitive caching**: `dist/sw.js` registers `NetworkOnly` for `/api/*` and Firebase/Google Auth hostnames (`firebaseapp.com`, `firebaseio.com`, `googleapis.com`, `identitytoolkit.googleapis.com`, `securetoken.googleapis.com`). Non-GET requests bypass SW caching.
- **Asset & font resolution**: Vite (`base: './'`) rewrites `src/index.css` `/fonts/vazirmatn-*.woff2` references to relative `../fonts/...` URLs and keeps `dist/index.html` links relative for Web, PWA, Android, and iOS.
- **Android-only integrations preserved**: `TapsellRewardedAdAdapter` only activates on Android (`Capacitor.getPlatform() === 'android'`). Native `StatusBar.setBackgroundColor` and `CapApp.exitApp` remain Android-only. `cloudSyncService.ts` guards native Firebase plugin auth behind `isNativeAndroid()`; iOS falls back to web popup auth until `GoogleService-Info.plist` is added.

## Manual Actions Required

1. **GitHub commit & push**: This AI Studio workspace has no `.git` repository or remote. Use the **GitHub** workspace action button in AI Studio (or export and commit locally) to push changes to `mateenrp91/Neon-Pulse` (`main`).
2. **Android build verification**: Run the existing `.github/workflows/android-apk.yml` workflow or build locally with JDK + Android SDK (`cd android && ./gradlew assembleDebug`).
3. **iOS build & signing (macOS + Xcode)**:
   - Open `ios/App/App.xcodeproj` in Xcode, set your Apple Developer Team, and confirm Bundle ID `ir.neonpulse.nomora`.
   - Wait for Swift Package Manager (`ios/App/CapApp-SPM/Package.swift`) to resolve packages, then build/test on iPhone & iPad simulators and a physical device.
   - Optionally add `GoogleService-Info.plist` (matching `ir.neonpulse.nomora`) if enabling native Google Sign-In on iOS.
4. **Live Web/PWA smoke test**: Deploy `dist/` over HTTPS (see `WEB_DEPLOYMENT.md` and `PWA_INSTALLATION.md`), verify `manifest.webmanifest` and `sw.js` return `200 OK`, test install prompts on Android Chrome/Edge and iOS Safari, and confirm offline reload and browser refresh work on the deployed origin.
5. **Peer dependency alignment (optional future upgrade)**: Either keep `npm install --legacy-peer-deps` on Capacitor 8, or plan a dedicated Capacitor 9 upgrade together with `@capacitor-firebase/authentication@9.0.0`.
