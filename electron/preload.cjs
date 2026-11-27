// Sandboxed preload: the only bridge between the app and Electron.
// Real-drone IPC (main-process UDP) will be added here in a later phase.

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('aeroDesktop', {
    getVersion: () => ipcRenderer.invoke('aero:version'),
});
