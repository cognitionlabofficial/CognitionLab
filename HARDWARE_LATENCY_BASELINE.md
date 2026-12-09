# Hardware Latency Baseline — 3 December 2026

Measurements supplied from XbitLabs at a 60 Hz display refresh rate.

## Mouse

- Time: 20:32:04
- Quick check: 20 clicks
- Click arriving to screen: **24 ms**
- Handling: **0.6 ms**
- Waiting for frame: **6.9 ms**
- One refresh: **17 ms**
- Excluded by the test: physical mouse latency and monitor processing

## Keyboard

| Time | Presses | Key arriving to screen | Handling | Waiting for frame | One refresh |
|---|---:|---:|---:|---:|---:|
| 20:48:35 | 20 | 25 ms | 0.5 ms | 8.2 ms | 17 ms |
| 20:48:52 | 20 | 27 ms | 0.6 ms | 9.5 ms | 17 ms |
| 20:49:24 | 20 | 25 ms | 0.4 ms | 8.0 ms | 17 ms |

The physical keyboard and monitor processing are excluded.

## Interpretation for Cognition Lab 2.0

The keyboard mean is **25.67 ms** (range 25–27 ms); the mouse result is
**24 ms**. These are useful end-to-end click/key-to-screen reference
measurements at 60 Hz.

They are **not** direct measurements of Cognition Lab's
`input_matrix_lag_ms` calibration term. The application compensates:

```text
rt_bio = event.timeStamp - t_paint
         - (frame_interval_ms / 2) - input_matrix_lag_ms
```

Use the in-app Calibration Console to measure the current display and set
the input-matrix term. Do not replace the default solely from these totals:
device-internal latency and monitor processing remain outside these tests.
