package io.openvpn.app.ui

import android.os.Build
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RectangleShape
import androidx.compose.foundation.shape.RectangleShape
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import io.openvpn.app.MainViewModel
import io.openvpn.app.UiState
import io.openvpn.app.data.Country
import io.openvpn.app.data.Gateway
import io.openvpn.app.vpn.LogLine
import io.openvpn.app.vpn.Phase
import io.openvpn.app.vpn.SessionStats

@Composable
fun OpenVpnApp(viewModel: MainViewModel = viewModel()) {
    val state by viewModel.ui.collectAsStateWithLifecycle()
    var showLocations by rememberSaveable { mutableStateOf(false) }
    var showSettings by rememberSaveable { mutableStateOf(false) }

    Box(
        Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .windowInsetsPadding(WindowInsets.safeDrawing),
    ) {
        Column(Modifier.fillMaxSize()) {
            TopBar(mode = state.mode, onSettings = { showSettings = true })
            Column(
                Modifier
                    .fillMaxSize()
                    .padding(horizontal = 20.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Spacer(Modifier.height(14.dp))
                ConnectButton(state.phase, onClick = viewModel::toggleConnection)
                Spacer(Modifier.height(10.dp))
                Text(state.phase.label, style = MaterialTheme.typography.headlineMedium, textAlign = TextAlign.Center)
                Text(
                    detailText(state),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.padding(top = 4.dp),
                )
                Spacer(Modifier.height(14.dp))
                StatsRow(state.stats)
                Spacer(Modifier.height(12.dp))
                LocationRow(state, onClick = { showLocations = true })
                Spacer(Modifier.height(14.dp))
                SessionLog(state.logs, onClear = viewModel::clearLogs, modifier = Modifier.weight(1f))
                Footer(state.mode)
            }
        }

        if (showLocations) {
            CountrySheet(
                state = state,
                onSelect = { viewModel.selectCountry(it); showLocations = false },
                onSearch = viewModel::setSearch,
                onRegion = viewModel::setRegion,
                onDismiss = { showLocations = false },
            )
        }
        if (showSettings) {
            SettingsSheet(state = state, viewModel = viewModel, onDismiss = { showSettings = false })
        }
    }
}

private fun detailText(state: UiState): String {
    val gateway = state.selectedGateway
    return when (state.phase) {
        Phase.CONNECTED -> "${state.selected.name} · ${gateway?.city ?: "demo"} · ${gateway?.protocol ?: "demo"}"
        Phase.CONNECTING -> "opening ${state.selected.name}…"
        Phase.DISCONNECTING -> "closing tunnel…"
        Phase.DISCONNECTED -> "${state.selected.name} · ${gateway?.city ?: "demo only"}"
    }
}

/* ------------------------------------------------------------------ chrome */

@Composable
private fun TopBar(mode: String, onSettings: () -> Unit) {
    Row(
        Modifier
            .fillMaxWidth()
            .height(56.dp)
            .padding(horizontal = 20.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        PixelShield(Modifier.size(20.dp, 22.dp))
        Spacer(Modifier.width(10.dp))
        Text(
            "open",
            style = MaterialTheme.typography.titleMedium.copy(fontSize = 18.sp),
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Text(
            "vpn",
            style = MaterialTheme.typography.titleMedium.copy(fontSize = 18.sp),
            color = MaterialTheme.colorScheme.onSurface,
        )
        Spacer(Modifier.weight(1f))
        Tag(mode)
        Spacer(Modifier.width(8.dp))
        SquareButton("[s]", onSettings)
    }
    HorizontalRule(MaterialTheme.colorScheme.onSurface)
}

@Composable
fun Tag(text: String) {
    Box(
        Modifier
            .border(1.dp, MaterialTheme.colorScheme.outline)
            .padding(horizontal = 6.dp, vertical = 2.dp),
    ) {
        Text(text, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
fun SquareButton(label: String, onClick: () -> Unit) {
    Box(
        Modifier
            .border(1.dp, MaterialTheme.colorScheme.outline)
            .clickable(onClick = onClick)
            .padding(horizontal = 8.dp, vertical = 3.dp),
    ) {
        Text(label, style = MaterialTheme.typography.labelSmall)
    }
}

@Composable
fun HorizontalRule(color: Color = MaterialTheme.colorScheme.outline) {
    Box(
        Modifier
            .fillMaxWidth()
            .height(1.dp)
            .background(color),
    )
}

/* ----------------------------------------------------------------- shield */

@Composable
fun PixelShield(
    modifier: Modifier = Modifier,
    tint: Color = LocalContentColor.current,
    accent: Color = MaterialTheme.colorScheme.onSurfaceVariant,
) {
    Canvas(modifier) {
        val columns = 20
        val rows = 22
        val cellWidth = size.width / columns
        val cellHeight = size.height / rows

        fun halfWidth(y: Int): Int = when {
            y <= 1 -> 3
            y == 2 -> 5
            y == 3 -> 6
            y <= 11 -> 7
            y <= 13 -> 6
            y <= 15 -> 5
            y == 16 -> 4
            y <= 18 -> 3
            y <= 20 -> 2
            else -> 1
        }

        fun inShield(x: Int, y: Int): Boolean {
            if (y < 0 || y >= rows) return false
            val half = halfWidth(y)
            return x >= columns / 2 - half && x < columns / 2 + half
        }

        fun keyhole(x: Int, y: Int): Boolean = when (y) {
            6, 10 -> x == 9 || x == 10
            in 7..9 -> x in 8..11
            in 11..12 -> x == 9 || x == 10
            13 -> x in 8..11
            else -> false
        }

        for (y in 0 until rows) {
            for (x in 0 until columns) {
                if (!inShield(x, y)) continue
                val edge = !inShield(x - 1, y) || !inShield(x + 1, y) ||
                    !inShield(x, y - 1) || !inShield(x, y + 1) || halfWidth(y) <= 2
                val inner = inShield(x - 2, y) && inShield(x + 2, y) &&
                    inShield(x, y - 2) && inShield(x, y + 2)
                val color = when {
                    keyhole(x, y) || edge -> tint
                    inner -> accent
                    else -> tint
                }
                drawRect(
                    color = color,
                    topLeft = Offset(x * cellWidth, y * cellHeight),
                    size = Size(cellWidth + 0.4f, cellHeight + 0.4f),
                )
            }
        }
    }
}

/* -------------------------------------------------------------- main card */

@Composable
private fun ConnectButton(phase: Phase, onClick: () -> Unit) {
    val connected = phase == Phase.CONNECTED
    val colors = MaterialTheme.colorScheme
    val label = when (phase) {
        Phase.CONNECTED -> "disconnect"
        Phase.CONNECTING -> "cancel"
        Phase.DISCONNECTING -> "stopping"
        Phase.DISCONNECTED -> "connect"
    }
    Box(
        Modifier
            .size(150.dp)
            .border(1.dp, colors.onSurface, RectangleShape)
            .background(if (connected) colors.onSurface else Color.Transparent)
            .clickable(enabled = phase != Phase.DISCONNECTING, onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            PixelShield(
                Modifier.size(64.dp, 70.dp),
                tint = if (connected) colors.surface else colors.onSurface,
                accent = if (connected) colors.surface else colors.onSurfaceVariant,
            )
            Spacer(Modifier.height(10.dp))
            Text(
                label,
                style = MaterialTheme.typography.labelSmall,
                color = if (connected) colors.surface else colors.onSurface,
            )
        }
    }
}

@Composable
private fun StatsRow(stats: SessionStats) {
    Row(
        Modifier
            .fillMaxWidth()
            .height(IntrinsicSize.Min)
            .border(1.dp, MaterialTheme.colorScheme.outline),
    ) {
        Stat("download", formatBytes(stats.rx), Modifier.weight(1f))
        VerticalRule()
        Stat("upload", formatBytes(stats.tx), Modifier.weight(1f))
        VerticalRule()
        Stat("latency", stats.latencyMs?.let { "$it ms" } ?: "–", Modifier.weight(1f))
    }
}

@Composable
private fun VerticalRule() {
    Box(
        Modifier
            .width(1.dp)
            .fillMaxHeight()
            .background(MaterialTheme.colorScheme.outline),
    )
}

@Composable
private fun Stat(label: String, value: String, modifier: Modifier = Modifier) {
    Column(modifier.padding(horizontal = 12.dp, vertical = 9.dp)) {
        Text(label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(value, style = MaterialTheme.typography.titleMedium)
    }
}

@Composable
private fun LocationRow(state: UiState, onClick: () -> Unit) {
    val gateway = state.selectedGateway
    Row(
        Modifier
            .fillMaxWidth()
            .border(1.dp, MaterialTheme.colorScheme.outline)
            .clickable(onClick = onClick)
            .padding(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            state.selected.code,
            Modifier
                .border(1.dp, MaterialTheme.colorScheme.onSurface)
                .padding(horizontal = 4.dp),
            style = MaterialTheme.typography.labelSmall,
        )
        Spacer(Modifier.width(10.dp))
        Column(Modifier.weight(1f)) {
            Text(state.selected.name, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.Bold)
            Text(
                gateway?.let { "${it.city} · ${it.host}" } ?: "demo only · no gateway",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        Text(
            gateway?.protocol ?: "demo",
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Spacer(Modifier.width(8.dp))
        Text("›", style = MaterialTheme.typography.titleMedium)
    }
}

@Composable
private fun SessionLog(logs: List<LogLine>, onClear: () -> Unit, modifier: Modifier = Modifier) {
    val listState = rememberLazyListState()
    LaunchedEffect(logs.size) {
        if (logs.isNotEmpty()) listState.animateScrollToItem(logs.lastIndex)
    }
    Column(modifier.fillMaxWidth()) {
        Row(
            Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                "session log",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Text(
                "clear",
                style = MaterialTheme.typography.labelSmall,
                textDecoration = TextDecoration.Underline,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.clickable(onClick = onClear),
            )
        }
        Spacer(Modifier.height(6.dp))
        HorizontalRule(MaterialTheme.colorScheme.outline.copy(alpha = 0.6f))
        LazyColumn(
            state = listState,
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
                .padding(top = 6.dp),
        ) {
            items(logs) { line ->
                Row(Modifier.fillMaxWidth().padding(vertical = 1.dp)) {
                    Text(line.time, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.outline)
                    Spacer(Modifier.width(6.dp))
                    Text(
                        when (line.level) {
                            "error" -> "!"
                            "success" -> "✓"
                            else -> ">"
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.outline,
                    )
                    Spacer(Modifier.width(6.dp))
                    Text(
                        line.message,
                        style = MaterialTheme.typography.bodySmall,
                        fontWeight = if (line.level == "success") FontWeight.Bold else FontWeight.Normal,
                    )
                }
            }
        }
    }
}

@Composable
private fun Footer(mode: String) {
    Row(
        Modifier
            .fillMaxWidth()
            .padding(vertical = 8.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Text(
            "v0.1.0 · android ${Build.VERSION.RELEASE}",
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Text(
            if (mode == "demo") "demo · forwards nothing" else "live · your gateway",
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}

/* ---------------------------------------------------------------- widgets */

@Composable
fun Pill(text: String, selected: Boolean, onClick: () -> Unit) {
    Box(
        Modifier
            .border(
                1.dp,
                if (selected) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.outline,
            )
            .background(if (selected) MaterialTheme.colorScheme.onSurface else Color.Transparent)
            .clickable(onClick = onClick)
            .padding(horizontal = 10.dp, vertical = 5.dp),
    ) {
        Text(
            text.uppercase(),
            style = MaterialTheme.typography.labelSmall,
            color = if (selected) MaterialTheme.colorScheme.surface else MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}

@Composable
fun Hint(text: String) {
    Text(
        text,
        style = MaterialTheme.typography.bodySmall,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        modifier = Modifier.padding(vertical = 4.dp),
    )
}

@Composable
fun SheetHeader(title: String, meta: String, onClose: () -> Unit) {
    Row(
        Modifier
            .fillMaxWidth()
            .padding(vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(title, style = MaterialTheme.typography.headlineMedium)
        Spacer(Modifier.weight(1f))
        Text(
            meta,
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Spacer(Modifier.width(10.dp))
        SquareButton("[x]", onClose)
    }
}

@Composable
fun monoFieldColors() = OutlinedTextFieldDefaults.colors(
    focusedBorderColor = MaterialTheme.colorScheme.onSurface,
    unfocusedBorderColor = MaterialTheme.colorScheme.outline,
    focusedContainerColor = Color.Transparent,
    unfocusedContainerColor = Color.Transparent,
    cursorColor = MaterialTheme.colorScheme.onSurface,
    focusedTextColor = MaterialTheme.colorScheme.onSurface,
    unfocusedTextColor = MaterialTheme.colorScheme.onSurface,
    focusedPlaceholderColor = MaterialTheme.colorScheme.onSurfaceVariant,
    unfocusedPlaceholderColor = MaterialTheme.colorScheme.onSurfaceVariant,
)

@Composable
fun SearchField(value: String, onValueChange: (String) -> Unit) {
    OutlinedTextField(
        value = value,
        onValueChange = onValueChange,
        modifier = Modifier.fillMaxWidth(),
        placeholder = {
            Text("/ search countries, capitals, codes", style = MaterialTheme.typography.bodySmall)
        },
        singleLine = true,
        shape = RectangleShape,
        textStyle = MaterialTheme.typography.bodyMedium,
        colors = monoFieldColors(),
    )
}

@Composable
fun LabeledField(
    label: String,
    value: String,
    onValueChange: (String) -> Unit,
    modifier: Modifier = Modifier,
    placeholder: String = "",
) {
    Column(modifier) {
        Text(
            label.uppercase(),
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Spacer(Modifier.height(4.dp))
        OutlinedTextField(
            value = value,
            onValueChange = onValueChange,
            modifier = Modifier.fillMaxWidth(),
            singleLine = true,
            placeholder = { Text(placeholder, style = MaterialTheme.typography.bodySmall) },
            shape = RectangleShape,
            textStyle = MaterialTheme.typography.bodyMedium,
            colors = monoFieldColors(),
        )
    }
}

@Composable
fun MonoTextField(
    value: String,
    onValueChange: (String) -> Unit,
    placeholder: String,
    minLines: Int = 3,
) {
    OutlinedTextField(
        value = value,
        onValueChange = onValueChange,
        modifier = Modifier.fillMaxWidth(),
        placeholder = { Text(placeholder, style = MaterialTheme.typography.bodySmall) },
        minLines = minLines,
        shape = RectangleShape,
        textStyle = MaterialTheme.typography.bodySmall,
        colors = monoFieldColors(),
    )
}

@Composable
fun MonoButton(label: String, filled: Boolean = true, onClick: () -> Unit) {
    Box(
        Modifier
            .background(if (filled) MaterialTheme.colorScheme.onSurface else Color.Transparent)
            .border(1.dp, MaterialTheme.colorScheme.onSurface)
            .clickable(onClick = onClick)
            .padding(horizontal = 12.dp, vertical = 6.dp),
    ) {
        Text(
            label,
            style = MaterialTheme.typography.labelSmall,
            color = if (filled) MaterialTheme.colorScheme.surface else MaterialTheme.colorScheme.onSurface,
        )
    }
}

/* --------------------------------------------------------------- helpers */

fun formatBytes(bytes: Long): String {
    if (bytes <= 0) return "0 B"
    val units = listOf("B", "KiB", "MiB", "GiB", "TiB")
    var value = bytes.toDouble()
    var index = 0
    while (value >= 1024 && index < units.lastIndex) {
        value /= 1024
        index++
    }
    return if (index == 0) "${value.toLong()} ${units[index]}" else String.format("%.1f %s", value, units[index])
}
