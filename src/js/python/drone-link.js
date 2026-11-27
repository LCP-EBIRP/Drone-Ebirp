// Real-drone link (desktop only): routes Python Lab commands to a physical
// drone through the Electron main process instead of the simulation. The
// simulator runtime (autopilot.js) picks this transport per command while the
// mode is active; student code and the djitellopy shim stay untouched.

import { showToast } from '../core/toast.js';
import { telemetryMirror } from '../core/state.js';
import { t } from '../i18n/index.js';

const ERROR_TOAST_KEYS = {
    network: 'python.drone.error.network',
    busy: 'python.drone.error.busy',
    timeout: 'python.drone.error.timeout',
    drone_error: 'python.drone.error.drone_error',
    unconnected: 'python.drone.error.network',
    unknown: 'python.drone.error.failed',
    unavailable: 'python.drone.error.unavailable',
};

let droneButton = null;
let statusElement = null;
let active = false;
let realFlightActive = false;
let lastState = null;
let unsubscribeState = null;
let mockAvailable = false;
let selectedType = 'tello';
let lastMirrorSample = null;
let mirrorSpeedMps = 0;
let mirrorYawUnwrapped = null;

function mirrorTelemetry(state) {
    // Feed the visual mirror so the rendered drone follows the real/mock
    // telemetry while the link is active.
    const now = performance.now();
    const tof = state.tof ?? 0;
    if (lastMirrorSample) {
        const dt = (now - lastMirrorSample.time) / 1000;
        if (dt > 0.01) {
            const instantSpeed = Math.abs(tof - lastMirrorSample.tof) / dt / 100;
            mirrorSpeedMps = mirrorSpeedMps * 0.6 + instantSpeed * 0.4;
        }
    }
    lastMirrorSample = { time: now, tof };

    // Unwrap yaw (reported 0-359) so smoothing follows the continuous
    // rotation instead of spinning backwards across the 360/0 boundary.
    const rawYaw = state.yaw ?? 0;
    if (mirrorYawUnwrapped === null) {
        mirrorYawUnwrapped = rawYaw;
    } else {
        let delta = rawYaw - (mirrorYawUnwrapped % 360);
        delta = ((delta % 360) + 540) % 360 - 180;
        mirrorYawUnwrapped += delta;
    }

    telemetryMirror.active = true;
    telemetryMirror.altitudeCm = tof;
    telemetryMirror.yawDeg = mirrorYawUnwrapped;
    telemetryMirror.pitchDeg = state.pitch ?? 0;
    telemetryMirror.rollDeg = state.roll ?? 0;
    telemetryMirror.battery = state.bat ?? 100;
    telemetryMirror.speedMps = mirrorSpeedMps;
}

export function isDroneLinkActive() {
    return active;
}

export function isRealFlightActive() {
    return realFlightActive;
}

function desktopDrone() {
    return window.aeroDesktop?.drone || null;
}

function translateError(code) {
    return t(ERROR_TOAST_KEYS[code] || 'python.drone.error.failed');
}

// Drop-in replacement for executeTelloCommand while the real-drone mode is
// active. Errors surface as plain { code, message } objects — the autopilot
// formats them into the worker reply exactly like simulator errors.
export async function runRealDroneCommand(method, args = []) {
    const drone = desktopDrone();
    if (!drone) {
        throw { code: 'unavailable', message: translateError('unavailable') };
    }

    let result;
    try {
        result = method === 'connect' ? await drone.connect(selectedType) : await drone.send(method, args);
    } catch (error) {
        throw { code: 'drone_error', message: `${translateError('drone_error')} ${error?.message || ''}`.trim() };
    }

    if (!result?.ok) {
        const code = result?.code || 'drone_error';
        throw { code, message: translateError(code) };
    }

    if (typeof result.flightActive === 'boolean') {
        realFlightActive = result.flightActive;
        updateDroneLinkUI();
    }
    return result.value;
}

export async function initDroneLinkUI() {
    droneButton = document.getElementById('btn-drone-link');
    statusElement = document.getElementById('drone-link-status');
    if (!droneButton) return;

    // The link depends on the desktop bridge; hide the toggle on the web build.
    let info = null;
    if (window.aeroDesktop?.getInfo) {
        info = await window.aeroDesktop.getInfo().catch(() => null);
    }
    mockAvailable = info?.mockDrone === true;
    if (!window.aeroDesktop?.drone) {
        droneButton.classList.add('hidden');
        return;
    }

    droneButton.addEventListener('click', () => {
        if (active) disableDroneLink();
        else chooseAndEnable();
    });
}

async function chooseAndEnable() {
    let type = 'tello';
    if (mockAvailable) {
        type = await chooseBackendDialog();
        if (!type) return;
    }
    enableDroneLink(type);
}

