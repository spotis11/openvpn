# changelog

## 0.1.0 - 2026-12-14

First developer preview.

### Added

- Shared core: full ISO 3166 country catalog (249 entries), region grouping,
  search, gateway resolution, WireGuard profile parsing/serialization, secret
  redaction, connection state machine, formatting helpers, 16 unit tests.
- Desktop: Electron shell for Windows/macOS/Linux with the monochrome
  opencode-inspired UI, all-country search, session log, settings, gateway and
  profile management, plus demo/WireGuard/OpenVPN tunnel engines. Packages as
  NSIS (Windows), DMG (macOS) and AppImage/DEB (Linux).
- Android: Kotlin + Jetpack Compose app with the same monochrome language,
  country picker, session log, foreground `VpnService`, session bus and local
  profile/gateway storage (demo engine in this release).
- Brand: reproducible pixel shield, wordmark, lockup and design tokens.
- CI: Node tests, Android APK build, release workflow.

### Notes

- No VPN servers are included. Gateways in the repository are examples on the
  reserved `.example` domain.
- The Android packet engine is not implemented yet; the demo session forwards
  nothing and says so.
