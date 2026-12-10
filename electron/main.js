// DRONE-LAB desktop shell. The built app is served from dist/ over a custom
// app:// protocol because the Pyodide worker and fetch do not work from
// file:// URLs and the desktop app must run fully offline.

import { app, BrowserWindow, Menu, ipcMain, protocol } from 'electron';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DRONE_BACKENDS } from './bridge/index.js';

const isDev = !app.isPackaged;
const here = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(here, '..', 'dist');

const APP_SCHEME = 'app';
const APP_URL = 'app://lab/index.html';

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.ico': 'image/x-icon',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf',
    '.wasm': 'application/wasm',
    '.whl': 'application/zip',
    '.map': 'application/json',
    '.txt': 'text/plain; charset=utf-8',
};

// Everything is served locally; the policy blocks any future drift toward
// remote content. 'wasm-unsafe-eval' is required by the Pyodide runtime.
const CSP = [
    "default-src 'self'",
    "script-src 'self' 'wasm-unsafe-eval'",
    "worker-src 'self' blob:",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self' data: blob:",
    "media-src 'self' blob: data:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
].join('; ');

protocol.registerSchemesAsPrivileged([
    {
        scheme: APP_SCHEME,
        privileges: {
            standard: true,
            secure: true,
            supportFetchAPI: true,
            stream: true,
        },
    },
]);

function respond(body, contentType) {
    return new Response(body, {
        status: 200,
        headers: {
            'content-type': contentType,
            'content-security-policy': CSP,
        },
    });
}

async function serveFromDist(requestUrl) {
    const parsed = new URL(requestUrl);
    let relPath = decodeURIComponent(parsed.pathname).replace(/^\/+/, '');
    if (!relPath) relPath = 'index.html';

    const filePath = path.normalize(path.join(distDir, relPath));
    if (!filePath.startsWith(distDir + path.sep)) {
        return new Response('Forbidden', { status: 403 });
    }

    try {
        const data = await readFile(filePath);
        const type = MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
        return respond(data, type);
    } catch (error) {
        // Extension-less paths and directories map to the single-page entry;
        // genuine asset misses stay 404.
        if (!path.extname(filePath) || error.code === 'EISDIR') {
            const data = await readFile(path.join(distDir, 'index.html'));
            return respond(data, MIME_TYPES['.html']);
        }
        return new Response('Not found', { status: 404 });
    }
}

function createWindow() {
    const iconPath = path.join(here, '..', 'build', 'icon-source.png');
    const win = new BrowserWindow({
        width: 1280,
        height: 800,
        minWidth: 640,
        minHeight: 480,
        backgroundColor: '#eef4fb', // daylight --bg-body, avoids a white flash
        show: false,
        autoHideMenuBar: true,
        ...(existsSync(iconPath) ? { icon: iconPath } : {}),
        webPreferences: {
            preload: path.join(here, 'preload.cjs'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
            spellcheck: false,
        },
    });

    win.once('ready-to-show', () => win.show());
    win.loadURL(APP_URL);
    return win;
}

function setupMenu() {
    if (!isDev) {
        if (process.platform === 'darwin') {
            // On macOS, copy/paste in the code editor is routed through the
            // app menu; keep the standard application and edit menus.
            Menu.setApplicationMenu(Menu.buildFromTemplate([
                { role: 'appMenu' },
                { role: 'editMenu' },
            ]));
        } else {
            Menu.setApplicationMenu(null);
        }
        return;
    }

    const template = [];
    if (process.platform === 'darwin') {
        template.push({ role: 'appMenu' }, { role: 'editMenu' });
    }
    template.push({
        label: 'View',
        submenu: [
            { role: 'reload' },
            { role: 'toggleDevTools' },
        ],
    });
    Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.whenReady().then(() => {
    protocol.handle(APP_SCHEME, (request) => serveFromDist(request.url));
    ipcMain.handle('aero:version', () => app.getVersion());
    ipcMain.handle('aero:desktop-info', () => ({
        version: app.getVersion(),
        // Synthetic drone for demos and development; hidden by default.
        mockDrone: process.env.DRONE_LAB_MOCK_DRONE === '1',
    }));
    setupDroneIpc();
    setupMenu();
    createWindow();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
});

// Real-drone link: the main process owns the UDP sockets; the renderer talks
// through the sandboxed preload bridge.
let droneBackend = null;

function broadcastDroneState(state) {
    for (const win of BrowserWindow.getAllWindows()) {
        win.webContents.send('aero:drone:state', state);
    }
}

function broadcastDroneEvent(event) {
    for (const win of BrowserWindow.getAllWindows()) {
        win.webContents.send('aero:drone:event', event);
    }
}

function setupDroneIpc() {
    ipcMain.handle('aero:drone:connect', async (_event, payload) => {
        const type = payload?.type || 'tello';
        const BackendClass = DRONE_BACKENDS[type];
        if (!BackendClass) {
            return { ok: false, code: 'unknown_backend', flightActive: false };
        }
        if (droneBackend && droneBackend.type !== type) {
            await droneBackend.close();
            droneBackend = null;
        }
        if (!droneBackend) {
            droneBackend = new BackendClass();
            droneBackend.onState(broadcastDroneState);
            droneBackend.onEvent(broadcastDroneEvent);
        }
        return droneBackend.connect({ maxAltitudeCm: payload?.maxAltitudeCm });
    });

    ipcMain.handle('aero:drone:command', (_event, payload) => {
        if (!droneBackend) {
            return { ok: false, code: 'unconnected', flightActive: false };
        }
        const { method, args } = payload || {};
        return droneBackend.send(method, Array.isArray(args) ? args : []);
    });

    ipcMain.handle('aero:drone:close', async () => {
        if (droneBackend) {
            // Wait for the sockets to close so an immediate re-enable cannot
            // hit a port that is still in use.
            await droneBackend.close();
            droneBackend = null;
        }
        return { ok: true };
    });
}

app.on('will-quit', () => {
    droneBackend?.close();
    droneBackend = null;
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
});
