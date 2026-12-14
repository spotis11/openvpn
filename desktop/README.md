# openvpn desktop

Electron client for **Windows, macOS and Linux**. The renderer is a sandboxed,
framework-free monochrome UI; the main process owns the tunnel.

## Run

```bash
npm install
npm start
```

## Test

```bash
npm install --ignore-scripts   # links @openvpn/core, skips the Electron binary
node --test
```

## Package

```bash
npm run dist:win     # NSIS installer
npm run dist:mac     # dmg
npm run dist:linux   # AppImage + deb
```

## How connections work

| Mode | Engine | What happens |
| --- | --- | --- |
| demo | `tunnel/engines.js · createDemoEngine` | Simulated session. Nothing is forwarded. |
| live | WireGuard | Needs `wg-quick` (macOS/Linux) or `wireguard.exe` (Windows) plus an imported profile and a gateway. |
| live | OpenVPN | Needs the `openvpn` binary plus an imported profile and a gateway. |

Gateways in the repository are examples on the reserved `.example` domain.
Add your own gateway in **settings → gateway** or point the profile at your
server. Running the tunnel usually requires administrator/root privileges.

Profiles are stored in Electron's `userData` directory as `settings.json`
(owner-only permissions where the OS supports it). The renderer only receives
redacted summaries.
