// Real-drone link (desktop only): routes Python Lab commands to a physical
// drone through the Electron main process instead of the simulation. The
// simulator runtime (autopilot.js) picks this transport per command while the
// mode is active; student code and the djitellopy shim stay untouched.

import { showToast } from '../core/toast.js';
import { telemetryMirror } from '../core/state.js';
import { pushMirrorSample } from '../scene/telemetry-mirror.js';
import { t } from '../i18n/index.js';
import { appendConsole } from './console.js';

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
    takeoff_refused: 'python.drone.error.takeoffRefused',
    takeoff_failed: 'python.drone.error.takeoffFailed',
    low_battery_flight: 'python.drone.error.lowBatteryFlight',
    auto_landing: 'python.drone.error.autoLanding',
    airborne: 'python.drone.error.airborne',
    altitude_limit: 'python.drone.error.altitudeLimit',
};

// Known Tello error replies that deserve an actionable hint instead of the
// generic "the drone rejected the command".
const REPLY_HINT_KEYS = [
    [/not\s*joystick/i, 'python.drone.error.notJoystick'],
    [/auto\s*land/i, 'python.drone.error.autoLanding'],
    [/motor\s*stop/i, 'python.drone.error.motorStop'],
];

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
// The drone and its Wi-Fi need time after a rough session: the link retries
// the handshake automatically instead of leaving the user clicking the button.
const RECONNECT_RETRY_DELAY_MS = 3000;
const RECONNECT_WINDOW_MS = 120000;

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
let unsubscribeEvents = null;
// Token that cancels a running automatic reconnect when the user turns the
// link off, plus the flags that keep the degraded status visible while the
// backend re-handshakes. commandPhase shows the current command ("a descolar…")
// until the backend reports its outcome.
let reconnectToken = 0;
let linkDegraded = false;
let linkLost = false;
let linkBusy = false;
let commandPhase = null;
let mockAvailable = false;
let selectedType = 'tello';
let selectedCeilingCm = storedCeilingCm();
let lastMirrorSample = null;
let mirrorSpeedMps = 0;
let mirrorYawUnwrapped = null;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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

    // Failed results also carry the authoritative flight state: a refused
    // land must clear the renderer's idea of "in the air", otherwise
    // disabling the link would skip the safety land with the drone flying.
    if (typeof result?.flightActive === 'boolean') {
        realFlightActive = result.flightActive;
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
        // The command and the raw drone reply make the refusal diagnosable
        // from the Python console, and known replies get a specific hint.
        const rawReply = result?.reply ? String(result.reply) : '';
        const commandLabel = `${method}${args.length ? `(${args.join(', ')})` : ''}`;
        const replyDetail = rawReply
            ? ` (${commandLabel} → ${rawReply})`
            : ` (${commandLabel})`;
        const hintKey = REPLY_HINT_KEYS.find(([pattern]) => pattern.test(rawReply))?.[1];
        const hint = hintKey ? ` ${t(hintKey)}` : '';
        throw { code, message: `${translateError(code, params)}${replyDetail}${hint}` };
    }

    // A successful command is proof the link is alive again.
    linkDegraded = false;
    linkLost = false;
    linkBusy = false;
    updateDroneLinkUI();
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

// The drone and its Wi-Fi need time after a rough session: retry the
// handshake automatically instead of leaving the user clicking the button.
// Turning the link off while the loop runs cancels it.
async function connectWithRetries(type) {
    const token = ++reconnectToken;
    const deadline = Date.now() + RECONNECT_WINDOW_MS;
    let attempt = 0;
    let last = null;

    while (Date.now() < deadline && reconnectToken === token) {
        attempt += 1;
        updateDroneLinkUI(attempt === 1 ? 'connecting' : 'retrying', { attempt });
        last = await desktopDrone()?.connect(type, { maxAltitudeCm: selectedCeilingCm });
        if (last?.ok || reconnectToken !== token) return last;
        await sleep(RECONNECT_RETRY_DELAY_MS);
    }
    return last;
}

