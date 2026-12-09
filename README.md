# Neon Pulse: Number Rush

A bilingual (English / Persian RTL) neon reflex puzzle arcade built with React 19, TypeScript, Vite and Capacitor 8. The Android app is an offline-first native wrapper around the game.

## Game modes

- **Neon Number Rush** — scan and tap number sequences across geometric arenas.
- **Shadow Memory Grid** — memorize number patterns before the tiles disappear.
- **Sudden Death** — solve targets before the countdown expires.
- **Color Pulse** — follow changing even/odd rules with clear visual cues.
- **Rule Switch** — adapt to changing shape, range and parity rules.

The game includes progressive difficulty, daily challenges, player progression, local leaderboards, accessibility settings, reduced motion, high contrast, sound controls and English/Persian interface support.

## Android APK (download and install)

Every push to `main`, and every manual run, starts the **Build Android APK** workflow.

1. Open the repository's **Actions** tab.
2. Select **Build Android APK** and open the latest successful run.
3. In **Artifacts**, download `Neon-Pulse-Android-debug`.
4. Extract the ZIP and install `app-debug.apk` on your Android phone.

This is a debug APK for testing. Android may ask you to allow installation from your browser or file manager. The APK is not a Play Store / Cafe Bazaar signed production release.

## Local development

Requirements: Node.js 20+ or Bun, and Android Studio / Android SDK for local Android builds.

```bash
bun install
bun run lint
bun test
bun run build
bunx cap sync android
```

Run the web development server:

```bash
bun run dev
```

Build a debug APK locally (Android SDK and Java 21 required):

```bash
cd android
./gradlew assembleDebug
```

The APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`.

## Offline-first behavior

The core single-player game, progress, settings and local scores work on-device. Optional account, database, analytics and online leaderboard features require a separately configured backend; they are not needed to install or test the Android game. No ArvanCloud deployment or credentials are required.

## Project structure

- `src/` — React UI, game engines, local storage and services.
- `android/` — Capacitor Android project.
- `tests/` — score validation, game calculations and deterministic daily challenge tests.
- `.github/workflows/android-apk.yml` — automated Android debug APK build.

## Notes

- Do not commit private signing keys, service-account files, database passwords or API secrets.
- The generated debug APK is intended for device testing. A production release should use a private upload keystore and a separately configured signing workflow.


## Pre-release AI game testing

See [docs/NOMORA_QA.md](docs/NOMORA_QA.md) for the Nomora Android AI playtesting workflow, setup secrets, report collection and limitations.
