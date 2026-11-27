# ADR: MapLibre + OpenFreeMap for maps

Status: accepted (implementation in progress, not device-verified)

## Decision
- Render maps with `@maplibre/maplibre-react-native` 11.5.1 and the OpenFreeMap "liberty" style (OpenStreetMap data, no API key, no cost).
- Compatibility checked 2026-11-27: peer deps expo >=54, react >=19.1, react-native >=0.80. The project is Expo 58, React 19.3, RN 0.88 (New Architecture), so v11 is supported.
- Config plugin `@maplibre/maplibre-react-native` added to `app.config.ts`. It needs a NEW native build; it cannot run in Expo Go or arrive by OTA update.
- No Google/Mapbox SDK, no paid routing or geocoding.

## Architecture rule
The map is presentation only. GPS comes from the shared Location Coordinator, is validated by `tracking-core`, stored in SQLite, and distance/duration are computed there. `JourneyMap` only READS stored points (`loadTrace`). It starts no location watcher. If MapLibre is missing or the style fails to load, `JourneyMap` shows the route-only canvas (`TrackTrace`) from the same stored points; recording and the Pause/Finish controls are unaffected.

## Consequences
- OpenFreeMap has no uptime guarantee: every map surface has the fallback above.
- The tile provider sees ordinary map requests (the viewer's IP address and the tiles for the area viewed). Map access is not anonymous.
- Offline basemap downloads are NOT offered (see OFFLINE_MAP_POLICY.md).
