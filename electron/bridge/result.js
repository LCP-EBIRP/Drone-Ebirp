// Shared result shapes and timing helper for the drone backends. Backends
// never throw: error codes travel as values so they survive the IPC boundary.

export function droneOk(value, flightActive) {
    return { ok: true, value, flightActive };
}

export function droneFail(code, flightActive) {
    return { ok: false, code, flightActive };
}

export function sleep(seconds) {
    return new Promise((resolve) => setTimeout(resolve, Math.max(0, seconds) * 1000));
}
