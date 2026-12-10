[🇬🇧 English](python-lab.en.md) | [🇵🇹 Português](python-lab.md)

# Teacher's Guide — Python Lab

This guide accompanies **DRONE-LAB 0.2.2** (web DRONE-EBIRP 1.11.0) and the **Python Code** mode. The goal is to teach Python programming with drones and concrete objectives — in the simulator or on a real drone.

## 1. What students learn

The lab allows students to work, progressively, on:

- sequences of instructions;
- variables and values;
- `print()` and sensor reading;
- `for` and `while` loops;
- functions;
- conditionals;
- debugging and reading errors;
- notions of spatial orientation, distance and angle.

The Python API is compatible with the subset of **djitellopy**. The code can be reused on a real Tello, provided the student switches to the real library and a physical drone.

## Mission path

| Level | Concept | Gates | Landing pad |
|---|---|---|---|
| Python Playground | Sequence | 3 | Green, at the end |
| Loop Lagoon | `for` loops | 4 | Back to start |
| Function Forge | Functions | 8 (two laps) | Back to start |
| Obstacle Alley | Obstacles and direction | 3 | Green, at the end |
| Variable Valley | Variables and parameters | 3 | Green, at the end |
| Conditional Canyon | Conditionals and sensors | 3 | Green, at the end |
| Sensor Summit | `while` loops and sensors | 3 | Green, at the end |
| Racing Circuit | Loops, conditions and mission pads | 4 | Pad 2, at the finish |
| Warehouse Inspection | Survey pattern with loops | 3 | Loading dock (pad 1) |

The **Test Pavilion**, **Training Course** and **Ring Gauntlet** levels remain available as free flight and manual challenges.

## 2. Requirements

- Node.js `^20.19.0` or `>=22.12.0` to serve the application.
- A modern browser with **JSPI**:
  - Chrome/Edge 137+
  - Firefox 153+
  - Safari 27+

In browsers without JSPI, Manual mode keeps working, but Python does not start.

## 3. Preparation

```bash
npm install
npm run dev
```

To prepare a version for the school:

```bash
npm run build
```

The contents of `dist/` can be served by a static server. The reference online version is at:

```text
https://LCP-EBIRP.github.io/Drone-Ebirp/
```

Deployment is automatic on GitHub Pages for every push to the main branch. Pyodide and CodeMirror are served locally; no CDNs are needed. The first load is larger (Pyodide + CodeMirror); subsequent visits reuse the browser cache.

Student code is stored in the browser's `localStorage`, per level. It is never sent to any server.

## 4. First lesson — first flight

1. Open the application.
2. Choose **Python Code**.
3. Wait for **Python ready**.
4. Select the **First Flight** example.
5. Run it with **Run Script** or `Ctrl+Enter`.

Base code:

```python
from djitellopy import Tello

tello = Tello()
tello.connect()
print("Battery:", tello.get_battery(), "%")

tello.takeoff()
tello.move_up(50)
print("Height:", tello.get_height(), "cm")
tello.land()
tello.end()
```

Questions for the class:

- What happens if we remove `tello.takeoff()`?
- What changes if we use `move_up(100)`?
- Why does `Height: 0` appear before takeoff?

> **Tablet/phone:** when the script runs, the simulator goes full screen to follow the flight. The top bar allows **Stop** or returning to the lab; when the run ends, the editor comes back automatically. In Manual mode, the joysticks use the **Smooth** profile by default, with progressive response and limits to avoid abrupt movements.

## 5. Guided mission — Playground Circuit

The **Python Playground** level is the starting level and includes the **Playground Circuit** mission.

Objective:

> Take off, fly through the three gates and land on the green pad.

Success criteria:

1. The drone takes off.
2. It flies through the three gates.
3. It lands on the green pad after the third gate.
4. It does not collide with the gate frames.

The lab shows the progress (`Gates 0/3`), the landing state and the hints. The mission is marked as completed when all three gates are passed and the landing happens on the green pad.

### Lesson, quiz and progress

