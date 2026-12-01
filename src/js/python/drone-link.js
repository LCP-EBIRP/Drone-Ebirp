// Real-drone link (desktop only): routes Python Lab commands to a physical
// drone through the Electron main process instead of the simulation. The
// simulator runtime (autopilot.js) picks this transport per command while the
// mode is active; student code and the djitellopy shim stay untouched.

import { showToast } from '../core/toast.js';
import { telemetryMirror } from '../core/state.js';
import { pushMirrorSample } from '../scene/telemetry-mirror.js';
import { t } from '../i18n/index.js';

const ERROR_TOAST_KEYS = {
    network: 'python.drone.error.network',
    busy: 'python.drone.error.busy',
    timeout: 'python.drone.error.timeout',
    drone_error: 'python.drone.error.drone_error',
    unconnected: 'python.drone.error.network',
    unknown: 'python.drone.error.failed',
    unavailable: 'python.drone.error.unavailable',
    low_battery: 'python.drone.error.lowBattery',
    takeoff_landed: 'python.drone.error.takeoffLanded',
    airborne: 'python.drone.error.airborne',
    altitude_limit: 'python.drone.error.altitudeLimit',
};

const WARNING_TOAST_KEYS = {
    low_battery: 'python.drone.error.lowBatteryToast',
    takeoff_landed: 'python.drone.error.takeoffLanded',
    airborne: 'python.drone.error.airborne',
    altitude_limit: 'python.drone.error.altitudeLimitToast',
};

const CEILING_STORAGE_KEY = 'aero.droneCeilingCm';
const DEFAULT_CEILING_CM = 250;
const MIN_CEILING_CM = 100;
const MAX_CEILING_CM = 1000;

function storedCeilingCm() {
    const stored = Number(localStorage.getItem(CEILING_STORAGE_KEY));
    if (!Number.isFinite(stored)) return DEFAULT_CEILING_CM;
    return Math.min(MAX_CEILING_CM, Math.max(MIN_CEILING_CM, Math.round(stored)));
}

let droneButton = null;
let statusElement = null;
let active = false;
let realFlightActive = false;
let lastState = null;
let unsubscribeState = null;
let mockAvailable = false;
let selectedType = 'tello';
let selectedCeilingCm = storedCeilingCm();
let lastMirrorSample = null;
let mirrorSpeedMps = 0;
let mirrorYawUnwrapped = null;

function mirrorTelemetry(state) {
    // Feed the visual mirror (see telemetry-mirror.js): one sample per
    // telemetry packet, with yaw unwrapped to a continuous angle.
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

    const rawYaw = state.yaw ?? 0;
    if (mirrorYawUnwrapped === null) {
        mirrorYawUnwrapped = rawYaw;
    } else {
        let delta = rawYaw - (mirrorYawUnwrapped % 360);
        delta = ((delta % 360) + 540) % 360 - 180;
        mirrorYawUnwrapped += delta;
    }

    pushMirrorSample({
        altitudeCm: tof,
        xM: state.mx ?? 0,
        zM: state.mz ?? 0,
        yawDeg: mirrorYawUnwrapped,
        pitchDeg: state.pitch ?? 0,
        rollDeg: state.roll ?? 0,
        battery: state.bat ?? 100,
    });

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

function translateError(code, params = {}) {
    return t(ERROR_TOAST_KEYS[code] || 'python.drone.error.failed', params);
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
        result = method === 'connect'
            ? await drone.connect(selectedType, { maxAltitudeCm: selectedCeilingCm })
            : await drone.send(method, args);
    } catch (error) {
        throw { code: 'drone_error', message: `${translateError('drone_error')} ${error?.message || ''}`.trim() };
    }

    if (!result?.ok) {
        const code = result?.code || 'drone_error';
        const params = {
            battery: result?.battery,
            min: result?.minBattery,
            altitude: result?.altitude,
            cm: result?.requested,
            max: result?.maxAltitude,
        };
        if (WARNING_TOAST_KEYS[code]) showToast(WARNING_TOAST_KEYS[code], 'warning', params);
        throw { code, message: translateError(code, params) };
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
    const setup = await showSetupDialog();
    if (!setup) return;
    selectedCeilingCm = setup.ceilingCm;
    localStorage.setItem(CEILING_STORAGE_KEY, String(selectedCeilingCm));
    enableDroneLink(setup.type);
}

function showSetupDialog() {
    return new Promise((resolve) => {
        const overlay = document.createElement('div');
        overlay.className = 'fixed inset-0 z-[60] flex items-center justify-center bg-black/50 pointer-events-auto';
        const backendButtons = mockAvailable ? `
                <div class="flex flex-col gap-2 mb-4">
                    <button data-type="tello" class="sub-card rounded-xl px-3 py-2 text-xs font-semibold text-left hover:opacity-80 transition-all">${t('python.drone.backend.tello')}</button>
                    <button data-type="mock" class="sub-card rounded-xl px-3 py-2 text-xs font-semibold text-left hover:opacity-80 transition-all">${t('python.drone.backend.mock')}</button>
                </div>` : '';
        overlay.innerHTML = `
            <div class="glass-panel rounded-2xl p-5 max-w-sm mx-4" role="dialog" aria-modal="true" aria-label="${t('python.drone.setupTitle')}">
                <h3 class="text-sm font-bold mb-3">${t('python.drone.setupTitle')}</h3>
                ${backendButtons}
                <label class="block text-xs font-semibold mb-1" for="drone-ceiling-input">${t('python.drone.ceilingLabel')}</label>
                <input id="drone-ceiling-input" type="number" min="${MIN_CEILING_CM}" max="${MAX_CEILING_CM}" step="10"
                    value="${selectedCeilingCm}"
                    class="sub-card w-full rounded-xl px-3 py-2 text-xs font-semibold">
                <p class="text-xs theme-muted-text mt-1 mb-4">${t('python.drone.ceilingHint')}</p>
                <div class="flex justify-end gap-2">
                    <button data-cancel class="text-xs font-semibold theme-muted-text hover:opacity-80 transition-all">${t('python.drone.confirmCancel')}</button>
                    <button data-start class="rounded-xl px-3.5 py-1.5 bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow transition-all">${t('python.drone.setupStart')}</button>
                </div>
            </div>`;

        let type = mockAvailable ? null : 'tello';
        const input = overlay.querySelector('#drone-ceiling-input');

        const cleanup = (result) => {
            overlay.remove();
            resolve(result);
        };

        const readCeiling = () => {
            const value = Math.round(Number(input.value));
            if (!Number.isFinite(value)) return selectedCeilingCm;
            return Math.min(MAX_CEILING_CM, Math.max(MIN_CEILING_CM, value));
        };

        if (mockAvailable) {
            overlay.querySelectorAll('[data-type]').forEach((button) => {
                button.addEventListener('click', () => { type = button.dataset.type; });
            });
        }
        overlay.querySelector('[data-start]').addEventListener('click', () => {
            if (!type) type = 'tello';
            cleanup({ type, ceilingCm: readCeiling() });
        });
        overlay.querySelector('[data-cancel]').addEventListener('click', () => cleanup(null));
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) cleanup(null);
        });

        document.body.appendChild(overlay);
        input.focus();
        input.select();
    });
}

async function enableDroneLink(type = 'tello') {
    const drone = desktopDrone();
    if (!drone || active) return;

    selectedType = type;
    active = true;
    realFlightActive = false;
    telemetryMirror.active = true;
    updateDroneLinkUI('connecting');

    const result = await drone.connect(type, { maxAltitudeCm: selectedCeilingCm });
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
