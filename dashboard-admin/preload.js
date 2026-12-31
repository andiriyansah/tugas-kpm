const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("desktopBridge", {
  isDesktop: true,
  request: (payload) => ipcRenderer.invoke("http-request", payload),
  saveFile: (payload) => ipcRenderer.invoke("save-file", payload),
  appVersion: () => ipcRenderer.invoke("app-version")
});
