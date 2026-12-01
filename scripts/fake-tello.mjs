#!/usr/bin/env node
// Fake DJI Tello for testing the desktop drone link without hardware.
// Point the link at it through AERO_TELLO_HOST / AERO_TELLO_LOCAL_HOST
// (see electron/bridge/tello.js — the app binds a different local IP so the
// two sockets can share the ports on one machine):
//
//   node scripts/fake-tello.mjs &
//   AERO_TELLO_HOST=127.0.0.1 AERO_TELLO_LOCAL_HOST=127.0.0.2 npm run dev:desktop
//
// Modes:
//   (default)  answers every command with 'ok' and queries with telemetry
//   --silent   never answers real commands (dead-link recovery path)
//   --delay MS answers after MS milliseconds (default 30)
//
// Test toggles (sent as UDP text from any port, never answered):
//   test_silence / test_resume      pause and resume command replies
//   test_state_off / test_state_on  pause and resume the state packets
//   test_fail_land / test_ok_land   reply 'error' to land commands
//   test_takeoff_ack_lost / test_takeoff_ack_ok
//                                   drop or restore the takeoff 'ok' reply
//   test_never_lift / test_always_lift
//                                   acknowledge takeoff but stay on the ground
//   test_lift_delay <ms>            climb only after <ms> milliseconds

import dgram from 'node:dgram';

const args = process.argv.slice(2);
const silent = args.includes('--silent');
const delayIndex = args.indexOf('--delay');
const delay = delayIndex >= 0
    ? Math.max(0, Number(args[delayIndex + 1]) || 0)
    : 30;

const COMMAND_PORT = 8889;
const STATE_PORT = 8890;
const HOST = '127.0.0.1';
const HOVER_HEIGHT_CM = 100;
const CLIMB_STEP_CM = 5;

const state = {
    answering: !silent,
    streamState: true,
    failLand: false,
    failTakeoff: false,
    takeoffAckLost: false,
    commandAckLost: false,
    neverLift: false,
    liftDelayMs: 0,
    notJoystick: false,
    rotateAckLost: false,
    rotateDrop: false,
    heightCm: 0,
    targetHeightCm: 0,
    yawDeg: 0,
    battery: 85,
    templ: 42,
    temph: 45,
    autoLand: false,
    client: null,
};

const commandSocket = dgram.createSocket('udp4');
const stateSocket = dgram.createSocket('udp4');

function reply(message, rinfo) {
    commandSocket.send(message, 0, message.length, rinfo.port, rinfo.address);
}

function queryReply(query) {
    switch (query) {
        case 'battery?': return String(state.battery);
        case 'height?': return String(Math.round(state.heightCm));
        case 'tof?': return `${Math.round(state.heightCm * 10)}mm`;
        case 'baro?': return (12 + state.heightCm / 100).toFixed(2);
        case 'temp?': return '40-45';
        case 'time?': return '12';
        default: return '0';
    }
}

function handleToggle(text) {
    if (text === 'test_silence') { state.answering = false; return true; }
    if (text === 'test_resume') { state.answering = true; return true; }
    if (text === 'test_state_off') { state.streamState = false; return true; }
    if (text === 'test_state_on') { state.streamState = true; return true; }
    if (text === 'test_fail_land') { state.failLand = true; return true; }
    if (text === 'test_ok_land') { state.failLand = false; return true; }
    if (text === 'test_fail_takeoff') { state.failTakeoff = true; return true; }
    if (text === 'test_ok_takeoff') { state.failTakeoff = false; return true; }
    if (text === 'test_takeoff_ack_lost') { state.takeoffAckLost = true; return true; }
    if (text === 'test_takeoff_ack_ok') { state.takeoffAckLost = false; return true; }
    if (text === 'test_command_ack_lost') { state.commandAckLost = true; return true; }
    if (text === 'test_command_ack_ok') { state.commandAckLost = false; return true; }
    if (text === 'test_never_lift') { state.neverLift = true; return true; }
    if (text === 'test_always_lift') { state.neverLift = false; return true; }
    if (text === 'test_not_joystick') { state.notJoystick = true; return true; }
    if (text === 'test_rotate_ack_lost') { state.rotateAckLost = true; return true; }
    if (text === 'test_rotate_ack_ok') { state.rotateAckLost = false; return true; }
    if (text === 'test_rotate_drop') { state.rotateDrop = true; return true; }
    if (text.startsWith('test_battery ')) {
        state.battery = Math.max(0, Math.min(100, Math.round(Number(text.split(' ')[1]) || 0)));
        return true;
    }
    if (text.startsWith('test_temperature ')) {
        const value = Math.round(Number(text.split(' ')[1]) || 0);
        state.temph = value;
        state.templ = Math.max(0, value - 3);
        return true;
    }
    if (text === 'test_auto_land') { state.autoLand = true; return true; }
    if (text === 'test_auto_ok') { state.autoLand = false; return true; }
    if (text.startsWith('test_lift_delay ')) {
        state.liftDelayMs = Math.max(0, Number(text.split(' ')[1]) || 0);
        return true;
    }
    return false;
}

