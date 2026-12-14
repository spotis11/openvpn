import test from "node:test";
import assert from "node:assert/strict";
import { TunnelManager } from "../tunnel/manager.js";
import { EXAMPLE_GATEWAYS } from "@openvpn/core";

const makeManager = (options = {}) =>
  new TunnelManager({ gateways: EXAMPLE_GATEWAYS, mode: "demo", ...options });

test("demo mode connects any country and disconnects cleanly", async () => {
  const manager = makeManager();
  const events = [];
  manager.on("event", (event) => events.push(event));

  const connected = await manager.connect("JP");
  assert.equal(connected.state, "connected");
  assert.equal(connected.gateway.country, "JP");
  assert.equal(connected.engine, "demo");
  assert.ok(connected.stats.latencyMs > 0);
  assert.ok(events.some((e) => e.type === "log" && /simulated/.test(e.message)));
  assert.ok(events.some((e) => e.type === "state" && e.state === "connected"));

  const disconnected = await manager.disconnect();
  assert.equal(disconnected.state, "disconnected");
  assert.equal(disconnected.gateway, null);
  manager.dispose();
});

test("live mode refuses to dial without a usable engine or gateway", async () => {
  const manager = makeManager({ mode: "live" });
  await assert.rejects(() => manager.connect("JP"), /no usable wireguard engine|WireGuard tools not found|no gateway/);
  assert.equal(manager.state, "error");
  manager.dispose();
});

test("settings cannot change mid-session", async () => {
  const manager = makeManager();
  await manager.connect("DE");
  assert.throws(() => manager.setMode("live"), /disconnect/);
  assert.throws(() => manager.setGateways([]), /disconnect/);
  await manager.disconnect();
  manager.setMode("live");
  manager.dispose();
});

test("unknown countries are rejected without leaving the idle state", async () => {
  const manager = makeManager();
  await assert.rejects(() => manager.connect("ZZ"), /no gateway/);
  assert.equal(manager.state, "disconnected");
  manager.dispose();
});