- The **Lesson** button opens the objectives, the explanation, the syntax, the keywords and a quick check.
- The **Progress** button shows completed missions, hints used and quiz results.
- Check marks ✓ appear in the level selector.
- Progress is kept only in the browser and can be reset in the **Progress** panel.
- Hints are revealed one at a time; the **Show all** button only appears after the first one.

### Reference solution

```python
from djitellopy import Tello

tello = Tello()
tello.connect()
tello.set_speed(100)
tello.takeoff()

tello.move_up(50)
tello.move_forward(150)
tello.move_forward(150)
tello.move_forward(150)

tello.move_forward(150)

tello.land()
tello.end()
```

Notes:

- `move_up(50)` takes the drone from takeoff height up to the gate height.
- The three gates share one altitude, so only forward moves are needed between them.
- The last `move_forward(150)` takes the drone from the third gate to the green pad.
- `set_speed(100)` speeds up the demonstration; for a first exploration it can be left at the default value.

### Progressive hints

The **Hints** button reveals the four hints one at a time. A good intervention sequence:

1. Let the student try without hints.
2. Open the first hint.
3. Ask the student to break the path into steps: go up, go forward, go up, go forward…
4. Only afterwards show the complete solution.

## 6. Loop Lagoon — loops

The **Loop Lagoon** level introduces the `for` loop with a square of four sides and four gates.

Objective:

> Take off, fly the 3 m square and land on the green pad.

Reference solution:

```python
from djitellopy import Tello

tello = Tello()
tello.connect()
tello.takeoff()
tello.move_up(50)
tello.set_speed(100)

for _ in range(4):
    tello.move_forward(300)
    tello.rotate_clockwise(90)

tello.land()
tello.end()
```

Progression:

1. Write one side of the square without a loop.
2. Identify the repetition and introduce `for _ in range(4):`.
3. Ask for a `square()` function that performs the loop.
4. Swap the order of `move_forward` and `rotate_clockwise` and discuss the result.

Questions:

- How many times does the loop run?
- What happens if we use `range(3)`?
- Why do we need to rotate 90 degrees?
- Why is each side 300 cm long?

## 7. Function Forge — functions

The **Function Forge** level repeats the square at two altitudes. The same function is called twice.

Objective:

> Use a reusable function to repeat the square at 150 cm and 200 cm and land on the pad.

Reference solution:

```python
from djitellopy import Tello

tello = Tello()
tello.connect()
tello.takeoff()
tello.move_up(50)
tello.set_speed(100)

def fly_square():
    for _ in range(4):
        tello.move_forward(300)
        tello.rotate_clockwise(90)

fly_square()

tello.move_up(50)
fly_square()

tello.land()
tello.end()
```

Progression:

1. Complete the first lap without a function.
2. Extract the repeated block into `fly_square()`.
3. Call the function once and confirm the four gates.
4. Climb 50 cm and call the function again.
5. Discuss what would happen if the function were written out twice.

Questions:

- What is the advantage of defining the function?
- What happens if we change the side length inside the function?
- Does the function change the drone's position or merely describe the steps?

## 8. Obstacle Alley — obstacles

The **Obstacle Alley** level adds towers and a zig-zag of three gates. The student must adjust direction and land on the green pad at the end.

Objective:

> Follow the zig-zag between the towers and land on the green pad after the third gate.

Reference solution:

```python
from djitellopy import Tello

tello = Tello()
tello.connect()
tello.takeoff()
tello.move_up(50)
tello.set_speed(100)

tello.move_forward(150)
tello.rotate_clockwise(45)

tello.move_forward(200)
tello.rotate_counter_clockwise(45)

tello.move_forward(200)
tello.move_forward(150)

tello.land()
tello.end()
```

Progression:

1. Fly through the first gate in a straight line.
2. Introduce the 45-degree rotation and the second gate.
3. Correct the next rotation and explain why we do not rotate 90 degrees.
4. Adjust the distance to the green pad.
5. Compare a trajectory that passes close to the towers with the central trajectory.

Questions:

- Why can't we rotate 90 degrees at the second gate?
- What happens if we advance too far?
- How can we confirm the direction before advancing?

## 9. Variable Valley — variables

