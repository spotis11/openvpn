package io.openvpn.app.data

data class WireGuardSummary(
    val endpoint: String,
    val address: String,
    val dns: String,
    val allowedIps: String,
) {
    val label: String get() = "$endpoint · $allowedIps"
}

/**
 * Minimal WireGuard .conf reader. It validates the fields a tunnel needs and
 * returns only a redacted summary; the raw profile stays in private storage.
 */
object WireGuardConfig {
    fun parse(text: String): WireGuardSummary {
        var section = ""
        val values = mutableMapOf<Pair<String, String>, String>()
        text.lineSequence().forEach { raw ->
            val line = raw.substringBefore('#').substringBefore(';').trim()
            if (line.isEmpty()) return@forEach
            if (line.startsWith("[") && line.endsWith("]")) {
                section = line.substring(1, line.length - 1).lowercase()
                return@forEach
            }
            val separator = line.indexOf('=')
            if (separator > 0) {
                values[section to line.substring(0, separator).trim().lowercase()] =
                    line.substring(separator + 1).trim()
            }
        }
        fun get(section: String, key: String): String = values[section to key].orEmpty()

        require(get("interface", "privatekey").isNotBlank()) { "missing Interface.PrivateKey" }
        require(get("interface", "address").isNotBlank()) { "missing Interface.Address" }
        require(get("peer", "publickey").isNotBlank()) { "missing Peer.PublicKey" }
        require(get("peer", "endpoint").isNotBlank()) { "missing Peer.Endpoint" }
        require(get("peer", "allowedips").isNotBlank()) { "missing Peer.AllowedIPs" }

        return WireGuardSummary(
            endpoint = get("peer", "endpoint"),
            address = get("interface", "address"),
            dns = get("interface", "dns"),
            allowedIps = get("peer", "allowedips"),
        )
    }
}

/** Extracts the dial-out facts from an OpenVPN client profile. */
object OpenVpnConfig {
    fun parse(text: String): String {
        val remote = Regex("(?m)^\\s*remote\\s+(\\S+)(?:\\s+(\\d+))?").find(text)
            ?: error("missing remote directive")
        val dev = Regex("(?m)^\\s*dev\\s+(\\S+)").find(text)
            ?: error("missing dev directive")
        val proto = Regex("(?m)^\\s*proto\\s+(\\S+)").find(text)?.groupValues?.get(1) ?: "udp"
        val port = remote.groupValues[2].ifBlank { "1194" }
        return "${remote.groupValues[1]}:$port · ${dev.groupValues[1]} · $proto"
    }
}
