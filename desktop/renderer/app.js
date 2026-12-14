(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const api = window.openvpn ?? createPreviewApi();

  const ui = {
    modeChip: $("mode-chip"),
    headerStatus: $("header-status"),
    headerStatusLabel: $("header-status-label"),
    settingsButton: $("settings-button"),
    sessionClock: $("session-clock"),
    connectButton: $("connect-button"),
    connectLabel: $("connect-label"),
    connectionState: $("connection-state"),
    connectionDetail: $("connection-detail"),
    statRx: $("stat-rx"),
    statTx: $("stat-tx"),
    statLatency: $("stat-latency"),
    log: $("log"),
    clearLog: $("clear-log"),
    version: $("version"),
    platform: $("platform"),
    search: $("search"),
    region: $("region"),
    resultsCount: $("results-count"),
    countryList: $("country-list"),
    selectedCode: $("selected-code"),
    toast: $("toast"),
    dialog: $("settings-dialog"),
    settingsClose: $("settings-close"),
    modeSegmented: $("mode-segmented"),
    gatewayCountry: $("gateway-country"),
    gatewayHost: $("gateway-host"),
    gatewayPort: $("gateway-port"),
    gatewayProtocol: $("gateway-protocol"),
    gatewayCity: $("gateway-city"),
    gatewaySave: $("gateway-save"),
    gatewayRemove: $("gateway-remove"),
    wgSummary: $("wg-summary"),
    wgText: $("wg-text"),
    wgSave: $("wg-save"),
    wgImport: $("wg-import"),
    wgClear: $("wg-clear"),
    ovpnSummary: $("ovpn-summary"),
    ovpnText: $("ovpn-text"),
    ovpnSave: $("ovpn-save"),
    ovpnImport: $("ovpn-import"),
    ovpnClear: $("ovpn-clear"),
  };

  const state = {
    countries: [],
    gateways: [],
    regions: [],
    settings: { mode: "demo", gateways: [], configs: {} },
    status: { state: "disconnected", gateway: null, stats: { rx: 0, tx: 0, latencyMs: null, durationMs: 0 } },
    mode: "demo",
    platform: "desktop",
    version: "0.1.0",
    selected: "US",
    search: "",
    region: "all",
    busy: false,
    logs: [],
  };

  /* ------------------------------------------------------------- helpers */

  const message = (error) => (error instanceof Error ? error.message : String(error));
  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  const countryByCode = (code) => state.countries.find((c) => c.code === code);

  function gatewayFor(code) {
    const matches = state.gateways.filter((g) => g.country === code);
    return matches.find((g) => g.source === "custom") ?? matches[0] ?? null;
  }

  const gatewayMark = (gateway) => (gateway ? (gateway.source === "custom" ? "●" : "◐") : "○");
  const gatewayLabel = (gateway) =>
    gateway ? (gateway.source === "custom" ? gateway.city || gateway.host : "example gateway") : "demo only";

  function formatBytes(bytes) {
    const value = Number(bytes) || 0;
    if (value <= 0) return "0 B";
    const units = ["B", "KiB", "MiB", "GiB", "TiB"];
    const exponent = Math.min(Math.floor(Math.log2(value) / 10), units.length - 1);
    const scaled = value / 1024 ** exponent;
    return `${scaled.toFixed(exponent === 0 ? 0 : scaled >= 100 ? 0 : 1)} ${units[exponent]}`;
  }

  function formatDuration(ms) {
    const total = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    const pad = (n) => String(n).padStart(2, "0");
    return hours ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`;
  }

  const formatLatency = (ms) => (Number.isFinite(Number(ms)) && ms != null && ms >= 0 ? `${Math.round(ms)} ms` : "–");

  /* ---------------------------------------------------------------- logs */

  function log(level, text) {
    const entry = { level, message: text, at: new Date() };
    state.logs.push(entry);
    if (state.logs.length > 250) state.logs.shift();
    appendLog(entry);
  }

  function appendLog({ level, message: text, at }) {
    const line = el("li", `log-line log-${level}`);
    const time = el("time", null, at.toLocaleTimeString("en-GB", { hour12: false }));
    const mark = el("span", "log-mark", level === "error" ? "!" : level === "success" ? "✓" : ">");
    line.append(time, mark, el("span", null, text));
    ui.log.append(line);
    while (ui.log.children.length > 250) ui.log.firstElementChild.remove();
    ui.log.scrollTop = ui.log.scrollHeight;
  }

  let toastTimer;
  function toast(text) {
    ui.toast.textContent = text;
    ui.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { ui.toast.hidden = true; }, 4200);
  }

  /* -------------------------------------------------------------- render */

  function filteredCountries() {
    const query = state.search.trim().toLowerCase();
    return state.countries.filter((country) => {
      if (state.region !== "all" && country.region !== state.region) return false;
      if (!query) return true;
      return [country.name, country.code, country.code3, country.capital, country.region, country.subregion]
        .some((field) => field.toLowerCase().includes(query));
    });
  }

  function countryRow(country) {
    const li = el("li", "country");
    li.id = `country-${country.code}`;
    li.dataset.code = country.code;
    li.setAttribute("role", "option");
    li.setAttribute("aria-selected", String(country.code === state.selected));
    const gateway = gatewayFor(country.code);
    const code = el("span", "country-code", country.code);
    const name = el("span", "country-name", country.name);
    name.append(el("span", "country-sub", gatewayLabel(gateway)));
    const protocol = el("span", "country-protocol", gateway ? gateway.protocol : "demo");
    const dot = el("span", "country-dot", gatewayMark(gateway));
    dot.title = gateway ? `${gateway.host} (${gateway.source})` : "no gateway · demo session";
    li.append(code, name, protocol, dot);
    li.addEventListener("click", () => selectCountry(country.code));
    li.addEventListener("dblclick", () => {
      selectCountry(country.code);
      if (state.status.state !== "connected") toggleConnection();
    });
    return li;
  }

  function renderCountries() {
    const list = filteredCountries();
    const fragment = document.createDocumentFragment();
    for (const country of list) fragment.append(countryRow(country));
    ui.countryList.replaceChildren(fragment);
    if (!list.length) ui.countryList.append(el("li", "empty", "no locations match · press esc to clear"));
    ui.resultsCount.textContent = `${list.length} location${list.length === 1 ? "" : "s"}`;
    ui.selectedCode.textContent = state.selected || "–";
  }

  function renderConnection() {
    const status = state.status ?? {};
    const machineState = status.state ?? "disconnected";
    ui.connectButton.dataset.state = machineState;
    ui.connectButton.setAttribute("aria-pressed", String(machineState === "connected"));
    ui.connectButton.disabled = state.busy || machineState === "disconnecting";
    ui.connectLabel.textContent =
      machineState === "connected" ? "disconnect" :
      machineState === "connecting" ? "cancel" :
      machineState === "disconnecting" ? "stopping" : "connect";

    ui.connectionState.textContent = machineState;
    ui.headerStatus.dataset.state = machineState;
    ui.headerStatusLabel.textContent = machineState;
    ui.modeChip.textContent = state.mode;

    const country = countryByCode(state.selected);
    const gateway = status.gateway ?? gatewayFor(state.selected);
    let detail;
    if (machineState === "connected" && status.gateway) {
      detail = `${countryByCode(status.gateway.country)?.name ?? status.gateway.country} · ${status.gateway.city} · ${status.gateway.protocol}`;
    } else if (machineState === "connecting") {
      detail = `opening ${country?.name ?? "tunnel"}…`;
    } else if (machineState === "disconnecting") {
      detail = "closing tunnel…";
    } else if (machineState === "error") {
      detail = "connection failed · see session log";
    } else if (country) {
      detail = `${country.name} · ${gatewayLabel(gatewayFor(country.code))}`;
    } else {
      detail = "select a location, then connect";
    }
    ui.connectionDetail.textContent = detail;
  }

  function renderStats() {
    const stats = state.status.stats ?? {};
    ui.statRx.textContent = formatBytes(stats.rx);
    ui.statTx.textContent = formatBytes(stats.tx);
    ui.statLatency.textContent = formatLatency(stats.latencyMs);
    ui.sessionClock.textContent = formatDuration(stats.durationMs);
  }

  function renderAll() {
    renderConnection();
    renderStats();
    renderCountries();
  }

  function selectCountry(code, { reveal = true } = {}) {
    if (!state.countries.some((c) => c.code === code)) return;
    state.selected = code;
    for (const node of ui.countryList.children) {
      if (node.dataset) node.setAttribute("aria-selected", String(node.dataset.code === code));
    }
    ui.selectedCode.textContent = code;
    renderConnection();
    if (reveal) $(`country-${code}`)?.scrollIntoView({ block: "nearest" });
    if (ui.dialog.open) populateGateway();
  }

  /* ------------------------------------------------------------ connection */

  async function toggleConnection() {
    if (state.busy) return;
    const machineState = state.status.state ?? "disconnected";
    if (machineState === "disconnecting") return;
    state.busy = true;
    renderConnection();
    try {
      const closing = machineState === "connected" || machineState === "connecting";
      const result = closing ? await api.disconnect() : await api.connect(state.selected);
      if (result && result.ok === false) throw new Error(result.error);
      if (result?.data) state.status = { ...state.status, ...result.data };
    } catch (error) {
      log("error", message(error));
      toast(message(error));
    } finally {
      state.busy = false;
      renderConnection();
      renderStats();
    }
  }

  function handleEvent(event) {
    if (!event) return;
    if (event.type === "state") {
      state.status.state = event.state;
      if (event.state === "disconnected") {
        state.status.gateway = null;
        state.status.stats = { rx: 0, tx: 0, latencyMs: null, durationMs: 0 };
      }
      renderConnection();
      renderStats();
    } else if (event.type === "log") {
      log(event.level ?? "info", event.message);
    } else if (event.type === "stats") {
      state.status.stats = event.stats;
      renderStats();
    }
  }

  /* -------------------------------------------------------------- settings */

  async function openSettings() {
    try {
      state.settings = await api.settings.get();
    } catch (error) {
      toast(message(error));
    }
    renderSettings();
    populateGateway();
    ui.dialog.showModal();
  }

  function summaryText(summary) {
    if (!summary || !summary.configured) return "not configured";
    if (summary.invalid) return `invalid · ${summary.invalid}`;
    if (summary.endpoint) return `${summary.endpoint}${summary.allowedIps ? ` · ${summary.allowedIps}` : ""}${summary.protocol ? ` · ${summary.protocol}` : ""}`;
    return "configured";
  }

  function renderSettings() {
    for (const button of ui.modeSegmented.querySelectorAll("button")) {
      button.setAttribute("aria-pressed", String(button.dataset.mode === state.settings.mode));
    }
    ui.wgSummary.textContent = summaryText(state.settings.configs?.wireguard);
    ui.ovpnSummary.textContent = summaryText(state.settings.configs?.openvpn);
  }

  function populateGateway() {
    const country = countryByCode(state.selected);
    ui.gatewayCountry.textContent = country ? `${country.name} (${country.code})` : "–";
    const custom = state.settings.gateways?.find((g) => g.country === state.selected);
    const existing = gatewayFor(state.selected);
    ui.gatewayHost.value = custom?.host ?? "";
    ui.gatewayHost.placeholder = existing ? `e.g. ${existing.host}` : "vpn.example.com";
    ui.gatewayPort.value = String(custom?.port ?? existing?.port ?? 51820);
    ui.gatewayProtocol.value = custom?.protocol ?? existing?.protocol ?? "wireguard";
    ui.gatewayCity.value = custom?.city ?? "";
    ui.gatewayRemove.disabled = !custom;
  }

  async function reloadCatalog() {
    const catalog = await api.catalog();
    state.gateways = catalog.gateways ?? [];
    state.mode = catalog.mode ?? state.mode;
  }

  async function setMode(mode) {
    const result = await api.settings.setMode(mode);
    if (!result.ok) return toast(result.error);
    state.settings.mode = mode;
    state.mode = mode;
    renderSettings();
    renderConnection();
    log("info", `mode → ${mode}`);
  }

  async function saveGateway() {
    const payload = {
      country: state.selected,
      host: ui.gatewayHost.value.trim(),
      port: Number(ui.gatewayPort.value),
      protocol: ui.gatewayProtocol.value,
      city: ui.gatewayCity.value.trim(),
    };
    const result = await api.settings.setGateway(payload);
    if (!result.ok) return toast(result.error);
    await reloadCatalog();
    state.settings = await api.settings.get();
    populateGateway();
    renderSettings();
    renderCountries();
    renderConnection();
    log("info", `gateway saved · ${payload.country} · ${payload.host}:${payload.port}`);
    toast(`gateway saved for ${payload.country}`);
  }

  async function removeGateway() {
    const result = await api.settings.removeGateway(state.selected);
    if (!result.ok) return toast(result.error);
    await reloadCatalog();
    state.settings = await api.settings.get();
    populateGateway();
    renderCountries();
    renderConnection();
    toast(`gateway removed for ${state.selected}`);
  }

  async function saveConfig(protocol) {
    const textarea = protocol === "wireguard" ? ui.wgText : ui.ovpnText;
    const result = await api.settings.saveConfig(protocol, textarea.value);
    if (!result.ok) return toast(result.error);
    textarea.value = "";
    state.settings = await api.settings.get();
    renderSettings();
    log("info", `${protocol} profile updated`);
    toast(`${protocol} profile saved`);
  }

  async function clearConfig(protocol) {
    const result = await api.settings.clearConfig(protocol);
    if (!result.ok) return toast(result.error);
    state.settings = await api.settings.get();
    renderSettings();
    toast(`${protocol} profile cleared`);
  }

  async function importConfig(protocol) {
    const result = await api.importConfig(protocol);
    if (!result || result.canceled) return;
    if (!result.ok) return toast(result.error);
    state.settings = await api.settings.get();
    renderSettings();
    log("info", `${protocol} profile imported · ${result.data.name}`);
    toast(`imported ${result.data.name}`);
  }

  /* ---------------------------------------------------------------- events */

  ui.connectButton.addEventListener("click", toggleConnection);
  ui.clearLog.addEventListener("click", () => {
    state.logs = [];
    ui.log.replaceChildren();
  });
  ui.settingsButton.addEventListener("click", openSettings);
  ui.settingsClose.addEventListener("click", () => ui.dialog.close());
  ui.dialog.addEventListener("click", (event) => {
    if (event.target === ui.dialog) ui.dialog.close();
  });

  ui.search.addEventListener("input", () => {
    state.search = ui.search.value;
    renderCountries();
  });
  ui.region.addEventListener("change", () => {
    state.region = ui.region.value;
    renderCountries();
  });

  function moveSelection(delta) {
    const list = filteredCountries();
    if (!list.length) return;
    const index = list.findIndex((c) => c.code === state.selected);
    const next = index === -1 ? 0 : (index + delta + list.length) % list.length;
    selectCountry(list[next].code);
  }

  function onArrowKeys(event) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      moveSelection(event.key === "ArrowDown" ? 1 : -1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      toggleConnection();
    } else if (event.key === "Escape" && event.target === ui.search) {
      ui.search.value = "";
      state.search = "";
      renderCountries();
      ui.search.blur();
    }
  }

  ui.search.addEventListener("keydown", onArrowKeys);
  ui.countryList.addEventListener("keydown", onArrowKeys);

  document.addEventListener("keydown", (event) => {
    const tag = document.activeElement?.tagName;
    const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      ui.search.focus();
      ui.search.select();
      return;
    }
    if (typing) return;
    if (event.key === "/") {
      event.preventDefault();
      ui.search.focus();
    } else if (event.key.toLowerCase() === "s" && !ui.dialog.open) {
      event.preventDefault();
      openSettings();
    }
  });

  for (const button of ui.modeSegmented.querySelectorAll("button")) {
    button.addEventListener("click", () => setMode(button.dataset.mode));
  }
  ui.gatewaySave.addEventListener("click", saveGateway);
  ui.gatewayRemove.addEventListener("click", removeGateway);
  ui.wgSave.addEventListener("click", () => saveConfig("wireguard"));
  ui.ovpnSave.addEventListener("click", () => saveConfig("openvpn"));
  ui.wgImport.addEventListener("click", () => importConfig("wireguard"));
  ui.ovpnImport.addEventListener("click", () => importConfig("openvpn"));
  ui.wgClear.addEventListener("click", () => clearConfig("wireguard"));
  ui.ovpnClear.addEventListener("click", () => clearConfig("openvpn"));

  /* ------------------------------------------------------------------ boot */

  async function boot() {
    try {
      const catalog = await api.catalog();
      state.countries = catalog.countries ?? [];
      state.gateways = catalog.gateways ?? [];
      state.regions = catalog.regions ?? [];
      state.mode = catalog.mode ?? "demo";
      state.version = catalog.version ?? "0.1.0";
      state.platform = catalog.platform ?? "desktop";
      state.status = (await api.status()) ?? state.status;
      if (!state.countries.some((c) => c.code === state.selected)) state.selected = state.countries[0]?.code ?? "";

      ui.version.textContent = `v${state.version}`;
      ui.platform.textContent = state.platform;
      for (const region of state.regions) {
        const option = el("option", null, region);
        option.value = region;
        ui.region.append(option);
      }

      api.onEvent(handleEvent);
      log("info", `openvpn ${state.version} · ${state.platform}`);
      log("info", `catalog loaded · ${state.countries.length} countries · ${state.gateways.length} gateways`);
      log("info", state.mode === "demo" ? "demo mode · sessions forward nothing" : "live mode · dialing your own gateways");
      renderAll();
    } catch (error) {
      log("error", `boot failed · ${message(error)}`);
      toast(`boot failed · ${message(error)}`);
    }
  }

  boot();

  /* -------------------------------------------------- browser preview shim */

  /**
   * Lets the UI run in a plain browser (no Electron) for design previews.
   * Everything is simulated and nothing is persisted.
   */
  function createPreviewApi() {
    const listeners = new Set();
    const emit = (payload) => { for (const listener of listeners) listener(payload); };
    const settings = { mode: "demo", gateways: [], configs: {} };
    let machineState = "disconnected";
    let gateway = null;
    let connectedAt = 0;
    let stats = { rx: 0, tx: 0, latencyMs: null, durationMs: 0 };
    let timer = null;

    const setState = (next) => {
      const previous = machineState;
      machineState = next;
      emit({ type: "state", state: next, previous, event: "preview" });
    };
    const status = () => ({
      state: machineState,
      gateway,
      engine: null,
      mode: settings.mode,
      stats: { ...stats, durationMs: connectedAt ? Date.now() - connectedAt : 0 },
    });
    const stopTimer = () => { if (timer) clearInterval(timer); timer = null; };

    return {
      catalog: async () => ({
        countries: window.OPENVPN_COUNTRIES ?? [],
        regions: [...new Set((window.OPENVPN_COUNTRIES ?? []).map((c) => c.region))].filter(Boolean).sort(),
        gateways: window.OPENVPN_EXAMPLE_GATEWAYS ?? [],
        platform: "web preview",
        version: "0.1.0",
        mode: settings.mode,
      }),
      status: async () => status(),
      connect: async (code) => {
        if (!["disconnected", "error"].includes(machineState)) return { ok: false, error: `cannot connect while ${machineState}` };
        const country = (window.OPENVPN_COUNTRIES ?? []).find((c) => c.code === code);
        setState("connecting");
        emit({ type: "log", level: "info", message: `web preview · opening ${country?.name ?? code}` });
        await delay(650);
        gateway = { country: code, city: `demo · ${country?.name ?? code}`, host: "demo.invalid", port: 0, protocol: "wireguard", publicKey: "", status: "demo" };
        stats = { rx: 0, tx: 0, latencyMs: 32, durationMs: 0 };
        connectedAt = Date.now();
        setState("connected");
        emit({ type: "log", level: "success", message: "web preview · simulated tunnel up" });
        timer = setInterval(() => {
          stats.rx += 64_000;
          stats.tx += 12_000;
          emit({ type: "stats", stats: { ...stats, durationMs: Date.now() - connectedAt } });
        }, 1000);
        return { ok: true, data: status() };
      },
      disconnect: async () => {
        if (machineState === "connecting") {
          setState("disconnected");
          return { ok: true, data: status() };
        }
        if (machineState !== "connected") return { ok: true, data: status() };
        setState("disconnecting");
        stopTimer();
        await delay(250);
        gateway = null;
        connectedAt = 0;
        stats = { rx: 0, tx: 0, latencyMs: null, durationMs: 0 };
        setState("disconnected");
        return { ok: true, data: status() };
      },
      settings: {
        get: async () => ({
          mode: settings.mode,
          gateways: settings.gateways,
          configs: { wireguard: { configured: false }, openvpn: { configured: false } },
        }),
        setMode: async (mode) => { settings.mode = mode; return { ok: true, data: mode }; },
        saveConfig: async () => ({ ok: false, error: "saving is disabled in the web preview" }),
        clearConfig: async () => ({ ok: true, data: { configured: false } }),
        setGateway: async () => ({ ok: false, error: "gateways are read-only in the web preview" }),
        removeGateway: async () => ({ ok: true, data: true }),
      },
      importConfig: async () => ({ canceled: true }),
      onEvent: (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    };
  }
})();
