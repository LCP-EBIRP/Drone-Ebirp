// Telemetry mirror (DRONE-LAB desktop): while the real-drone link is active,
// the rendered drone follows the real/mock drone telemetry. This is a
// render-layer effect only — the physics state is never touched.
//
// Telemetry arrives in discrete packets (~5 Hz from the real Tello, ~10 Hz
// from the mock), so the mirror renders the recent past with a small fixed
// delay and interpolates linearly between packets — the same technique
// networked games use. The motion is continuous by construction, whatever
// the packet rate is.

import * as THREE from 'three';
import { droneState, telemetryMirror } from '../core/state.js';
import { GROUND_HEIGHT } from '../simulation/constants.js';

const SAMPLE_BUFFER_SIZE = 16;
const RENDER_DELAY_MS = 250;

const _mirrorEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const samples = [];

export function pushMirrorSample({ altitudeCm, xM, zM, yawDeg, pitchDeg, rollDeg, battery }) {
    samples.push({ t: performance.now(), altitudeCm, xM, zM, yawDeg, pitchDeg, rollDeg, battery });
    if (samples.length > SAMPLE_BUFFER_SIZE) samples.shift();
}

function lerp(a, b, alpha) {
    return a + (b - a) * alpha;
}

export function applyTelemetryMirror(world) {
    if (!telemetryMirror.active) {
        samples.length = 0;
        return;
    }
    if (samples.length === 0) return;

    const first = samples[0];
    const last = samples[samples.length - 1];
    const renderTime = performance.now() - RENDER_DELAY_MS;

    let pose;
    if (renderTime <= first.t) {
        pose = first; // still filling the delay buffer: hold
    } else if (renderTime >= last.t) {
        pose = last; // packet overdue: hold, never extrapolate
    } else {
        let a = first;
        let b = last;
        for (let i = 0; i < samples.length - 1; i++) {
            if (samples[i].t <= renderTime && samples[i + 1].t > renderTime) {
                a = samples[i];
                b = samples[i + 1];
                break;
            }
        }
        const alpha = (renderTime - a.t) / (b.t - a.t);
        pose = {
            altitudeCm: lerp(a.altitudeCm, b.altitudeCm, alpha),
            xM: lerp(a.xM, b.xM, alpha),
            zM: lerp(a.zM, b.zM, alpha),
            yawDeg: lerp(a.yawDeg, b.yawDeg, alpha),
            pitchDeg: lerp(a.pitchDeg, b.pitchDeg, alpha),
            rollDeg: lerp(a.rollDeg, b.rollDeg, alpha),
            battery: b.battery,
        };
    }

    droneState.renderPos.set(
        droneState.pos.x + pose.xM,
        GROUND_HEIGHT + Math.max(0, pose.altitudeCm) / 100,
        droneState.pos.z + pose.zM,
    );

    _mirrorEuler.set(
        THREE.MathUtils.degToRad(pose.pitchDeg),
        THREE.MathUtils.degToRad(pose.yawDeg),
        THREE.MathUtils.degToRad(pose.rollDeg),
        'YXZ',
    );
    droneState.renderQuaternion.setFromEuler(_mirrorEuler);

    // updateRenderTransforms already placed the mesh from the physics state;
    // re-place it from the mirrored state so the model follows the telemetry.
    world.droneMesh.position.copy(droneState.renderPos);
    world.droneMesh.quaternion.copy(droneState.renderQuaternion);

    droneState.battery = Math.round(pose.battery);

    // Keep the props spinning while the mirrored drone is airborne.
    const target = pose.altitudeCm > 5 ? 40 : 0;
    for (let i = 0; i < droneState.rotorSpeeds.length; i++) {
        const sign = (i === 0 || i === 3) ? 1 : -1;
        droneState.rotorSpeeds[i] = target * sign;
    }
}
