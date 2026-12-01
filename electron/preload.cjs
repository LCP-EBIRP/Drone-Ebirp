// Sandboxed preload: the only bridge between the app and Electron.

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('aeroDesktop', {
    getInfo: () => ipcRenderer.invoke('aero:desktop-info'),
    drone: {
        connect: (type, options) => ipcRenderer.invoke('aero:drone:connect', { type, ...(options || {}) }),
        send: (method, args) => ipcRenderer.invoke('aero:drone:command', { method, args }),
        close: () => ipcRenderer.invoke('aero:drone:close'),
        onState: (listener) => {
            const handler = (_event, state) => listener(state);
            ipcRenderer.on('aero:drone:state', handler);
            return () => ipcRenderer.removeListener('aero:drone:state', handler);
        },
        onEvent: (listener) => {
            const handler = (_event, payload) => listener(payload);
            ipcRenderer.on('aero:drone:event', handler);
            return () => ipcRenderer.removeListener('aero:drone:event', handler);
        },
    },
});
