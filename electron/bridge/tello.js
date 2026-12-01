// Real DJI Tello over UDP: commands go to 192.168.10.1:8889 from local port
// 8889 (the drone only answers that source port), telemetry arrives on local
// port 8890 (state packet, ~5x per second). Implements the DroneBackend
// contract (see backend.js).
//
// Flight commands (takeoff, land, emergency, moves, rotations) are never
// retransmitted: a late reply does not mean the command failed, and a repeated
// takeoff reaches the drone as a second command. Take-off is special: its ack
// is only an early refusal signal, while the height sensor confirms the drone
// actually climbed — the drone can answer 'ok' late (or lose the reply) and
// still take off. After a timed-out command the drone is checked through its
// telemetry, and a stale reply is skipped before the next command. Commands
// run one at a time, in order.
//
// Simulator scripts do not sleep between moves, so movement commands resolve
// only after the estimated flight duration, keeping the same timing the
// simulation-based runtime provides.

import dgram from 'node:dgram';
import os from 'node:os';
import { droneOk, droneFail, sleep } from './result.js';

// AERO_TELLO_HOST and AERO_TELLO_LOCAL_HOST point the link at a local fake
// drone for automated tests. They are unset in the app.
const DRONE_HOST = process.env.AERO_TELLO_HOST || '192.168.10.1';
const LOCAL_HOST = process.env.AERO_TELLO_LOCAL_HOST || undefined;
const COMMAND_PORT = 8889;
const STATE_PORT = 8890;
const RESPONSE_TIMEOUT_MS = 5000;
const FLIGHT_TIMEOUT_MS = 20000;
const FLIGHT_TIMEOUT_MARGIN_MS = 10000;
const RETRIES = 2;
const MOVE_MARGIN_S = 1.0;
const LAND_DURATION_S = 4.0;
const LANDED_CHECK_MS = 5000;
const STATE_WAIT_MS = 1500;
const ROTATE_SPEED_DEG_S = 45;
const DEFAULT_SPEED_CM_S = 50;
const DRONE_SUBNET = '192.168.10.';
const MIN_TAKEOFF_BATTERY = 20;
// Ceiling guard for real flights: rooms rarely allow the simulator's scale.
const DEFAULT_MAX_ALTITUDE_CM = 250;
const MIN_MAX_ALTITUDE_CM = 100;
const MAX_MAX_ALTITUDE_CM = 1000;
// Takeoff hover height, used when telemetry is not yet available.
const HOVER_HEIGHT_CM = 100;
// Thresholds on the state packet, in cm. Both are deliberately low: a false
// "airborne" only costs an extra land command.
const AIRBORNE_HEIGHT = 5;
const AIRBORNE_TOF_CM = 30;
// A climb only counts as a completed take-off once the altitude holds steady:
// the flight controller rejects stick commands ('error not joystick') until it
// has settled into a hover, a few seconds after leaving the ground.
const HOVER_STABLE_TOF_CM = 10;
const HOVER_STABLE_MS = 1500;
// A rejected stick command ('error not joystick') was not executed, so one
// delayed retry is safe.
const STICK_RETRY_DELAY_MS = 2000;
// The SDK drops commands sent back to back (djitellopy waits 0.1 s between them).
const COMMAND_GAP_MS = 100;
// Fast probes: a dead link must be detected in seconds, not quarter-minutes.
// The recovery ladder below revives a silent-but-alive drone with a fresh
// handshake, so a single lost probe is enough to trigger it.
const RESYNC_TIMEOUT_MS = 2000;
const BIND_RETRIES = 2;
const BIND_RETRY_DELAY_MS = 500;
// Keeps the command session warm while scripts idle and feeds the automatic
// recovery when the drone goes silent.
const KEEPALIVE_INTERVAL_MS = 10000;
// Take-off is confirmed by telemetry, not by the ack: the drone can answer
// 'ok' late (or lose the reply) and still climb. The ack is only used to
// detect an explicit refusal quickly.
const TAKEOFF_ACK_TIMEOUT_MS = 5000;
const TAKEOFF_CONFIRM_TIMEOUT_MS = 15000;
const TAKEOFF_RETRY_DELAY_MS = 1500;
// State packets arrive ~5x per second; older telemetry means the drone
// itself went quiet (as opposed to being busy on the command port).
const TELEMETRY_FRESH_MS = 2500;

