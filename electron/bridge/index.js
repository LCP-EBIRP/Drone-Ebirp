// Registry of available drone backends. Adding support for another drone
// family (MAVLink, Crazyflie, BLE...) means adding one entry here that
// implements the DroneBackend contract (see backend.js).

import { TelloBackend } from './tello.js';
import { MockBackend } from './mock.js';

export const DRONE_BACKENDS = {
    tello: TelloBackend,
    mock: MockBackend,
};