The **Variable Valley** level introduces variables with a straight course of three gates at different altitudes. Instead of repeating numbers, the student names them and reuses them in commands.

Objective:

> Use variables for altitude and distance, fly through the three gates and land on the green pad.

Reference solution:

```python
from djitellopy import Tello

tello = Tello()
tello.connect()
tello.set_speed(100)
tello.takeoff()

altitude = 50
step = 50
distance = 150

tello.move_up(altitude)
tello.move_forward(distance)
tello.move_up(step)
tello.move_forward(distance)
tello.move_up(step)
tello.move_forward(distance)
tello.move_forward(distance)

tello.land()
tello.end()
```

Progression:

1. Fly the course with numbers written directly into the commands.
2. Replace the numbers with `altitude`, `step` and `distance`.
3. Change `altitude` to 100 and compare the result.
4. Ask for a new variable, for example `pad_distance = 150`, and use it on the last advance.
5. As an extension, turn the sequence into a `fly_gate(height, distance)` function.

Questions:

- Why is it better to use `distance` than to repeat `400` several times?
- What happens if we change `step` to 25?
- What should a variable's name explain? Give an example.
- What is the difference between a variable and an instruction?

Quiz answer: the first option — the drone climbs 100 cm instead of 50 cm, because `move_up(altitude)` reads the current value of the variable.

## 10. Conditional Canyon — conditionals

The **Conditional Canyon** level introduces `if`. The student reads altitude with `get_height()` and only climbs when below the target.

Objective:

> Check altitude before each gate, climb only when necessary and land on the green pad.

Reference solution:

```python
from djitellopy import Tello

tello = Tello()
tello.connect()
tello.set_speed(100)
tello.takeoff()

target = 150
if tello.get_height() < target:
    tello.move_up(target - tello.get_height())
tello.move_forward(150)

target = 200
if tello.get_height() < target:
    tello.move_up(target - tello.get_height())
tello.move_forward(150)

target = 250
if tello.get_height() < target:
    tello.move_up(target - tello.get_height())
tello.move_forward(150)

tello.move_forward(150)

tello.land()
tello.end()
```

Progression:

1. Perform the first climb with a fixed value and compare it with the `get_height()` reading.
2. Introduce `if tello.get_height() < target:`.
3. Reuse the same block before the three gates, changing `target`.
4. Discuss what happens if `target` is lower than the current altitude.
5. As an extension, add `else: print("Enough height")`.

Questions:

- Why does the block have to be indented?
- What happens if we use `>` instead of `<`?
- Why is it better to compute `target - tello.get_height()` than to always use `move_up(50)`?
- What other sensors could drive a decision?

Quiz answer: the first option — 150 is less than 200, so the drone climbs 50 cm.

## 11. Sensor Summit — while and sensors

The **Sensor Summit** level closes the path with `while` loops and sensor reading. The student climbs in small steps up to each gate, checking `get_height()` on every iteration.

Objective:

> Climb to each gate using `get_height()` in a `while` loop and land on the green pad.

Reference solution:

```python
from djitellopy import Tello
import time

tello = Tello()
tello.connect()
tello.set_speed(100)
tello.takeoff()

target = 150
while tello.get_height() < target:
    tello.move_up(50)
    time.sleep(0.1)
tello.move_forward(150)

target = 200
while tello.get_height() < target:
    tello.move_up(50)
    time.sleep(0.1)
tello.move_forward(150)

target = 250
while tello.get_height() < target:
    tello.move_up(50)
    time.sleep(0.1)
tello.move_forward(150)

tello.move_forward(150)

tello.land()
tello.end()
```

Progression:

1. Climb with a fixed number of steps and compare with the `get_height()` reading.
2. Introduce `while tello.get_height() < target:`.
3. Place `move_up(50)` and `time.sleep(0.1)` inside the loop.
4. Repeat for 150, 200 and 250, advancing to the next gate before climbing.
5. Discuss what happens if the condition never becomes false.
6. As an extension, print the height on every iteration with `print(tello.get_height())`.

Questions:

- Why is the condition checked before each climb?
- What happens if `move_up(50)` is left outside the loop?
- Why do we need `time.sleep()`?
- How can we avoid an infinite loop?
- What other sensors can drive the mission?

