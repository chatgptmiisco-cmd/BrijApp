# Offline map policy

OpenFreeMap limits (taken from the owner's brief on 2026-11-27; re-read https://openfreemap.org/tos/ before any change): 3,000 tiles and 50 MB per download, 4 parallel requests, a unique User-Agent.

Decision: offline basemap downloads are DISABLED (`offlineDownloads: false`). MapLibre has an `OfflineManager`, but it has not been shown to enforce the tile count, size and concurrency limits on Android and iOS, or to include fonts and sprites in a pack. A region must never be shown as "offline ready" unless that is proven.

What is designed to work offline (code-level, not yet device-verified): GPS recording, distance, duration, storage and Pause/Resume/Finish use no network. With no basemap, `JourneyMap` shows the route-only canvas drawn from stored points. Tiles already viewed may appear from the SDK's normal cache; that is not a guarantee.

Open work: a compliant source (self-hosted tiles or a licensed regional package) and an enforceable limit check. This needs an owner decision.
