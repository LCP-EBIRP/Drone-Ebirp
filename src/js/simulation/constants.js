// Shared simulation constants that are also needed outside the physics step.
// Rest altitude of the true-scale Tello: skids rest on the ground / pads.

import { ACTIVE_DRONE_MODEL } from '../scene/drone-models/config.js';
export const GROUND_HEIGHT = ACTIVE_DRONE_MODEL === 'dji' ? 0.025 : 0.04;