Quiz answer: the first option — if the height is already 150 and the target is 150, the condition `150 < 150` is false and the block does not run.

## 12. Sensors and conditionals

**Sensors** example:

```python
from djitellopy import Tello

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
tello.end()
```

Challenges:

- Climb to a target height using a loop and `get_height()`.
- Land if the battery is below a value.
- Print the height every second.

Example of a loop with a condition:

```python
import time

while tello.get_height() < 150:
    tello.move_up(20)
    time.sleep(0.2)
```

`time.sleep()` does not block the simulator and can be interrupted with **Stop**.

## 13. Continuous control

`send_rc_control(left_right, forward_backward, up_down, yaw)` sends values between -100 and 100. It must be called repeatedly in a loop:

```python
import time

for _ in range(20):
    tello.send_rc_control(0, 40, 0, 0)
    time.sleep(0.1)

tello.send_rc_control(0, 0, 0, 0)
```

Activities:

- draw a circle;
- fly a slalom;
- compare `move_forward()` with `send_rc_control()`.

## 14. Racing Circuit — loops and mission pads

The **Racing Circuit** combines everything that came before: a four-gate slalom down a corridor of towers, inside the metric pavilion. The gates are 150 cm apart and alternate right/left of the centre line; pad 2 (green) waits at the finish, 100 cm past the last gate.

### Reference solution

```python
from djitellopy import Tello

tello = Tello()
tello.connect()
tello.set_speed(100)
tello.takeoff()
tello.move_up(50)               # gate height: 150 cm

for gate in range(4):
    tello.move_forward(150)
    if gate == 0:
        tello.move_right(50)
    elif gate == 1:
        tello.move_left(100)
    elif gate == 2:
        tello.move_right(100)
    # gate 3: no correction needed

tello.move_forward(100)         # towards the finish pad

if tello.get_mission_pad_id() == 2:
    print("Finish confirmed!")
    tello.land()
else:
    print("Wrong pad:", tello.get_mission_pad_id())

tello.end()
```

### Progressive hints

- Sketching the route on paper first avoids swapped corrections: right 50, left 100, right 100.
- The drone keeps its heading for the whole course (it never rotates), so `move_right()` is always the same side.
- If the drone clips a tower, checking the drift with `get_mission_pad_distance_x()` helps to understand where it was.

## 15. Warehouse Inspection — survey pattern

The **Warehouse Inspection** is the capstone mission: four pallet racks form aisles A, B and C, and the drone must fly a survey pattern down aisle B — three gates, two box codes at its ends and a return to the loading dock (pad 1). It is the final test of everything: loops, precise turns, sensors and a confirmed landing.

### Reference solution

```python
from djitellopy import Tello

tello = Tello()
tello.connect()
tello.set_speed(100)
tello.takeoff()
tello.move_up(50)               # gate height: 150 cm

for _ in range(7):              # 700 cm to the aisle B entrance
    tello.move_forward(100)

tello.rotate_clockwise(90)      # align with the aisle
for _ in range(6):              # 600 cm to code A
    tello.move_forward(100)
print("Code A:", tello.get_mission_pad_id())   # 2

tello.rotate_clockwise(180)     # half turn
for _ in range(12):             # 1200 cm to code B
    tello.move_forward(100)
print("Code B:", tello.get_mission_pad_id())   # 3

tello.rotate_counter_clockwise(90)   # heading home
for _ in range(7):              # 700 cm towards the dock side
    tello.move_forward(100)
tello.rotate_counter_clockwise(90)   # align with the dock
for _ in range(6):              # 600 cm to the dock
    tello.move_forward(100)

if tello.get_mission_pad_id() == 1:
    print("Home!")
    tello.land()
tello.end()
```

### Progressive hints

- The drone never changes lane: it flies at 150 cm and at z = -50 cm (the aisle B line) the whole time.
- Turns add up: 90 (right) + 180 (half turn) - 90 - 90 = the heading home, flown as two legs: 700 cm and then 600 cm.
- The landing only counts on the dock pad — confirming `get_mission_pad_id() == 1` before `land()` is the mission's safety net.

