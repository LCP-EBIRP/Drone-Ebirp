// Shared simulation constants that are also needed outside the physics step.
// GROUND_HEIGHT mirrors the active model's ground-contact offset
// (DRONE_REST_OFFSET) so its landing gear always rests exactly on the floor
// and on the (near-flush) landing pads.

import { DRONE_REST_OFFSET } from '../scene/drone-models/config.js';
export const GROUND_HEIGHT = DRONE_REST_OFFSET;

// Minimum target altitude for move_down. Ending a descent exactly at
// GROUND_HEIGHT leaves the drone hovering a few centimetres above the floor
// with motors armed before land() runs; land() owns the final touch-down.
export const MIN_MOVE_DOWN_HEIGHT = GROUND_HEIGHT + 0.2;
