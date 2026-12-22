# App heartbeat (live activity, last used, installed or not)

Status: implemented, unit-tested (12 tests), typechecked. NOT applied, NOT deployed, NOT tested on a phone.

## What it does
While the app is open it sends a small "heartbeat" to Supabase: on start, whenever the app goes to the foreground or background, and every 5 minutes while open. Each phone is one row in `public.app_installs`.

## Automatic (owner decision, 2026-12-17)
The heartbeat runs automatically for every install, with no setting and no sign-in. Privacy screen text states that a basic activity signal is sent. The privacy policy and the Play Data Safety form (device or other IDs, app activity) must be updated before release. The Anonymous usage statistics toggle is unrelated and still controls only future feature analytics.

## What is sent
Random app ID (created on the phone, not linked to an account), platform, app environment, app version, OS version, state (active/background), and the push token only if push is on. No user id, name, phone number, location or anything written.

## Status meanings (`app_install_status`)
- live: active and seen in the last 7 minutes
- used_today / used_this_week: last active within 24 h / 7 days
- idle: seen, but not active recently
- silent_30_days: no heartbeat for 30 days (probably uninstalled or stopped using it)
- uninstalled: the push service reported the token dead (only for phones with push on)

"Installed or not" is inferred. There is no way to be told about an uninstall directly.

## Queries (Supabase SQL editor, service role)
    select * from public.app_install_summary;
    select * from public.app_install_status order by last_seen_at desc;

## Setup
1. Apply `supabase/migrations/20261219000000_app_heartbeat.sql` in the SQL editor (do not use `db push`: it would apply other pending migrations).
2. Redeploy: `npx supabase functions deploy send-push --no-verify-jwt --project-ref dptvnpbwbmyjwydqevyh`
3. Build a new app (preview) and turn on Anonymous usage statistics.

## Limits
- Anonymous RPC can be spammed with random IDs (no rate limit yet).
- iOS Keychain may keep the app ID across a reinstall.
- No retention policy for `app_installs` yet (spec suggests 90 days for raw events).
- Push receipts are not checked, so uninstall detection via push is partial.