## 16. Mission pads

Every level numbers the pads on the floor: **1** is the take-off helipad (with the "H") and **2** is the mission pad (green). The Tello downward camera detects a pad when the drone hovers above it, within ~1 m of its centre and below 2 m of altitude. Outside that zone, `get_mission_pad_id()` returns **-1**.

Available methods:

| Method | Returns |
|---|---|
| `get_mission_pad_id()` | detected pad id (number) or `-1` |
| `get_mission_pad_distance_x()` | signed east-west offset to the detected pad, in cm (positive = east) |
| `get_mission_pad_distance_y()` | altitude above the ground, in cm |
| `get_mission_pad_distance_z()` | signed north-south offset to the detected pad, in cm (positive = south) |

When no pad is detected, the distance methods raise a `TelloError` with a hint to approach the pad.

Example — fly from the helipad to the mission pad and confirm the ids:

```python
from djitellopy import Tello
import time

tello = Tello()
tello.connect()
tello.takeoff()
time.sleep(1)

print("Initial pad:", tello.get_mission_pad_id())   # 1 (helipad)

tello.move_forward(150)                              # towards the mission pad
time.sleep(0.5)
print("Mission pad:", tello.get_mission_pad_id())    # 2
print("X offset:", tello.get_mission_pad_distance_x(), "cm")
print("Height:", tello.get_mission_pad_distance_y(), "cm")

tello.land()
tello.end()
```

Challenges:

- centre the drone over the pad with a while loop using `get_mission_pad_distance_x/z()`.
- count how many pads the level has by flying over them.
- use the id in an if: only land when `get_mission_pad_id() == 2`.

## 17. Common errors and help

The editor marks the line and shows a hint. The console keeps the full traceback for reference.

| Error | Likely cause | Help |
|---|---|---|
| `SyntaxError` | missing parentheses, quotes, commas or `:` | check the marked line |
| `IndentationError` | blocks with different spacing | use 4 spaces per level |
| `NameError` | misspelled or undefined variable | confirm the name and its creation |
| `ModuleNotFoundError` | external package not available | use only the stdlib |
| `TelloError` | invalid command, drone stopped or out of range | check `takeoff()` and the limits |
| Timeout | long distance or repeated command | split into smaller steps |
| Crash | collision with a pillar or frame | **Reset Pos** and correct the route |

The **Stop** button interrupts the script. If the drone is flying, it lands automatically. **Reset Pos** restores the mission and the drone to the start.

## 18. Classroom management

- Each student can use their own browser; the code is stored in that browser.
- There are no accounts and no data is sent.
- To share a project, use **Download .py** and then **Open .py**.
- To clear the code on a workstation, change the example or clear the browser's `localStorage`.
- Progress and quizzes are kept in the browser's `localStorage`; the **Reset progress** button clears only progress, not code.
- The **API** button opens the reference of available methods.
- Autocomplete appears when typing `tello.`.

If Python does not load:

1. confirm that `public/pyodide/` was generated with `npm run setup:pyodide`;
2. confirm that the browser has JSPI;
3. reload the page;
4. check the development console.

## 19. Suggested assessment

| Criterion | Indicator |
|---|---|
| Sequence | The script executes the instructions in the correct order |
| Accuracy | The drone passes the gates without colliding |
| Variables | The student uses meaningful names and changes a value without duplicating commands |
| Conditionals and sensors | The student uses if/while and get_height() to adapt the flight |
| Debugging | The student identifies and fixes an error with the editor's help |
| Abstraction | The student uses a loop or function to avoid repetition |
| Verification | The student explains the quiz answer and the effect of changing a variable |
| Autonomy | The student consults the API and the hints before asking for the solution |

## 20. Current limitations

- Only the Python standard library is available.
- Video, swarms and `control_step(state, dt)` are not implemented.
- `input()` is not yet available.
- Python requires a modern browser with JSPI.
- The simulator is local; it does not replace the safety training needed to fly a real Tello.
- `move_down()` descends at most to 20 cm above the floor: the final touch-down is always done with `land()`, which is also what counts as the landing in the missions.

