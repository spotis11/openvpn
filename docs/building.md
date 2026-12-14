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

`.github/workflows/ci.yml` runs the core and desktop tests on Node, builds the
Android debug APK, and packages the desktop installers (NSIS, DMG, AppImage,
DEB) on a Windows/macOS/Linux matrix. `.github/workflows/release.yml` builds the
same artifacts and attaches them to a published GitHub release.