// Backend link events: command progress in the status line and console, plus
// the degraded-state flags. The backend owns the truth; the UI only reports it.
function handleLinkEvent(event) {
    switch (event?.type) {
        case 'takeoff:requested':
            commandPhase = 'takingOff';
            appendConsole(t('python.drone.console.takingOff'));
            break;
        case 'takeoff:waiting':
            commandPhase = 'waitingAltitude';
            appendConsole(t('python.drone.console.waitingAltitude'));
            break;
        case 'takeoff:retrying':
            commandPhase = 'takingOffRetry';
            appendConsole(t('python.drone.console.takingOffRetry'));
            break;
        case 'takeoff:confirmed':
            commandPhase = null;
            linkBusy = false;
            appendConsole(t('python.drone.console.takeoffConfirmed'));
            break;
        case 'takeoff:refused':
            commandPhase = null;
            appendConsole(t('python.drone.error.takeoffRefused'), { error: true });
            break;
        case 'takeoff:failed':
            commandPhase = null;
            appendConsole(t('python.drone.error.takeoffFailed'), { error: true });
            break;
        case 'link:busy':
            linkBusy = true;
            appendConsole(t('python.drone.console.linkBusy'));
            break;
        case 'command:retrying':
            linkBusy = true;
            appendConsole(t('python.drone.console.commandRetrying'));
            break;
        case 'command:verified':
            linkBusy = false;
            appendConsole(t('python.drone.console.commandVerified'));
            break;
        case 'battery:low':
            appendConsole(t('python.drone.console.batteryLow', { battery: event.battery }), { error: true });
            showToast('python.drone.toast.batteryLow', 'warning', { battery: event.battery });
            break;
        case 'battery:critical':
            appendConsole(t('python.drone.console.batteryCritical', { battery: event.battery }), { error: true });
            showToast('python.drone.toast.batteryCritical', 'warning', { battery: event.battery });
            break;
        case 'drone:auto-land':
            commandPhase = null;
            linkBusy = false;
            appendConsole(t('python.drone.console.autoLand', {
                battery: event.battery ?? '?',
                temperature: event.temperature ?? '?',
            }), { error: true });
            showToast('python.drone.toast.autoLand', 'warning');
            break;
        case 'thermal:high':
            appendConsole(t('python.drone.console.thermalHigh', { temperature: event.temperature }), { error: true });
            showToast('python.drone.toast.thermalHigh', 'warning');
            break;
        case 'thermal:critical':
            appendConsole(t('python.drone.console.thermalCritical', { temperature: event.temperature }), { error: true });
            showToast('python.drone.toast.thermalCritical', 'warning');
            break;
        case 'recovering':
            commandPhase = null;
            linkBusy = false;
            linkLost = false;
            linkDegraded = true;
            break;
        case 'lost':
            commandPhase = null;
            linkBusy = false;
            linkLost = true;
            break;
        case 'recovered':
            linkBusy = false;
            linkLost = false;
            linkDegraded = false;
            break;
        default:
            return;
    }
    updateDroneLinkUI();
}

async function enableDroneLink(type = 'tello') {
    const drone = desktopDrone();
    if (!drone || active) return;

    selectedType = type;
    active = true;
    realFlightActive = false;
    linkDegraded = false;
    linkLost = false;
    linkBusy = false;
    commandPhase = null;
    telemetryMirror.active = true;
    updateDroneLinkUI('connecting');

    const result = await connectWithRetries(type);

    // The user may have turned the link off while the last attempt was
    // still in flight.
    if (!active) {
        updateDroneLinkUI('off');
        return;
    }

    if (!result?.ok) {
        active = false;
        telemetryMirror.active = false;
        updateDroneLinkUI('off');
        showToast(ERROR_TOAST_KEYS[result?.code] || 'python.drone.error.failed', 'warning');
        return;
    }

    unsubscribeState = drone.onState((state) => {
        lastState = state;
        mirrorTelemetry(state);
        updateDroneLinkUI();
    });
    unsubscribeEvents = drone.onEvent?.(handleLinkEvent) || null;
    updateDroneLinkUI();
    showToast('python.drone.status.connected', 'success');
}

async function disableDroneLink() {
    const drone = desktopDrone();
    active = false;
    // Cancels a running automatic reconnect.
    reconnectToken += 1;
    linkDegraded = false;
    linkLost = false;
    linkBusy = false;
    commandPhase = null;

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
    unsubscribeEvents?.();
    unsubscribeEvents = null;
    lastState = null;
    lastMirrorSample = null;
    mirrorSpeedMps = 0;
    mirrorYawUnwrapped = null;
    telemetryMirror.active = false;
    await drone?.close();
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

function updateDroneLinkUI(phase, { attempt = 0 } = {}) {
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
    if (phase === 'retrying') {
        statusElement.textContent = t('python.drone.status.retrying', { attempt });
        return;
    }

    if (linkLost) {
        statusElement.textContent = t('python.drone.status.lost');
        return;
    }
    if (linkDegraded) {
        statusElement.textContent = t('python.drone.status.recovering');
        return;
    }
    if (commandPhase === 'takingOff') {
        statusElement.textContent = t('python.drone.status.takingOff');
        return;
    }
    if (commandPhase === 'waitingAltitude') {
        statusElement.textContent = t('python.drone.status.waitingAltitude');
        return;
    }
    if (commandPhase === 'takingOffRetry') {
        statusElement.textContent = t('python.drone.status.takingOffRetry');
        return;
    }
    if (linkBusy) {
        statusElement.textContent = t('python.drone.status.busy');
        return;
    }

    let text = t(selectedType === 'mock' ? 'python.drone.status.mock' : 'python.drone.status.connected');
    if (lastState && lastState.bat !== undefined) {
        const heightCm = Math.round(lastState.tof ?? 0);
        text += lastState.temph !== undefined
            ? ` · ${t('python.drone.telemetryWithTemp', {
                battery: lastState.bat,
                height: heightCm,
                temperature: Math.round(lastState.temph),
            })}`
            : ` · ${t('python.drone.telemetry', { battery: lastState.bat, height: heightCm })}`;
    }
    statusElement.textContent = text;
}
