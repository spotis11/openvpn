# @openvpn/core

Platform-neutral model shared by the desktop shell and mirrored in Kotlin on
Android. Plain ESM JavaScript with JSDoc types so it runs on Node, in Electron
and in tests without a build step.

```
countries.js   generated: every ISO 3166 country
gateways.js    generated: example gateways
servers.js     search, region grouping, gateway resolution
wireguard.js   .conf parsing, serialization, secret redaction
state.js       connection finite state machine
format.js      bytes / duration / latency formatting
```

```bash
cd core
node --test
```
