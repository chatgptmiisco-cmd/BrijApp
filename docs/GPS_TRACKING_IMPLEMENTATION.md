# GPS tracking implementation (audit, 2026-11-27)

Already in the app (kept, not rewritten): shared Location Coordinator with purpose leases (`core/location/lease-registry.ts`, `location-coordinator.ts`), one expo-location background task defined at module scope (`location-task.ts`), the validation pipeline in `packages/tracking-core` (accuracy, jumps, drift, out-of-order and duplicate fixes), durable per-batch SQLite transactions, the session state machine with launch recovery (`features/yatra/session-machine.ts`, `yatra-recorder.ts`), pause starting a new segment, honest interruption labelling, and segment-aware route drawing.

Added: the MapLibre presentation layer (see MAP_CONFIGURATION.md). It adds no location watcher.

Sampling today: `timeInterval` 5 s, `distanceInterval` 5 m, High accuracy, Fitness activity type. These are HYPOTHESES from the specification, not tuned on field data.

Not done: a one-shot current-location marker on the idle Yatra screen (needs a foreground-permission flow decision); sacred-place markers (no reviewed place catalogue in the app yet); a `subscribe/status` API on the coordinator for Shravan and Passport consumers; Android battery-optimisation guidance; iOS verification.
