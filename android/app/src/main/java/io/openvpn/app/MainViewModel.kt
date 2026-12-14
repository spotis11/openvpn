package io.openvpn.app

import android.app.Application
import android.content.Context
import android.net.Uri
import androidx.core.content.ContextCompat
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import io.openvpn.app.data.ALL_COUNTRIES
import io.openvpn.app.data.Country
import io.openvpn.app.data.EXAMPLE_GATEWAYS
import io.openvpn.app.data.Gateway
import io.openvpn.app.data.OpenVpnConfig
import io.openvpn.app.data.WireGuardConfig
import io.openvpn.app.vpn.LogLine
import io.openvpn.app.vpn.OpenVpnService
import io.openvpn.app.vpn.Phase
import io.openvpn.app.vpn.SessionStats
import io.openvpn.app.vpn.VpnSession
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.collect
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class UiState(
    val phase: Phase = Phase.DISCONNECTED,
    val selected: Country = ALL_COUNTRIES.firstOrNull { it.code == "US" } ?: ALL_COUNTRIES.first(),
    val activeCountry: String? = null,
    val stats: SessionStats = SessionStats(),
    val logs: List<LogLine> = emptyList(),
    val search: String = "",
    val region: String = "all",
    val customGateways: List<Gateway> = emptyList(),
    val mode: String = "demo",
    val wireguardSummary: String? = null,
    val openvpnSummary: String? = null,
    val error: String? = null,
) {
    val allGateways: List<Gateway> get() = customGateways + EXAMPLE_GATEWAYS

    fun gatewayFor(code: String): Gateway? = allGateways.firstOrNull { it.country == code }

    val selectedGateway: Gateway? get() = gatewayFor(selected.code)
    val regions: List<String> get() = ALL_COUNTRIES.map { it.region }.filter { it.isNotBlank() }.distinct().sorted()

    val filteredCountries: List<Country>
        get() {
            val query = search.trim().lowercase()
            return ALL_COUNTRIES.filter { country ->
                (region == "all" || country.region == region) &&
                    (query.isEmpty() || listOf(country.name, country.code, country.code3, country.capital, country.region)
                        .any { it.lowercase().contains(query) })
            }
        }
}

class MainViewModel(application: Application) : AndroidViewModel(application) {

    private val prefs = application.getSharedPreferences("openvpn", Context.MODE_PRIVATE)

    private val _ui = MutableStateFlow(
        UiState(
            customGateways = loadGateways(),
            mode = prefs.getString(KEY_MODE, "demo") ?: "demo",
            wireguardSummary = prefs.getString(KEY_WG_SUMMARY, null),
            openvpnSummary = prefs.getString(KEY_OVPN_SUMMARY, null),
            logs = listOf(
                LogLine("info", "openvpn 0.1.0 · android"),
                LogLine("info", "catalog loaded · ${ALL_COUNTRIES.size} countries"),
            ),
        ),
    )
    val ui: StateFlow<UiState> = _ui.asStateFlow()

    init {
        viewModelScope.launch { VpnSession.phase.collect { phase -> _ui.update { it.copy(phase = phase) } } }
        viewModelScope.launch { VpnSession.gateway.collect { code -> _ui.update { it.copy(activeCountry = code) } } }
        viewModelScope.launch { VpnSession.stats.collect { stats -> _ui.update { it.copy(stats = stats) } } }
        viewModelScope.launch {
            VpnSession.logs.collect { line -> _ui.update { it.copy(logs = (it.logs + line).takeLast(150)) } }
        }
    }

    fun selectCountry(code: String) {
        ALL_COUNTRIES.firstOrNull { it.code == code }?.let { country ->
            _ui.update { it.copy(selected = country) }
        }
    }

    fun setSearch(value: String) = _ui.update { it.copy(search = value) }

    fun setRegion(value: String) = _ui.update { it.copy(region = value) }

    fun clearLogs() = _ui.update { it.copy(logs = emptyList()) }

    fun clearError() = _ui.update { it.copy(error = null) }

    fun toggleConnection() {
        val context = getApplication<Application>()
        when (_ui.value.phase) {
            Phase.DISCONNECTED ->
                ContextCompat.startForegroundService(context, OpenVpnService.connectIntent(context, _ui.value.selected.code))
            Phase.CONNECTING, Phase.CONNECTED ->
                context.startService(OpenVpnService.disconnectIntent(context))
            Phase.DISCONNECTING -> Unit
        }
    }

