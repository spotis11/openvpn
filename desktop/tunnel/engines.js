import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Runs a command to completion, capturing output. Never rejects.
 * @param {string} command
 * @param {string[]} args
 * @param {{ timeoutMs?: number }} [options]
 * @returns {Promise<{ code: number, stdout: string, stderr: string }>}
 */
export function run(command, args, { timeoutMs = 30_000 } = {}) {
  return new Promise((resolve) => {
    let settled = false;
    const child = spawn(command, args, { windowsHide: true });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill();
      finish({ code: -1, stdout, stderr: `${stderr}\n(timed out after ${timeoutMs} ms)` });
    }, timeoutMs);
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };
    child.stdout?.on("data", (chunk) => (stdout += String(chunk)));
    child.stderr?.on("data", (chunk) => (stderr += String(chunk)));
    child.on("error", (error) => finish({ code: -2, stdout, stderr: String(error.message) }));
    child.on("close", (code) => finish({ code: code ?? -1, stdout, stderr }));
  });
}

/**
 * @param {string} binary
 * @returns {Promise<string | null>} absolute path when found.
 */
export async function which(binary) {
  const command = process.platform === "win32" ? "where" : "which";
  const result = await run(command, [binary], { timeoutMs: 5_000 });
  if (result.code !== 0) return null;
  return result.stdout.split(/\r?\n/).map((line) => line.trim()).find(Boolean) ?? null;
}

/**
 * Stable, plausible-looking latency for a country in demo mode.
 * @param {string} code ISO alpha-2.
 */
export function demoLatency(code) {
  let hash = 0;
  for (const char of String(code)) hash = (hash * 31 + char.charCodeAt(0)) % 58;
  return 14 + hash;
}

/** Safe engine used by default: simulates a session, forwards nothing. */
export function createDemoEngine() {
  return {
    id: "demo",
    async up({ gateway, emit }) {
      emit("info", `demo: resolving ${gateway.host}:${gateway.port || "—"}`);
      await delay(220);
      emit("info", "demo: handshake ok (simulated)");
      await delay(320);
      emit("info", "demo: routes installed (simulated)");
      await delay(180);
      return {
        engine: "demo",
        latencyMs: demoLatency(gateway.country),
        note: "simulated session · no packets are forwarded",
      };
    },
    async down() {
      await delay(180);
    },
  };
}

/** Drives a real WireGuard tunnel through the system WireGuard tools. */
export function createWireGuardEngine() {
  return {
    id: "wireguard",
    async detect() {
      return Boolean(await which(process.platform === "win32" ? "wireguard.exe" : "wg-quick"));
    },
    async up({ configText, emit }) {
      if (!configText) throw new Error("import a WireGuard configuration first");
      const dir = await mkdtemp(join(tmpdir(), "openvpn-wg-"));
      const file = join(dir, "openvpn.conf");
      await writeFile(file, configText, { mode: 0o600 });
      const isWindows = process.platform === "win32";
      const command = isWindows ? "wireguard.exe" : "wg-quick";
      const args = isWindows ? ["/installtunnelservice", file] : ["up", file];
      emit("info", `$ ${command} ${args.join(" ")}`);
      const result = await run(command, args, { timeoutMs: 45_000 });
      if (result.code !== 0) {
        await rm(dir, { recursive: true, force: true });
        throw new Error((result.stderr || result.stdout).trim() || `${command} exited with ${result.code}`);
      }
      return {
        engine: "wireguard",
        latencyMs: null,
        note: "system WireGuard tunnel",
        cleanup: async () => {
          const down = isWindows
            ? await run("wireguard.exe", ["/uninstalltunnelservice", "openvpn"])
            : await run("wg-quick", ["down", file], { timeoutMs: 30_000 });
          await rm(dir, { recursive: true, force: true });
          if (down.code !== 0) {
            throw new Error((down.stderr || down.stdout).trim() || "failed to bring the tunnel down");
          }
        },
      };
    },
  };
}

/** Keeps a system OpenVPN process alive for the session. */
export function createOpenVpnEngine() {
  let child = null;
  let dir = null;
  return {
    id: "openvpn",
    async detect() {
      return Boolean(await which("openvpn"));
    },
    async up({ configText, emit }) {
      if (!configText) throw new Error("import an OpenVPN configuration first");
      dir = await mkdtemp(join(tmpdir(), "openvpn-ovpn-"));
      const file = join(dir, "client.ovpn");
      await writeFile(file, configText, { mode: 0o600 });
      emit("info", `$ openvpn --config ${file}`);
      child = spawn("openvpn", ["--config", file], { windowsHide: true });
      let stderr = "";
      const logLine = (chunk) => {
        const line = String(chunk).trim().split(/\r?\n/).filter(Boolean).at(-1);
        if (line) emit("info", line);
      };
      child.stdout?.on("data", logLine);
      child.stderr?.on("data", (chunk) => {
        stderr += String(chunk);
        logLine(chunk);
      });
      const exited = new Promise((resolve) => child.once("exit", (code) => resolve(code)));
      const raced = await Promise.race([
        exited.then((code) => ({ exited: true, code })),
        delay(2_500).then(() => ({ exited: false })),
      ]);
      if (raced.exited) {
        child = null;
        throw new Error(stderr.trim().split(/\r?\n/).at(-1) || `openvpn exited with ${raced.code}`);
      }
      return {
        engine: "openvpn",
        latencyMs: null,
        note: "system OpenVPN process",
        cleanup: async () => {
          if (child) {
            child.kill();
            child = null;
          }
          if (dir) await rm(dir, { recursive: true, force: true });
        },
      };
    },
  };
}
