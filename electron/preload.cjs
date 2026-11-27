// Sandboxed preload: the only bridge between the app and Electron.

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('aeroDesktop', {
    getVersion: () => ipcRenderer.invoke('aero:version'),
    drone: {
        connect: () => ipcRenderer.invoke('aero:drone:connect'),
        send: (method, args) => ipcRenderer.invoke('aero:drone:command', { method, args }),
        close: () => ipcRenderer.invoke('aero:drone:close'),
        onState: (listener) => {
            const handler = (_event, state) => listener(state);
            ipcRenderer.on('aero:drone:state', handler);
            return () => ipcRenderer.removeListener('aero:drone:state', handler);
        },
    },
});