function handleCommand(text, rinfo) {
    if (handleToggle(text)) return;

    // The real drone only answers the command socket's own source port.
    if (rinfo.port !== COMMAND_PORT) return;
    state.client = rinfo;

    if (!state.answering) return;

    setTimeout(() => {
        if (state.autoLand && !text.endsWith('?')) {
            // The drone decided to land on its own and rejects commands.
            reply('error auto land', rinfo);
            return;
        }
        if (text === 'takeoff') {
            if (state.failTakeoff) {
                reply('error', rinfo);
                return;
            }
            if (!state.neverLift) {
                if (state.liftDelayMs > 0) {
                    setTimeout(() => { state.targetHeightCm = HOVER_HEIGHT_CM; }, state.liftDelayMs);
                } else {
                    state.targetHeightCm = HOVER_HEIGHT_CM;
                }
            }
            if (!state.takeoffAckLost) reply('ok', rinfo);
            return;
        }
        if (text === 'land') {
            if (state.failLand) {
                reply('error', rinfo);
                return;
            }
            state.targetHeightCm = 0;
            reply('ok', rinfo);
            return;
        }
        if (text === 'emergency') {
            state.targetHeightCm = 0;
            reply('ok', rinfo);
            return;
        }
        if (/^(cw|ccw)\b/.test(text)) {
            const degrees = Number(text.split(' ')[1]) || 0;
            const signed = text.startsWith('cw') ? degrees : -degrees;
            if (state.notJoystick) {
                // One-shot: the retry accepts the command, like a drone that
                // finished settling a moment later.
                state.notJoystick = false;
                reply('error not joystick', rinfo);
                return;
            }
            if (state.rotateDrop) {
                // Lost packet: no motion and no reply. The retry executes.
                state.rotateDrop = false;
                return;
            }
            state.yawDeg = ((state.yawDeg + signed) % 360 + 360) % 360;
            if (state.rotateAckLost) {
                // Executed, but the reply never arrives: the backend must
                // confirm the yaw change instead of rotating twice.
                state.rotateAckLost = false;
                return;
            }
            reply('ok', rinfo);
            return;
        }
        if (text === 'command') {
            if (!state.commandAckLost) reply('ok', rinfo);
            return;
        }
        reply(text.endsWith('?') ? queryReply(text) : 'ok', rinfo);
    }, delay);
}

commandSocket.on('message', (msg, rinfo) => handleCommand(msg.toString().trim(), rinfo));
commandSocket.on('error', (error) => console.error(`[fake-tello] command socket: ${error.message}`));
commandSocket.bind(COMMAND_PORT, HOST, () => {
    console.log(`[fake-tello] command socket on ${HOST}:${COMMAND_PORT}${silent ? ' (silent)' : ''}`);
});

stateSocket.on('error', (error) => console.error(`[fake-tello] state socket: ${error.message}`));
stateSocket.bind(STATE_PORT, HOST, () => {
    console.log(`[fake-tello] state socket on ${HOST}:${STATE_PORT}`);
    setInterval(() => {
        // Climb/descend towards the commanded height (~25 cm/s).
        if (state.heightCm < state.targetHeightCm) {
            state.heightCm = Math.min(state.targetHeightCm, state.heightCm + CLIMB_STEP_CM);
        } else if (state.heightCm > state.targetHeightCm) {
            state.heightCm = Math.max(state.targetHeightCm, state.heightCm - CLIMB_STEP_CM);
        }
        if (!state.client || !state.streamState) return;
        // Wire format matches the real Tello: height (h) and tof in cm,
        // barometer in metres, velocities in dm/s.
        const packet = [
            'pitch:0', 'roll:0', `yaw:${Math.round(state.yawDeg)}`,
            'vgx:0', 'vgy:0', 'vgz:0',
            `templ:${state.templ}`, `temph:${state.temph}`,
            `tof:${Math.round(state.heightCm)}`,
            `h:${Math.round(state.heightCm)}`,
            `baro:${(12 + state.heightCm / 100).toFixed(2)}`,
            `bat:${state.battery}`, 'time:12', 'wifi:90',
        ].join(';');
        stateSocket.send(packet, 0, packet.length, STATE_PORT, state.client.address);
    }, 200);
});

process.on('SIGINT', () => {
    commandSocket.close();
    stateSocket.close();
    process.exit(0);
});
