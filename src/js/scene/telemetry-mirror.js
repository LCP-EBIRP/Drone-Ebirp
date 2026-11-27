// Telemetry mirror (AERO-LAB desktop): while the real-drone link is active,
// the rendered drone follows the real/mock telemetry. This is a render-layer
// effect only — it overwrites the interpolated render state after the physics
// step, leaving pos, vel and quaternion untouched.
//
// Telemetry arrives at ~5 Hz, so the mirror target is approached with
// exponential smoothing per frame; the rendered motion stays continuous like
// the simulated flight.

import * as THREE from 'three';
import { droneState, telemetryMirror } from '../core/state.js';
import { GROUND_HEIGHT } from '../simulation/constants.js';

const SMOOTH_RATE = 12;

const _mirrorEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _targetPos = new THREE.Vector3();
const _targetQuaternion = new THREE.Quaternion();

export function applyTelemetryMirror(world, dt) {
    if (!telemetryMirror.active) return;

    _targetPos.set(
        droneState.pos.x,
        GROUND_HEIGHT + Math.max(0, telemetryMirror.altitudeCm) / 100,
        droneState.pos.z,
    );

    _mirrorEuler.set(
        THREE.MathUtils.degToRad(telemetryMirror.pitchDeg),
        THREE.MathUtils.degToRad(telemetryMirror.yawDeg),
        THREE.MathUtils.degToRad(telemetryMirror.rollDeg),
        'YXZ',
    );
    _targetQuaternion.setFromEuler(_mirrorEuler);

    const smoothing = 1 - Math.exp(-(SMOOTH_RATE || 12) * Math.max(dt, 0));
    droneState.renderPos.lerp(_targetPos, smoothing);
    droneState.renderQuaternion.slerp(_targetQuaternion, smoothing);

    // updateRenderTransforms already placed the mesh from the physics state;
    // re-place it from the mirrored state so the model follows the telemetry.
    world.droneMesh.position.copy(droneState.renderPos);
    world.droneMesh.quaternion.copy(droneState.renderQuaternion);

    droneState.battery = Math.round(telemetryMirror.battery);

    // Keep the props spinning while the mirrored drone is airborne.
    const target = _targetPos.y - GROUND_HEIGHT > 0.05 ? 40 : 0;
    for (let i = 0; i < droneState.rotorSpeeds.length; i++) {
        const sign = (i === 0 || i === 3) ? 1 : -1;
        droneState.rotorSpeeds[i] = target * sign;
    }
}
