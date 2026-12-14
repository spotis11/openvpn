import { EventEmitter } from "node:events";
import { ConnectionMachine, resolveGateway } from "@openvpn/core";
import { createDemoEngine, createOpenVpnEngine, createWireGuardEngine } from "./engines.js";

/**
 * Owns the connection lifecycle on desktop. Electron-agnostic so it can be
 * exercised headlessly in tests.
 *
 * Emits "event" objects:
 *   { type: "state", state, event, previous, at }
 *   { type: "log", level: "info" | "error" | "success", message, at }
 *   { type: "stats", stats, at }
 */
export class TunnelManager extends EventEmitter {
  #machine = new ConnectionMachine();
  #gateways;
  #mode;
  #configs;
  #gateway = null;
  #engineId = null;
  #cleanup = null;
  #statsTimer = null;
  #connectedAt = 0;
  #stats = { rx: 0, tx: 0, latencyMs: null, durationMs: 0, live: false };

  /**
   * @param {{ gateways?: import("@openvpn/core").Gateway[], mode?: "demo" | "live", wireguardConfig?: string, openvpnConfig?: string }} [options]
   */
  constructor({ gateways = [], mode = "demo", wireguardConfig = "", openvpnConfig = "" } = {}) {
    super();
    this.#gateways = gateways;
    this.#mode = mode;
    this.#configs = { wireguard: wireguardConfig, openvpn: openvpnConfig };
    this.#machine.subscribe((state, detail) => {
      this.#emit({ type: "state", state, event: detail.event, previous: detail.previous });
    });
  }

  get state() {
    return this.#machine.state;
  }

  #emit(payload) {
    this.emit("event", { ...payload, at: Date.now() });
  }

  #log(level, message) {
    this.#emit({ type: "log", level, message });
  }

  status() {
    return {
      state: this.#machine.state,
      gateway: this.#gateway,
      engine: this.#engineId,
      mode: this.#mode,
      stats: { ...this.#stats, durationMs: this.#connectedAt ? Date.now() - this.#connectedAt : 0 },
    };
  }

  /** @param {import("@openvpn/core").Gateway[]} gateways */
  setGateways(gateways) {
    this.#assertIdle();
    this.#gateways = gateways;
  }

  /** @param {"demo" | "live"} mode */
  setMode(mode) {
    this.#assertIdle();
    if (mode !== "demo" && mode !== "live") throw new Error(`unknown mode: ${mode}`);
    this.#mode = mode;
  }

  /** @param {"wireguard" | "openvpn"} protocol @param {string} text */
  setConfig(protocol, text) {
    this.#assertIdle();
    this.#configs[protocol] = text;
  }

  #assertIdle() {
    if (this.#machine.state !== "disconnected") throw new Error("disconnect before changing settings");
  }

  /**
   * @param {string} countryCode ISO alpha-2.
   */
  async connect(countryCode) {
    if (!["disconnected", "error"].includes(this.#machine.state)) {
      throw new Error(`cannot connect while ${this.#machine.state}`);
    }
    const gateway = resolveGateway(countryCode, { gateways: this.#gateways, mode: this.#mode });
    if (!gateway) throw new Error("no gateway configured for this country in live mode");
    if (gateway.status === "demo" && this.#mode === "live") throw new Error("demo gateways cannot be dialed in live mode");

    this.#machine.send("connect");
    this.#gateway = gateway;
    this.#log("info", `openvpn 0.1.0 · ${this.#mode} mode`);
    this.#log("info", `location ${countryCode} · ${gateway.city} · ${gateway.protocol}`);

    try {
      const engine = await this.#pickEngine(gateway);
      this.#engineId = engine.id;
      const result = await engine.up({
        gateway,
        configText: this.#configs[gateway.protocol],
        emit: (level, message) => this.#log(level === "error" ? "error" : "info", message),
      });
      this.#cleanup = result.cleanup ?? null;
      this.#stats = { rx: 0, tx: 0, latencyMs: result.latencyMs ?? null, durationMs: 0, live: result.engine !== "demo" };
      this.#connectedAt = Date.now();
      this.#machine.send("ready");
      this.#startStats();
      this.#log("success", `tunnel up · ${result.engine}${result.note ? ` · ${result.note}` : ""}`);
      if (this.#mode === "demo") {
        this.#log("info", "demo mode forwards nothing; switch to live mode with your own gateway for real traffic");
      }
    } catch (error) {
      this.#machine.send("fail");
      this.#log("error", error instanceof Error ? error.message : String(error));
      this.#gateway = null;
      this.#engineId = null;
      throw error;
    }
    return this.status();
  }

  /**
   * @param {import("@openvpn/core").Gateway & { status: string }} gateway
   */
  async #pickEngine(gateway) {
    if (this.#mode === "demo") return createDemoEngine();
    if (gateway.protocol === "wireguard") {
      const engine = createWireGuardEngine();
      if (await engine.detect()) return engine;
      throw new Error("WireGuard tools not found. Install WireGuard (wg-quick/wireguard.exe) or use demo mode.");
    }
    const engine = createOpenVpnEngine();
    if (await engine.detect()) return engine;
    throw new Error("openvpn binary not found. Install OpenVPN or use demo mode.");
  }

  #startStats() {
    this.#stopStats();
    const simulated = this.#engineId === "demo";
    this.#statsTimer = setInterval(() => {
      if (simulated) {
        this.#stats.rx += Math.round(40_000 + Math.random() * 160_000);
        this.#stats.tx += Math.round(8_000 + Math.random() * 30_000);
      }
      const stats = { ...this.#stats, durationMs: Date.now() - this.#connectedAt };
      this.#emit({ type: "stats", stats });
    }, 1_000);
  }

  #stopStats() {
    if (this.#statsTimer) clearInterval(this.#statsTimer);
    this.#statsTimer = null;
  }

  async disconnect() {
    if (this.#machine.state === "connecting") {
      this.#machine.send("cancel");
      this.#gateway = null;
      this.#log("info", "connection cancelled");
      return this.status();
    }
    if (this.#machine.state !== "connected") return this.status();
    this.#machine.send("disconnect");
    this.#stopStats();
    try {
      if (this.#cleanup) await this.#cleanup();
    } catch (error) {
      this.#log("error", error instanceof Error ? error.message : String(error));
    }
    this.#cleanup = null;
    this.#engineId = null;
    this.#gateway = null;
    this.#connectedAt = 0;
    this.#stats = { rx: 0, tx: 0, latencyMs: null, durationMs: 0, live: false };
    this.#machine.send("done");
    this.#log("info", "tunnel down");
    return this.status();
  }

  dispose() {
    this.#stopStats();
    if (this.#cleanup) {
      this.#cleanup().catch(() => {});
      this.#cleanup = null;
    }
    this.removeAllListeners();
  }
}