const MOVE_COMMANDS = {
    move_forward: 'forward',
    move_back: 'back',
    move_left: 'left',
    move_right: 'right',
    move_up: 'up',
    move_down: 'down',
};

const ROTATE_COMMANDS = {
    rotate_clockwise: 'cw',
    rotate_counter_clockwise: 'ccw',
};

// Simulator getters answered from the latest state packet:
// [stateKey, unitScale, fallbackQuery]. Height and TOF arrive in cm, the
// barometer in metres (as djitellopy reads them); velocities arrive in dm/s.
// The simulator API speaks cm and cm/s.
const STATE_GETTERS = {
    get_battery: ['bat', 1, 'battery?'],
    get_height: ['h', 1, 'height?'],
    get_distance_tof: ['tof', 1, 'tof?'],
    get_baro: ['baro', 100, 'baro?'],
    get_temperature: ['temph', 1, 'temp?'],
    get_flight_time: ['time', 1, 'time?'],
    get_mission_pad_id: ['mid', 1, null],
    get_mission_pad_distance_x: ['x', 1, null],
    get_mission_pad_distance_y: ['y', 1, null],
    get_mission_pad_distance_z: ['z', 1, null],
};

const VELOCITY_GETTERS = {
    get_velocity_x: ['vgx', 'vx?'],
    get_velocity_y: ['vgy', 'vy?'],
    get_velocity_z: ['vgz', 'vz?'],
};

const ANGLE_GETTERS = {
    get_pitch: 'pitch',
    get_roll: 'roll',
    get_yaw: 'yaw',
};

// A query answer is anything that is not a plain acknowledgement or an error,
// so a late 'ok' from an earlier flight command is never read as a value.
const isQueryReply = (reply) => reply !== 'ok' && !reply.startsWith('error') && isPrintableReply(reply);
const isNumericReply = (reply) => /^-?\d+(\.\d+)?$/.test(reply);
// Binary packets (seen on the command port during failed sessions) decode to
// non-printable text and must never be taken as a reply.
const isPrintableReply = (reply) => /^[\x20-\x7e]+$/.test(reply);
// The flight controller rejects stick commands while it is still settling
// after take-off; the reply is 'error not joystick' and nothing executed.
const isNotJoystick = (result) => !result.ok
    && result.code === 'drone_error'
    && /not\s*joystick/i.test(result.reply || '');

function hasDroneSubnet() {
    return Object.values(os.networkInterfaces())
        .flat()
        .some((addr) => addr?.address?.startsWith(DRONE_SUBNET));
}

function parseKeyValue(text) {
    const state = {};
    for (const pair of String(text).split(';')) {
        const [key, value] = pair.split(':');
        if (!key || value === undefined) continue;
        const number = Number(value);
        state[key.trim()] = Number.isNaN(number) ? value.trim() : number;
    }
    return state;
}

function flightTimeout(seconds) {
    return Math.max(FLIGHT_TIMEOUT_MS, seconds * 1000 + FLIGHT_TIMEOUT_MARGIN_MS);
}

function clampMaxAltitude(value) {
    const number = Math.round(Number(value));
    if (!Number.isFinite(number)) return DEFAULT_MAX_ALTITUDE_CM;
    return Math.min(MAX_MAX_ALTITUDE_CM, Math.max(MIN_MAX_ALTITUDE_CM, number));
}

