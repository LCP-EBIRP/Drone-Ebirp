// Contract for the desktop drone backends. Backends never throw: they
// resolve { ok: true, value } or { ok: false, code } so that error codes
// survive the IPC boundary and the renderer can translate them.

export class DroneBackend {
    constructor() {
        this.flightActive = false;
    }

    /** Open the link. Resolves { ok } or { ok: false, code }. */
    async connect() {
        throw new Error('DroneBackend.connect not implemented.');
    }

    /**
     * Send one command. Resolves { ok, value, flightActive } or
     * { ok: false, code, flightActive }.
     */
    async send() {
        throw new Error('DroneBackend.send not implemented.');
    }

    /** Subscribe to telemetry updates. */
    onState() {
        return () => {};
    }

    /** Subscribe to link lifecycle events ('recovering', 'recovered', 'lost'). */
    onEvent() {
        return () => {};
    }

    async close() {}
}
