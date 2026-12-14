package io.openvpn.app.vpn

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.VpnService
import android.os.Build
import io.openvpn.app.MainActivity
import io.openvpn.app.R
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

/**
 * Foreground VPN service.
 *
 * v0.1 ships the demo engine: it owns the session lifecycle and notification,
 * but deliberately does not establish a TUN interface (nothing is routed, so
 * nothing can be black-holed). A production engine plugs in where
 * [startEngine] is called, builds the interface with [Builder] and pumps
 * packets in its own coroutine.
 */
class OpenVpnService : VpnService() {

    companion object {
        const val ACTION_CONNECT = "io.openvpn.app.action.CONNECT"
        const val ACTION_DISCONNECT = "io.openvpn.app.action.DISCONNECT"
        const val EXTRA_COUNTRY = "io.openvpn.app.extra.COUNTRY"
        private const val CHANNEL_ID = "vpn-session"
        private const val NOTIFICATION_ID = 7

        fun connectIntent(context: Context, country: String): Intent =
            Intent(context, OpenVpnService::class.java)
                .setAction(ACTION_CONNECT)
                .putExtra(EXTRA_COUNTRY, country)

        fun disconnectIntent(context: Context): Intent =
            Intent(context, OpenVpnService::class.java).setAction(ACTION_DISCONNECT)
    }

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    private var connectJob: Job? = null
    private var statsJob: Job? = null
    private var connectedAt = 0L

    override fun onCreate() {
        super.onCreate()
        createChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_CONNECT -> connect(intent.getStringExtra(EXTRA_COUNTRY) ?: "US")
            ACTION_DISCONNECT -> disconnect()
            else -> stopSelf()
        }
        return START_NOT_STICKY
    }

    private fun connect(country: String) {
        connectJob?.cancel()
        statsJob?.cancel()
        VpnSession.gateway.value = country
        VpnSession.phase.value = Phase.CONNECTING
        startInForeground("connecting · $country", Phase.CONNECTING)
        VpnSession.log("info", "demo engine · $country")
        connectJob = scope.launch {
            delay(700)
            if (VpnSession.phase.value != Phase.CONNECTING) return@launch
            startEngine(country)
        }
    }

    /**
     * Demo engine. Replace with a real packet engine: call
     * [Builder.establish], forward packets, and update [VpnSession].
     */
    private fun startEngine(country: String) {
        connectedAt = System.currentTimeMillis()
        VpnSession.phase.value = Phase.CONNECTED
        VpnSession.stats.value = SessionStats(latencyMs = 18 + (country.hashCode() and Int.MAX_VALUE) % 42)
        VpnSession.log("success", "tunnel up · demo engine")
        notify("connected · $country (demo)", Phase.CONNECTED)
        statsJob?.cancel()
        statsJob = scope.launch {
            while (isActive) {
                delay(1_000)
                val current = VpnSession.stats.value
                VpnSession.stats.value = current.copy(
                    rx = current.rx + 64_000,
                    tx = current.tx + 12_000,
                    durationMs = System.currentTimeMillis() - connectedAt,
                )
            }
        }
    }

    private fun disconnect() {
        connectJob?.cancel()
        connectJob = null
        statsJob?.cancel()
        statsJob = null
        VpnSession.phase.value = Phase.DISCONNECTING
        VpnSession.log("info", "closing session")
        VpnSession.reset()
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    override fun onDestroy() {
        connectJob?.cancel()
        statsJob?.cancel()
        scope.cancel()
        VpnSession.reset()
        super.onDestroy()
    }

    private fun startInForeground(text: String, phase: Phase) {
        val notification = notification(text, phase)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }
    }

    private fun notify(text: String, phase: Phase) {
        val manager = getSystemService(NotificationManager::class.java)
        manager?.notify(NOTIFICATION_ID, notification(text, phase))
    }

    private fun notification(text: String, phase: Phase): Notification {
        val open = PendingIntent.getActivity(
            this, 0, Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        val stop = PendingIntent.getService(
            this, 1, disconnectIntent(this),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        return Notification.Builder(this, CHANNEL_ID)
            .setContentTitle(getString(R.string.notification_title))
            .setContentText(text)
            .setSmallIcon(R.drawable.ic_stat_shield)
            .setContentIntent(open)
            .setOngoing(phase != Phase.DISCONNECTED)
            .addAction(Notification.Action.Builder(R.drawable.ic_stat_shield, getString(R.string.notification_disconnect), stop).build())
            .build()
    }

    private fun createChannel() {
        val channel = NotificationChannel(
            CHANNEL_ID,
            getString(R.string.notification_channel),
            NotificationManager.IMPORTANCE_LOW,
        )
        channel.description = getString(R.string.notification_channel_description)
        getSystemService(NotificationManager::class.java)?.createNotificationChannel(channel)
    }
}
