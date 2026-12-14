import { app, BrowserWindow, dialog, ipcMain, shell } from "electron";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { COUNTRIES, EXAMPLE_GATEWAYS, parseWireGuardConfig, regions } from "@openvpn/core";
import { TunnelManager } from "./tunnel/manager.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DEFAULTS = { mode: "demo", configs: { wireguard: "", openvpn: "" }, gateways: [] };

/** @type {BrowserWindow | null} */
let win = null;
/** @type {TunnelManager | null} */
let manager = null;
let settings = structuredClone(DEFAULTS);

const settingsPath = () => join(app.getPath("userData"), "settings.json");

function loadSettings() {
  try {
    const stored = JSON.parse(readFileSync(settingsPath(), "utf8"));
    return {
      ...structuredClone(DEFAULTS),
      ...stored,
      configs: { ...DEFAULTS.configs, ...(stored.configs ?? {}) },
      gateways: Array.isArray(stored.gateways) ? stored.gateways : [],
    };
  } catch {
    return structuredClone(DEFAULTS);
  }
}

function persistSettings() {
  mkdirSync(dirname(settingsPath()), { recursive: true });
  writeFileSync(settingsPath(), JSON.stringify(settings, null, 2), { mode: 0o600 });
}

/** Custom gateways first so a user gateway wins over an example one. */
function mergedGateways() {
  return [
    ...settings.gateways.map((g) => ({ ...g, source: "custom" })),
    ...EXAMPLE_GATEWAYS.map((g) => ({ ...g, source: "example" })),
  ];
}

function wireguardSummary(text) {
  if (!text) return { configured: false };
  try {
    const profile = parseWireGuardConfig(text);
    return {
      configured: true,
      endpoint: profile.peer.endpoint,
      address: profile.iface.address.join(", "),
      allowedIps: profile.peer.allowedIps.join(", "),
      dns: profile.iface.dns.join(", "),
    };
  } catch (error) {
    return { configured: true, invalid: error.message };
  }
}

function openvpnSummary(text) {
  if (!text) return { configured: false };
  const remote = /^\s*remote\s+(\S+)(?:\s+(\d+))?/m.exec(text);
  const proto = /^\s*proto\s+(\S+)/m.exec(text)?.[1] ?? "udp";
  if (!remote) return { configured: true, invalid: "missing remote directive" };
  return { configured: true, endpoint: `${remote[1]}:${remote[2] ?? 1194}`, protocol: proto };
}

function summaries() {
  return {
    wireguard: wireguardSummary(settings.configs.wireguard),
    openvpn: openvpnSummary(settings.configs.openvpn),
  };
}

function validateConfig(protocol, text) {
  if (typeof text !== "string" || !text.trim()) throw new Error("configuration is empty");
  if (protocol === "wireguard") {
    parseWireGuardConfig(text);
  } else if (protocol === "openvpn") {
    if (!/^\s*remote\s+\S+/m.test(text)) throw new Error("OpenVPN configuration needs a remote directive");
    if (!/^\s*dev\s+\S+/m.test(text)) throw new Error("OpenVPN configuration needs a dev directive");
  } else {
    throw new Error(`unknown protocol: ${protocol}`);
  }
}

