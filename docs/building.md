# building

## Desktop (Windows, macOS, Linux)

```bash
cd desktop
npm install
npm start        # Electron window
node --test      # headless tunnel-manager tests
npm run dist:win # or dist:mac / dist:linux
```

Node 22+ and npm are required. Packaging uses electron-builder; installers land
in `desktop/release/`.

## Android

Android 8.0 (API 26) or newer. The project targets SDK 35 and needs JDK 17.

```bash
cd android
gradle assembleDebug
```

There is no Gradle wrapper in the repository; use Android Studio, or Gradle
8.11.1+ with the Android SDK installed (`ANDROID_HOME`). CI does this on every
push.

## Core and catalogs

```bash
node --test core/test     # shared model tests
node scripts/make-catalogs.mjs   # regenerate platform catalogs from data/
node scripts/make-brand.mjs     # regenerate the pixel identity
```

## CI

`ci/ci.yml` runs the core and desktop tests on Node, then builds the Android
debug APK with Gradle and uploads it as an artifact. `ci/release.yml` attaches
the APK and a web preview to a published GitHub release.

GitHub only accepts updates to `.github/workflows` from a token with the
`workflow` scope; the current token does not have it, so the definitions live in
`ci/`. Enable them with:

```bash
gh auth refresh -h github.com -s workflow
mkdir -p .github/workflows
cp ci/ci.yml ci/release.yml .github/workflows/
git add .github/workflows && git commit -m "ci: enable workflows" && git push
```
