// AERO-LAB desktop shell. The built app is served from dist/ over a custom
// app:// protocol because the Pyodide worker and fetch do not work from
// file:// URLs and the desktop app must run fully offline.

import { app, BrowserWindow, Menu, ipcMain, protocol } from 'electron';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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
        Menu.setApplicationMenu(null);
        return;
    }
    Menu.setApplicationMenu(Menu.buildFromTemplate([
        {
            label: 'View',
            submenu: [
                { role: 'reload' },
                { role: 'toggleDevTools' },
            ],
        },
    ]));
}

app.whenReady().then(() => {
    protocol.handle(APP_SCHEME, (request) => serveFromDist(request.url));
    ipcMain.handle('aero:version', () => app.getVersion());
    setupMenu();
    createWindow();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
});
