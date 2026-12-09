# Cognition Lab 2.0

Twenty short games for testing reaction time, memory, attention and reasoning — a local-first
desktop app built with Tauri 2, Rust and React.

Everything runs on your own machine. No account, no server, no network calls. Your results are
stored in a local SQLite database and nowhere else.

![Inhibitory Strobe countdown](docs/screenshot-inhibitory-strobe.png)

## Download

Grab the latest Windows build from the [Releases](../../releases/latest) page.

- **`CognitionLab2_2.0.0_x64-setup.exe`** — run the wizard, open from the Start menu.
- **`CognitionLab2.exe` + `WebView2Loader.dll`** — portable, keep the two files in the same folder.

The build is not code-signed, so SmartScreen may show an "unknown publisher" prompt.
Microsoft WebView2 is required; it ships with Windows 11 and most updated Windows 10 machines,
and the installer will fetch it if it is missing.

## The games

Each game adapts its difficulty as you play. Twenty of them, grouped by what they lean on:

| Vector | Games |
|---|---|
| Speed | E01 Inhibitory Strobe, E02 Saccadic Precision, E03 Executive Task-Switching, E04 Kinetic Pursuit, E17 UFOV 360 |
| Compute | E05 Quad-Modal N-Back, E06 Mental Register Machine, E08 Complex Span, E18 Subitizing Overclock |
| Fluid IQ | E07 Relational Matrices, E19 Spatial Rotation & Fold |
| Social & Memory | E09 Persona Encoding, E10 FACS Flash, E11 Social Topology, E12 Forensic Scene |
| Logic & Reasoning | E13 Minimax Search, E14 Bayesian Updating, E15 Fallacy Interrogator, E16 First-Principles Diagnostics, E20 Brier Wagering |

Every game card has an **INFO** button with instructions, and a **PRACTICE** option that lets you
play without touching your rating. Where a game has left/right answers it uses **A** and **D**,
not the arrow keys.

## What is in the box

- Adaptive staircase difficulty per game, Glicko-2 ratings, FSRS scheduling and Brier calibration.
- Text and audio stimuli generated procedurally — no asset packs, no model downloads.
- Reaction times measured against the post-paint frame, with a calibration console for display
  and input latency.
- Session history, per-game telemetry and a daily five-stage workout.

## Building from source

```bash
npm install
npm run dev          # browser build, persists to localStorage
npm run build        # type-check and production bundle
cd src-tauri
cargo check
cargo test
```

For the desktop build you need the Rust toolchain and Tauri's platform prerequisites. Then:

```bash
npm run tauri build
```

The browser build swaps in a `localStorage` persistence adapter, so it is fully usable without
the Rust backend.

## Your data

The desktop app writes to `%LOCALAPPDATA%\CognitionLab2\cognition_lab.db`. Delete that file to
reset your history. The browser build uses `cognition-lab-2:database:v1` in local storage.
Nothing is uploaded anywhere.

## A note on scope

These are focus and reaction-time exercises, not a medical device. They are not a diagnostic
tool and there is no claim here that they improve anything beyond getting better at the games
themselves.

## Licence

MIT — see [LICENSE](LICENSE).
