# Android Release Build & Rewarded Ads Integration Guide

## 1. Prerequisites on Build Machine
This workspace runs on Linux without a local JDK / Android SDK. To compile the signed `.apk` or `.aab` for Cafe Bazaar on your developer workstation:
- **Node.js** `>= 22.0.0`
- **JDK 17 or 21** (`JAVA_HOME` configured)
- **Android SDK** (Platform 35/36, Build-Tools, Platform-Tools via Android Studio)

## 2. Build & Sync Web Bundle into Android
```bash
npm install
npm test
npm run lint
npm run build
npx cap sync android
```
All static assets including bundled offline `Vazirmatn` `.woff2` fonts are copied into:
`android/app/src/main/assets/public/`

## 3. Configure Release Signing Keystore
1. Generate an upload/release keystore (keep it strictly outside Git):
   ```bash
   keytool -genkey -v -keystore android/release-keystore.jks \
     -keyalg RSA -keysize 2048 -validity 10000 -alias neonpulse
   ```
2. Copy `android/keystore.properties.example` to `android/keystore.properties` (already in `.gitignore`):
   ```properties
   storeFile=release-keystore.jks
   storePassword=YOUR_STRONG_STORE_PASSWORD
   keyAlias=neonpulse
   keyPassword=YOUR_STRONG_KEY_PASSWORD
   ```

## 4. Build Release APK & App Bundle (AAB)
```bash
cd android
./gradlew clean assembleRelease bundleRelease
```
Outputs:
- Signed APK (Cafe Bazaar): `android/app/build/outputs/apk/release/app-release.apk`
- Signed AAB (optional): `android/app/build/outputs/bundle/release/app-release.aab`

## 5. Connecting a Real Rewarded Ad SDK (Tapsell Plus / AdMob / Bazaar Ads)
The rewarded ad subsystem is cleanly isolated in:
- `src/engines/ads/rewardedAdEngine.ts` — placement catalog, daily cap (`8/day`), `10s` cooldown, duplicate transaction protection, and save mutation.
- `src/services/ads/adService.ts` — provider adapter (`RewardedAdConfig`, `VITE_REWARDED_AD_TEST_MODE`, `VITE_REWARDED_AD_APP_ID`, `VITE_REWARDED_AD_PLACEMENT_*`).
- `src/components/ads/RewardedAdModal.tsx` — player-initiated modal UI pausing/resuming audio and handling offline/skipped/failed states.

To wire a native Capacitor ad plugin (e.g., Tapsell Plus or Capacitor AdMob) before production distribution:
1. Install your chosen Capacitor ad plugin inside the project and `npx cap sync android`.
2. In `src/services/ads/adService.ts`, set `testMode = false` for production builds (via `VITE_REWARDED_AD_TEST_MODE=false`) and implement `loadNativeRewardedAd()` + `showNativeRewardedAd()` calling the plugin's non-personalized rewarded API (`nonPersonalizedAds: true`).
3. Ensure the native plugin resolves `'completed'` ONLY when its `onUserEarnedReward` callback fires, `'skipped'` when closed early, `'failed'` on load/show error, and `'offline'` when `navigator.onLine === false`.
4. **Never add banner ads, interstitial ads, or forced ad calls.**