export class TelloBackend {
    constructor() {
        this.type = 'tello';
        this.connected = false;
        this.flightActive = false;
        this.speedCmS = DEFAULT_SPEED_CM_S;
        this.maxAltitudeCm = DEFAULT_MAX_ALTITUDE_CM;
        this.state = null;
        this.stateListeners = [];
        this.commandSocket = null;
        this.stateSocket = null;
        // True after a command timed out: its reply may still arrive later and
        // must not be taken as the answer to the next command.
        this.staleReply = false;
        this.lastCommandAt = 0;
        this.queue = Promise.resolve();
        // Mirror-only world position (meters from the takeoff spot), estimated
        // by integrating the body-frame velocities — the Tello has no GPS.
        this.posM = { x: 0, z: 0 };
        this.lastStateAt = 0;
        // Link recovery: link events for the renderer, the keepalive probe
        // timer and the re-handshake guard.
        this.eventListeners = [];
        this.keepaliveTimer = null;
        this.reviving = false;
    }

    onState(listener) {
        this.stateListeners.push(listener);
        if (this.state) listener(this.state);
    }

    // Link lifecycle events ('recovering', 'recovered', 'lost') for the
    // renderer status. Telemetry keeps flowing through onState.
    onEvent(listener) {
        this.eventListeners.push(listener);
    }

    emitEvent(type, detail = {}) {
        for (const listener of this.eventListeners) listener({ type, ...detail });
    }

    emitState(state) {
        const now = Date.now();
        const dt = this.lastStateAt ? (now - this.lastStateAt) / 1000 : 0;
        this.lastStateAt = now;
        if (dt > 0 && dt < 1) {
            const yawRad = ((state.yaw ?? 0) * Math.PI) / 180;
            const forward = (state.vgx ?? 0) / 10; // dm/s -> m/s
            const right = (state.vgy ?? 0) / 10;
            const sin = Math.sin(yawRad);
            const cos = Math.cos(yawRad);
            this.posM.x += (forward * sin + right * cos) * dt;
            this.posM.z += (forward * cos - right * sin) * dt;
        }
        this.state = { ...state, mx: this.posM.x, mz: this.posM.z };
        for (const listener of this.stateListeners) listener(this.state);
    }

    // Runs tasks one after another, so a command never overlaps another.
    enqueue(task) {
        const run = this.queue.then(task);
        this.queue = run.catch(() => {});
        return run;
    }

    connect(options = {}) {
        return this.enqueue(() => this.openSession(options));
    }

    // Every connect starts a fresh session: new sockets and a new handshake.
    // Nothing from a previous run (sockets, stale replies) is reused.
    async openSession(options = {}) {
        if (options.maxAltitudeCm !== undefined) {
            this.maxAltitudeCm = clampMaxAltitude(options.maxAltitudeCm);
        }
        if (!process.env.AERO_TELLO_HOST && !hasDroneSubnet()) {
            return droneFail('network', this.flightActive);
        }
        await this.closeSockets();
        this.connected = false;
        this.staleReply = false;
        // Telemetry from an earlier session must not describe this one.
        this.state = null;

        const bound = await this.bindCommandSocket();
        if (!bound.ok) return this.withFlight(bound);

        const stateBound = await this.bindStateSocket();
        if (!stateBound.ok) {
            await this.closeSockets();
            return this.withFlight(stateBound);
        }

        const activated = await this.transmit('command');
        if (!activated.ok) {
            await this.closeSockets();
            return this.withFlight(activated);
        }

        this.connected = true;
        this.startKeepalive();
        return droneOk('ok', this.flightActive);
    }

    // The drone answers only the command port's own source port (8889), so
    // the command socket is bound to it, as the official SDK does.
    bindCommandSocket() {
        return this.bindSocket(COMMAND_PORT, (socket) => {
            this.commandSocket = socket;
            // Async socket errors (e.g. ICMP unreachable while the drone is
            // off) are handled through the command timeout instead.
            socket.on('error', () => {});
        });
    }

