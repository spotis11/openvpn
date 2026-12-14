package io.openvpn.app.vpn

import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import java.time.LocalTime
import java.time.format.DateTimeFormatter

enum class Phase(val label: String) {
    DISCONNECTED("disconnected"),
    CONNECTING("connecting"),
    CONNECTED("connected"),
    DISCONNECTING("disconnecting"),
}

data class SessionStats(
    val rx: Long = 0,
    val tx: Long = 0,
    val latencyMs: Int? = null,
    val durationMs: Long = 0,
)

data class LogLine(
    val level: String,
    val message: String,
    val time: String = LocalTime.now().format(DateTimeFormatter.ofPattern("HH:mm:ss")),
)

/**
 * In-process session bus between [OpenVpnService] and the UI.
 * The service is the single writer of phase/gateway/stats.
 */
object VpnSession {
    val phase = MutableStateFlow(Phase.DISCONNECTED)
    val gateway = MutableStateFlow<String?>(null)
    val stats = MutableStateFlow(SessionStats())

    private val _logs = MutableSharedFlow<LogLine>(extraBufferCapacity = 64)
    val logs: SharedFlow<LogLine> = _logs

    fun log(level: String, message: String) {
        _logs.tryEmit(LogLine(level, message))
    }

    fun reset() {
        phase.value = Phase.DISCONNECTED
        gateway.value = null
        stats.value = SessionStats()
    }
}
