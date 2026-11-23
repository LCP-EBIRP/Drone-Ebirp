// Active drone visual model. Switch here to change the appearance without
// touching physics: 'classic' (original), 'realistic' or 'dji' (Tello-styled).
export const ACTIVE_DRONE_MODEL = 'dji';

// The model meshes are authored 10x the size of a real DJI Tello (9.8 cm long).
// The world is metric (1 unit = 1 m: commands, sensors and the pavilion grid
// all agree), so the model is scaled down to true Tello proportions here.
export const DRONE_MODEL_SCALE = 0.1;

// Distance (metres) from the drone centre to the lowest point of its landing
// gear, measured per model and already scaled to world units. GROUND_HEIGHT
// mirrors this value so the active model always rests exactly on the floor.
// classic/realistic: skid rails at -0.272 model units; dji: rubber pads at
// -0.1095 model units.
export const MODEL_REST_OFFSETS = {
    classic: 0.0272,
    realistic: 0.0272,
    dji: 0.011,
};

export const DRONE_REST_OFFSET = MODEL_REST_OFFSETS[ACTIVE_DRONE_MODEL] ?? 0.0272;