    bindStateSocket() {
        return this.bindSocket(STATE_PORT, (socket) => {
            socket.on('error', () => {});
            socket.on('message', (msg) => this.emitState(parseKeyValue(msg.toString())));
            this.stateSocket = socket;
        });
    }

    bindSocket(port, attach, attempt = 0) {
        return new Promise((resolve) => {
            const socket = dgram.createSocket('udp4');
            socket.once('error', (err) => {
                socket.close(() => {
                    // A session closed moments earlier can leave the port in
                    // use for a beat: retry before giving up.
                    if (err?.code === 'EADDRINUSE' && attempt < BIND_RETRIES) {
                        setTimeout(() => {
                            resolve(this.bindSocket(port, attach, attempt + 1));
                        }, BIND_RETRY_DELAY_MS);
                        return;
                    }
                    resolve(droneFail(err?.code === 'EADDRINUSE' ? 'busy' : 'network', this.flightActive));
                });
            });
            const onBound = () => {
                socket.removeAllListeners('error');
                attach(socket);
                resolve({ ok: true });
            };
            if (LOCAL_HOST) socket.bind(port, LOCAL_HOST, onBound);
            else socket.bind(port, onBound);
        });
    }

    ensureCommandSocket() {
        return this.commandSocket;
    }

    // Sends one command and waits for an accepted reply. Retransmits only when
    // the caller allows it (queries and the handshake). On final timeout the
    // command is marked stale so the next command re-synchronises first —
    // background probes pass markStale: false so a single lost keepalive does
    // not poison the session.
    sendAndWait(text, {
        retries = RETRIES,
        timeout = RESPONSE_TIMEOUT_MS,
        accept = isPrintableReply,
        markStale = true,
    } = {}) {
        return new Promise((resolve) => {
            const socket = this.ensureCommandSocket();
            if (!socket) {
                resolve({ ok: false, code: 'unconnected' });
                return;
            }
            const buffer = Buffer.from(text);

            const attempt = (remaining) => {
                let settled = false;
                let timer = null;

                const detach = () => {
                    settled = true;
                    clearTimeout(timer);
                    socket.off('message', onResponse);
                };

                const onResponse = (msg) => {
                    if (settled) return;
                    const reply = msg.toString().trim().toLowerCase();
                    if (!reply || !accept(reply)) return;
                    detach();
                    resolve(reply.startsWith('error')
                        ? { ok: false, code: 'drone_error', reply }
                        : { ok: true, reply });
                };

                timer = setTimeout(() => {
                    detach();
                    if (remaining > 0) {
                        attempt(remaining - 1);
                        return;
                    }
                    if (markStale) this.staleReply = true;
                    resolve({ ok: false, code: 'timeout' });
                }, timeout);

                socket.on('message', onResponse);
                try {
                    socket.send(buffer, 0, buffer.length, COMMAND_PORT, DRONE_HOST, (err) => {
                        if (err && !settled) {
                            detach();
                            resolve({ ok: false, code: 'network' });
                        }
                    });
                } catch {
                    // The socket can be closed mid-flight when the session
                    // ends; treat it like any other send failure.
                    if (!settled) {
                        detach();
                        resolve({ ok: false, code: 'network' });
                    }
                }
            };

            attempt(retries);
        });
    }

    query(text) {
        return this.transmit(text, { accept: isQueryReply });
    }

    async transmit(text, options = {}) {
        const wait = this.lastCommandAt + COMMAND_GAP_MS - Date.now();
        if (wait > 0) await sleep(wait / 1000);
        this.lastCommandAt = Date.now();
        return this.sendAndWait(text, options);
    }

    // Skips any late reply left over from a timed-out command. One fast
    // probe: a dead link must be detected in seconds, and a silent-but-alive
    // drone is revived by the recovery ladder below, not by this probe.
    async resync() {
        const result = await this.transmit('battery?', {
            accept: isNumericReply,
            retries: 0,
            timeout: RESYNC_TIMEOUT_MS,
        });
        if (result.ok) this.staleReply = false;
        return result.ok;
    }

