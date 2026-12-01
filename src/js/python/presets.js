export const PYTHON_PRESETS = {
    loop: `from djitellopy import Tello

# Mission: fly a square through four gates using a loop.
tello = Tello()
tello.connect()
tello.takeoff()
tello.move_up(50)
tello.set_speed(100)

for _ in range(4):
    # TODO: move forward 300 cm (one move_forward(300)) and rotate 90 degrees.
    pass

tello.land()
tello.end()`,
    functions: `from djitellopy import Tello

# Mission: reuse a square function at two altitudes.
tello = Tello()
tello.connect()
tello.takeoff()
tello.move_up(50)
tello.set_speed(100)

def fly_square():
    for _ in range(4):
        # TODO: draw one 300 cm side (one move_forward(300)).
        pass

fly_square()

# TODO: climb 50 cm and call fly_square() again.
# tello.move_up(50)
# fly_square()

tello.land()
tello.end()`,
    variables: `from djitellopy import Tello

# Mission: use variables for the heights and distances.
tello = Tello()
tello.connect()
tello.takeoff()
tello.set_speed(100)

altitude = 50
step = 50
distance = 150

# TODO: use the variables in move_up() and move_forward().
# The route climbs 50, moves 150, climbs 50, moves 150,
# climbs 50, moves 150, then moves 150 to the pad.
# tello.move_up(altitude)
# tello.move_forward(distance)

tello.land()
tello.end()`,
    conditionals: `from djitellopy import Tello

# Mission: use conditions to check the height before each gate.
tello = Tello()
tello.connect()
tello.takeoff()
tello.set_speed(100)

target = 150

if tello.get_height() < target:
    tello.move_up(target - tello.get_height())

tello.move_forward(150)

# TODO: check the height before the next two gates.
# Update target to 200 and 250, climb only when needed,
# then move forward 150 after each check.
# After the third gate, move forward 150 to the pad.

tello.land()
tello.end()`,
    summit: `from djitellopy import Tello
import time

# Mission: climb to each gate with a while loop and the height sensor.
tello = Tello()
tello.connect()
tello.takeoff()
tello.set_speed(100)

target = 150

while tello.get_height() < target:
    tello.move_up(50)
    time.sleep(0.1)

# The forward move crosses the first gate before the next climb.
tello.move_forward(150)

# TODO: repeat the same pattern for target 200 and target 250.
# Move forward 150 after each climb.
# After the third gate, move forward 150 to the pad.

tello.land()
tello.end()`,
    obstacles: `from djitellopy import Tello

# Mission: follow the zig-zag between the towers.
tello = Tello()
tello.connect()
tello.takeoff()
tello.move_up(50)
tello.set_speed(100)

# TODO: fly through the three gates.
# Hint: turn 45 degrees after the first ring.
# tello.move_forward(150)
# tello.rotate_clockwise(45)

tello.land()
tello.end()`,
    playground: `from djitellopy import Tello

# Mission: pass through all three rings and land back on the pad.
tello = Tello()
tello.connect()
tello.set_speed(100)
tello.takeoff()

# TODO: fly through the three rings and land on the green pad.
# Hint: climb to the ring height before moving forward.
# tello.move_up(50)
# tello.move_forward(150)
# After the third ring:
# tello.move_forward(150)

tello.land()
tello.end()`,
    square: `from djitellopy import Tello

# Fly a square and land. Distances are in centimetres.
tello = Tello()
tello.connect()
print("Battery:", tello.get_battery(), "%")

tello.takeoff()

for _ in range(4):
    tello.move_forward(100)
    tello.rotate_clockwise(90)

tello.land()
tello.end()`,
    hello: `from djitellopy import Tello

# First flight: connect, take off, climb and land.
tello = Tello()
tello.connect()
print("Battery:", tello.get_battery(), "%")
print("Height:", tello.get_height(), "cm")

tello.takeoff()
tello.move_up(50)
print("Height:", tello.get_height(), "cm")
tello.land()
tello.end()`,
    sensors: `from djitellopy import Tello

# Read the simulated sensors while flying.
tello = Tello()
tello.connect()
print("Battery:", tello.get_battery(), "%")

tello.takeoff()
tello.move_forward(100)

pitch, roll, yaw = tello.get_attitude()
print("Attitude:", round(pitch, 1), round(roll, 1), round(yaw, 1))
print("Height:", tello.get_height(), "cm")
print("Time:", tello.get_flight_time(), "s")

tello.land()
tello.end()`,
    racing: `from djitellopy import Tello
import time

# Mission: slalom through four gates, confirm the finish pad, land on it.
# The course runs straight ahead: gates are 150 cm apart, alternating
# around the centre line.
tello = Tello()
tello.connect()
tello.set_speed(100)
tello.takeoff()

# TODO: climb to the gate height (150 cm).
# tello.move_up(50)

# TODO: four times — move_forward(150), then steer between gates:
# after gate 1 steer right 50, after gate 2 left 100,
# after gate 3 right 100. Keep the offset in a variable if you like.

# TODO: after the last gate, move forward 100,
# and print tello.get_mission_pad_id() to confirm pad 2 before landing.

tello.land()
tello.end()`,
    warehouse: `from djitellopy import Tello

# Mission: survey aisle B, read both box codes, return to the dock.
# Aisle B starts 700 cm ahead; the code pads sit at its two ends.
tello = Tello()
tello.connect()
tello.set_speed(100)
tello.takeoff()

# TODO: climb to 150 cm (the aisle gate height).
# tello.move_up(50)

# TODO: taxi 700 cm ahead with a loop of seven move_forward(100).

# TODO: rotate_clockwise(90), then fly 600 cm (six move_forward(100))
# to box code A. Print tello.get_mission_pad_id().

# TODO: rotate_clockwise(180), fly 1200 cm (twelve move_forward(100))
# to box code B, and print the id.

# TODO: rotate_counter_clockwise(90), taxi 700 cm,
# rotate_counter_clockwise(90) again and taxi 600 cm to the dock
# and land only when get_mission_pad_id() == 1.

tello.land()
tello.end()`,
};
