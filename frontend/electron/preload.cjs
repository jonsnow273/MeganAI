const { contextBridge, ipcRenderer, webFrame } = require("electron");

contextBridge.exposeInMainWorld("electronAPI", {
  isElectron: true,
  platform: process.platform,
  minimize: () => ipcRenderer.send("window-minimize"),
  maximize: () => ipcRenderer.send("window-maximize"),
  close: () => ipcRenderer.send("window-close"),
  isMaximized: () => ipcRenderer.invoke("window-is-maximized"),
  getAppVersion: () => ipcRenderer.invoke("get-app-version"),
  openExternal: (url) => ipcRenderer.send("open-external", url),
  setZoomFactor: (factor) => webFrame.setZoomFactor(factor),
  getZoomFactor: () => webFrame.getZoomFactor(),

  // Floating Screen Copilot Orb native overlay window IPC
  setCopilotOrbEnabled: (enabled, isDark) =>
    ipcRenderer.send("copilot-orb-set-enabled", { enabled, isDark }),
  setCopilotOrbTheme: (isDark) => ipcRenderer.send("copilot-orb-set-theme", isDark),
  resetCopilotOrbPosition: () => ipcRenderer.send("copilot-orb-reset-pos"),
  dragCopilotOrbStart: () => ipcRenderer.send("copilot-orb-drag-start"),
  dragCopilotOrbMove: (dx, dy) => ipcRenderer.send("copilot-orb-drag-move", { dx, dy }),
  setCopilotOrbExpanded: (expanded) => ipcRenderer.send("copilot-orb-set-expanded", expanded),
  submitCopilotOrbPreview: (preview) => ipcRenderer.send("copilot-orb-submit-preview", preview),
  getCopilotOrbState: () => ipcRenderer.invoke("copilot-orb-get-state"),

  onCopilotOrbState: (callback) => {
    const handler = (_, state) => callback(state);
    ipcRenderer.on("copilot-orb-state", handler);
    return () => ipcRenderer.removeListener("copilot-orb-state", handler);
  },
  onCopilotOrbPreview: (callback) => {
    const handler = (_, preview) => callback(preview);
    ipcRenderer.on("copilot-orb-preview", handler);
    return () => ipcRenderer.removeListener("copilot-orb-preview", handler);
  },
});
