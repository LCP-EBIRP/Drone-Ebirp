import shimSource from '../../py/djitellopy.py?raw';

let pyodide = null;
let initPromise = null;
let running = false;
let stopped = false;
let nextCommandId = 1;

const pendingCommands = new Map();
const pendingSleeps = new Set();

// Shape the worker sends for every pending command once the run is stopped.
// bridge.call also returns it directly so commands issued after the stop
// resolve immediately instead of hanging the script forever.
const STOP_RESULT = {
    ok: false,
    error: { type: 'aborted', message: 'Stopped by user.' },
};

const SLEEP_STOPPED_MESSAGE = 'Python execution stopped.';

function post(message) {
    self.postMessage(message);
}

function resolvePendingCommands(result) {
    for (const resolve of pendingCommands.values()) {
        resolve(JSON.stringify(result));
    }
    pendingCommands.clear();
}

function stopPendingSleeps() {
    for (const entry of pendingSleeps) {
        clearTimeout(entry.timer);
        entry.reject(new Error(SLEEP_STOPPED_MESSAGE));
    }
    pendingSleeps.clear();
}

const bridge = {
    call(method, argsJson) {
        if (stopped) {
            return Promise.resolve(JSON.stringify(STOP_RESULT));
        }
        return new Promise((resolve) => {
            const id = nextCommandId++;
            pendingCommands.set(id, resolve);
            post({
                type: 'telloCommand',
                id,
                method,
                args: JSON.parse(argsJson || '[]'),
            });
        });
    },

    sleep(seconds) {
        if (stopped) {
            return Promise.reject(new Error(SLEEP_STOPPED_MESSAGE));
        }
        return new Promise((resolve, reject) => {
            const entry = { reject, timer: null };
            const ms = Math.max(0, Number(seconds) || 0) * 1000;
            entry.timer = setTimeout(() => {
                pendingSleeps.delete(entry);
                resolve();
            }, ms);
            pendingSleeps.add(entry);
        });
    },
};

async function initialize(baseURL) {
    if (initPromise) return initPromise;

    initPromise = (async () => {
        post({ type: 'status', status: 'loading' });

        const { loadPyodide } = await import(/* @vite-ignore */ `${baseURL}pyodide.mjs`);
        pyodide = await loadPyodide({ indexURL: baseURL });

        pyodide.setStdout({
            batched: (text) => post({ type: 'stdout', text }),
        });
        pyodide.setStderr({
            batched: (text) => post({ type: 'stderr', text }),
        });

        pyodide.registerJsModule('aero_bridge', bridge);

        // Expose the djitellopy-compatible simulator module on the Pyodide path.
        pyodide.FS.writeFile('/home/pyodide/djitellopy.py', shimSource);

        pyodide.runPython(`
import sys
if '/home/pyodide' not in sys.path:
    sys.path.insert(0, '/home/pyodide')
`);

        // time.sleep must yield to the worker event loop so the Stop button can
        // interrupt a sleeping script. run_sync uses JSPI stack switching.
        pyodide.runPython(`
import time
from pyodide.ffi import run_sync as _aero_run_sync
import aero_bridge as _aero_bridge
from djitellopy import TelloAbortedError as _aero_TelloAbortedError

def _aero_sleep(seconds):
    try:
        _aero_run_sync(_aero_bridge.sleep(float(seconds)))
    except Exception as error:
        # The worker rejects pending sleeps when the run is stopped. Surface
        # that as the same abort the commands raise, so Stop always ends the
        # script even when it is wrapped in an "except Exception" handler.
        if 'stopped' in str(error):
            raise _aero_TelloAbortedError('Stopped by user.')
        raise

time.sleep = _aero_sleep
`);

        // Verify that stack switching is actually available in this worker
        // before reporting the runtime as ready.
        const canRunSync = await pyodide.runPythonAsync(`
from pyodide.ffi import can_run_sync
can_run_sync()
`);
        const jspiValue = canRunSync && typeof canRunSync.toJs === 'function'
            ? canRunSync.toJs()
            : canRunSync;
        const jspiAvailable = jspiValue === true;
        if (canRunSync && typeof canRunSync.destroy === 'function') canRunSync.destroy();
        if (!jspiAvailable) {
            throw new Error('JSPI is not available in this browser.');
        }

        post({ type: 'ready', version: pyodide.version });
    })();

    // A transient boot failure must not poison the worker: drop the cached
    // promise and any half-initialised runtime so the next run can retry
    // the boot from scratch. The catch keeps the rejection from surfacing
    // as an unhandled promise warning; the caller still sees it.
    initPromise.catch(() => {
        initPromise = null;
        pyodide = null;
    });

    return initPromise;
}

async function runScript(code) {
    if (!pyodide) {
        post({ type: 'fatal', message: 'Python runtime is not ready.' });
        return;
    }
    if (running) {
        post({ type: 'fatal', message: 'A Python script is already running.' });
        return;
    }

    running = true;
    stopped = false;

    let globals = null;
    try {
        // Each run gets a fresh namespace so variables cannot leak between
        // runs. __name__ keeps `if __name__ == "__main__":` working, and the
        // explicit filename preserves the editor's error-line diagnostics.
        globals = pyodide.runPython('dict(__name__="__main__")');
        const result = await pyodide.runPythonAsync(code, {
            globals,
            filename: '<exec>',
        });
        if (result && typeof result.destroy === 'function') result.destroy();
        post({ type: 'finished', status: stopped ? 'stopped' : 'ok' });
    } catch (error) {
        const message = String(error?.message || error);
        if (
            stopped
            || message.includes('KeyboardInterrupt')
            || message.includes('TelloAbortedError')
        ) {
            post({ type: 'finished', status: 'stopped' });
        } else {
            post({ type: 'stderr', text: message });
            post({ type: 'finished', status: 'error', message });
        }
    } finally {
        if (globals && typeof globals.destroy === 'function') globals.destroy();
        running = false;
    }
}

self.onmessage = async (event) => {
    const message = event.data || {};

    try {
        if (message.type === 'init') {
            await initialize(message.baseURL);
            return;
        }

        if (message.type === 'run') {
            if (!pyodide) await initialize(message.baseURL);
            await runScript(message.code || '');
            return;
        }

        if (message.type === 'stop') {
            stopped = true;
            resolvePendingCommands(STOP_RESULT);
            stopPendingSleeps();
            return;
        }

        if (message.type === 'telloResult') {
            const resolve = pendingCommands.get(message.id);
            if (!resolve) return;
            pendingCommands.delete(message.id);
            resolve(JSON.stringify({
                ok: message.ok,
                value: message.value,
                error: message.error,
            }));
        }
    } catch (error) {
        post({ type: 'fatal', message: String(error?.message || error) });
    }
};
