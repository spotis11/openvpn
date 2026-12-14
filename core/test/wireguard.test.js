import test from "node:test";
import assert from "node:assert/strict";
import {
  parseWireGuardConfig,
  serializeWireGuardConfig,
  parseEndpoint,
  redactSecrets,
} from "../src/index.js";

const SAMPLE = `[Interface]
# laptop
PrivateKey = cHJpdmF0ZS1rZXk=
Address = 10.7.0.2/32, fd00::2/128
DNS = 1.1.1.1, 9.9.9.9
MTU = 1420

[Peer]
PublicKey = cHVibGljLWtleQ==
Endpoint = vpn.example.com:51820
AllowedIPs = 0.0.0.0/0, ::/0
PersistentKeepalive = 25
`;

test("parses a full WireGuard profile", () => {
  const profile = parseWireGuardConfig(SAMPLE);
  assert.equal(profile.iface.privateKey, "cHJpdmF0ZS1rZXk=");
  assert.deepEqual(profile.iface.address, ["10.7.0.2/32", "fd00::2/128"]);
  assert.deepEqual(profile.iface.dns, ["1.1.1.1", "9.9.9.9"]);
  assert.equal(profile.iface.mtu, 1420);
  assert.equal(profile.peer.endpoint, "vpn.example.com:51820");
  assert.deepEqual(profile.peer.allowedIps, ["0.0.0.0/0", "::/0"]);
  assert.equal(profile.peer.persistentKeepalive, 25);
});

test("serialization round-trips", () => {
  const once = parseWireGuardConfig(SAMPLE);
  const twice = parseWireGuardConfig(serializeWireGuardConfig(once));
  assert.deepEqual(twice, once);
});

test("rejects profiles with missing required fields", () => {
  assert.throws(
    () => parseWireGuardConfig("[Interface]\nPrivateKey = x=\n"),
    /missing WireGuard field\(s\): Interface.Address, Peer.PublicKey, Peer.Endpoint, Peer.AllowedIPs/,
  );
});

test("parseEndpoint handles IPv4, hostnames and bracketed IPv6", () => {
  assert.deepEqual(parseEndpoint("vpn.example.com:51820"), { host: "vpn.example.com", port: 51820 });
  assert.deepEqual(parseEndpoint("1.2.3.4:1194"), { host: "1.2.3.4", port: 1194 });
  assert.deepEqual(parseEndpoint("[2001:db8::1]:51820"), { host: "2001:db8::1", port: 51820 });
  assert.throws(() => parseEndpoint("no-port"), /invalid endpoint/);
  assert.throws(() => parseEndpoint("host:99999"), /invalid endpoint port/);
});

test("redactSecrets hides private and preshared keys only", () => {
  const redacted = redactSecrets(SAMPLE);
  assert.ok(!redacted.includes("cHJpdmF0ZS1rZXk="));
  assert.match(redacted, /PrivateKey = cHJp…redacted/);
  assert.match(redacted, /PublicKey = cHVibGljLWtleQ==/);
  assert.match(redacted, /Endpoint = vpn\.example\.com:51820/);
});