## 21. Real drone link (DRONE-LAB)

In the desktop application, the **Real drone** button on the Python Lab toolbar enables sending code to a physical DJI Tello. Student code does not change: the same `djitellopy` API works in the simulation and on the real drone.

### How it works

1. Connect the computer to the drone's Wi-Fi (the Tello network, `192.168.10.x`).
2. In the Python Lab, click **Real drone** — the app looks for the drone network and shows the link status plus telemetry (battery and height) in the footer.
3. Run the script. Every run in real-drone mode starts with a confirmation; after confirming, commands are sent to the drone over UDP (Tello SDK).
4. The **Stop** button interrupts the script and lands the drone if it is flying. Turning the mode off also lands the drone.

### Differences from the simulation

- Each real movement resolves after its estimated duration (distance/speed + safety margin), matching the simulation's behaviour; the same scripts work in both modes.
- `get_height()` uses the drone's telemetry; `get_mission_pad_id()` returns `-1` when no mission pad is visible.
- FPV video is not available in real-drone mode.
- Running the script in the simulation first, and on the real drone afterwards, is recommended.

### Real-flight limits (0.2.0)

- When the mode is enabled, the dialog asks for the **maximum room height** (250 cm by default, 100–1000 cm). Climbs beyond that value are blocked before reaching the drone, with a clear message in the console and an on-screen warning.
- Take-off is **blocked** when the battery is below 20 %, with the percentage shown in the message.
- The Python Lab levels fly below 250 cm; the **Free flight** levels marked as "simulation only" are large arenas, not meant for a real classroom.
- `takeoff()` only finishes when telemetry confirms the drone climbed and settled into a hover — it can take about 7 s, and the app shows the state in the status line and console ("taking off…", "waiting for the drone to climb…", "take-off confirmed"). Only after that is it safe to send rotations and moves. Once airborne, it hovers about **60 cm** above the ground (the simulation uses 100 cm). `get_height()` returns the height in centimetres.
- If a flight command's reply is lost, the lab confirms the motion from telemetry before repeating it: an executed rotation is never repeated, and a command the drone did not execute is resent once. The student sees "the drone was not ready — retrying the command…" or "the reply was lost, but the drone executed the command".
- The battery is watched in flight: a warning at 20 % and automatic landing at 15 %, before the Tello protects itself near 10 %.
- The Tello also heats up with repeated take-offs and landings and may land on its own (`error auto land`). The app shows the temperature in the status line, warns from ~75 °C and lands at ~82 °C; between consecutive flights, let the drone cool down. If the drone lands on its own, the console reports the battery and temperature at that moment.

### Outside the lab: tips for the real djitellopy library

When using the `djitellopy` library in your own scripts, outside the application, there are pitfalls the lab already avoids:

- Do not call `tello.end()` and then create another `Tello()` in the same process: `end()` deletes the library's global registry and the old object deletes it again when it is collected, causing `KeyError: '192.168.10.1'` on the next `connect()`. Keep the object references alive (or run each flight in a new process).
- Drone replies arrive in a shared queue; late or duplicated replies misalign the command sequence. In the lab, the backend drops replies with no pending command and never retransmits flight commands — in your own script, avoid resending `takeoff`/`land` when there is no reply: check the height with `get_height()` first.
- Whenever the drone stops responding to everything, power-cycle it and reconnect the Wi-Fi.

### No drone? Test mode

The app can start with a synthetic drone to demonstrate the full flow (link, confirmation, telemetry, stop) without hardware: `DRONE_LAB_MOCK_DRONE=1 npm run dev:desktop` (Linux/macOS) or `$env:DRONE_LAB_MOCK_DRONE='1'; npm run dev:desktop` (Windows PowerShell). With that variable set, the **Real drone** button also offers a "Test drone" option, which answers with synthetic telemetry.

### Safety

- The real drone never takes off without an explicit confirmation for each run.
- Keep the area clear and follow local regulations — the simulator does not replace real-flight training.
- Real-drone mode only exists in the desktop application (Linux, Windows and macOS); the button does not appear on the website.
