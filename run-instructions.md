# 1. (Optional) Verify TypeScript
cd D:\fuelio\mobile
npm run typecheck

# 2. Build the release APK (~1–3 min for JS/UI changes)
cd D:\fuelio\mobile\android
$env:NODE_ENV="production"; .\gradlew assembleRelease --console=plain

# 3. Install onto your connected phone
adb install -r "D:\fuelio\mobile\android\app\build\outputs\apk\release\app-release.apk"