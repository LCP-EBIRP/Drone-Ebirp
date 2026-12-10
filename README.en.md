[🇬🇧 English](README.en.md) | [🇵🇹 Português](README.md)

# DRONE-LAB

The DRONE-EBIRP drone lab: the same application, now as an **offline desktop app** — for manual training and for learning Python programming, including sending code to a **real drone**.

**Current version: 0.2.2**

⬇️ **Download (Linux, Windows and macOS):** [Releases](https://github.com/LCP-EBIRP/Drone-Ebirp/releases)
🔗 **Demo web version (DRONE-EBIRP):** https://LCP-EBIRP.github.io/Drone-Ebirp/

## What it includes

- Everything the DRONE-EBIRP web offers: Manual mode with keyboard, gamepad and touch controls; the metric test arena; three cameras (follow, orbit and FPV); the FPV-style telemetry HUD; **Light** and **Dark** themes.
- **Offline desktop app**: executables for **Linux (AppImage)**, **Windows (EXE)** and **macOS (DMG)** — no backend, no CDNs, no internet connection.
- **Real drone code**: in the Python Lab, the **Real drone** button sends student code to a **DJI Tello** over Wi-Fi, with a confirmation before each run, automatic landing on Stop and a **real-time telemetry mirror** (the 3D drone on screen follows the physical drone).
- **Hardware-free test drone**: with `DRONE_LAB_MOCK_DRONE=1`, real-drone mode works with a synthetic drone — ideal for demos and lesson prep.
- **9 Python missions** with lessons, quizzes, progressive hints and local progress tracking, running on Pyodide (100 % local Python).
- Interface in **English** and **Português (PT)**.

## Requirements

- Linux, Windows 10+ or macOS. Nothing else: the executable includes everything (runtime, Python and the simulator assets).
- For the real drone: a DJI Tello and the computer connected to the drone's Wi-Fi.

## Installation

Download the executable for your system from the [Releases](https://github.com/LCP-EBIRP/Drone-Ebirp/releases):

| System | File |
|---|---|
| Linux | `DRONE-LAB-x.y.z.AppImage` |
| Windows | `DRONE-LAB Setup x.y.z.exe` |
| macOS | `DRONE-LAB-x.y.z.dmg` |

The installer is unsigned: on Windows, SmartScreen may ask for "More info" → "Run anyway"; on macOS, right-click → "Open" on the first launch.

## Local development

Requires Node.js `^20.19.0` or `>=22.12.0`.

```bash
npm install
npm run dev           # web (browser)
npm run dev:desktop   # desktop (Electron, includes the build)
npm run build
npm run check:i18n
npm run dist:linux    # AppImage
npm run dist:win      # EXE (Windows)
```

The production build is generated in `dist/` and includes Pyodide locally. To test real-drone mode without hardware, start with `DRONE_LAB_MOCK_DRONE=1` (Linux/macOS) or `$env:DRONE_LAB_MOCK_DRONE='1'` (Windows PowerShell).

## Documentation

The teacher's guide and the mission solutions are in [`docs/python-lab.en.md`](docs/python-lab.en.md).

## Development Notes

This project is **still in development** (not a final release yet) and is subject to continuous change. Your feedback is not only welcome but essential; thank you for contributing.

During its construction, AI tools were used to assist with code generation, test writing and part of the documentation, with everything reviewed and validated manually.


## License

DRONE-LAB code is released under the **MIT license** [`LICENSE`](LICENSE).

Third-party libraries keep their respective licenses; see [`THIRD_PARTY_NOTICES.en.md`](THIRD_PARTY_NOTICES.en.md).
