# privacy

openvpn is a client, not a service. This repository ships no servers, no
accounts and no telemetry.

## What stays on your device

- Imported WireGuard / OpenVPN profiles (private keys included).
- Custom gateway hostnames and ports.
- UI preferences (mode, last selected country).

Desktop: `settings.json` in Electron's `userData` directory, mode 0600 where the
OS supports it. Android: `SharedPreferences` in private app storage
(`MODE_PRIVATE`), excluded from cloud backup (`android:allowBackup="false"`).

## What is never collected

- No analytics, crash reporting or advertising SDKs.
- No account identifiers.
- No logs uploaded anywhere.

## What the renderer sees

Stored profiles are never sent to the Electron renderer. It only receives
redacted summaries (endpoint, address, allowed IPs, DNS). On Android the UI
shows the same kind of summary. `core/src/wireguard.js · redactSecrets` exists
for any log path that might touch a profile.

## Demo vs live

Demo sessions do not create a network interface and forward no packets. They
exist so the interface can be explored safely.

Live sessions hand traffic to software you installed (WireGuard or OpenVPN) and
to a gateway you configured. Your traffic then leaves the machine through that
tunnel, and the gateway operator can see it. Choose a gateway you trust; this
project does not run one for you.

## Permissions

Android declares `INTERNET`, `ACCESS_NETWORK_STATE`, foreground-service
permissions and `POST_NOTIFICATIONS`. The VPN service uses Android's
`BIND_VPN_SERVICE` permission; the system shows its key indicator whenever a
real interface is active.
