# GPS field test report

STATUS: NOT RUN. No physical-device GPS test of the map or tracking has been done. Nothing below is a result.

## Procedure (owner)
Build: `cd apps/mobile; npx eas-cli build --profile development --platform android`, install it, then `npx expo start --dev-client --clear`.

For each test record: device model, OS version, permission level (while-in-use / always), duration, reference distance (from a measured track, not OSM length), recorded distance, error %, GPS interruptions, battery change, app interruptions, whether the map and recovery behaved.

1. Stand still outdoors for 10 minutes: distance should stay near zero.
2. 100-500 m walk: the route follows the real path; start and current markers are right.
3. About 1 km reference walk.
4. Longer walk with a pause and resume: no distance and no straight line across the pause.
5. Lock the screen for the whole walk, then switch to another app and back.
6. No data (aeroplane mode with GPS on): recording continues and the route-only view shows; the map recovers when data returns.
7. Revoke location permission mid-walk: the journey is marked interrupted and the data is kept.
8. Force-stop and reopen: recovery shows an honest gap.
9. Multi-hour Govardhan Parikrama.

| Test | Device / OS | Reference | Recorded | Error | Notes |
| --- | --- | --- | --- | --- | --- |
| (none run) | | | | | |
