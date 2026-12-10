// Mock drone for development and classroom demos without hardware. Speaks
// the DroneBackend contract, answers commands after the same estimated
// durations as the real Tello backend, and emits synthetic telemetry.
// Only reachable when the desktop app starts with DRONE_LAB_MOCK_DRONE=1.

import { droneOk, droneFail, sleep } from './result.js';

const TELEMETRY_INTERVAL_MS = 100;
const TAKEOFF_DURATION_S = 5.0;
const LAND_DURATION_S = 4.0;
const MOVE_MARGIN_S = 1.0;
const ROTATE_SPEED_DEG_S = 45;
const DEFAULT_SPEED_CM_S = 50;
const HOVER_ALTITUDE_CM = 100;
const BATTERY_DRAIN_PERCENT_PER_MINUTE = 2;
// Same ceiling guard as the real Tello backend (see tello.js).
const DEFAULT_MAX_ALTITUDE_CM = 250;
const MIN_MAX_ALTITUDE_CM = 100;
const MAX_MAX_ALTITUDE_CM = 1000;

const MOVE_COMMANDS = {
    move_forward: 0,
    move_back: 0,
    move_left: 0,
    move_right: 0,
    move_up: 1,
    move_down: 1,
};

const ROTATE_COMMANDS = {
    rotate_clockwise: 1,
    rotate_counter_clockwise: -1,
};

const STATE_GETTERS = {
    get_battery: 'bat',
    get_height: 'h',
    get_distance_tof: 'tof',
    get_baro: 'baro',
    get_temperature: 'temph',
    get_flight_time: 'time',
    get_mission_pad_id: 'mid',
    get_mission_pad_distance_x: 'x',
    get_mission_pad_distance_y: 'y',
    get_mission_pad_distance_z: 'z',
};

export class MockBackend {
    constructor() {
        this.type = 'mock';
        this.connected = false;
        this.flightActive = false;
        this.speedCmS = DEFAULT_SPEED_CM_S;
        this.altitudeCm = 0;
        this.targetAltitudeCm = 0;
        this.yawDeg = 0;
        this.targetYawDeg = 0;
        // Estimated world position (meters, relative to the takeoff spot).
        this.posM = { x: 0, z: 0 };
        this.targetPosM = { x: 0, z: 0 };
        this.battery = 87;
        this.maxAltitudeCm = DEFAULT_MAX_ALTITUDE_CM;
        this.state = null;
        this.stateListeners = [];
        this.telemetryTimer = null;
        this.connectedAt = 0;
    }

    onState(listener) {
        this.stateListeners.push(listener);
        if (this.state) listener(this.state);
    }

    flightSeconds() {
        return this.connectedAt ? (Date.now() - this.connectedAt) / 1000 : 0;
    }

    startTelemetry() {
        this.telemetryTimer = setInterval(() => {
            this.advanceMotion();
            this.emitState();
        }, TELEMETRY_INTERVAL_MS);
    }

    advanceMotion() {
        // Climb and translate at the configured speed, like the real drone.
        const stepM = (this.speedCmS * TELEMETRY_INTERVAL_MS) / 1000 / 100;

        const approach = (current, target) => {
            if (Math.abs(target - current) <= stepM) return target;
            return current + Math.sign(target - current) * stepM;
        };

        this.posM.x = approach(this.posM.x, this.targetPosM.x);
        this.posM.z = approach(this.posM.z, this.targetPosM.z);

        const altitudeStep = (this.speedCmS * TELEMETRY_INTERVAL_MS) / 1000;
        if (this.altitudeCm < this.targetAltitudeCm) {
            this.altitudeCm = Math.min(this.targetAltitudeCm, this.altitudeCm + altitudeStep);
        } else if (this.altitudeCm > this.targetAltitudeCm) {
            this.altitudeCm = Math.max(this.targetAltitudeCm, this.altitudeCm - altitudeStep);
        }

        const yawStep = (ROTATE_SPEED_DEG_S * TELEMETRY_INTERVAL_MS) / 1000;
        if (Math.abs(this.targetYawDeg - this.yawDeg) <= yawStep) {
            this.yawDeg = this.targetYawDeg;
        } else {
            this.yawDeg += Math.sign(this.targetYawDeg - this.yawDeg) * yawStep;
        }
    }

    emitState() {
        const altitude = Math.round(this.altitudeCm);
        this.state = {
            mid: -1,
            pitch: 0,
            roll: 0,
            yaw: Math.round(this.yawDeg),
            vgx: 0,
            vgy: 0,
            vgz: 0,
            templ: 42,
            temph: 45,
            tof: altitude,
            // Same units as the real Tello state packet: height in cm,
            // barometer in metres.
            h: altitude,
            baro: altitude / 100 + 12,
            bat: Math.max(10, Math.round(this.battery - (this.flightSeconds() / 60) * BATTERY_DRAIN_PERCENT_PER_MINUTE)),
            time: Math.round(this.flightSeconds()),
            // Mirror-only fields: world position in meters relative to the
            // takeoff spot (no such telemetry on the real Tello).
            mx: this.posM.x,
            mz: this.posM.z,
        };
        for (const listener of this.stateListeners) listener(this.state);
    }

