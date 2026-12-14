# openvpn

A monochrome, open-source VPN client for **Windows, macOS, Linux and Android**.

```
  ██████
 ████████
██░░░░░░██
██░█░░█░██
██░░██░░██     openvpn
██░░██░░██     privacy, in grayscale.
 ██░░░░██
  ██████
```

- Pixel-shield identity, terminal-grade UI, zero color noise.
- One shared country catalog (all ISO 3166 countries) across every platform.
- Pluggable tunnel engines: WireGuard, OpenVPN and a safe demo mode.
- Native Android `VpnService`, Electron desktop shell for Windows/macOS/Linux.

> **Status:** v0.1.0 is a developer preview. The UI and connection control
> plane are complete; production tunneling requires a gateway you operate or
> trust, and the native engine integration described in `docs/architecture.md`.

## Quick start

```bash
# desktop (Windows/macOS/Linux)
cd desktop && npm install && npm start

# android
cd android && ./gradlew assembleDebug
```

## Repository layout

| Path | What it is |
| --- | --- |
| `core/` | Shared TypeScript model: countries, gateways, profiles, state machine |
| `desktop/` | Electron app for Windows, macOS and Linux |
| `android/` | Kotlin + Jetpack Compose app with a native `VpnService` |
| `data/` | Single source of truth for countries and example gateways |
| `brand/` | Pixel shield, wordmark, design tokens |
| `scripts/` | Code generators and the country-data fetcher |
| `docs/` | Architecture, build and privacy notes |

## License

MIT. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
