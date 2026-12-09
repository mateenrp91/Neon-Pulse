#!/usr/bin/env bash
# Builds an APK that installs on an emulator, for any supported framework.
# Usage: bash scripts/build/android.sh <app dir> <framework|auto>
# Env (optional): BUILD_COMMAND + ARTIFACT (custom build or prebuilt app),
#   BUILD_ARGS / BUILD_ARGS_SECRET (extra arguments: scripts/build/args.sh)
# Output: $GITHUB_WORKSPACE/app.apk. Build output is kept in results/build-android.log.
set -uo pipefail
ROOT=${GITHUB_WORKSPACE:-$PWD}; mkdir -p "$ROOT/results"; LOG="$ROOT/results/build-android.log"
cd "$1" || exit 1
FW=$2; [ "$FW" = auto ] && FW=$(bash "$ROOT/scripts/build/detect.sh")
echo "Framework: $FW"
q() { "$@" >>"$LOG" 2>&1; }
fail() { echo "::error::Android build failed ($FW): see the encrypted build log"; exit 1; }
# This repo uses bun.lock (not package-lock.json). npm ci cannot consume it, and
# npm's strict optional-peer resolution rejects Firebase 13 vs the Capacitor plugin's
# optional Firebase 12 peer. Use npm's compatible peer mode for this CI-only install.
npm_install() {
  [ -f package.json ] || return 0
  if [ -f package-lock.json ] || [ -f npm-shrinkwrap.json ]; then
    q npm ci --legacy-peer-deps || q npm install --legacy-peer-deps || return 1
  else
    q npm install --legacy-peer-deps --no-audit --no-fund || return 1
  fi
}
apk() { find "${1:-.}" -path "*build/outputs/apk/*$2*/*.apk" -not -name '*androidTest*' -not -name '*unaligned*' | head -1; }

. "$ROOT/scripts/build/args.sh"; BUILD_ARGV=()
if [ -n "${BUILD_COMMAND:-}" ]; then
  [ -n "${BUILD_ARGS:-}${BUILD_ARGS_SECRET:-}" ] && echo "::warning::build_args is ignored with a custom android_build command"
  FW=custom; q bash -c "$BUILD_COMMAND" || fail; OUT=${ARTIFACT:?ARTIFACT (path of the .apk) is required with BUILD_COMMAND}
else build_args || exit 1; case "$FW" in
  flutter)
    . "$ROOT/scripts/build/flutter_sdk.sh"; flutter_sdk || fail
    q flutter pub get || fail
    q flutter build apk --debug --target-platform android-x64 ${BUILD_ARGV[@]+"${BUILD_ARGV[@]}"} || fail
    OUT=$(ls build/app/outputs/flutter-apk/*debug*.apk 2>/dev/null | head -1) ;;
  expo)
    npm_install || fail; q env CI=1 npx expo prebuild --platform android --no-install || fail
    (cd android && q ./gradlew assembleRelease -PreactNativeArchitectures=x86_64 --build-cache ${BUILD_ARGV[@]+"${BUILD_ARGV[@]}"}) || fail; OUT=$(apk android release) ;;
  react-native)
    npm_install || fail; (cd android && q ./gradlew assembleRelease -PreactNativeArchitectures=x86_64 --build-cache ${BUILD_ARGV[@]+"${BUILD_ARGV[@]}"}) || fail; OUT=$(apk android release) ;;
  capacitor)
    npm_install || fail
    q npm run build --if-present || fail
    q npx cap sync android || fail
    (cd android && q ./gradlew assembleDebug --build-cache ${BUILD_ARGV[@]+"${BUILD_ARGV[@]}"}) || fail; OUT=$(apk android debug) ;;
  nativescript)
    npm_install || fail
    command -v ns >/dev/null || q npm install -g nativescript || fail
    q ns build android ${BUILD_ARGV[@]+"${BUILD_ARGV[@]}"} || fail
    OUT=$(apk platforms/android debug) ;;
  maui)
    TF=$(grep -ohE 'net[0-9.]+-android' ./*.csproj | head -1)
    q dotnet workload install maui-android && q dotnet publish -f "$TF" -c Release -p:AndroidPackageFormat=apk -o "$RUNNER_TEMP/maui" ${BUILD_ARGV[@]+"${BUILD_ARGV[@]}"} || fail
    OUT=$(find "$RUNNER_TEMP/maui" -name '*-Signed.apk' | head -1) ;;
  kmp|native)
    D=.; [ -x ./gradlew ] || D=android
    (cd "$D" && chmod +x gradlew && q ./gradlew assembleDebug --build-cache ${BUILD_ARGV[@]+"${BUILD_ARGV[@]}"}) || fail; OUT=$(apk "$D" debug) ;;
  *) echo "::error::Unknown framework $FW"; exit 1 ;;
esac; fi
[ -n "${OUT:-}" ] && [ -f "$OUT" ] || { echo "::error::No APK found after the $FW build"; exit 1; }
cp "$OUT" "$ROOT/app.apk"; echo "APK ready ($FW)"
