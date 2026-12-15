<img width="2048" height="1152" alt="openvpn_opencode_cutout" src="https://github.com/user-attachments/assets/f0b08490-66fe-46ac-a6cb-4ce25b6fef91" />



# openvpn

A monochrome, open-source VPN client for **Windows, macOS, Linux and Android**.
Pixel shield, terminal-grade UI, zero color noise.

> **Status: v0.1.0 developer preview.** The UI, country catalog, profile
> handling and connection control plane are complete. Production tunneling
> needs a gateway you operate or trust, plus a native packet engine on Android
> (see the roadmap below). No VPN servers are included.

## Platforms

| Platform | Shell | State |
| --- | --- | --- |
| Windows / macOS / Linux | Electron + system WireGuard/OpenVPN | UI + live tunneling when the system tools and a gateway are configured |
| Android 8+ | Kotlin + Jetpack Compose + `VpnService` | UI + service lifecycle; demo engine only in v0.1 |
| Web preview | renderer only | Runs the desktop UI with a simulated API |

## Features

- All **249** ISO 3166 countries and territories, searchable by name, capital,
  region or code.
- Monochrome design system: pixel shield, 1px rules, monospace type, dark mode.
- Pluggable tunnel engines behind one connection state machine.
- Desktop installers for Windows (NSIS), macOS (DMG), Linux (AppImage + DEB).
- WireGuard `.conf` parsing with validation and secret redaction.
- Local-only profiles and gateways. No accounts, analytics or telemetry.
- Reproducible brand and country assets generated from text grids.

## Quick start

```bash
# desktop (needs Node 22+)
cd desktop && npm install && npm start

# android (needs JDK 17 + Android SDK, or Android Studio)
cd android && gradle assembleDebug

# shared core tests
node --test core/test
```

## Repository layout

| Path | What it is |
| --- | --- |
| `core/` | Shared ESM model: countries, gateways, profiles, state machine, tests |
| `desktop/` | Electron app for Windows, macOS and Linux |
| `android/` | Kotlin + Compose app with a foreground `VpnService` |
| `data/` | Single source of truth for countries and example gateways |
| `brand/` | Pixel shield, wordmark, lockup and design tokens |
| `scripts/` | Country fetcher, catalog and brand generators |
| `docs/` | Architecture, build, privacy and design notes |

## Roadmap

- Android: WireGuard/OpenVPN packet engine behind `OpenVpnService.startEngine()`.
- Desktop: live throughput and latency from the engine instead of placeholder
  stats; signed installers.
- Shared: gateway health checks, latency-based selection, split tunneling.

## License

MIT. See [LICENSE](LICENSE) and [NOTICE](NOTICE). This project is independent and
not affiliated with OpenVPN Inc.
