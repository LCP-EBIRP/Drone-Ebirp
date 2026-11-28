// Real DJI Tello over UDP: commands go to 192.168.10.1:8889, telemetry
// arrives on 0.0.0.0:11111 (state packet, ~5x per second). Implements the
// DroneBackend contract (see backend.js).
//
// Simulator scripts do not sleep between moves, so movement commands resolve
// only after the estimated flight duration, keeping the same timing the
// simulation-based runtime provides.

import dgram from 'node:dgram';
import os from 'node:os';
import { droneOk, droneFail, sleep } from './result.js';

const DRONE_HOST = '192.168.10.1';
const COMMAND_PORT = 8889;
const STATE_PORT = 11111;
const RESPONSE_TIMEOUT_MS = 5000;
const RETRIES = 2;
const MOVE_MARGIN_S = 1.0;
const TAKEOFF_DURATION_S = 5.0;
const LAND_DURATION_S = 4.0;
const ROTATE_SPEED_DEG_S = 45;
const DEFAULT_SPEED_CM_S = 50;
const DRONE_SUBNET = '192.168.10.';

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
// [stateKey, unitScale, fallbackQuery]. Height and barometer arrive in
// decimeters and velocities in dm/s; the simulator API speaks cm and cm/s.
const STATE_GETTERS = {
    get_battery: ['bat', 1, 'battery?'],
    get_height: ['h', 10, 'height?'],
    get_distance_tof: ['tof', 1, 'tof?'],
    get_baro: ['baro', 10, 'baro?'],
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

export class TelloBackend {
    constructor() {
        this.type = 'tello';
        this.connected = false;
        this.flightActive = false;
        this.speedCmS = DEFAULT_SPEED_CM_S;
        this.state = null;
        this.stateListeners = [];
        this.commandSocket = null;
        this.stateSocket = null;
        // Mirror-only world position (meters from the takeoff spot), estimated
        // by integrating the body-frame velocities — the Tello has no GPS.
        this.posM = { x: 0, z: 0 };
        this.lastStateAt = 0;
    }

    onState(listener) {
        this.stateListeners.push(listener);
        if (this.state) listener(this.state);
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

    async connect() {
        if (this.connected) return droneOk('ok', this.flightActive);
        if (!hasDroneSubnet()) return droneFail('network', this.flightActive);

        const bound = await this.bindStateSocket();
        if (!bound.ok) return { ...bound, flightActive: this.flightActive };

        const activated = await this.transmit('command', RETRIES);
        if (!activated.ok) {
            this.closeSockets();
            return { ...activated, flightActive: this.flightActive };
        }

        this.connected = true;
        return droneOk('ok', this.flightActive);
    }

    async bindStateSocket() {
        const socket = dgram.createSocket('udp4');
        const result = await new Promise((resolve) => {
            // ICMP port-unreachable and busy-port errors must not crash the
            // main process: they resolve the connect result instead.
            socket.once('error', (err) => {
                resolve(droneFail(err?.code === 'EADDRINUSE' ? 'busy' : 'network', this.flightActive));
            });
            socket.bind(STATE_PORT, () => resolve({ ok: true }));
        });
        if (!result.ok) {
            socket.close();
            return result;
        }
        socket.on('message', (msg) => this.emitState(parseKeyValue(msg.toString())));
        this.stateSocket = socket;
        return result;
    }

    // One command in flight at a time, like the real SDK. Resolves with the
    // raw reply text ('ok', 'error', or a query payload).
    transmit(text, retries = RETRIES) {
        return new Promise((resolve) => {
            if (!this.commandSocket) {
                this.commandSocket = dgram.createSocket('udp4');
                // Async socket errors (e.g. ICMP unreachable while the drone is
                // off) are handled through the command timeout instead.
                this.commandSocket.on('error', () => {});
            }
            const socket = this.commandSocket;
            const buffer = Buffer.from(text);

            const attempt = (remaining) => {
                let settled = false;

                const finish = (result) => {
                    if (settled) return;
                    settled = true;
                    clearTimeout(timer);
                    socket.off('message', onResponse);
                    resolve(result);
                };

                const onResponse = (msg) => {
                    const reply = msg.toString().trim().toLowerCase();
                    if (!reply) return;
                    finish(reply === 'error'
                        ? { ok: false, code: 'drone_error' }
                        : { ok: true, reply });
                };

                const timer = setTimeout(() => {
                    if (remaining > 0) attempt(remaining - 1);
                    else finish(droneFail('timeout', this.flightActive));
                }, RESPONSE_TIMEOUT_MS);

                socket.on('message', onResponse);
                socket.send(buffer, 0, buffer.length, COMMAND_PORT, DRONE_HOST, (err) => {
                    if (err) finish(droneFail('network', this.flightActive));
                });
            };

            attempt(retries);
        });
    }

    async send(method, args = []) {
        if (method === 'connect') {
            return this.connected ? droneOk('ok', this.flightActive) : this.connect();
        }

        if (!this.connected) return droneFail('unconnected', this.flightActive);

        if (method === 'takeoff') {
            const result = await this.transmit('takeoff');
            if (!result.ok) return { ...result, flightActive: this.flightActive };
            this.flightActive = true;
            await sleep(TAKEOFF_DURATION_S);
            return droneOk('ok', true);
        }

        if (method === 'land') {
            const result = await this.transmit('land');
            if (!result.ok) return { ...result, flightActive: this.flightActive };
            this.flightActive = false;
            await sleep(LAND_DURATION_S);
            return droneOk('ok', false);
        }

        if (method === 'emergency') {
            const result = await this.transmit('emergency', 0);
            this.flightActive = false;
            return result.ok ? droneOk('ok', false) : { ...result, flightActive: false };
        }

        if (method === 'set_speed') {
            const speed = Math.round(Number(args[0]) || DEFAULT_SPEED_CM_S);
            const result = await this.transmit(`speed ${speed}`);
            if (!result.ok) return { ...result, flightActive: this.flightActive };
            this.speedCmS = speed;
            return droneOk('ok', this.flightActive);
        }

        if (method === 'get_speed') {
            return droneOk(this.speedCmS, this.flightActive);
        }

        if (method === 'send_rc_control') {
            const values = args.map((value) => Math.round(Number(value) || 0));
            const result = await this.transmit(`rc ${values.join(' ')}`);
            if (!result.ok) return { ...result, flightActive: this.flightActive };
            return droneOk('ok', this.flightActive);
        }

        if (MOVE_COMMANDS[method]) {
            const distance = Math.round(Number(args[0]) || 0);
            const result = await this.transmit(`${MOVE_COMMANDS[method]} ${distance}`);
            if (!result.ok) return { ...result, flightActive: this.flightActive };
            await sleep(distance / this.speedCmS + MOVE_MARGIN_S);
            return droneOk('ok', this.flightActive);
        }

        if (ROTATE_COMMANDS[method]) {
            const degrees = Math.round(Number(args[0]) || 0);
            const result = await this.transmit(`${ROTATE_COMMANDS[method]} ${degrees}`);
            if (!result.ok) return { ...result, flightActive: this.flightActive };
            await sleep(degrees / ROTATE_SPEED_DEG_S + MOVE_MARGIN_S);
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

        const result = await this.transmit(fallbackQuery);
        if (!result.ok) return { ...result, flightActive: this.flightActive };
        return droneOk(this.parseQueryValue(fallbackQuery, result.reply), this.flightActive);
    }

    async readAttitude() {
        const state = this.state;
        if (state) {
            return droneOk([state.pitch ?? 0, state.roll ?? 0, state.yaw ?? 0], this.flightActive);
        }
        const result = await this.transmit('attitude?');
        if (!result.ok) return { ...result, flightActive: this.flightActive };
        const parsed = parseKeyValue(result.reply);
        return droneOk([parsed.pitch ?? 0, parsed.roll ?? 0, parsed.yaw ?? 0], this.flightActive);
    }

    async readAngle(angleKey) {
        const state = this.state;
        if (state && state[angleKey] !== undefined) {
            return droneOk(state[angleKey], this.flightActive);
        }
        const result = await this.transmit('attitude?');
        if (!result.ok) return { ...result, flightActive: this.flightActive };
        const parsed = parseKeyValue(result.reply);
        return droneOk(parsed[angleKey] ?? 0, this.flightActive);
    }

    parseQueryValue(query, reply) {
        if (query === 'temp?') {
            const [low, high] = String(reply).split('-').map(Number);
            return Math.round(((low || 0) + (high || low || 0)) / 2);
        }
        const number = Number(reply);
        if (query === 'height?' || query === 'baro?') return Math.round(number * 10);
        return Number.isNaN(number) ? 0 : number;
    }

    closeSockets() {
        this.commandSocket?.close();
        this.commandSocket = null;
        this.stateSocket?.close();
        this.stateSocket = null;
    }

    close() {
        this.connected = false;
        this.flightActive = false;
        this.stateListeners = [];
        this.posM.x = 0;
        this.posM.z = 0;
        this.lastStateAt = 0;
        this.closeSockets();
    }
}