    async connect(options = {}) {
        if (options.maxAltitudeCm !== undefined) {
            const number = Math.round(Number(options.maxAltitudeCm));
            if (Number.isFinite(number)) {
                this.maxAltitudeCm = Math.min(MAX_MAX_ALTITUDE_CM, Math.max(MIN_MAX_ALTITUDE_CM, number));
            }
        }
        if (this.connected) return droneOk('ok', this.flightActive);
        this.connected = true;
        this.connectedAt = Date.now();
        this.startTelemetry();
        this.emitState();
        return droneOk('ok', this.flightActive);
    }

    async send(method, args = []) {
        if (method === 'connect') {
            return this.connected ? droneOk('ok', this.flightActive) : this.connect();
        }

        if (method === 'end') {
            if (!this.connected) return droneOk('ok', false);
            if (this.flightActive) {
                const landing = await this.send('land');
                if (!landing.ok) return landing;
            }
            this.connected = false;
            this.flightActive = false;
            clearInterval(this.telemetryTimer);
            this.telemetryTimer = null;
            return droneOk('ok', false);
        }

        if (!this.connected) return droneFail('unconnected', this.flightActive);

        if (method === 'takeoff') {
            this.targetAltitudeCm = HOVER_ALTITUDE_CM;
            this.flightActive = true;
            await sleep(TAKEOFF_DURATION_S);
            this.emitState();
            return droneOk('ok', true);
        }

        if (method === 'land') {
            this.targetAltitudeCm = 0;
            this.flightActive = false;
            await sleep(LAND_DURATION_S);
            this.emitState();
            return droneOk('ok', false);
        }

        if (method === 'emergency') {
            this.altitudeCm = 0;
            this.targetAltitudeCm = 0;
            this.targetPosM.x = 0;
            this.targetPosM.z = 0;
            this.flightActive = false;
            this.emitState();
            return droneOk('ok', false);
        }

        if (method === 'set_speed') {
            this.speedCmS = Math.round(Number(args[0]) || DEFAULT_SPEED_CM_S);
            return droneOk('ok', this.flightActive);
        }

        if (method === 'get_speed') {
            return droneOk(this.speedCmS, this.flightActive);
        }

        if (method === 'send_rc_control') {
            return droneOk('ok', this.flightActive);
        }

        if (method in MOVE_COMMANDS) {
            const distance = Math.round(Number(args[0]) || 0);
            const distanceM = distance / 100;
            const vertical = MOVE_COMMANDS[method] === 1;

            if (!vertical) {
                // World-frame translation, using the same conventions as the
                // simulator: forward is +Z rotated by heading, right is +X.
                const yawRad = (this.targetYawDeg * Math.PI) / 180;
                const forwardX = Math.sin(yawRad);
                const forwardZ = Math.cos(yawRad);
                const rightX = Math.cos(yawRad);
                const rightZ = -Math.sin(yawRad);

                if (method === 'move_forward') {
                    this.targetPosM.x += forwardX * distanceM;
                    this.targetPosM.z += forwardZ * distanceM;
                } else if (method === 'move_back') {
                    this.targetPosM.x -= forwardX * distanceM;
                    this.targetPosM.z -= forwardZ * distanceM;
                } else if (method === 'move_left') {
                    this.targetPosM.x -= rightX * distanceM;
                    this.targetPosM.z -= rightZ * distanceM;
                } else if (method === 'move_right') {
                    this.targetPosM.x += rightX * distanceM;
                    this.targetPosM.z += rightZ * distanceM;
                }
            } else if (method === 'move_up') {
                if (this.targetAltitudeCm + distance > this.maxAltitudeCm) {
                    return droneFail('altitude_limit', this.flightActive, {
                        altitude: this.targetAltitudeCm,
                        requested: distance,
                        maxAltitude: this.maxAltitudeCm,
                    });
                }
                this.targetAltitudeCm += distance;
            } else {
                this.targetAltitudeCm = Math.max(0, this.targetAltitudeCm - distance);
            }

            await sleep(distance / this.speedCmS + MOVE_MARGIN_S);
            this.emitState();
            return droneOk('ok', this.flightActive);
        }

        if (ROTATE_COMMANDS[method]) {
            const degrees = Math.round(Number(args[0]) || 0);
            this.targetYawDeg = (this.targetYawDeg + degrees * ROTATE_COMMANDS[method] + 360) % 360;
            await sleep(degrees / ROTATE_SPEED_DEG_S + MOVE_MARGIN_S);
            this.emitState();
            return droneOk('ok', this.flightActive);
        }

        if (STATE_GETTERS[method]) {
            this.emitState();
            const key = STATE_GETTERS[method];
            // The barometer travels in metres (like the Tello state packet)
            // but the simulator API speaks centimetres.
            const value = key === 'baro'
                ? Math.round(this.state.baro * 100)
                : this.state[key];
            return droneOk(value, this.flightActive);
        }

        return droneFail('unknown', this.flightActive);
    }

    close() {
        this.connected = false;
        this.flightActive = false;
        this.stateListeners = [];
        if (this.telemetryTimer) {
            clearInterval(this.telemetryTimer);
            this.telemetryTimer = null;
        }
    }
}