    // Recovers the command stream without tearing down a healthy session.
    // Order matters: a busy drone keeps sending telemetry, so a full
    // re-handshake would be dropped and would make the link look dead.
    async recoverLink() {
        if (this.reviving) return false;
        this.reviving = true;
        try {
            if (await this.resync()) {
                this.emitEvent('recovered');
                return true;
            }
            // Telemetry still flowing: the drone is slow, not gone. Keep the
            // session and let the command retry; staleReply stays set so the
            // next dispatch probes again before trusting replies.
            if (this.telemetryFresh()) {
                this.emitEvent('link:busy');
                return true;
            }
            // Genuinely silent: one fresh handshake, then drop the session so
            // later commands fail fast instead of paying a timeout each.
            this.emitEvent('recovering');
            const result = await this.openSession();
            if (result.ok) {
                this.staleReply = false;
                this.emitEvent('recovered');
                return true;
            }
            this.connected = false;
            this.emitEvent('lost');
            return false;
        } finally {
            this.reviving = false;
        }
    }

    // Flight command: one attempt only, with a timeout that fits its duration.
    // Link recovery runs once per dispatch (see send), before the command.
    async flightCommand(text, timeout = FLIGHT_TIMEOUT_MS) {
        return this.transmit(text, { retries: 0, timeout });
    }

    // A stick command sent while the drone is still settling is rejected with
    // 'error not joystick' and nothing executes, so one delayed retry is safe.
    async retryNotJoystick(result, run) {
        if (!isNotJoystick(result)) return result;
        this.emitEvent('command:retrying');
        await sleep(STICK_RETRY_DELAY_MS / 1000);
        return run();
    }

    sendWithoutReply(text) {
        const socket = this.ensureCommandSocket();
        if (!socket) return;
        const buffer = Buffer.from(text);
        socket.send(buffer, 0, buffer.length, COMMAND_PORT, DRONE_HOST, () => {});
    }

    withFlight(result) {
        return { ...result, flightActive: this.flightActive };
    }

    send(method, args = []) {
        return this.enqueue(() => this.dispatch(method, args));
    }

