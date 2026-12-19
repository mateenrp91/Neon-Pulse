# Nomora — PWA Installation Guide

Nomora is configured as an installable Progressive Web App (PWA) using `vite-plugin-pwa` (Workbox). When installed, it launches in `standalone` mode with the `#050814` Nomora theme and offline-ready cached assets.

## What Is Included

- **Web App Manifest**: `dist/manifest.webmanifest`
  - Name / Short Name: `Nomora`
  - Display: `standalone`
  - Theme & Background Color: `#050814`
  - Icons: `pwa-192x192.png` (`any`), `pwa-512x512.png` (`any`), `pwa-maskable-512x512.png` (`maskable` with safe-zone padding)
  - iOS Home Screen Icon: `apple-touch-icon.png` (180×180 opaque PNG)
- **Service Worker**: `dist/sw.js`
  - Precaches the app shell (37 unique entries, 0 duplicates: `index.html`, JS, CSS, self-hosted Vazirmatn fonts, images, manifest, and icons).
  - Uses `skipWaiting`, `clientsClaim`, and `cleanupOutdatedCaches` so new deployments activate immediately and old caches do not block updates.
  - Uses `index.html` as navigation fallback (excluding `/api/*`).
  - Explicitly uses `NetworkOnly` for `/api/*`, `firebaseapp.com`, `firebaseio.com`, `googleapis.com`, `identitytoolkit.googleapis.com`, and `securetoken.googleapis.com` so sensitive user data and auth requests are never cached.
  - Skips registration automatically inside native Capacitor Android and iOS apps.
- **In-App Install Prompt**: Available inside **Settings** when opened in a supported browser (automatically hidden when already installed or running natively).
- **Offline Indicator**: Displays a non-intrusive badge when the device loses connectivity.

## Installing on Android (Chrome / Edge)

1. Open the deployed HTTPS URL of Nomora in Chrome or Edge.
2. Either tap the browser **Install app** prompt, or open **Settings → Install App** inside Nomora.
3. Confirm installation. Nomora will appear on your home screen and launch in standalone mode.

## Installing on iPhone & iPad (Safari)

iOS Safari does not display the automatic `beforeinstallprompt` dialog.

1. Open the deployed HTTPS URL of Nomora in **Safari** (required on iOS for Home Screen PWA installation).
2. Tap the **Share** button in the Safari toolbar (or open **Settings → Install on iOS** inside Nomora for the quick guide).
3. Scroll down and tap **Add to Home Screen**.
4. Confirm by tapping **Add**.

## Installing on Desktop (Chrome / Edge)

1. Open the deployed HTTPS URL of Nomora.
2. Click the install icon in the address bar, or open **Settings → Install App** inside Nomora.
3. Confirm to install Nomora as a standalone app window.

## Troubleshooting

- **Install option not shown**: Verify the site is served over HTTPS, `manifest.webmanifest` and `sw.js` return `200 OK`, and the app is not already installed.
- **Offline play**: Open the app once while online so the service worker finishes precaching assets. All local single-player modes, scores, and progression continue working offline.
- **Cross-device data**: Local browser storage (IndexedDB / `localStorage`) is isolated per device and browser; installing the PWA does not automatically sync local saves across devices.
