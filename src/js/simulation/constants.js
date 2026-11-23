// Shared simulation constants that are also needed outside the physics step.
// GROUND_HEIGHT mirrors the active model's ground-contact offset
// (DRONE_REST_OFFSET) so its landing gear always rests exactly on the floor
// and on the (near-flush) landing pads.

import { DRONE_REST_OFFSET } from '../scene/drone-models/config.js';
export const GROUND_HEIGHT = DRONE_REST_OFFSET;
