# openvpn android

Kotlin + Jetpack Compose client for Android 8.0+ (API 26).

## Build

The project has no Gradle wrapper checked in (CI provisions Gradle). Locally,
open the `android/` folder in Android Studio, or with Gradle 8.11.1+:

```bash
cd android
gradle assembleDebug
```

The debug APK lands in `app/build/outputs/apk/debug/app-debug.apk`.

## Architecture

```
MainActivity          edge-to-edge Compose host, notification permission
MainViewModel         catalog/search/settings + collects the session bus
vpn/OpenVpnService    foreground VpnService, owns the session lifecycle
vpn/VpnSession        in-process StateFlow bus (phase, gateway, stats, logs)
vpn/Phase             disconnected → connecting → connected → disconnecting
ui/                   monochrome Compose screens (App, Sheets, theme)
data/                 generated countries + gateways, profile parsers
```

## What v0.1 does

- All 249 ISO countries/territories, searchable by name, capital, region or code.
- A foreground `VpnService` session with notification controls and a session log.
- The **demo engine**: it never calls `VpnService.Builder.establish()`, so no
  traffic is captured and nothing can be black-holed. The UI says so.
- Profile and gateway management stored in private app storage.

A real packet engine (WireGuard or OpenVPN via a native library) plugs into
`OpenVpnService.startEngine()`. Until then the app does not claim to tunnel.
