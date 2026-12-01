[🇬🇧 English](README.en.md) | [🇵🇹 Português](README.md)

# AERO-LAB

The AERO-SIM drone lab: the same application, now as an **offline desktop app** — for manual training and for learning Python programming, including sending code to a **real drone**.

**Current version: 0.2.0**

**New in 0.2.0 — reliable real-drone flights and room-scale missions**

- Rebuilt real Tello link: commands now leave from port 8889 (the port the drone answers), telemetry on port 8890, a clean session per run, no flight-command retransmission and re-sync after timeouts. The real drone flew and landed across consecutive runs without restarting the app.
- **Configurable room ceiling**: the Real drone dialog asks for the maximum room height (250 cm default) and blocks climbs above it before reaching the drone; take-off is blocked below 20 % battery.
- **Python missions redesigned at classroom scale**: altitudes of 150–250 cm and courses of 6–16 m, with lessons, hints, quizzes and the teacher guide updated.
- `tello.end()` closes the session cleanly (landing if needed) so a new script can run right away.
- Free-flight levels are marked as "simulation only" in the level picker.

⬇️ **Download (Linux, Windows and macOS):** [Releases](https://github.com/franc-pedro/Aero-Sim/releases)
🔗 **Demo web version (AERO-SIM):** https://franc-pedro.github.io/Aero-Sim/

## What it includes

- Everything the AERO-SIM web offers: Manual mode with keyboard, gamepad and touch controls; the metric test arena; three cameras (follow, orbit and FPV); the FPV-style telemetry HUD; **Light** and **Dark** themes.
- **Offline desktop app**: executables for **Linux (AppImage)**, **Windows (EXE)** and **macOS (DMG)** — no backend, no CDNs, no internet connection.
- **Real drone code**: in the Python Lab, the **Real drone** button sends student code to a **DJI Tello** over Wi-Fi, with a confirmation before each run, automatic landing on Stop and a **real-time telemetry mirror** (the 3D drone on screen follows the physical drone).
- **Hardware-free test drone**: with `AERO_LAB_MOCK_DRONE=1`, real-drone mode works with a synthetic drone — ideal for demos and lesson prep.
- **9 Python missions** with lessons, quizzes, progressive hints and local progress tracking, running on Pyodide (100 % local Python).
- Interface in **English** and **Português (PT)**.

## Requirements

- Linux, Windows 10+ or macOS. Nothing else: the executable includes everything (runtime, Python and the simulator assets).
- For the real drone: a DJI Tello and the computer connected to the drone's Wi-Fi.

## Installation

Download the executable for your system from the [Releases](https://github.com/franc-pedro/Aero-Sim/releases):

| System | File |
|---|---|
| Linux | `AERO-LAB-x.y.z.AppImage` |
| Windows | `AERO-LAB Setup x.y.z.exe` |
| macOS | `AERO-LAB-x.y.z.dmg` |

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

The production build is generated in `dist/` and includes Pyodide locally. To test real-drone mode without hardware, start with `AERO_LAB_MOCK_DRONE=1` (Linux/macOS) or `$env:AERO_LAB_MOCK_DRONE='1'` (Windows PowerShell).

## Documentation

The teacher's guide and the mission solutions are in [`docs/python-lab.en.md`](docs/python-lab.en.md).

## Development Notes

This project is **still in development** (not a final release yet) and is subject to continuous change. Your feedback is not only welcome but essential; thank you for contributing.

During its construction, AI tools were used to assist with code generation, test writing and part of the documentation, with everything reviewed and validated manually.


## License

AERO-LAB code is released under the **MIT license** [`LICENSE`](LICENSE).

Third-party libraries keep their respective licenses; see [`THIRD_PARTY_NOTICES.en.md`](THIRD_PARTY_NOTICES.en.md).
