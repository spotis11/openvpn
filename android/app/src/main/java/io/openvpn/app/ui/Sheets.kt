package io.openvpn.app.ui

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import io.openvpn.app.MainViewModel
import io.openvpn.app.UiState
import io.openvpn.app.data.ALL_COUNTRIES
import io.openvpn.app.data.Country
import io.openvpn.app.data.Gateway

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CountrySheet(
    state: UiState,
    onSelect: (String) -> Unit,
    onSearch: (String) -> Unit,
    onRegion: (String) -> Unit,
    onDismiss: () -> Unit,
) {
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        containerColor = MaterialTheme.colorScheme.background,
        contentColor = MaterialTheme.colorScheme.onBackground,
        dragHandle = null,
    ) {
        Column(
            Modifier
                .fillMaxWidth()
                .fillMaxHeight(0.92f)
                .padding(horizontal = 20.dp),
        ) {
            SheetHeader("locations", "${state.filteredCountries.size} / ${ALL_COUNTRIES.size}", onDismiss)
            SearchField(state.search, onSearch)
            Spacer(Modifier.height(8.dp))
            Row(
                Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                (listOf("all") + state.regions).forEach { region ->
                    Pill(region, selected = state.region == region) { onRegion(region) }
                }
            }
            Spacer(Modifier.height(8.dp))
            HorizontalRule()
            LazyColumn(Modifier.fillMaxWidth().weight(1f)) {
                items(state.filteredCountries, key = { it.code }) { country ->
                    CountryRow(
                        country = country,
                        gateway = state.gatewayFor(country.code),
                        selected = country.code == state.selected.code,
                        onClick = { onSelect(country.code) },
                    )
                }
            }
        }
    }
}

@Composable
private fun CountryRow(country: Country, gateway: Gateway?, selected: Boolean, onClick: () -> Unit) {
    Column {
        Row(
            Modifier
                .fillMaxWidth()
                .background(if (selected) MaterialTheme.colorScheme.surfaceVariant else Color.Transparent)
                .clickable(onClick = onClick)
                .padding(horizontal = 10.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Box(
                Modifier
                    .width(3.dp)
                    .height(28.dp)
                    .background(if (selected) MaterialTheme.colorScheme.onSurface else Color.Transparent),
            )
            Spacer(Modifier.width(8.dp))
            Text(
                country.code,
                Modifier
                    .border(1.dp, MaterialTheme.colorScheme.onSurface)
                    .padding(horizontal = 4.dp),
                style = MaterialTheme.typography.labelSmall,
            )
            Spacer(Modifier.width(10.dp))
            Column(Modifier.weight(1f)) {
                Text(
                    country.name,
                    style = MaterialTheme.typography.bodyMedium,
                    fontWeight = if (selected) FontWeight.Bold else FontWeight.Normal,
                )
                Text(
                    gateway?.city ?: "demo only",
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
            Text(if (gateway != null) "●" else "○", style = MaterialTheme.typography.bodySmall)
        }
        HorizontalRule(MaterialTheme.colorScheme.outline.copy(alpha = 0.5f))
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SettingsSheet(state: UiState, viewModel: MainViewModel, onDismiss: () -> Unit) {
    var importTarget by remember { mutableStateOf("wireguard") }
    val importLauncher = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) viewModel.importConfig(importTarget, uri)
    }

    val savedGateway = state.customGateways.firstOrNull { it.country == state.selected.code }
    var host by remember(state.selected.code, savedGateway) { mutableStateOf(savedGateway?.host.orEmpty()) }
    var port by remember(state.selected.code, savedGateway) { mutableStateOf((savedGateway?.port ?: 51820).toString()) }
    var protocol by remember(state.selected.code, savedGateway) { mutableStateOf(savedGateway?.protocol ?: "wireguard") }
    var city by remember(state.selected.code, savedGateway) { mutableStateOf(savedGateway?.city.orEmpty()) }
    var wgText by remember { mutableStateOf("") }
    var ovpnText by remember { mutableStateOf("") }

    LaunchedEffect(state.wireguardSummary) { wgText = "" }
    LaunchedEffect(state.openvpnSummary) { ovpnText = "" }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        containerColor = MaterialTheme.colorScheme.background,
        contentColor = MaterialTheme.colorScheme.onBackground,
        dragHandle = null,
    ) {
        Column(
            Modifier
                .fillMaxWidth()
                .fillMaxHeight(0.92f)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp),
        ) {
            SheetHeader("settings", state.mode, onDismiss)

            state.error?.let { error ->
                Text(
                    error,
                    style = MaterialTheme.typography.bodySmall,
                    textDecoration = TextDecoration.Underline,
                    modifier = Modifier
                        .padding(vertical = 4.dp)
                        .clickable { viewModel.clearError() },
                )
            }

            SettingsSection("connection mode") {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Pill("demo", state.mode == "demo") { viewModel.setMode("demo") }
                    Pill("live", state.mode == "live") { viewModel.setMode("live") }
                }
                Hint("demo simulates a session and forwards nothing. live mode requires a packet engine and your own gateway.")
            }

            SettingsSection("gateway · ${state.selected.name}") {
                LabeledField("host", host, { host = it }, placeholder = "vpn.example.com")
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    LabeledField("port", port, { port = it }, Modifier.weight(1f))
                    LabeledField("city", city, { city = it }, Modifier.weight(1f), placeholder = "optional")
                }
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Pill("wireguard", protocol == "wireguard") { protocol = "wireguard" }
                    Pill("openvpn", protocol == "openvpn") { protocol = "openvpn" }
                }
                Spacer(Modifier.height(10.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    MonoButton("save gateway") {
                        viewModel.saveGateway(host, port.toIntOrNull() ?: 0, protocol, city)
                    }
                    MonoButton("remove", filled = false) { viewModel.removeGateway() }
                }
            }

            SettingsSection("WireGuard profile") {
                Hint(state.wireguardSummary ?: "not configured")
                MonoTextField(wgText, { wgText = it }, "paste a WireGuard .conf…")
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    MonoButton("save") { viewModel.saveConfig("wireguard", wgText) }
                    MonoButton("import file…", filled = false) {
                        importTarget = "wireguard"
                        importLauncher.launch(arrayOf("*/*"))
                    }
                    MonoButton("clear", filled = false) { viewModel.clearConfig("wireguard") }
                }
            }

            SettingsSection("OpenVPN profile") {
                Hint(state.openvpnSummary ?: "not configured")
                MonoTextField(ovpnText, { ovpnText = it }, "paste a client .ovpn…")
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    MonoButton("save") { viewModel.saveConfig("openvpn", ovpnText) }
                    MonoButton("import file…", filled = false) {
                        importTarget = "openvpn"
                        importLauncher.launch(arrayOf("*/*"))
                    }
                    MonoButton("clear", filled = false) { viewModel.clearConfig("openvpn") }
                }
            }

            Hint("profiles are stored in private app storage. raw keys never leave the device and only redacted summaries are shown.")
            Spacer(Modifier.height(24.dp))
        }
    }
}

@Composable
private fun SettingsSection(title: String, content: @Composable () -> Unit) {
    Column(Modifier.fillMaxWidth().padding(top = 16.dp)) {
        Text(
            title.uppercase(),
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Spacer(Modifier.height(8.dp))
        content()
        Spacer(Modifier.height(12.dp))
        HorizontalRule()
    }
}