    fun setMode(mode: String) {
        if (mode != "demo" && mode != "live") return
        if (_ui.value.phase != Phase.DISCONNECTED) {
            _ui.update { it.copy(error = "disconnect before changing mode") }
            return
        }
        prefs.edit().putString(KEY_MODE, mode).apply()
        _ui.update { it.copy(mode = mode, error = null) }
        VpnSession.log("info", "mode → $mode")
    }

    fun saveGateway(host: String, port: Int, protocol: String, city: String) {
        if (host.isBlank()) return setError("host is required")
        if (port !in 1..65535) return setError("port must be 1-65535")
        if (protocol != "wireguard" && protocol != "openvpn") return setError("unknown protocol")
        val country = _ui.value.selected.code
        val entry = Gateway(country, city.ifBlank { host }, host.trim(), port, protocol, "")
        val next = _ui.value.customGateways.filterNot { it.country == country } + entry
        persistGateways(next)
        _ui.update { it.copy(customGateways = next, error = null) }
        VpnSession.log("info", "gateway saved · $country · ${entry.host}:${entry.port}")
    }

    fun removeGateway() {
        val country = _ui.value.selected.code
        val next = _ui.value.customGateways.filterNot { it.country == country }
        persistGateways(next)
        _ui.update { it.copy(customGateways = next) }
        VpnSession.log("info", "gateway removed · $country")
    }

    fun saveConfig(protocol: String, text: String) {
        if (text.isBlank()) return setError("configuration is empty")
        try {
            when (protocol) {
                "wireguard" -> {
                    val summary = WireGuardConfig.parse(text)
                    prefs.edit().putString(KEY_WG_CONFIG, text).putString(KEY_WG_SUMMARY, summary.label).apply()
                    _ui.update { it.copy(wireguardSummary = summary.label, error = null) }
                }
                "openvpn" -> {
                    val summary = OpenVpnConfig.parse(text)
                    prefs.edit().putString(KEY_OVPN_CONFIG, text).putString(KEY_OVPN_SUMMARY, summary).apply()
                    _ui.update { it.copy(openvpnSummary = summary, error = null) }
                }
                else -> error("unknown protocol: $protocol")
            }
            VpnSession.log("info", "$protocol profile saved")
        } catch (error: Exception) {
            setError(error.message ?: "invalid configuration")
            VpnSession.log("error", error.message ?: "invalid configuration")
        }
    }

    fun clearConfig(protocol: String) {
        if (protocol == "wireguard") {
            prefs.edit().remove(KEY_WG_CONFIG).remove(KEY_WG_SUMMARY).apply()
            _ui.update { it.copy(wireguardSummary = null) }
        } else {
            prefs.edit().remove(KEY_OVPN_CONFIG).remove(KEY_OVPN_SUMMARY).apply()
            _ui.update { it.copy(openvpnSummary = null) }
        }
        VpnSession.log("info", "$protocol profile cleared")
    }

    fun importConfig(protocol: String, uri: Uri) {
        viewModelScope.launch {
            try {
                val text = getApplication<Application>().contentResolver.openInputStream(uri)
                    ?.bufferedReader()?.use { it.readText() }
                    ?: error("could not read the selected file")
                saveConfig(protocol, text)
            } catch (error: Exception) {
                setError(error.message ?: "import failed")
            }
        }
    }

    private fun setError(message: String) = _ui.update { it.copy(error = message) }

    private fun persistGateways(gateways: List<Gateway>) {
        prefs.edit()
            .putString(KEY_GATEWAYS, gateways.joinToString("\n") {
                listOf(it.country, it.city, it.host, it.port.toString(), it.protocol).joinToString("\t")
            })
            .apply()
    }

    private fun loadGateways(): List<Gateway> =
        prefs.getString(KEY_GATEWAYS, null)?.lineSequence()?.mapNotNull { line ->
            val parts = line.split("\t")
            if (parts.size < 5) null
            else Gateway(parts[0], parts[1], parts[2], parts[3].toIntOrNull() ?: 51820, parts[4], "")
        }?.toList() ?: emptyList()

    private companion object {
        const val KEY_MODE = "mode"
        const val KEY_GATEWAYS = "gateways"
        const val KEY_WG_CONFIG = "wireguard.config"
        const val KEY_WG_SUMMARY = "wireguard.summary"
        const val KEY_OVPN_CONFIG = "openvpn.config"
        const val KEY_OVPN_SUMMARY = "openvpn.summary"
    }
}
