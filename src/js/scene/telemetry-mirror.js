// Telemetry mirror (AERO-LAB desktop): while the real-drone link is active,
// the rendered drone follows the real/mock telemetry. This is a render-layer
// effect only — it overwrites the interpolated render state after the physics
// step, leaving pos, vel and quaternion untouched.

import * as THREE from 'three';
import { droneState, telemetryMirror } from '../core/state.js';
import { GROUND_HEIGHT } from '../simulation/constants.js';

const _mirrorEuler = new THREE.Euler(0, 0, 0, 'YXZ');

export function applyTelemetryMirror(world) {
    if (!telemetryMirror.active) return;

    const altitude = Math.max(0, telemetryMirror.altitudeCm) / 100;
    droneState.renderPos.x = droneState.pos.x;
    droneState.renderPos.z = droneState.pos.z;
    droneState.renderPos.y = GROUND_HEIGHT + altitude;

    _mirrorEuler.set(
        THREE.MathUtils.degToRad(telemetryMirror.pitchDeg),
        THREE.MathUtils.degToRad(telemetryMirror.yawDeg),
        THREE.MathUtils.degToRad(telemetryMirror.rollDeg),
        'YXZ',
    );
    droneState.renderQuaternion.setFromEuler(_mirrorEuler);

    // updateRenderTransforms already placed the mesh from the physics state;
    // re-place it from the mirrored state so the model follows the telemetry.
    world.droneMesh.position.copy(droneState.renderPos);
    world.droneMesh.quaternion.copy(droneState.renderQuaternion);

    droneState.battery = Math.round(telemetryMirror.battery);

    // Keep the props spinning while the mirrored drone is airborne.
    const target = altitude > 0.05 ? 40 : 0;
    for (let i = 0; i < droneState.rotorSpeeds.length; i++) {
        const sign = (i === 0 || i === 3) ? 1 : -1;
        droneState.rotorSpeeds[i] = target * sign;
    }
}