    async dispatch(method, args) {
        if (method === 'connect') return this.openSession();
        if (method === 'end') return this.endSession();

        if (!this.connected) return droneFail('unconnected', this.flightActive);
        if (this.staleReply && !(await this.recoverLink())) {
            return droneFail('unconnected', this.flightActive);
        }

        if (method === 'takeoff') return this.takeoff();
        if (method === 'land') return this.land();

        if (method === 'emergency') {
            const result = await this.transmit('emergency', { retries: 0, timeout: FLIGHT_TIMEOUT_MS });
            this.flightActive = false;
            return result.ok ? droneOk('ok', false) : this.withFlight(result);
        }

        if (method === 'set_speed') {
            const speed = Math.round(Number(args[0]) || DEFAULT_SPEED_CM_S);
            const result = await this.transmit(`speed ${speed}`);
            if (!result.ok) return this.withFlight(result);
            this.speedCmS = speed;
            return droneOk('ok', this.flightActive);
        }

        if (method === 'get_speed') {
            return droneOk(this.speedCmS, this.flightActive);
        }

        if (method === 'send_rc_control') {
            // The SDK sends no reply to rc commands; waiting for one would stall every call.
            const values = args.map((value) => Math.round(Number(value) || 0));
            this.sendWithoutReply(`rc ${values.join(' ')}`);
            return droneOk('ok', this.flightActive);
        }

        if (MOVE_COMMANDS[method]) {
            const distance = Math.round(Number(args[0]) || 0);
            if (method === 'move_up') {
                const altitude = this.currentAltitudeCm();
                if (altitude + distance > this.maxAltitudeCm) {
                    return droneFail('altitude_limit', this.flightActive, {
                        altitude,
                        requested: distance,
                        maxAltitude: this.maxAltitudeCm,
                    });
                }
            }
            const seconds = distance / this.speedCmS;
            let result = await this.flightCommand(`${MOVE_COMMANDS[method]} ${distance}`, flightTimeout(seconds));
            result = await this.retryNotJoystick(result, () => this.flightCommand(
                `${MOVE_COMMANDS[method]} ${distance}`,
                flightTimeout(seconds)
            ));
            if (!result.ok) return this.withFlight(result);
            await sleep(seconds + MOVE_MARGIN_S);
            return droneOk('ok', this.flightActive);
        }

        if (ROTATE_COMMANDS[method]) {
            const degrees = Math.round(Number(args[0]) || 0);
            const seconds = degrees / ROTATE_SPEED_DEG_S;
            let result = await this.flightCommand(`${ROTATE_COMMANDS[method]} ${degrees}`, flightTimeout(seconds));
            result = await this.retryNotJoystick(result, () => this.flightCommand(
                `${ROTATE_COMMANDS[method]} ${degrees}`,
                flightTimeout(seconds)
            ));
            if (!result.ok) return this.withFlight(result);
            await sleep(seconds + MOVE_MARGIN_S);
            return droneOk('ok', this.flightActive);
        }

        if (method === 'get_attitude') {
            return this.readAttitude();
        }

        if (ANGLE_GETTERS[method]) {
            return this.readAngle(ANGLE_GETTERS[method]);
        }

        if (VELOCITY_GETTERS[method]) {
            const [stateKey, fallbackQuery] = VELOCITY_GETTERS[method];
            return this.readStateValue([stateKey, 10, fallbackQuery]);
        }

        if (STATE_GETTERS[method]) {
            return this.readStateValue(STATE_GETTERS[method]);
        }

        return droneFail('unknown', this.flightActive);
    }

    async takeoff() {
        // The battery gate needs telemetry: give the state socket a moment
        // instead of firing a slow battery? query.
        if (!this.state) await this.waitForState();

        const battery = await this.readStateValue(STATE_GETTERS.get_battery);
        if (!battery.ok) return battery;
        if (battery.value < MIN_TAKEOFF_BATTERY) {
            return droneFail('low_battery', this.flightActive, {
                battery: battery.value,
                minBattery: MIN_TAKEOFF_BATTERY,
            });
        }

        this.emitEvent('takeoff:requested');

        // The ack is only an early refusal signal; telemetry is the truth.
        let ack = await this.transmit('takeoff', {
            retries: 0,
            timeout: TAKEOFF_ACK_TIMEOUT_MS,
        });
        const refused = () => !ack.ok && ack.code === 'drone_error';

        if (refused()) {
            this.emitEvent('takeoff:refused');
            return droneFail('takeoff_refused', this.flightActive);
        }

        this.emitEvent('takeoff:waiting');
        if (await this.waitUntilAirborne()) {
            this.flightActive = true;
            this.emitEvent('takeoff:confirmed');
            return droneOk('ok', true);
        }

        // Still grounded with no ack: retransmit once. Repeating take-off is
        // harmless only while telemetry confirms the drone never left the
        // ground, which is checked before sending.
        if (!ack.ok) {
            await sleep(TAKEOFF_RETRY_DELAY_MS / 1000);
            if (this.telemetryFresh() && !this.looksAirborne()) {
                this.emitEvent('takeoff:retrying');
                ack = await this.transmit('takeoff', {
                    retries: 0,
                    timeout: TAKEOFF_ACK_TIMEOUT_MS,
                });
                if (refused()) {
                    this.emitEvent('takeoff:refused');
                    return droneFail('takeoff_refused', this.flightActive);
                }
                if (await this.waitUntilAirborne()) {
                    this.flightActive = true;
                    this.emitEvent('takeoff:confirmed');
                    return droneOk('ok', true);
                }
            }
        }

        // A lift just outside the confirmation window must not be reported as
        // a failure and then leave the drone flying unsupervised.
        if (this.state && (this.state.tof ?? 0) >= AIRBORNE_TOF_CM) {
            this.flightActive = true;
            this.emitEvent('takeoff:confirmed');
            return droneOk('ok', true);
        }

        this.emitEvent('takeoff:failed');
        return droneFail('takeoff_failed', this.flightActive);
    }

