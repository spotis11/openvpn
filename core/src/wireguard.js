/**
 * WireGuard configuration parsing and serialization.
 * Supports the subset produced by `wg genkey`/`wg-quick` and the official
 * WireGuard apps: [Interface] and [Peer] sections with key = value lines.
 */

/**
 * @typedef {Object} WireGuardProfile
 * @property {{ privateKey: string, address: string[], dns: string[], mtu?: number }} iface
 * @property {{ publicKey: string, endpoint: string, allowedIps: string[], persistentKeepalive?: number }} peer
 */

/**
 * Parses "host:port", including bracketed IPv6 ("[2001:db8::1]:51820").
 * @param {string} value
 * @returns {{ host: string, port: number }}
 */
export function parseEndpoint(value) {
  const text = String(value ?? "").trim();
  const match = /^\[([^\]]+)\]:(\d{1,5})$/.exec(text) ?? /^([^:]+):(\d{1,5})$/.exec(text);
  if (!match) throw new Error(`invalid endpoint: ${text || "(empty)"}`);
  const port = Number(match[2]);
  if (port < 1 || port > 65535) throw new Error(`invalid endpoint port: ${port}`);
  return { host: match[1], port };
}

const splitList = (value) =>
  String(value ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

/**
 * @param {string} text WireGuard .conf contents.
 * @returns {WireGuardProfile}
 */
export function parseWireGuardConfig(text) {
  /** @type {{ section: string, key: string, value: string }[]} */
  const entries = [];
  let section = "";
  for (const rawLine of String(text ?? "").split(/\r?\n/)) {
    const line = rawLine.replace(/[#;].*$/, "").trim();
    if (!line) continue;
    const header = /^\[(\w+)\]$/.exec(line);
    if (header) {
      section = header[1].toLowerCase();
      continue;
    }
    const pair = /^([\w]+)\s*=\s*(.+)$/.exec(line);
    if (pair) entries.push({ section, key: pair[1].toLowerCase(), value: pair[2].trim() });
  }

  const get = (sec, key) => entries.find((e) => e.section === sec && e.key === key)?.value;

  const privateKey = get("interface", "privatekey") ?? "";
  const address = splitList(get("interface", "address"));
  const dns = splitList(get("interface", "dns"));
  const mtuRaw = get("interface", "mtu");
  const publicKey = get("peer", "publickey") ?? "";
  const endpoint = get("peer", "endpoint") ?? "";
  const allowedIps = splitList(get("peer", "allowedips"));
  const keepaliveRaw = get("peer", "persistentkeepalive");

  const missing = [
    ["Interface.PrivateKey", privateKey],
    ["Interface.Address", address.length ? "set" : ""],
    ["Peer.PublicKey", publicKey],
    ["Peer.Endpoint", endpoint],
    ["Peer.AllowedIPs", allowedIps.length ? "set" : ""],
  ].filter(([, value]) => !value).map(([name]) => name);
  if (missing.length) throw new Error(`missing WireGuard field(s): ${missing.join(", ")}`);
  parseEndpoint(endpoint);

  /** @type {WireGuardProfile} */
  const profile = {
    iface: { privateKey, address, dns },
    peer: { publicKey, endpoint, allowedIps },
  };
  if (mtuRaw) profile.iface.mtu = Number(mtuRaw);
  if (keepaliveRaw) profile.peer.persistentKeepalive = Number(keepaliveRaw);
  return profile;
}

/**
 * @param {WireGuardProfile} profile
 * @returns {string} WireGuard .conf contents.
 */
export function serializeWireGuardConfig(profile) {
  const lines = ["[Interface]", `PrivateKey = ${profile.iface.privateKey}`];
  if (profile.iface.address.length) lines.push(`Address = ${profile.iface.address.join(", ")}`);
  if (profile.iface.dns.length) lines.push(`DNS = ${profile.iface.dns.join(", ")}`);
  if (profile.iface.mtu) lines.push(`MTU = ${profile.iface.mtu}`);
  lines.push("", "[Peer]", `PublicKey = ${profile.peer.publicKey}`);
  lines.push(`Endpoint = ${profile.peer.endpoint}`);
  lines.push(`AllowedIPs = ${profile.peer.allowedIps.join(", ")}`);
  if (profile.peer.persistentKeepalive) {
    lines.push(`PersistentKeepalive = ${profile.peer.persistentKeepalive}`);
  }
  return lines.join("\n") + "\n";
}

const SECRET = /^(privatekey|presharedkey)$/i;

/**
 * Removes secrets before anything is logged or rendered.
 * @param {string} text
 * @returns {string}
 */
export function redactSecrets(text) {
  return String(text ?? "")
    .split(/\r?\n/)
    .map((line) => {
      const match = /^(\s*[\w]+\s*=\s*)(.+)$/.exec(line);
      if (match && SECRET.test(match[1].replace(/[^a-z]/gi, ""))) {
        return `${match[1]}${match[2].slice(0, 4)}…redacted`;
      }
      return line;
    })
    .join("\n");
}
