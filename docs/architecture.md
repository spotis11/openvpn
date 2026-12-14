# architecture

```
                        data/countries.json  data/gateways.json
                                   │
                     scripts/make-catalogs.mjs
              ┌────────────────────┼────────────────────┐
              ▼                    ▼                    ▼
        core/src/*.js     desktop/renderer/*.js   android/.../Countries.kt
              │                    │                    │
              ▼                    ▼                    ▼
    ┌─────────────────┐  ┌──────────────────┐  ┌──────────────────────┐
    │ core            │  │ desktop (Electron)│  │ android (Compose)    │
    │ servers         │  │ renderer UI       │  │ MainViewModel        │
    │ wireguard parse │  │ preload (IPC)     │  │ VpnSession bus       │
    │ state machine   │  │ main.js           │  │ OpenVpnService       │
    │ format          │  │ TunnelManager     │  │ Phase / stats / logs │
    └─────────────────┘  │  ├ demo engine   │  └──────────────────────┘
                         │  ├ wireguard     │
                         │  └ openvpn       │
                         └──────────────────┘
```

## One catalog, three renderers

`data/countries.json` is the single source of truth (249 ISO 3166 entries,
fetched by `scripts/fetch-countries.mjs`). `scripts/make-catalogs.mjs` fans it
out to the core ESM model, the Electron renderer (classic globals, because the
sandboxed renderer loads from `file://`) and Kotlin for Android. Never edit the
generated files directly.

## Desktop process model

- **renderer** (`renderer/app.js`) has no Node access. It renders the UI and
  calls `window.openvpn.*` exposed by the preload bridge.
- **preload** (`preload.cjs`) is the only bridge: a narrow, explicit IPC API.
- **main** (`main.js`) owns settings, the tunnel manager and the engines.
  Secrets stay here; the renderer only receives redacted summaries.

`TunnelManager` wraps the `ConnectionMachine` from core:

```
disconnected ──connect──▶ connecting ──ready──▶ connected
      ▲                        │                   │
      │                     fail/cancel        disconnect
      │                        ▼                   ▼
      └──────── reset ────── error ◀──fail── disconnecting
                                              │ done
                                              ▼
                                         disconnected
```

## Android process model

`MainViewModel` starts `OpenVpnService` with an intent (`CONNECT` /
`DISCONNECT`). The foreground service is the single writer of
`VpnSession.phase`, `gateway`, `stats` and logs; the UI collects them through
StateFlow. This keeps configuration changes and backgrounding harmless.

## Engines

| Engine | Where | What it does |
| --- | --- | --- |
| `demo` | both shells | Simulates a session. **Never** establishes a TUN interface, so it cannot capture or black-hole traffic. |
| `wireguard` | desktop only (v0.1) | Writes the profile to a 0600 temp file and runs the system `wg-quick` / `wireguard.exe`. Needs a gateway and privileges. |
| `openvpn` | desktop only (v0.1) | Spawns the system `openvpn` process with the imported profile. |
| packet engine | Android, future | Plug in at `OpenVpnService.startEngine()`, build with `VpnService.Builder` and pump packets. |

The app must never pretend a demo session is a tunnel: every surface labels it,
and no interface is created in demo mode.

## Trust boundaries

1. Country/flag metadata is public data.
2. Gateway entries in the repo are examples on the reserved `.example` domain.
   Only a gateway the user adds is dialable.
3. Profiles contain private keys, so they live in local storage and are
   redacted (`core/src/wireguard.js · redactSecrets`) before display.
4. There is no telemetry, account system or analytics in this repository.