    // State packets arrive ~5x per second: fresh telemetry means the drone is
    // alive even when its command port is momentarily busy.
    telemetryFresh(maxAgeMs = TELEMETRY_FRESH_MS) {
        return this.lastStateAt > 0 && Date.now() - this.lastStateAt < maxAgeMs;
    }

    // Take-off completes only when the height sensor sees the drone in the
    // air AND holding a steady altitude. Confirming on the first centimetres
    // lets scripts send stick commands while the flight controller is still
    // stabilising, which the Tello rejects with 'error not joystick'.
    async waitUntilAirborne(timeoutMs = TAKEOFF_CONFIRM_TIMEOUT_MS) {
        const deadline = Date.now() + timeoutMs;
        let anchorTof = null;
        let stableSince = 0;
        while (Date.now() < deadline) {
            const tof = this.state?.tof;
            if (typeof tof === 'number' && tof >= AIRBORNE_TOF_CM) {
                if (anchorTof === null || Math.abs(tof - anchorTof) > HOVER_STABLE_TOF_CM) {
                    // First sample above the ground, or still climbing: restart
                    // the hold-steady window at the new altitude.
                    anchorTof = tof;
                    stableSince = Date.now();
                } else if (Date.now() - stableSince >= HOVER_STABLE_MS) {
                    return true;
                }
            } else {
                anchorTof = null;
                stableSince = 0;
            }
            await sleep(0.2);
        }
        return false;
    }

    async land() {
        const result = await this.flightCommand('land');
        if (!result.ok) return this.withFlight(result);
        this.flightActive = false;
        await sleep(LAND_DURATION_S);
        return droneOk('ok', false);
    }

    // Lands if needed, then closes the session so the next connect starts clean.
    // If the drone cannot be landed, the session stays open so it can still be landed.
    async endSession() {
        if (this.connected && !this.state) await this.waitForState();
        if (this.connected && (this.flightActive || this.looksAirborne())) {
            const landing = await this.land();
            // The drone refuses land when telemetry already shows it on the
            // ground: the session can then end cleanly.
            const refusedOnGround = !landing.ok && landing.code === 'drone_error'
                && this.state !== null && !this.looksAirborne();
            if (!landing.ok && !refusedOnGround) return landing;
            if (landing.ok && !(await this.waitUntilGrounded())) {
                this.flightActive = true;
                return droneFail('airborne', true);
            }
        }
        await this.closeSockets();
        this.connected = false;
        this.flightActive = false;
        this.staleReply = false;
        return droneOk('ok', false);
    }

    // Latest telemetry height, or the hover height while flying without a
    // state packet yet. Overestimating only blocks, never risks a ceiling hit.
    currentAltitudeCm() {
        if (this.state?.h !== undefined) return this.state.h;
        return this.flightActive ? HOVER_HEIGHT_CM : 0;
    }

    // With no telemetry yet the drone is assumed to be airborne: landing is the safe default.
    looksAirborne() {
        if (!this.state) return true;
        return (this.state.h ?? 0) >= AIRBORNE_HEIGHT || (this.state.tof ?? 0) >= AIRBORNE_TOF_CM;
    }

    async waitForState(timeoutMs = STATE_WAIT_MS) {
        const deadline = Date.now() + timeoutMs;
        while (!this.state && Date.now() < deadline) await sleep(0.1);
        return this.state !== null;
    }

