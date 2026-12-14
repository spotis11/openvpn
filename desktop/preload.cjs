const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("openvpn", {
  catalog: () => ipcRenderer.invoke("catalog:snapshot"),
  status: () => ipcRenderer.invoke("connection:status"),
  connect: (countryCode) => ipcRenderer.invoke("connection:connect", countryCode),
  disconnect: () => ipcRenderer.invoke("connection:disconnect"),
  settings: {
    get: () => ipcRenderer.invoke("settings:get"),
    setMode: (mode) => ipcRenderer.invoke("settings:set-mode", mode),
    saveConfig: (protocol, text) => ipcRenderer.invoke("settings:save-config", { protocol, text }),
    clearConfig: (protocol) => ipcRenderer.invoke("settings:clear-config", protocol),
    setGateway: (gateway) => ipcRenderer.invoke("settings:set-gateway", gateway),
    removeGateway: (country) => ipcRenderer.invoke("settings:remove-gateway", country),
  },
  importConfig: (protocol) => ipcRenderer.invoke("dialog:import-config", protocol),
  onEvent: (callback) => {
    const handler = (_event, payload) => callback(payload);
    ipcRenderer.on("connection:event", handler);
    return () => ipcRenderer.removeListener("connection:event", handler);
  },
});
