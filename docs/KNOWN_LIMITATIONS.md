# Known limitations, open decisions and specification conflicts

Last updated: 2026-11-26 (Phase 01). Entries are removed only when resolved with evidence.

## A. Owner decisions / external dependencies still open

| Item                                                   | Blocks                       | Notes                                                                                                                             |
| ------------------------------------------------------ | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Final bundle ID / package name, brand and domain       | Store submission, deep links | `com.merabrij.app` is a placeholder (ADR-005). Spec §29.5 notes a similar app name already exists.                                |
| Apple Developer account / macOS access                 | iOS build and verification   | iOS cannot be built or run on this Windows machine. Phase 01 iOS exit evidence is **NOT RUN**. EAS cloud builds need the account. |
| EAS project (`projectId`, `updates.url`)               | OTA updates, EAS builds      | EAS CLI is signed in on this machine, but no project is linked; nothing was created or built in the cloud.                        |
| SMS/OTP provider (India DLT sender/template)           | Phase 03 real OTP            | OTP integration stays explicitly blocked until chosen.                                                                            |
| Map provider (ADR-008)                                 | Phase 06 map display         | Recording is map-independent by design.                                                                                           |
| Supabase projects (staging/production), hosting region | Phase 04 non-local backend   | Docker and Supabase CLI are not installed here; local Supabase (Phase 04) needs Docker Desktop.                                   |
| Brand fonts, icons, splash, illustrations              | Phase 02                     | Icon/splash are now an original, generated peacock-feather-and-flute design (`tools/generate-icons.py`, updated 2026-12-22 by owner request to rest the feather on the flute, replacing the feather-alone mark) — **a first draft for owner approval, not final branding**. Verified only by rendering the script's output and checking it against the Android adaptive-icon safe zone (a circular mask) with a script; not viewed on a real device or in an app store listing. Fonts/art need licensing (see CONTENT_ASSET_REGISTER.md).                 |
| Radha-Krishna painting licence                         | Any public build             | Owner-supplied, source unknown. Treated as placeholder until cleared.                                                             |
| Surveyed place coordinates, story scripts, narration   | Phases 05, 07, 08            | None exist. Development fixtures will be labelled synthetic.                                                                      |
| Real coordinators, moderators, verified NGOs           | Phases 10–11 real pilots     | Features stay private/synthetic until authorised operations exist.                                                                |
| Legal/finance/store/provider approvals for donations   | Phase 12 live money          | Sandbox/UI only; live donations disabled.                                                                                         |
| Hindi/Hinglish/**Gujarati** copy review                             | Public release               | Phase 02 copy is an assistant-written draft; spiritual terms need native-speaker review.                                          |
| Local-database encryption                              | Privacy review               | Not implemented (ADR-004).                                                                                                        |

## B. Phase 01 technical limitations

- **Real-device evidence.** See `docs/DEVELOPMENT_PROGRESS.md` for exactly which platform checks were
  executed. Anything not listed there has **not** been run. No physical phone has been used.
- `npm audit` reports 3 moderate advisories (a `minimatch` ReDoS reached through `expo` →
  `@expo/fingerprint`, build tooling only, not shipped in the app). The suggested "fix" downgrades
  Expo to SDK 52, which is rejected. Re-check on each Expo patch release.
- ESLint is pinned to 9.39 because `eslint-plugin-react` does not yet support ESLint 10 (ADR-006).
- The Phase 01 screen is an **internal diagnostics screen**, not product UI. It must be replaced in
  Phase 02 and never reach a public build.
- Android permissions: production builds request only `INTERNET` and `VIBRATE`. Location, audio,
  notifications, camera and background modes are deliberately NOT configured yet (added in the
  phases that need them, with contextual explanations).
- The Hermes/New-Architecture runtime and `expo-sqlite`'s bundled SQLite version were not exercised on
  iOS. Migration SQL avoids features newer than SQLite 3.35 (no `STRICT` tables).
- Pure-logic tests run on Node, not on Hermes. `atob` (used by key detection) exists on both, but
  on-device behaviour must be confirmed by the diagnostics screen and Phase 03 checks.

## C. Specification conflicts to resolve with the owner (not silently chosen)

Found while reading `PRODUCT_SPEC.md`, `ARCHITECTURE.md` and `ROADMAP.md`. Until resolved, the
implementation follows the precedence in the owner's prompt (latest prompt > roadmap > spec >
architecture).

1. **Bottom tabs.** Spec §4.2: Home | Yatra | Parivar | Seva | Profile. Architecture ADR-017, roadmap
   Phase 02 and the owner's prompt: Home | Explore | Yatra | Parivar | Profile. **Following the
   prompt (Explore tab; Seva reached from Home).** Seva therefore has no tab of its own.
2. **Palette.** Spec §4.1 vs the owner's four-theme sheet. Following the owner's sheet (ADR-003).
3. **Two payment/NGO models.** V1 (`payment_orders`, `seva_organisations`, `partner_verifications`,
   `seva_opportunities`, `/payments/orders`) and V2 (`donation_orders`, `ngo_applications`,
   `seva_campaigns`, `/v2/campaigns/{id}/donation-orders`) coexist; spec §28.1 says only "extend the
   shared payment model if possible". Phase 04/11/12 must pick one canonical schema and record it as an ADR.
4. **API "v2" naming** denotes the spec version, not an API breaking change; decide a real API
   versioning scheme in Phase 04.
5. **Gap rule vs displacement filter (spec §7.5).** A >60 s gap breaks a segment, but a 5–10 m
   displacement filter produces no callbacks while a pilgrim rests. Resting must not be classified as
   an interruption. To be settled with field data in Phase 05.
6. **Speed outlier threshold 3.5 m/s** would filter cyclists, which §23.1 says are supported.
7. **Battery gates inconsistent:** ≤15 points/4 h (Yatra) vs ≤8 points/hour (combined).
8. **Shravan field-gate statistics.** 30 negative encounters cannot demonstrate a ≤2% false-trigger
   rate (zero failures in 30 only bounds it near 10%); about 150 clean negatives are needed.
9. **Quiet hours (21:00–08:00) vs user-set dawn reminders** (Sankalp, parikrama). User-scheduled
   reminders must be exempt from the default quiet window.
10. **Foreground-service notification text** ("accurately reflects active purposes") vs "no religious
    activity on the lock screen". Use neutral wording by default.
11. **SEV-07 occasion reminders** may hold children's dates despite the adults-only stance.
12. **Sankalp seva credit:** `ATTENDED` vs `COMPLETED` states and the dispute window are undefined (SAN-T05).
13. **"Mandali"** communities appear in later sections but §8 models only city communities.
14. **Retention table (§15.1)** omits passport visits, sankalp logs, listening history, NGO evidence.
15. **Admin-less operations (roadmap):** real content, moderation and NGO verification before Phase 17
    need an authorised scripted workflow that still honours two-person approval and audit.
16. **Notifications infrastructure** is scheduled in Phase 13 but needed by Phases 09–10; it is pulled
    forward (local reminders in Phase 09, push registration when Parivar needs it).
17. **DPDP gazette citation (R5)** is unverified; counsel must confirm.

## D. Honest platform limits (carried from the spec)

GPS measures device movement, not worship. No claim is made that recording survives force-stop,
reboot or aggressive OEM battery management; recovery is honest gap-labelling. Background location
and background audio behaviour will be validated on real devices in Phase 05/16 before any claim.

## E. Yatra recording — device-only risks (Phase 06)

- Background location, the foreground-service notification and boot behaviour are **unverified on any
  device**. The Android manifest gains `ACCESS_BACKGROUND_LOCATION`, `FOREGROUND_SERVICE_LOCATION`,
  `POST_NOTIFICATIONS` and (from the task manager) `RECEIVE_BOOT_COMPLETED`. Google Play requires a
  background-location declaration and a justification video before release (owner/legal step).
- iOS permission strings are English only until localised `InfoPlist` strings are added (Phase 15).
- Tracking thresholds (5 s / 5 m sampling, 60 s gap, 30 m rest radius, 3.5 m/s speed limit, accuracy
  bands) are hypotheses; the 2 km synthetic-walk accuracy test is not field evidence.
- No map, no photos, no image share card yet; sharing is a text message with a preview.
- Reminders for Sankalp and notification infrastructure are still not built.

## Functionality-first round 1 (2026-11-27)

- **Export size:** the export is shared as text through the system share sheet. Above roughly 600,000 characters the raw GPS
  points are left out and the file says how many (`journeyPointsOmitted`). A full export needs a file-sharing module (native,
  new build).
- **Yatra credit:** a journey is credited only if a linked, active goal exists when it is saved. Journeys saved earlier are not
  back-credited; a goal paused at save time is not credited. The server `sankalp_definitions` table has no `credit_source`
  column yet and the sync mapper does not send it (needs a server migration when sync is enabled).
- **Local deletion** removes data on this phone only; it does not touch the cloud account (use Profile > Privacy > Delete
  account for that; see below). The external web deletion URL required by the stores is not built.


## Journey photos
- Local only: not backed up or synced, so they are lost with the phone. Not included in the export file.
- Not device-verified; needs a new development build.

## Maps
- Needs a new native build; older development builds show the route-only view.
- OpenFreeMap has no uptime guarantee and sees the viewer IP and the areas viewed. Dark themes use the light style for now.
- No offline basemap downloads (provider limits cannot be enforced; see OFFLINE_MAP_POLICY.md).
- Map labels come from OpenStreetMap data and are not translated or reviewed by Mera Brij.
- GPS sampling values are untuned hypotheses; no field evidence yet.

- Sacred-place markers need a reviewed catalogue (names per language, coordinates, reviewer); until then the map shows none.
- Coordinator consumers: the fix bus runs only in the app JS runtime; a cold background runtime has no Shravan/Passport consumers.
- Expo packages are 8 patch versions behind the 58.1 set (expo install --check).

## Shravan / Passport previews
- Development builds only; staging and production show "not available". The test tone is not content. QR scans cannot be verified until the server verifier and partner public keys exist; a scan is never a visit.
- Listening history and scans are local only (not synced, not yet in the data export file).

- The share image has no unit test (it is native capture); the route outline uses the same tested projection as the route-only view.

- Passport manual visits are dev-only; a visit is a memory, never proof of presence.
- Goal edits do not rewrite history: past periods are judged against the new target when shown.

## Shravan sample stories
- Unreviewed placeholder text; replace with reviewed scripts and rights-cleared recordings. Phone voices vary by device and language; Gujarati and Hindi voices may need installing. Background/locked-screen speech is not guaranteed.

## Content library
- Content added in the Content manager is local to one phone, in dev builds only; there is no sync, review or publishing. Sample content is placeholder text and invented organisations. Joining, attending and interest in the Parivar/Seva previews are not real and notify nobody.
- No audio pack support: stories are read by the phone voice.

## Screen refactor
- Thumbnails are the app's own illustrations, not photographs. Shravan length is an estimate. Parivar/Seva actions are local-only. Explore, Yatra, History, Sankalp, Home and Profile are not yet re-laid-out to the mockups.

## Premium UI
- Artwork is still mostly vector; only one painting exists. No screenshot comparison with the references has been done. Several reference features are intentionally absent (see docs/design/DESIGN_SYSTEM.md).

- Explore shows no distances, routes or map. The new maroon is not yet in the native splash screen or notification accent (native rebuild). Visual match with the references is unverified.

## Phone one-time-code login
- Implemented client-side and as a Supabase Edge Function; NOT deployed, NOT tested against the live project or on a device. Unit tests use a fake auth client only; the Edge Function has no test and has never run. No code has been sent to a real phone.
- Design: Supabase Auth (Brij's own project) generates and checks the code; the Send-SMS hook `supabase/functions/send-whatsapp-otp` delivers it on WhatsApp through Meta's Cloud API. Kundali AI's server and database are NOT used. Supabase's Phone provider was DISABLED when last checked, and the hook, its secrets and an approved WhatsApp template are not set up, so login and sign-up report an error until the owner does that.
- WhatsApp needs a Meta Cloud API access token, phone-number id and an approved authentication/utility template under the SAME WhatsApp Business Account (a template approved for another business cannot be reused). The owner must supply these as Supabase secrets; none are in the repo. WhatsApp-only delivery means people without WhatsApp cannot sign in.
- Login refuses a number with no account ("sign up first"); sign-up (name + mobile) creates the account, and on an existing number just signs that person in. The optional email field was removed from sign-up because nothing stores it (needs a schema change), and the password field was dropped. Email+password, Google and password reset are not connected and say "unavailable". The Terms checkbox links to the Privacy screen; there is no separate Terms document.
- Signing in switches to a separate local owner. Journeys, sankalps and other guest data stay under the guest owner and are NOT merged or shown after login; they return on log out. The confirmed guest-merge screen is not built.
- Only the refresh token and user id are kept in the secure store (only if "Remember me" is on); the Supabase session is not restored on restart, expiry is not detected, and cloud sync still runs as anonymous.
- Login and log out are refused while a journey is being recorded.
- New hi/hinglish/gu strings need native-speaker review.
- Owner decision (no guest role): the app now requires a signed-in account. After the splash (and first-run onboarding) a signed-out person goes to Login; the tab screens redirect there too. This reverses PRODUCT_SPEC's browse-as-guest rule. Because sign-up is not connected yet, a person with no existing Kundali AI account cannot get into the app. A hidden local guest container still exists internally only to hold pre-login data; it is never offered to the user.

## Profile name and photo
- The name and profile photo are kept only on this phone (name in local preferences, photo as a 512 px JPEG with metadata removed in the app's document folder, per account owner). They are not uploaded or synced and are lost if the app data is cleared. The phone number cannot be edited (it is the login). The default picture is a painted sunrise, lotus and feather, not a photo of a person. Not verified on a device; new hi/hinglish/gu strings need native-speaker review.

## Cloud save to the person's own Supabase account (2026-12-08)
- Owner decision: data is saved to Supabase. Built (push only, NOT tested against the live project or on a device; the queue-building logic has unit tests): after sign-in the app queues and sends consent events, sankalps and their events, every SAVED journey (manual or GPS, with route points in batches of 200) and the profile name, through the durable outbox. It re-runs at app start, when the app returns to the front, every minute, and after saving a journey/sankalp entry.
- Saved to the cloud: `consent_events`, `sankalp_definitions`, `sankalp_events`, `yatra_sessions`, `yatra_points`/`yatra_segments` (via `upload_yatra_batch`), `profiles.display_name`.
- NOT saved to the cloud yet: journey photos and the profile photo (no storage bucket), Passport visits and QR scans, Shravan listening history, Content-manager items, Parivar/Seva choices, theme/language preferences, and edits made after a journey was first queued (journey name/note edits, sankalp edits other than a new version).
- Not built: restoring data on a new phone or after reinstall (nothing is read back), deleting cloud data when "Delete my data" is used (that remains local-only by design; see Account deletion below for the cloud equivalent), conflict handling between two phones. A rejected item is parked as "needs attention" and not shown in the UI yet.
- Data made before sign-in stays under the old guest owner and is not uploaded (no merge flow).
- Consent removed (owner decision 2026-12-08): there is NO "save to my account" consent step any more (prompt and Privacy switch removed; the app sends without checking). This reverses the earlier privacy design and PRODUCT_SPEC AUTH-04 for cloud data, including route points. Server side: migration `20261208100000_cloud_save_without_consent_gate.sql` makes `has_consent('cloud_backup')` mean "signed in". It is written but was NOT applied to the project at the time of writing (apply with `npx supabase db push --remote`); until it is applied the database still refuses uploads that have no consent record. Analytics/marketing consent is unchanged. Legal review of storing location data without a consent step is the owner's responsibility.

## Always-on location: nearby places and daily distance (2026-12-08)

Owner request: track location all the time, also with the app closed, to add up distance and suggest the
places of the town the person is in. Built as an opt-in switch (Profile > Nearby places and distance),
off until the signed-in person turns it on after reading the explanation on that screen.

- **Not tested on any phone.** The background task, the foreground-service notification and the OS
  permission flow behave differently across Android versions and makers' battery settings. Nothing here
  claims it survives them. Real-device testing is required (drive/walk with the screen locked and the app
  swiped away; repeat on at least one Xiaomi/Oppo/Vivo/Samsung phone).
- **"App closed" means swiped away, not force-stopped, and not after a restart.** While it is on, Android
  shows a permanent notification (required for a foreground service). If the person force-stops the app,
  or the phone restarts, nothing runs again until the app is opened once (the app restarts it on launch
  and whenever it comes to the front). Android 14 and many makers also limit background work.
- **Town centres and radii are approximate** (`core/presence/regions.ts`), written from general knowledge,
  not surveyed or checked on site. They only choose which town's suggestions to show.
- **Temple lists (added 2026-12-08):** the owner's 44 Braj towns are in `core/presence/braj-towns.ts`, with
  a built-in temple list for the towns where I was confident of the names (names only, English and Hindi;
  Gujarati and Hinglish show the English name). Many small towns have an EMPTY list because no name was
  confident enough: that means "not added", not "none". All temple names and all town centres were written
  from general knowledge and are NOT reviewed by a local person; the app says so on the page. Only 15 towns
  have a centre, so only those can be recognised from the phone's location; the rest appear on the Braj towns
  page only. Places added to the place library (samples only in preview builds) are merged in.
- **Brij Towns pages (2026-12-08):** Explore has a Brij Towns row, one banner (the town you are in, or the
  Brij Towns invitation), "Places in <town>" and "Sacred Places Near You" (places of the nearest towns, never
  the current one). Pages: `/brij-towns`, `/town`, `/nearby`, `/temple`. There are NO photographs: every town and
  place gets a painted picture drawn in code (`components/TownArt.tsx`), chosen from its name, so the same
  name always gets the same picture and two places can look alike. Real photos would need to be supplied.
  The Explore banner's destination ("Govardhan Parikrama, 21 km") exists only for Govardhan
  (`core/presence/routes.ts`): the commonly quoted length, written from general knowledge and not checked or
  surveyed; "Explore Route" just opens Yatra (no route line or map). Other towns show no destination.
  Explore no longer lists stories or library places (they have their own pages).
  Distances in "Sacred Places Near You" are between TOWN CENTRES (approximate) and are shown as "About N km",
  not as the distance from the phone. The banner has no "destination / route" line because no routes exist as
  content. "I visited" on a place of the built-in list saves a self-recorded Passport visit with an id like
  `c:vrindavan:banke-bihari-temple`; those visits do not count towards the library-based Passport progress.
  Not yet checked on a device.
- **What is kept:** distance per day, the town, and one overwritten "last position". No route, no trail.
  All of it stays on the phone: it is NOT uploaded to Supabase and is not restored on a new phone yet. It is
  included in "Download my data" and removed by "Delete my data".
- **Distance** uses hypothesis thresholds (`core/presence/distance.ts`): poor fixes ignored, gaps over 30
  minutes and speeds over about 200 km/h add nothing. It will differ from a Yatra recording and has not been
  compared with real trips.
- **Store/privacy:** continuous background location needs the Google Play background-location declaration
  and an in-app prominent disclosure (the explanation on the settings screen is meant to serve as this, but
  it has not been reviewed against the current policy), a matching privacy policy, and the iOS "Always"
  purpose string (updated in app.config.ts; needs a native rebuild). Battery use is higher.
- **Unsolved by design:** if a journey is interrupted while the app is in the background the always-on
  task is not restarted until the app returns to the front.

## Naam Jap page (2026-12-08)

- The jap goal page follows design board 18: name picker (Radha, Krishna, Ram, Shiv, Hanuman), the glowing name on the
  big button, tap animation (ring, floating name and a lotus/bow/spark), gold beads when a mala completes, a stats
  card, one Undo button, a day-by-day history and the calendar. All motion stops with the phone's "remove animations"
  setting. Not yet checked on a device.
- The chosen name is saved per goal in the owner's local preferences (`jap.name.<goal id>`), only on the phone; it is
  not synced and is not removed when only the goal is deleted (it goes with "Delete my data"). A goal that never had
  a name chosen uses the name in its title (for example "Ram ...") and otherwise Radha.
- Krishna, Shiv and Hanuman colours and the Ram/Radha palettes are the developer's choice, not owner-approved
  designs. The board's pulsing "next bead" and the pencil button in the page header are not built (Edit name and
  target is in the list at the bottom).
- Hindi, Hinglish and Gujarati strings added for this page have not been reviewed by a native speaker.

## Mera Bhajan (2026-12-08, owner-requested)

**Scope conflict (RESOLVED 2026-12-09: owner approved; PRODUCT_SPEC.md and ARCHITECTURE.md section 2.3 amended).** `docs/PRODUCT_SPEC.md` and `docs/ARCHITECTURE.md` list a generic
"bhajan library" as out of scope and fix the product at six modules. The owner asked for Mera Bhajan, a personal
recording studio, as a feature of the app. It is built as a row on Home (not a seventh module tile) and is the
person's OWN recordings only, not a library of other people's bhajans.

**What works on the phone (not yet run on a device):**
- Recording with pause/resume, real level bars from the recorder, a quiet/loud hint from real metering, a 3 minute
  limit, preview, and pausing when the app goes to the background. Leaving the screen mid-recording keeps what was
  sung as a draft.
- Adding an existing audio file (checked by decoding it; at most 3 minutes and 40 MB).
- Saved on this phone only (`local_bhajans` table + private `bhajans` folder). Rename, favourite, share the original
  recording, delete, and removal with "Delete my data". My Bhajans with search and filters.
- 16 styles and 18 instruments, "AI chooses the instruments", voice clean-up level, AI voice type and lyrics, all
  saved with the recording. Four languages. Needs a NEW native build (microphone permission and the document picker).

**What does NOT exist (do not describe as working):**
- Making a song. Mode A (own voice with instruments) and Mode B (AI singing) need a studio worker (audio analysis,
  accompaniment, mixing) and, for Mode B, a licensed AI singing provider. None is built or connected; the
  "Make my bhajan" button is disabled and the screen says so. No provider was evaluated, no prices were verified
  and no song was ever generated or listened to, so no quality or cost figure exists.
- `supabase/migrations/20261208200000_mera_bhajan_studio.sql` holds the planned server tables (jobs state machine,
  outputs, lyrics, quota, owner-only access). It is NOT applied or used by the app.
- Not built: waveform of saved songs, stems/remix, notifications, uploads to a server, admin screens, the
  "recommended styles" shelf on the home screen, melody-fidelity options (shown only when an engine really supports
  them).
- A recording is never sent anywhere. Before any upload exists, a consent screen and a privacy review are required.

## Mera Bhajan generation, Phase 2 status (2026-12-09)

See `docs/MERA_BHAJAN_PROVIDERS.md` (comparison, licences, costs) and `services/bhajan-worker/`.
- **Mode A (own voice + instruments) runs for real on this laptop's CPU** (`python -m bhajan_worker.cli mode-a`).
  It was only run on a SYNTHETIC test voice (no authorised real recording exists here) and **nobody has listened to
  the result**. Instruments are procedurally synthesised, not real samples; expect them to sound simple. Free-tempo
  singing gets no percussion. The tonic (Sa) estimate is unreliable on short tunes; the report flags it and a stated
  tonic overrides it. Pitch correction and timing correction are NOT implemented (the voice is cleaned, not re-tuned).
- **Mode B (AI singing) has NOT been run.** The ACE-Step 1.5 adapter and Modal deploy script are written from
  documentation only and untested: no GPU here and no hosted endpoint. Melody preservation is unproven.
- The Supabase migrations (`20261208200000`, `20261209100000`) are NOT applied anywhere and were not run against a
  database. The mobile "Make my bhajan" button is NOT connected; nothing is uploaded; the consent screen is not built.
- Not built: HTTP worker service, job runner loop calling `claim_bhajan_job`, Whisper/HeartTranscriptor lyric
  transcription, Demucs separation, notifications, admin controls, cost accounting.

### Mera Bhajan architecture update (2026-12-09, later)
Supabase is the only backend; Modal is serverless compute only (ARCHITECTURE.md 2.4, docs/MERA_BHAJAN_DEPLOY.md).
- Built and tested here: the Python job runner (claim, process, validate, upload, complete/fail, retries, cancel,
  duplicate dispatch) against an in-memory Supabase stand-in: 9 tests pass.
- Written but NOT RUN (no Supabase project/CLI, Deno, Postgres, Docker or Modal account here): the three SQL
  migrations (they parse with a PostgreSQL parser, but were never executed, so RLS, storage policies, the
  guard trigger and the worker functions are unproven), the Edge Functions `bhajan-generate` and `bhajan-sweep`
  (TypeScript syntax-checked only), and the Modal apps for Mode A and Mode B.
- The mobile app is still NOT connected: no upload, no consent screen, no Realtime status. The consent purpose
  `bhajan_ai` exists only in the new server migration, not in the app's local consent ledger.
- Realtime and signed URLs rely on Supabase behaviour that has not been exercised.

### Mera Bhajan on Modal: first real run (2026-12-09)
RAN on Modal (workspace chatgpt-miisco, CPU 2 cores / 4 GiB): the Mode A image builds (28 s) and the pipeline runs on the
SYNTHETIC demo voice: 34.7 s for 40 s of audio, output checks ok (-16 LUFS, no clipping, accompaniment 14.8 dB under the
voice), 1.2 MB MP3. Estimated compute about ₹0.1 (list price; not an invoice). Still NOT run: the Supabase-connected
`modal_mode_a.py`/`modal_mode_b.py` apps, any GPU/ACE-Step run, and anything with a real recording. Correction: this
Modal account shows only $1 (not $30) of free credit until a payment method is added; $1 covers roughly 50 short Mode B tests.

### Mera Bhajan Phase 4 status (2026-12-10) — supersedes the older "not connected / not run" lines above where they conflict
- **Executed (evidence):** the 4 Mera Bhajan migrations ran against the real production-labelled Supabase project inside a
  transaction that cannot commit (`supabase/tests/bhajan_rollback_validation.sql`): 60 checks passed, 0 failed, and the
  schema, row counts, policies, flags and migration list were identical before and after. The same checks plus 33 more
  (real concurrent claims, lease/fencing, the real worker runner) pass on a local PostgreSQL 16. **Nothing is applied
  permanently**; production needs the owner's explicit approval (docs/MERA_BHAJAN_DEPLOY.md has the diff, backup, rollback).
- **Found by executing:** this project's default privileges give `anon`/`authenticated`/`service_role` TRUNCATE, REFERENCES,
  TRIGGER and MAINTAIN on every new `public` table (TRUNCATE ignores row-level security). The new tables now revoke them.
  The EXISTING tables have the same default grants; that is outside this change and left for the owner to decide.
- **Backups:** `supabase backups list` shows no backup (`backups: []`, PITR off). The "recoverable backup before permanent
  deployment" requirement is NOT satisfied yet.
- **Not verified on the real stack (blocked on approval/secrets):** Edge Functions, Storage signed-URL expiry, Realtime,
  the Modal worker against real Supabase, any real-recording run, Mode B inference, and the app on a device. The mobile
  client (consent sheet, private upload with progress, request, Realtime + polling, restart recovery, cancel, retry, player,
  share) is implemented and its flow is unit-tested against a fake backend (17 tests); it has NOT run against the real backend.
  The XHR upload to a signed Storage URL (progress) is the least certain piece until a device test.
- Generation stays OFF everywhere: server flags `bhajan.mode_a`, `bhajan.mode_b`, `bhajan.public` ship off and the allowlist
  ships empty; the app additionally offers generation only in development/preview builds.
- Mode A offers the app's 16 styles; the synthesiser renders tanpura, harmonium, bansuri, tabla, dholak, manjira, kartal,
  mridangam and pakhawaj. Other instruments (sitar, sarangi, veena, santoor, violin, guitar, piano, bells, chorus) are listed
  in the job report as `not_rendered`, not faked.
- "Delete my data" removes the phone copies (recordings and songs). Server copies (private bucket files and rows) are not
  deleted by it yet.
- Modal: workspace `chatgpt-miisco`, billed cost $0.00; the smoke run consumed about $0.0028 of metered usage. The CLI does
  not expose the plan name or credit balance (dashboard only). No payment method was added and no plan was changed.

### Mera Bhajan: backup, privilege audit, Mode B preparation (2026-12-10, later)
- A read-only logical backup of production was taken and restore-tested in an isolated local PostgreSQL (34 files, checksums,
  row counts, per-table hashes and 5 catalog families all match). It is NOT a managed/PITR backup, contains no Storage file bytes
  (there were none), and is stored outside the repo. Details: docs/MERA_BHAJAN_DEPLOY.md section 2.
- Existing-table privilege audit: docs/DB_PRIVILEGE_AUDIT_2026-12-10.md (low today, latent hazard). Remediation is proposed there,
  NOT applied, and is separate from Mera Bhajan.
- ACE-Step adapter corrected to the documented API (status 0/1/2, `result` JSON string, `file` is a ready `/v1/audio?...` path,
  `batch_size` 1, `use_random_seed`, `audio_format` wav, default checkpoint `acestep-v15-turbo` with 8 steps). Still NOT run against a
  real server. Model card says `license: mit` and "commercial purposes"; that sentence is a card statement, not a licence term, and
  no download size is published. The README states VRAM as "less than 4GB"; larger checkpoints need more, so measure on the L4.

### Mera Bhajan deployed to production (2026-12-10)
Applied with the owner's explicit approval after a refreshed, restore-tested backup and a 60/60 rollback validation: the 4
migrations (flags OFF, allowlist empty, 3 private-storage policies, new tables carry no TRUNCATE/REFERENCES/TRIGGER grants).
Edge Functions `bhajan-generate` (JWT on) and `bhajan-sweep` (secret header) are deployed; Modal Mode A is deployed and its trigger
authenticates (401 without or with a wrong secret, 400 for a bad job id, 200 for a valid one). The recovery sweep runs from a Modal
scheduled function (validated once, not yet scheduled). Until the owner saves the real Supabase worker key, the Modal secret
`mera-bhajan-supabase` holds a PLACEHOLDER and the worker cannot authenticate to Supabase (jobs would fail). No generation has been
run; no real recording was accessed.

### Mera Bhajan Mode A on device: limits (2026-12-11)
Memory and time figures are desktop (g++ in WSL) not phone figures; no real phone or iPhone run; lifecycle recovery verified only with simulated fakes; the tonic preview is Android only; background survival without a foreground service is unproven; musical quality is unevaluated. See docs/MERA_BHAJAN_MODE_A_ON_DEVICE.md section 9.

### App heartbeat is automatic (2026-12-17)
By owner decision the heartbeat runs for every install without a consent toggle, which departs from spec AUTH-04 (optional analytics as a separate affirmative choice). Payload is anonymous (random app ID, version, phone type, state). Privacy policy and Play Data Safety must disclose it. Also: anonymous RPC has no rate limit, no retention policy for `app_installs`, uninstall is inferred. See docs/APP_HEARTBEAT.md.

### Admin console built ahead of the roadmap (2026-12-20)
AGENTS.md scopes the repository to the mobile phases; by owner request `apps/admin` (Vite + React) was added anyway, as a read-only operations dashboard plus feature-flag switches. It is not the Next.js admin/partner portal of ADR-009 (no partner scope, no finance or privacy-request screens, no server-side rendering). Sign-in is email and password only (no MFA, by owner decision), although the architecture asks for MFA on privileged roles. Its backend (`supabase/proposed/20261220000000_admin_console.sql`) was applied by the owner through the SQL editor; sign-in to `/` is gated by a row in `admin_users`. See docs/ADMIN_CONSOLE.md.

- **Admin Command Centre** (`apps/admin`): usage analytics start only when a mobile build with `core/analytics` ships and people keep Anonymous usage statistics on; no history before that. Passport, Parivar and Naam Jaap listening detail are phone-local and visible only as events. No feedback/crash collection exists. Notification scheduling and in-app announcements unsupported; `admin-send-push` not deployed; migration `20261221000000` not applied; seva review needs the admin in `seva_admins`. See `docs/ADMIN_CONSOLE.md`.

### Self-service account deletion (2026-12-22)
Built: Profile > Privacy > "Delete account" (signed-in accounts only) calls a new Supabase edge function
(`supabase/functions/delete-account`) that resolves the caller from their own access token (never a body-
supplied id — there is no "delete any account" path and no master code), removes their files from the
private `bhajans` storage bucket, writes one `audit_logs` row, then calls `auth.admin.deleteUser`. Every
table that references `auth.users` does so with `on delete cascade`, so this removes `profiles`,
`consent_events`, `yatra_sessions/segments/points`, `sync_batches`, `sankalp_definitions/events`,
`bhajans` and its child rows, `bhajan_quota_usage`, `bhajan_allowlist` and `push_tokens` in the same
step. Blocked, like sign-out, while a journey is recording. Client: `accountSession.deleteAccount()`
(`apps/mobile/src/core/auth/account-session.ts`) then clears local SQLite rows and local photo/bhajan
files via the same path `PrivacyScreen`'s "delete my data" uses, and returns to a fresh guest owner.
TypeScript typecheck is clean and the existing mobile test suite (435 tests, including i18n key-parity
across en/hi/gu/hinglish) passes unchanged. NOT RUN: the edge function has not been deployed
(`supabase functions deploy delete-account`) or exercised against the live project, and the deletion has
not been exercised on a device or simulator. There is no financial/legal retention table yet to isolate
before cascade; add that exclusion if one is introduced. The external web deletion URL required by the
app stores is still not built (see Local deletion, above).

### Profile photo now uploads to the account (2026-12-22)
Built: a signed-in account's profile photo is uploaded to a new private Supabase storage bucket
(`avatars`, migration `20261222000000_profile_avatars_storage.sql`), at a fixed path
`<user_id>/avatar.jpg` (one photo per account; a re-upload overwrites it, so there is no table column
to keep in sync and nothing orphaned to track). Owner-folder storage policies mirror the existing
`bhajans` bucket. `avatar-service.ts`: `pickAvatar`/`removeAvatar` save/delete the local file first (the
picture never waits on the network) then upload/remove the cloud copy in the background, best effort —
a guest owner, no live session or no network just leaves the phone-only copy, same as before this
change. `restoreAvatarFromCloud` downloads the cloud copy once if a signed-in account has no local file
(a reinstall or a new phone), wired into both Profile and Edit profile on focus. `delete-account` removes
the stored object before deleting the account. A guest's photo is unaffected and still never uploaded.
TypeScript typecheck is clean and the existing mobile test suite (435 tests) passes unchanged. NOT RUN:
the new migration has not been applied to the live project, the upload/download/delete path has not been
exercised against the live project or on a device/simulator, and there is no automated test for
avatar-service.ts (none existed before this change either).

### Logout no longer warns about or blocks on an open journey (2026-12-23, owner decision)
Departs from PRODUCT_SPEC AUTH-07, which calls for "stop location task on logout/account switch
after warning about active/unsynced recordings". By explicit owner request ("logout should be
independent of everything... no blocker"), sign-out and account deletion no longer refuse or warn
when a journey is being recorded. Instead `accountSession.signOut()`/`deleteAccount()`
(`apps/mobile/src/core/auth/account-session.ts`) call `yatraRecorder.markInterrupted` on any open
journey first: it stops location and marks the journey INTERRUPTED, the same honest label already
used when the OS revokes location mid-journey, so every point collected so far is kept, not
silently discarded, before the owner changes. No confirmation dialog is shown first. Signing IN
still refuses while a DIFFERENT owner's journey is open (unchanged) — only sign-out and deletion
were relaxed. Separately, the native location-stop call (`expo-location`'s
`stopLocationUpdatesAsync`), which has no timeout of its own and has been seen to hang on some
Android OEM battery states, is now raced against a 4s timeout in `locationCoordinator.stopAll()`
so a hung native call can no longer hang sign-out itself; the in-memory lease is cleared either
way. TypeScript typecheck is clean and the existing mobile test suite (435 tests) passes
unchanged (no test covered the old blocking behavior). NOT RUN: not exercised on a device or
emulator, so the mid-journey interrupt-and-keep behavior and the location-stop timeout have not
been observed firing for real, only read and typechecked.

### EAS Update now also checked on the splash screen (2026-12-23, owner decision)
Added a second, faster path alongside the existing quiet background check
(`useAppUpdate`/`UpdateBanner`, unchanged): the brand splash (`BrandSplash.tsx`) now checks for and
downloads an EAS update immediately while it's on screen, bounded by a 6s timeout
(`checkAndFetchUpdateForSplash` in `core/updates/update-service.ts`) so a slow or stalled network
can never hold the splash open indefinitely. A staged (not literal byte-level — expo-updates does
not report that) progress bar with a shimmer sweep replaces the splash's loading dots once a check
is actually in flight. If an update is fetched in time, the app restarts onto it immediately
(`Updates.reloadAsync`) instead of waiting for a manual "Restart" tap; a device-level flag
(`expo-secure-store`, not owner-scoped) records that, and Home shows a one-time "You're all set!"
celebration (`UpdateAppliedModal.tsx`) the next time it mounts. If updates are off in this build,
there's nothing to fetch, the check errors, or it times out, the splash behaves exactly as before
and the existing background mechanism is still what finds and offers that update later — the two
paths are independent; nothing was removed. TypeScript typecheck is clean and the existing mobile
test suite (435 tests) passes unchanged (no test covers the splash flow itself, native-reload
behaviour, or the real EAS Update server). NOT RUN: not exercised on a device, an emulator, or
against a real EAS Update deployment — the check-in-flight UI, the restart-and-show-popup
sequence, and the 6s timeout have only been read and typechecked, never seen firing for real.

### Privacy screen removed entirely (2026-12-23, owner decision)
Departs from PRODUCT_SPEC's Profile table ("Account, language, privacy, permissions, notifications,
backup/sync, export/delete...") and PRIV-T03/AUTH-04, which call for in-app consent controls and a
data export/delete path. By explicit owner request ("remove privacy completely... it is waste",
confirmed after being told exactly what this removes), the whole Privacy screen and every link to it
were deleted: `features/settings/PrivacyScreen.tsx` and its route `app/settings/privacy.tsx` are gone;
the "Privacy" row is removed from Profile and from About; Signup's "I agree to Terms and Privacy
Policy" checkbox still requires ticking to continue, but the "Terms" and "Privacy Policy" words inside
it are no longer tappable (they had both pointed at this same in-app screen, not real legal pages, even
before this change).
- **Gone with no replacement:** the two consent toggles (anonymous usage statistics, updates/offers —
  so analytics and marketing consent now simply stay permanently ungranted, with no way to turn them
  on), "share a copy of my data" (export), and "delete all my data on this phone" (local-only delete).
  No app-store-required way remains to delete LOCAL-only data from inside the app for a guest, or for a
  signed-in person who doesn't want to delete their whole account; Settings' "Delete account" (added
  2026-12-22) still exists but only for a signed-in cloud account, and deletes everything, not local
  data alone.
- **Kept, unaffected:** the underlying code these UI's used — `core/consent/consent.ts`, the consent
  ledger/store, and `core/privacy/local-data.ts`'s `deleteOwnerData`/`exportOwnerData` — was left alone
  and is still exercised elsewhere (Mera Bhajan's own upload-consent prompt; Settings' Delete Account
  flow, which still calls `deleteOwnerData` to clear local data after a cloud account is deleted).
- Four shared i18n keys (`privacy.toggleLabel/on/off/saveError`) were kept because Presence,
  Notifications and Mera Bhajan's own toggles/errors still use them; only the Privacy-screen-specific
  keys (title, subtitle, analytics/marketing copy, etc.) and `about.privacyTitle/Head/Body` were removed,
  in all four languages.
TypeScript typecheck is clean and the existing mobile test suite (450 tests) passes unchanged. NOT RUN:
not exercised on a device — only read and typechecked. The design canvas's Profile board (board 18) was
updated to match (no Privacy row).

### Web build (Phase A, 2026-12-27)
The web app runs in a browser, so: Parikrama and nearby-places location work only while the tab is open (no background tracking); local reminders and push are unavailable (Web Push needs a service worker, VAPID keys and a backend sender: separate approval); Sign in with Apple is not offered; QR scanning needs BarcodeDetector (Chrome/Edge); the credential store cannot defend against script injected into the page; the own-voice save for Naam Jap and Mera Bhajan creation are not supported on web. Verified in Chrome only. See docs/WEB_COMPATIBILITY_MATRIX.md.

## Web Phase B limitations (2026-12-27)

- Only Home, Meri Braj Yatra and Braj Shravan have web layouts. Every other screen renders its phone layout in a 780 px column inside the web shell until it is redesigned.
- Dialogs and sheets are still the phone bottom sheets (no desktop dialog/drawer variant yet); the story player and Mera Bhajan are unchanged.
- The web-only `.web.tsx` files are listed in Expo Router's native route context (about 18 extra modules in the native bundle); they are never evaluated on Android/iOS.
- Browser session storage is not equivalent to native secure storage: the web adapter encrypts with a non-extractable IndexedDB key, but script running in the page (XSS) can still use the session. Keep a strict CSP when the site is deployed.
- Imagery is limited to the supplied paintings and generated town scenes; there is no photography of sacred places. Hero artwork is shared between Home, Yatra and Shravan.
- Verified in Chrome only; Safari, Firefox and phone browsers are NOT RUN. The Home dashboard cards are the phone cards and look small in the two-column row.

## Web Phase B+ limitations (2026-12-27)

- Artwork resolution: story paintings (~180 px), place photos (416 px), module tiles (~300-480 px) and banners (<= 720 px) are too small for large web display. Web screens frame them small; this is a stop-gap, not a fix. See `docs/WEB_ARTWORK_MANIFEST.md`.
- Shravan on web: playback is speech read-aloud with play/stop only. No scrubber, pause or speed. The two player surfaces (`MiniPlayerBar`, `ActivityDock`) are not yet unified.
- Only Home, Yatra and Shravan have web layouts; 70 other routes use the mobile layout inside the shell (see `docs/WEB_PHASE_C_INVENTORY.md`).
- Mera Bhajan is hidden on production web (nav, Home, direct links redirect to Home); it stays reachable in development and staging builds. The native engine is not changed.
- Tested in Chrome only, against a faked backend. The intermittent `@mera-braj/design-tokens` Metro resolution error (web exports only, about half of runs; fixed by retrying or using a private TEMP for Metro's cache) is unresolved; see DEVELOPMENT_PROGRESS.
- Existing lint error in `features/splash/BrandSplash.tsx` (react-hooks/immutability) is unrelated to the web work.
- Web artwork: the registry (`assets/web`, `npm run artwork:sync-web`) is wired but empty, so heroes, bento tiles, town photographs and story illustrations still use the earlier small or generated art.
- Maps need network access to the tile server; without it the web map shows its loading state and then the existing fallback.

## Phase C web limitations (added)
- Settings account deletion, profile edit, notifications inbox, journey review/manual save, journey delete, new sankalp, QR save and the temple "I visited" action are re-implemented in the web screens against the same services. A change to the native versions must be mirrored by hand.
- Atlas, Bhakti, Bhajan: closed modules; no map-first Atlas layout, Bhakti is only centred, Bhajan keeps its phone layout (and is hidden on production web). Seva register, manage and admin are native screens in a centred frame.
- Seva and Parivar sample data: only the faked backend was used, so population states were not exercised.
- Temples have no coordinates (town-centre map only) and no photographs exist; places use painted fallbacks. Only four passport stamps exist.
- Notifications, reminders, background location, app icon and haptics are shown as "not available in the browser". Naam Jap own-voice recording and journey photo picking/share cards are phone components and unverified in a browser.
- The theme page still says "Match my phone" (native wording, not overridden).
- The top-bar title is cut off with an ellipsis for long titles at 390 px.
- Seva photo viewer is a native `Modal`; the Parivar Seva card follows the module flag (stricter than the phone tile).
- Web-only code no longer enters native bundles (Metro rule for `*.web` route files); Phase B screens had been bundled into native builds before this.

## Web Phase C completion — remaining limitations

- Wrapper-only (phone screens in a centred frame): Seva register/manage/admin, Bhakti detail and player, Bhajan record and detail, content-edit form.
- `/seva/admin` shows raw organisation ids and patch keys (fix needs the native moderation screen).
- Native `AtlasScreen` blanks on a malformed `atlas_meta` response (closed module; web wrapper handles it).
- Content manager and diagnostics are English only (as native).
- Final UI fixes after the populated-state audit were not re-screenshotted; real account/data, audio, GPS, map tiles, Safari/Firefox, real phones and native devices remain NOT RUN.
- Intermittent Metro resolution: mitigated by `extraNodeModules`; the earlier 3/3 failures have not recurred in about a dozen later exports, but a reproducible root cause was not proven.
