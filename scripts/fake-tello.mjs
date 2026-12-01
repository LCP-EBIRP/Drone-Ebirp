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
//   test_silence / test_resume  pause and resume replies mid-session
//   test_fail_land              reply 'error' to land commands
//   test_ok_land                stop failing land commands

import dgram from 'node:dgram';

const args = process.argv.slice(2);
const silent = args.includes('--silent');
const delay = Math.max(0, Number(args[args.indexOf('--delay') + 1]) || 30);

const COMMAND_PORT = 8889;
const STATE_PORT = 8890;
const HOST = '127.0.0.1';

const state = {
    answering: !silent,
    failLand: false,
    heightCm: 0,
    targetHeightCm: 0,
    battery: 85,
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
        case 'baro?': return '12.34';
        case 'temp?': return '40-45';
        case 'time?': return '12';
        default: return '0';
    }
}

function handleCommand(text, rinfo) {
    if (text === 'test_silence') { state.answering = false; return; }
    if (text === 'test_resume') { state.answering = true; return; }
    if (text === 'test_fail_land') { state.failLand = true; return; }
    if (text === 'test_ok_land') { state.failLand = false; return; }

    // The real drone only answers the command socket's own source port.
    if (rinfo.port !== COMMAND_PORT) return;
    state.client = rinfo;

    if (!state.answering) return;

    setTimeout(() => {
        if (text === 'takeoff') state.targetHeightCm = 100;
        if (text === 'land') {
            if (state.failLand) {
                reply('error', rinfo);
                return;
            }
            state.targetHeightCm = 0;
        }
        if (text === 'emergency') state.targetHeightCm = 0;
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
        const step = 5;
        if (state.heightCm < state.targetHeightCm) {
            state.heightCm = Math.min(state.targetHeightCm, state.heightCm + step);
        } else if (state.heightCm > state.targetHeightCm) {
            state.heightCm = Math.max(state.targetHeightCm, state.heightCm - step);
        }
        if (!state.client) return;
        // Wire format matches the real Tello: tof in cm, h in decimetres.
        const packet = [
            'pitch:0', 'roll:0', 'yaw:0',
            'vgx:0', 'vgy:0', 'vgz:0',
            'templ:42', 'temph:45',
            `tof:${Math.round(state.heightCm)}`,
            `h:${Math.round(state.heightCm / 10)}`,
            'baro:12.34', `bat:${state.battery}`, 'time:12', 'wifi:90',
        ].join(';');
        stateSocket.send(packet, 0, packet.length, STATE_PORT, state.client.address);
    }, 200);
});

process.on('SIGINT', () => {
    commandSocket.close();
    stateSocket.close();
    process.exit(0);
});