const wrap = async (fn) => {
  try {
    return { ok: true, data: await fn() };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
};

function createManager() {
  manager = new TunnelManager({
    gateways: mergedGateways(),
    mode: settings.mode,
    wireguardConfig: settings.configs.wireguard,
    openvpnConfig: settings.configs.openvpn,
  });
  manager.on("event", (event) => win?.webContents.send("connection:event", event));
}

function syncManager() {
  if (!manager) return;
  manager.setGateways(mergedGateways());
  manager.setMode(settings.mode);
  manager.setConfig("wireguard", settings.configs.wireguard);
  manager.setConfig("openvpn", settings.configs.openvpn);
}

function registerIpc() {
  ipcMain.handle("catalog:snapshot", () => ({
    countries: COUNTRIES,
    regions: regions(),
    gateways: mergedGateways(),
    platform: process.platform,
    version: app.getVersion(),
    mode: settings.mode,
  }));

  ipcMain.handle("connection:status", () => manager?.status() ?? null);
  ipcMain.handle("connection:connect", (_event, countryCode) =>
    wrap(async () => {
      if (!manager) throw new Error("tunnel manager not ready");
      await manager.connect(String(countryCode ?? ""));
      return manager.status();
    }),
  );
  ipcMain.handle("connection:disconnect", () =>
    wrap(async () => {
      if (!manager) throw new Error("tunnel manager not ready");
      await manager.disconnect();
      return manager.status();
    }),
  );

  ipcMain.handle("settings:get", () => ({
    mode: settings.mode,
    gateways: settings.gateways,
    configs: summaries(),
  }));

  ipcMain.handle("settings:set-mode", (_event, mode) =>
    wrap(async () => {
      if (mode !== "demo" && mode !== "live") throw new Error("mode must be demo or live");
      manager?.setMode(mode);
      settings.mode = mode;
      persistSettings();
      return settings.mode;
    }),
  );

  ipcMain.handle("settings:save-config", (_event, { protocol, text }) =>
    wrap(async () => {
      validateConfig(protocol, text);
      manager?.setConfig(protocol, text);
      settings.configs[protocol] = text;
      persistSettings();
      return summaries()[protocol];
    }),
  );

  ipcMain.handle("settings:clear-config", (_event, protocol) =>
    wrap(async () => {
      if (!settings.configs[protocol]) throw new Error("nothing to clear");
      manager?.setConfig(protocol, "");
      settings.configs[protocol] = "";
      persistSettings();
      return summaries()[protocol];
    }),
  );

  ipcMain.handle("settings:set-gateway", (_event, gateway) =>
    wrap(async () => {
      const country = String(gateway?.country ?? "").toUpperCase();
      const host = String(gateway?.host ?? "").trim();
      const port = Number(gateway?.port);
      const protocol = gateway?.protocol === "openvpn" ? "openvpn" : "wireguard";
      if (!COUNTRIES.some((c) => c.code === country)) throw new Error("unknown country");
      if (!/^[a-z0-9.-]+$/i.test(host)) throw new Error("host must be a hostname or IP address");
      if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("port must be 1-65535");
      const entry = { country, host, port, protocol, city: String(gateway?.city ?? "").trim() || host };
      settings.gateways = [...settings.gateways.filter((g) => g.country !== country), entry];
      manager?.setGateways(mergedGateways());
      persistSettings();
      return entry;
    }),
  );

  ipcMain.handle("settings:remove-gateway", (_event, country) =>
    wrap(async () => {
      settings.gateways = settings.gateways.filter((g) => g.country !== String(country).toUpperCase());
      manager?.setGateways(mergedGateways());
      persistSettings();
      return true;
    }),
  );

  ipcMain.handle("dialog:import-config", async (_event, protocol) => {
    const result = await dialog.showOpenDialog(win, {
      title: protocol === "wireguard" ? "Import WireGuard configuration" : "Import OpenVPN configuration",
      filters: protocol === "wireguard"
        ? [{ name: "WireGuard config", extensions: ["conf", "wg"] }]
        : [{ name: "OpenVPN config", extensions: ["ovpn", "conf"] }],
      properties: ["openFile"],
    });
    if (result.canceled || !result.filePaths[0]) return { canceled: true };
    return wrap(async () => {
      const text = readFileSync(result.filePaths[0], "utf8");
      validateConfig(protocol, text);
      manager?.setConfig(protocol, text);
      settings.configs[protocol] = text;
      persistSettings();
      return { name: result.filePaths[0].split(/[\\/]/).pop(), summary: summaries()[protocol] };
    });
  });
}

function createWindow() {
  win = new BrowserWindow({
    width: 1240,
    height: 840,
    minWidth: 940,
    minHeight: 640,
    backgroundColor: "#F7F7F5",
    title: "openvpn",
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.removeMenu();
  win.loadFile(join(__dirname, "renderer", "index.html"));
  win.once("ready-to-show", () => win?.show());
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });
  win.on("closed", () => {
    win = null;
  });
}

app.whenReady().then(() => {
  settings = loadSettings();
  createManager();
  registerIpc();
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => {
  manager?.dispose();
  manager = null;
});