function chooseBackendDialog() {
    return new Promise((resolve) => {
        const overlay = document.createElement('div');
        overlay.className = 'fixed inset-0 z-[60] flex items-center justify-center bg-black/50 pointer-events-auto';
        overlay.innerHTML = `
            <div class="glass-panel rounded-2xl p-5 max-w-sm mx-4" role="dialog" aria-modal="true" aria-label="${t('python.drone.backendTitle')}">
                <h3 class="text-sm font-bold mb-3">${t('python.drone.backendTitle')}</h3>
                <div class="flex flex-col gap-2">
                    <button data-type="tello" class="sub-card rounded-xl px-3 py-2 text-xs font-semibold text-left hover:opacity-80 transition-all">${t('python.drone.backend.tello')}</button>
                    <button data-type="mock" class="sub-card rounded-xl px-3 py-2 text-xs font-semibold text-left hover:opacity-80 transition-all">${t('python.drone.backend.mock')}</button>
                </div>
                <div class="flex justify-end mt-3">
                    <button data-cancel class="text-xs font-semibold theme-muted-text hover:opacity-80 transition-all">${t('python.drone.confirmCancel')}</button>
                </div>
            </div>`;

        const cleanup = (type) => {
            overlay.remove();
            resolve(type);
        };

        overlay.querySelector('[data-type="tello"]').addEventListener('click', () => cleanup('tello'));
        overlay.querySelector('[data-type="mock"]').addEventListener('click', () => cleanup('mock'));
        overlay.querySelector('[data-cancel]').addEventListener('click', () => cleanup(null));
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) cleanup(null);
        });

        document.body.appendChild(overlay);
    });
}

async function enableDroneLink(type = 'tello') {
    const drone = desktopDrone();
    if (!drone || active) return;

    selectedType = type;
    active = true;
    realFlightActive = false;
    updateDroneLinkUI('connecting');

    const result = await drone.connect(type);
    if (!result?.ok) {
        active = false;
        updateDroneLinkUI('off');
        showToast(ERROR_TOAST_KEYS[result?.code] || 'python.drone.error.failed', 'warning');
        return;
    }

    unsubscribeState = drone.onState((state) => {
        lastState = state;
        mirrorTelemetry(state);
        updateDroneLinkUI();
    });
    updateDroneLinkUI();
    showToast('python.drone.status.connected', 'success');
}

async function disableDroneLink() {
    const drone = desktopDrone();
    active = false;

    // Never leave the physical drone flying because the mode was turned off.
    if (drone && realFlightActive) {
        realFlightActive = false;
        try {
            await drone.send('land', []);
        } catch {
            // Out of reach; nothing else to do from here.
        }
    }

    unsubscribeState?.();
    unsubscribeState = null;
    lastState = null;
    lastMirrorSample = null;
    mirrorSpeedMps = 0;
    mirrorYawUnwrapped = null;
    telemetryMirror.active = false;
    drone?.close();
    updateDroneLinkUI('off');
    showToast('python.drone.consoleDisabled', 'info');
}

export function confirmRealFlight() {
    return new Promise((resolve) => {
        const overlay = document.createElement('div');
        overlay.className = 'fixed inset-0 z-[60] flex items-center justify-center bg-black/50 pointer-events-auto';
        overlay.innerHTML = `
            <div class="glass-panel rounded-2xl p-5 max-w-sm mx-4" role="dialog" aria-modal="true" aria-label="${t('python.drone.confirmTitle')}">
                <h3 class="text-sm font-bold mb-2">${t('python.drone.confirmTitle')}</h3>
                <p class="text-xs theme-muted-text mb-4">${t('python.drone.confirmBody')}</p>
                <div class="flex justify-end gap-2">
                    <button data-drone-cancel class="sub-card rounded-xl px-3 py-1.5 text-xs font-semibold hover:opacity-80 transition-all">${t('python.drone.confirmCancel')}</button>
                    <button data-drone-go class="rounded-xl px-3.5 py-1.5 bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow transition-all">${t('python.drone.confirmGo')}</button>
                </div>
            </div>`;

        const cleanup = (confirmed) => {
            overlay.remove();
            resolve(confirmed);
        };

        overlay.querySelector('[data-drone-go]').addEventListener('click', () => cleanup(true));
        overlay.querySelector('[data-drone-cancel]').addEventListener('click', () => cleanup(false));
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) cleanup(false);
        });

        document.body.appendChild(overlay);
    });
}

function updateDroneLinkUI(phase) {
    if (!droneButton) return;

    droneButton.classList.toggle('drone-link-on', active);
    droneButton.setAttribute('aria-pressed', String(active));

    const resetButton = document.getElementById('btn-reset-drone');
    if (resetButton) resetButton.disabled = active;

    if (!statusElement) return;
    if (!active) {
        statusElement.textContent = '';
        return;
    }
    if (phase === 'connecting') {
        statusElement.textContent = t('python.drone.status.connecting');
        return;
    }

    let text = t(selectedType === 'mock' ? 'python.drone.status.mock' : 'python.drone.status.connected');
    if (lastState && lastState.bat !== undefined) {
        const heightCm = Math.round(lastState.tof ?? 0);
        text += ` · ${t('python.drone.telemetry', { battery: lastState.bat, height: heightCm })}`;
    }
    statusElement.textContent = text;
}