    async waitUntilGrounded(timeoutMs = LANDED_CHECK_MS) {
        const deadline = Date.now() + timeoutMs;
        while (Date.now() < deadline) {
            if (this.state && !this.looksAirborne()) return true;
            await sleep(0.2);
        }
        return false;
    }

    async readStateValue([stateKey, unitScale, fallbackQuery]) {
        const state = this.state;
        if (state && state[stateKey] !== undefined) {
            let value;
            if (stateKey === 'temph') {
                // The drone reports low/high bounds; report the average.
                const templ = state.templ;
                value = templ !== undefined ? Math.round((state[stateKey] + templ) / 2) : state[stateKey];
            } else {
                value = Math.round(state[stateKey] * unitScale);
            }
            return droneOk(value, this.flightActive);
        }

        if (!fallbackQuery) {
            return droneOk(stateKey === 'mid' ? -1 : 0, this.flightActive);
        }

        const result = await this.query(fallbackQuery);
        if (!result.ok) return this.withFlight(result);
        return droneOk(this.parseQueryValue(fallbackQuery, result.reply), this.flightActive);
    }

    async readAttitude() {
        const state = this.state;
        if (state) {
            return droneOk([state.pitch ?? 0, state.roll ?? 0, state.yaw ?? 0], this.flightActive);
        }
        const result = await this.query('attitude?');
        if (!result.ok) return this.withFlight(result);
        const parsed = parseKeyValue(result.reply);
        return droneOk([parsed.pitch ?? 0, parsed.roll ?? 0, parsed.yaw ?? 0], this.flightActive);
    }

    async readAngle(angleKey) {
        const state = this.state;
        if (state && state[angleKey] !== undefined) {
            return droneOk(state[angleKey], this.flightActive);
        }
        const result = await this.query('attitude?');
        if (!result.ok) return this.withFlight(result);
        const parsed = parseKeyValue(result.reply);
        return droneOk(parsed[angleKey] ?? 0, this.flightActive);
    }

    parseQueryValue(query, reply) {
        if (query === 'temp?') {
            const [low, high] = String(reply).split('-').map(Number);
            return Math.round(((low || 0) + (high || low || 0)) / 2);
        }
        if (query === 'tof?') {
            // The SDK answers in millimetres, e.g. "801mm".
            const mm = parseFloat(reply);
            return Number.isNaN(mm) ? 0 : Math.round(mm / 10);
        }
        const number = Number(reply);
        if (query === 'baro?') return Math.round(number * 100);
        return Number.isNaN(number) ? 0 : number;
    }

    async closeSockets() {
        this.stopKeepalive();
        const sockets = [this.commandSocket, this.stateSocket].filter(Boolean);
        this.commandSocket = null;
        this.stateSocket = null;
        await Promise.all(sockets.map((socket) => new Promise((resolve) => socket.close(resolve))));
    }

    // Keeps the command session warm while scripts idle and gives the
    // recovery ladder an early "the drone went silent" signal: a lost probe
    // marks the link stale, so the next real command recovers right away.
    startKeepalive() {
        this.stopKeepalive();
        this.keepaliveTimer = setInterval(() => {
            if (!this.connected || !this.commandSocket) return;
            this.enqueue(() => this.transmit('battery?', {
                accept: isNumericReply,
                retries: 0,
                timeout: RESYNC_TIMEOUT_MS,
                markStale: false,
            })).catch(() => {});
        }, KEEPALIVE_INTERVAL_MS);
    }

    stopKeepalive() {
        if (this.keepaliveTimer) {
            clearInterval(this.keepaliveTimer);
            this.keepaliveTimer = null;
        }
    }

    close() {
        this.connected = false;
        this.flightActive = false;
        this.staleReply = false;
        this.stateListeners = [];
        this.eventListeners = [];
        this.posM.x = 0;
        this.posM.z = 0;
        this.lastStateAt = 0;
        this.stopKeepalive();
        return this.closeSockets();
    }
}
