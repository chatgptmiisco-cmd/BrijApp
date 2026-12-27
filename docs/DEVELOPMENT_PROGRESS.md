# Development progress

Scope: roadmap Phases 01–16, mobile only (no admin portal, no dedicated automation, no public
deployment). Status vocabulary: **Not started · In progress · Implemented — verification pending ·
Verified · Blocked · Deferred with approval**. "Verified" is used only where the evidence is listed.

_Last updated: 2026-11-26_

## Phase status

| Phase | Title                       | Status                                                                                           |
| ----- | --------------------------- | ------------------------------------------------------------------------------------------------ |
| 01    | Project foundation          | **Implemented — verification pending** (see §Phase 01)                                           |
| 02    | UI and design system        | **Implemented — verification pending** (see §Phase 02)                                           |
| 03    | Authentication              | **Partly implemented (local scope); OTP blocked** (see §Phase 03)                                |
| 04    | Backend foundation          | **Server side applied and access-tested; app side implemented, NOT wired to UI** (see §Phase 04) |
| 05    | GPS and audio engine        | **GPS side implemented, device verification pending**; audio engine not started                  |
| 06    | Meri Braj Yatra             | **Implemented, device verification REQUIRED** (no map, photos or image share card yet)           |
| 07    | Braj Shravan                | Not started                                                                                      |
| 08    | Braj Passport               | Not started                                                                                      |
| 09    | Mera Sankalp                | **Implemented — verification pending** (reminders and Yatra-credit not yet)                      |
| 10    | Mera Brij Parivar           | Not started                                                                                      |
| 11    | Meri Seva                   | Not started                                                                                      |
| 12    | Donations (gated)           | Not started                                                                                      |
| 13    | Cross-module integration    | Not started                                                                                      |
| 14    | Offline and security        | Not started                                                                                      |
| 15    | UI and performance polish   | Not started                                                                                      |
| 16    | Complete mobile application | Not started                                                                                      |

Phases 17–19 are out of scope and must not start without separate owner instructions.

## UI/UX refactor (premium Bhakti redesign) — 2026-11-27

Scope: visual refactor only. No change to GPS recording, SQLite persistence, consent or Sankalp logic,
theme switching, localisation or navigation structure (five tabs kept). Hindi, English, Hinglish and all
four themes plus "match my phone" are still supported. No admin portal, no automation, no new modules.

### Root causes found in the first-device screenshots

- Type was too large and scaled twice: body 17, headline 30, and the OS font scale was multiplied with the
  in-app "Extra large" preference (system 130 % + Extra large ≈ 170 %; more at higher system scales).
- One bordered, shadowed card was used for everything (modules, settings rows, stats, forms).
- Six identical module cards; a 300-unit hero photo; an oversized raised Yatra button; Yatra and Settings
  read as stacks of cards and buttons; no visual identity beyond one painting.

### What changed

- **Typography:** Manrope (English/Hinglish) + Noto Sans Devanagari (Hindi), both OFL-1.1, four weights, per-weight
  imports (8 font files bundled, not all weights). Scale: nav 11, caption 12, small 13, body 15, button 15, card title 16,
  section 18, screen title 24, large title 28/30, live metric 44.
- **Font scaling fixed:** automatic platform scaling is off in `AppText`/`FormInput`; one scale is applied =
  max(phone setting, in-app preference), capped at 2×, never their product (`effectiveTextScale`, unit-tested).
- **Tokens:** 4-pt spacing, `screenPadding` 20, radius to 32, new theme tokens `primarySoft`, `accentSoft`,
  `separator`, `gradients.brand`; contrast tests extended (they caught and fixed a Radha Rani shortfall).
- **Original art set** (`components/art/svg.ts`, pure SVG strings, rendered and reviewed in three themes): peacock feather,
  lotus, temple arch, flute, tulsi, Govardhan hills, brand mark. The licensed-status-unknown miniature painting is
  **no longer shown anywhere in the UI** (file still in assets, unused).
- **New components:** card tones (plain/raised/tinted/accent), tonal/ghost/destructive buttons, `ListGroup`/`ListRow`,
  animated `Toggle`, `SegmentedControl`, `StatusPill`, `BottomSheet` (drag to dismiss), `ImmersiveCard`, `ActionTile`,
  `LargeTitle`, staggered entrance helper, smooth theme crossfade; all respect reduced motion.
- **Navigation:** compact tab bar with sliding selection pill and a modest Yatra disc; recording banner is now a slim
  "activity strip" (pulsing dot, distance · time) in the tab bar's own layout, built to stack with a future audio strip.
- **Screens redesigned:** Home (branded header, compact original hero, primary action or live-journey card, real activity
  card, asymmetric six-module layout), Explore (two illustrated discovery cards), Yatra (before: intro card, compact name
  field, why-location bottom sheet; during: large distance/time, GPS-quality pill, honest gap note, **path drawn from the
  real GPS points with gaps never joined**, collapsible details, pause/resume/finish, discard behind a two-step sheet),
  Profile, Settings (grouped list, toggle, segmented text size), Theme picker (live miniatures with background, type,
  card, button, accent, nav), Language picker (native script + one natural line each), plus journey history/detail/
  review, Sankalp (goals, form, detail, jap counter, calendar), onboarding, privacy, module placeholders, states, toast,
  offline banner, dialogs and permission prompts (bottom sheets), not-found.

### Verification actually performed (2026-11-27)

| Check | Result |
| --- | --- |
| `tsc` (all workspaces), `expo lint` | 0 errors, 0 warnings |
| Unit tests | 185 pass, 0 fail (mobile 136, design-tokens 7, api-client 6, validation 6, tracking-core 22, i18n 2) |
| New tests | font scaling (never compounds), theme contrast for new tokens, separator, path loading/thinning/projection (7) |
| i18n | key parity and placeholder tokens across Hindi, English, Hinglish (new `ui.*` copy) |
| `expo export` android + ios | Success, 8.6 MB per platform |
| Illustrations | Rendered to PNG and inspected in three themes (one flaw found and fixed) |

## Functionality-first development — round 1 (2026-11-27)

UI is frozen. Audit written to `docs/FUNCTIONALITY_TRACKER.md` (every requirement classified with the evidence actually
obtained). Implemented and verified by automated tests in this round:

- **SAN-06 / YAT-10 Sankalp credit from Yatra.** A count goal can be linked to Yatra (Customise → "Count my completed Yatra
  journeys"; local migration 7 adds `credit_source`). Saving a COMPLETED GPS journey credits each active linked goal +1,
  inside the same transaction as the save (a failing credit rolls the save back); deleting the journey appends one
  correction in the same transaction. Event ids are derived deterministically from goal + journey and backed by the existing
  unique constraint, so retries, crash recovery and later sync cannot double-count. Manual, partial and abandoned journeys,
  unlinked/paused/archived goals and other owners never receive credit. 10 tests on a real SQLite engine.
- **PRIV-02 (local) export and deletion.** Privacy → "Your data on this phone": share a readable JSON copy of the person's
  journeys (incl. recorded points), sankalps and consent history; delete everything on this phone (journeys, points, goals,
  events, consent, outbox), refused while a journey is open; device settings (theme, language) are kept; a fresh guest owner
  is created. 6 tests. All strings in four languages.

- **Native modules added (owner-approved):** `expo-audio`, `expo-notifications`, `expo-image-picker`, `expo-camera`,
  `expo-file-system`, `expo-sharing`, `expo-image-manipulator` with least-privilege config (no microphone, no storage, camera
  only for QR, no remote push). Android prebuild was run and the manifest inspected; a camera-permission conflict between the
  picker and camera plugins was found and fixed. **A new EAS development build is required before any of them can be used or
  tested; nothing uses them yet.**

Verification: `tsc` and lint clean; 177 app tests pass (up from 142 + new). Not verified: neither UI was seen on a device; the
share sheet on large exports; deletion followed by app restart on a phone.

## Phased screen refinement — Screen 01: Home — 2026-11-27

Scope respected: Home only; six original modules; no new product features; navigation, themes, translations
(four languages) and SQLite data untouched.

**Implemented (`features/home/`, `components/art/svg.ts`, `theme/images.ts`):**
- **Compact header:** feather brand mark, "Mera Brij" wordmark and a Settings shortcut (native identifiers and storage keys unchanged).
- **Hero with the primary action inside it:** greeting (single line, shrinks to fit rather than wrapping), two-line tagline,
  and one light pill button on the brand gradient. Height follows content (no fixed height), so large text and longer
  Hindi/Gujarati strings grow the card instead of clipping.
- **Primary action follows the real Yatra state** (`home-state.ts`, 8 tests): none → *Start Parikrama*; recording →
  *Continue Parikrama* with live distance and duration; paused → *Resume Parikrama*; interrupted → *Recover your journey*;
  finishing → *Save journey*. Every action only **navigates** to an existing screen. Home has no location listener, never
  calls the recorder, and offers *Start* only when no journey is open, so a duplicate recording cannot start from Home.
- **Hero artwork (update, owner decision):** the owner-supplied Radha-Krishna miniature is now shown in the Home hero (right panel, fading into the gradient on its left edge, text kept readable); the owner stated that rights are not a concern and accepts responsibility. Set `APPROVED_HERO_ARTWORK = null` to fall back to the vector scene. Earlier note retained below:
- **Hero artwork (fallback):** richer original "Braj dawn" vector composition (sunrise, Govardhan with temple arch, temple skyline, birds,
  Yamuna with floating diyas and lotuses, kadamba tree, peacock feather) with a soft edge fade so there is no visible
  rectangle. No figurative Radha-Krishna art was produced: rights-cleared figurative artwork cannot be created or verified
  here. `APPROVED_HERO_ARTWORK` (`theme/images.ts`) is the slot for rights-cleared artwork; until set, the vector scene is the
  fallback. The owner-supplied miniature (licence unknown) is not displayed anywhere.
- **Personal dashboard, real data only:** Naam Jap goal (progress, mala number), current Sankalp, latest saved journey
  (opens its detail). No section appears without data. When there is truly nothing yet (checked only after local data has
  loaded, so it never flashes) there is ONE compact welcome card with a real action (*New sankalp*). The permanent
  "nothing has been recorded yet" message is gone.
- **Not shown because the modules are not built:** Shravan playback, Passport visits, community events, verified Seva.
  They will appear as dashboard cards when their phases exist; nothing is faked.
- **Six modules: the earlier asymmetric layout restored at the owner's request** (two illustrated tiles, a wide Shravan card, two tiles, a slim Seva row, with the short one-line copy). The compact 3×2 icon grid tried in this round was dropped. The real-data dashboard stays between the hero and the modules.
- Home re-reads local Yatra and Sankalp data each time it is shown.

**Verification:** `tsc` and lint 0 errors; 207 tests pass (8 new, covering the action-per-state rules and dashboard
selection); both bundles export; the hero scene was rendered and inspected (the edge boundary was fixed).
**Not verified (needs a phone):** the actual layout and contrast on the device in all four languages, all themes and large
text; the live progress block while recording; the fade of the artwork; animations.

## Gujarati support and second UI refinement — 2026-11-27

### Gujarati (gu) — fourth first-class language (implemented, NOT yet seen on a phone)

- Locale contract: `hi`, `en`, `hinglish` (BCP-47 `hi-Latn-IN`, internal id unchanged so stored data stays valid) and `gu`.
  Device Gujarati maps to `gu` on first run; Intl tag `gu-IN`; `usesTallScript()` gives Hindi and Gujarati the taller line height.
- Font: Noto Sans Gujarati (OFL-1.1), four weights, per-weight imports (12 font files total across the app).
- Complete resource file `i18n/resources/gu.ts` (all existing keys, ~290 strings) using the owner's terminology table
  exactly (checked by a test): મારું વ્રજ, રાધે રાધે, મારી વ્રજ યાત્રા, વ્રજ શ્રવણ, વ્રજ યાત્રા પાસપોર્ટ, મારો સંકલ્પ,
  મારો વ્રજ પરિવાર, મારી સેવા, નામ જપ, પરિક્રમા શરૂ કરો, મારી યાત્રાઓ, સેટિંગ્સ, ભાષા.
- Language picker and onboarding show four options, each in its own script and font; switching is immediate and persisted.
- **Separate audio language preference** (`app` = follow the interface language, or any of the four) with its own Settings
  screen. It is stored and unit-tested but nothing plays audio yet (Braj Shravan is not built).
- Tests added: key parity and placeholder tokens for `gu`; Gujarati-script-only (no Devanagari, no stray Latin except
  GPS/km/QR/OTP/Wi-Fi); mandatory terminology; tab-label length in all four languages; preference parsing.
- **Needs a native speaker before release.** The Gujarati text is an assistant-written draft. Flagged by the translator for
  review: app name inside sentences (case endings after મારું વ્રજ); the poetic tagline and hero lines; the sankalp
  explanation (પ્રતિજ્ઞા), `markDone`, `undo`, `kindBinary`, `cadOnce`; the units (વાર) next to counts; માળા/જપ phrasing;
  weekday abbreviations; theme descriptions; "guest" (મહેમાન); journey completion states; register of privacy/accessibility
  terms; "version" (આવૃત્તિ); `ui.shortPassport`.
- Gujarati audio narration, stories and transcripts: not applicable until reviewed content exists (rule recorded: every new
  module ships Gujarati from the start; content missing a translation is labelled, never silently substituted).

### Second UI refinement (targeted, no re-architecture)

1. **Home hero:** new original "Braj dawn" illustration (sunrise, Govardhan dome with temple arch, Yamuna with lotuses,
   kadamba tree, peacock feather), card height 156 → 136, tighter spacing.
2. **Yatra, map-first layout:** the path canvas now leads the recording screen (about a third of the display), with
   distance and time directly under it, then controls. It is still a drawing of REAL recorded points, **not a map**:
   no map provider has been chosen (owner decision), so no map tiles exist. Engine and persistence unchanged.
3. **Journey name optional:** pre-filled, editable default ("Parikrama · 27 Nov"); clearing it uses the default.
4. **Sankalp creation guided:** pick a template, then only name (and target when relevant); type, frequency and the jap
   switch sit behind "Customise". All goal types, targets and frequencies retained.
5. **Naam Jap counter:** 108-bead mala ring (head bead, current bead ringed), completed-mala count, undo; same durable
   ledger path, haptics still follow the Touch feedback setting.
6. **Empty states:** contextual art with a real action (journey history → "Start a journey"); module placeholders keep
   their own motif.
7. **Activity strip:** solid while recording, quiet tint when paused/interrupted so it is not mistaken for active recording.
8. **Scroll/keyboard:** scroll views dismiss the keyboard on drag and adjust for it; screen padding 20 everywhere.
9. **Brand consistency:** launcher icon regenerated on the same maroon gradient as the hero and in-app mark
   (**native asset: needs a new build to appear**).
10. **Verification:** see below. Checks that can be automated are; the visual ones cannot.

### Verification (2026-11-27, this round)

| Check | Result |
| --- | --- |
| `tsc`, `expo lint` | 0 errors, 0 warnings |
| Unit tests | 188 pass, 0 fail (mobile 142, i18n 5, design-tokens 7, api-client 6, validation 6, tracking-core 22) |
| i18n | 4 languages: parity, tokens, script purity, terminology, tab-label length |
| `expo export` android + ios | Success (8.7 MB), Gujarati fonts bundled |
| Icon / hero art | Rendered and inspected |

**Not verified (needs a phone):** Gujarati glyph rendering, line height and wrapping on real screens; all four languages and
all themes at 100 %/130 %/200 % text; the new Yatra layout, mala ring, guided Sankalp flow, bottom sheets and animations.

### First device review of the redesign (owner screenshots, Android, English, Vrindavan + Radha Rani themes)

**Seen working:** new Home (branded header, hero, primary action, asymmetric six-module layout), Yatra start screen,
Sankalp (empty state, template list, goal card), module placeholder screens, Profile, Settings (segmented text size,
toggle), Privacy toggles, language picker (Devanagari renders), theme picker with live previews, Radha Rani theme applied,
new launcher icon and "Mera Brij" name. Manrope renders as intended.

**Problems found in the screenshots and fixed (JS only, not yet re-checked on the phone):**
- Home hero: faint birds overlapped the "Radhe Radhe" title and pale hills sat behind the subtitle. Birds removed from the
  hero landscape, hills lowered and made fainter.
- Sankalp form: option chips drew thick black outlines (`borderWidth` with no `borderColor`, which Android renders black).
  Border removed. The empty-state card also touched the "New sankalp" button; spacing added.
- Placeholder module screens: all four used the same lotus and the "Coming soon" pill was left-aligned. Each module now has
  its own motif, the redundant icon circle is gone and the pill is centred.

**Still open from the screenshots:** the "Coming soon" pill overlaps the corner illustration on the Passport tile; the Shyam
theme preview's accent chip is nearly invisible on its card; Hindi/Hinglish, large text, Shyam/Govardhan full-app screens,
the live recording view with the path drawing, bottom sheets and animations have not been seen yet.

### NOT verified — needs a phone (honest limits)

- **Nothing was seen running.** Layouts in 3 languages × 4 themes were not viewed; only contrast, key parity and compile checks
  exist. Expect spacing/clipping issues, especially Hindi at large text, on small screens.
- Not checked on a device: tab-bar pill and bottom-sheet animations/drag, theme crossfade, screen transitions
  (`slide_from_right`, tab `fade`), recording-strip pulse, TalkBack/VoiceOver, large text at 130 %/200 %, mid-range Android performance.
- The path view is a drawing of recorded points, **not a map** (no map provider yet).
- New Hindi/Hinglish strings are drafts for native-speaker review.
- A few agents restyled screens in parallel; their changes compile and keep handlers/labels, but received light review only.
- The icon/hero illustrations are generated first drafts for owner approval, not a designer's final artwork.


## Phase 04 — Backend foundation

Supabase project `dptvnpbwbmyjwydqevyh` (dashboard label: PRODUCTION; **treated as staging** until a
separate production project exists — owner to confirm).

### Implemented

- **Cloud schema (4 migrations, applied):** `cities`, `profiles`, `privacy_preferences` (created by a
  signup trigger, most-private defaults), append-only `consent_events`, `feature_flags`, closed
  `audit_logs`, versioned `routes`/`route_versions` (public read of PUBLISHED only), owner-private
  `yatra_sessions`/`segments`/`points`, `sync_batches`, `sankalp_definitions` + append-only
  `sankalp_events`, idempotent RPC `upload_yatra_batch`, and **explicit minimal table grants**.
- **RLS on every table; default deny.** Cloud backup/writes of private data additionally require the
  latest `cloud_backup` consent (`has_consent()`), checked in the database. Finalised journey
  measurements and points are immutable; users cannot change their own `account_status`.
- **Access tests** (`supabase/tests/access_tests.sql`, transaction + rollback) — run against the
  project: **ALL ACCESS TESTS PASSED**. They found a real defect (no grants for `authenticated`), fixed
  by migration 4, and the consent-denial check was tightened so it cannot pass for the wrong reason.
- **App side (unit-tested, in this repo):** local migration 6 `sync_outbox`; durable outbox engine
  (idempotent enqueue, frozen payloads, owner isolation, consent gate, jittered backoff, retries
  capped, action-required parking, group ordering, requeue after fix, discard on withdrawal); pure
  mappers + bounded ≤200-point batches with stable checksums; Supabase transport with failure
  classification; lazy client using only the publishable key; **server flag overlay that can only turn
  a module OFF** (cached on the phone, fails closed); typed error classification in `api-client`.

### NOT done / honest limits

- **Nothing enqueues yet and nothing drains yet.** Backup needs an account; sign-in (Phase 03, OTP) does
  not exist, so the outbox, transport and mappers are exercised by tests only, never against the real
  backend with a real signed-in user.
- No pull/restore of history, no cursor sync, no photo/storage buckets, no server-side finalize/manifest
  check, no account-delete/export function, no real catalogue data (none exists; seed is flags only).
- Auth settings: anonymous sign-ins / email signup should be turned OFF in the dashboard (owner action).
- Docker is absent, so migrations were tested only on the remote project; no local `db reset` rebuild
  has been run (roadmap exit "empty DB rebuilds" is therefore **not yet demonstrated**).
- The seed's `cloud_backup` server flag exists but the app does not read it yet.

### Evidence

| Check                                           | Result                                                   |
| ----------------------------------------------- | -------------------------------------------------------- |
| `supabase db push --remote`                     | 4 migrations applied; local/remote migration lists match |
| RLS/policy inventory (remote)                   | RLS on all 14 tables; `audit_logs` 0 policies by design  |
| `access_tests.sql` (remote, rolled back)        | ALL ACCESS TESTS PASSED                                  |
| Unit tests (all workspaces)                     | 121 mobile + 6 api-client + 5 + 2 + 22 + 5 pass, 0 fail  |
| `tsc`, `expo lint`, `expo export` android + ios | Pass                                                     |

## Phase 06 — Meri Braj Yatra (and the GPS side of Phase 05)

### Implemented

- **Recorder:** start → durable `PREPARING` row → one lease → native location task → `RECORDING`;
  pause (stops collection, breaks the segment), resume, interruption, finish (stops collection FIRST,
  then a review screen, then idempotent save), discard (confirmed). Spec §7.3 state machine, tested.
- **Durability (tested on real SQLite):** each batch is processed and stored in ONE transaction with the
  summary; a failure mid-batch rolls back completely; a restart continues from the stored snapshot to
  the SAME result as an uninterrupted run; redelivered fixes add nothing; fixes after pause/stop/finish
  are ignored and not retained; rejected fixes are never stored; a database constraint allows at most
  one open journey per owner (YAT-01); GPS and manual journeys are mutually consistent by schema.
- **Recovery:** at app start the persisted state is checked against the OS ("is the native task still
  running?"); a RECORDING row with no live task becomes INTERRUPTED with an honest gap label; an
  interrupted finish completes; an orphaned native task with no open journey is stopped.
- **Permissions:** foreground and background asked in separate contextual steps; denial of background →
  "record while the app is open" with a warning; denial of foreground → manual entry offered; approximate
  location warned about; device location off handled. Android 13+ notification permission requested.
- **Screens:** Yatra tab (start / live panel with distance, active time, signal, gap note), review &
  save, history, detail (delete with confirmation, privacy-safe text share preview), manual past journey,
  lifetime stats with GPS and self-recorded distance kept separate (YAT-09), persistent journey banner
  above the tab bar on every tab. Hindi / English / Hinglish.
- **Honest labelling:** GPS vs self-recorded vs estimate; no fabricated gap distance; sharing text
  contains only name, distance, source label and date (no route, location or phone number).

### NOT built

- Map display (provider undecided — recording is independent of maps), route catalogue/selection, journey
  photos, the image commemorative card (a text share exists), optional cloud backup (needs Phase 04),
  Shravan/Passport/Sankalp links from a journey.

### Evidence

| Check                                           | Result                                                                                                                                                                                                                                    |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Persistence tests (real SQLite)                 | 16 pass: one open journey, atomic batch, rollback, crash-resume equals whole run, redelivery, late fixes ignored, pause/resume segments, interruption, idempotent finish, discard, manual separation, owner isolation, schema constraints |
| Session machine / permission flow / formatting  | 7 + 7 + 5 pass                                                                                                                                                                                                                            |
| Tracking snapshot / restore                     | 3 pass                                                                                                                                                                                                                                    |
| Full suite                                      | **139 pass** (mobile 105, tokens 5, i18n 2, tracking-core 22, validation 5)                                                                                                                                                               |
| `tsc`, `expo lint`, `expo export` android + ios | All pass                                                                                                                                                                                                                                  |

### MUST be verified on a real phone (NOT RUN) — nothing here is proven yet

1. Foreground-service recording with the screen locked, on at least one budget Android and one iPhone.
2. Permission prompts and wording (iOS strings are English only), Android 13+ notification prompt.
3. Recording survives (or honestly reports) swipe-away, battery saver, a phone call, app switching, reboot.
4. That `RECEIVE_BOOT_COMPLETED` (added by the task manager) never leaves GPS running with no journey.
5. Real distance accuracy and battery against a known reference walk; tune `DEFAULT_TRACKING_CONFIG`.
6. `killServiceOnDestroy: false` behaviour after swipe-away; the foreground notification wording.
7. Hermes `Intl` (dates, numbers, time zones) in Hindi and English.

## Phase 05 — GPS and audio engine (pure cores only)

### Implemented (unit-tested, no device needed)

- **`packages/tracking-core` pipeline:** deterministic fix processing with versioned config —
  coordinate/time/accuracy validation, duplicate and out-of-order rejection, accuracy-aware stationary
  jitter floor, implausible-speed JUMP breaks, GAP breaks, manual pause/resume and interruption
  segment breaks (never a connecting line), degraded-vs-good quality, and active time that excludes
  unknown intervals. Seeded synthetic walk generator for the replay harness.
- **Resolves spec conflict §C-5 (provisionally):** a long silence where the person stayed put is a REST,
  not an interruption (a displacement filter produces no callbacks while stationary). The rest radius
  is configurable and **must be validated with field data**.
- **Configurable speed limit** (default 3.5 m/s walking): a cyclist configuration is accepted by
  passing a different config (spec conflict §C-6); the default still treats faster motion as a jump.
- **`LeaseRegistry` + `dispatchFix`** (`apps/mobile/src/core/location`): one lease per purpose,
  derived policy, stop-all with stale-callback rejection (generation counter), revoked-permission
  handling, Yatra-first dispatch with consumer failure isolation.

### NOT built (needs a physical phone / native modules, so NOT RUN)

- `expo-location` + `expo-task-manager` binding, foreground-service notification, background/locked
  screen recording, durable Yatra session tables and recorder, permission education screens.
- Audio engine (`expo-audio`), lock-screen controls, audio focus, trigger queue (Shravan).
- Passport presence suggestions. All of these require real-device validation before any claim.

### Evidence

| Check                | Result                                                                                                                                                                                                                                        |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| tracking-core tests  | 19 pass (13 new): clean walk accuracy, 20-seed synthetic 2 km walk median < 5% / p90 < 10% error, determinism, jitter, invalid input, duplicates/out-of-order/clock-backwards, jump, gap, rest, pause/resume, interruption, config versioning |
| lease registry tests | 8 pass                                                                                                                                                                                                                                        |

**The synthetic accuracy result is not field evidence.** It only shows the algorithm is stable on
simulated noise; the spec's accuracy, battery and recovery gates still require real walks.

## Phase 09 — Mera Sankalp

### Implemented (fully offline, no backend needed)

- **Ledger-first model** (migration 0004): `sankalp_definitions` + append-only `sankalp_events`
  (trigger forbids editing an event; corrections are new negative events referencing the original;
  `UNIQUE(goal_id, source_type, source_id)` guarantees a linked source credits a goal at most once;
  zero deltas rejected; deleting a goal cascades its private events). Progress is ALWAYS summed from
  the ledger — there is no mutable counter.
- **Calendar rules:** local date computed once in the goal's IANA time zone (Asia/Kolkata default
  pilot), exact day/week(Mon)/month arithmetic, tested across midnight, month/year/leap boundaries.
- **Goals:** binary / count / duration; daily / weekly / monthly / cumulative; templates (daily naam
  jap 108, daily reading, weekly satsang, monthly seva, custom); validation of every field; pause,
  resume, archive, delete (confirmation, data removed from this phone).
- **Digital mala counter:** every tap applied instantly and appended durably (serialised, in order);
  a failed write rolls the count back and tells the user; mala/bead maths; optional haptics only
  (no sound, no forced vibration, no microphone).
- **Undo** is an explicit correction event targeting the latest uncorrected entry of the day; cannot
  go below zero; double-undo hits different entries (tested on real SQLite).
- **Month calendar** (check / dot / blank, with spoken labels, no colour-only status, no "missed"
  marks), lifetime total, neutral "you can continue whenever you wish" copy. No streaks, ranks or
  leaderboards. Home shows a real "Today's sankalp" card; owner change clears in-memory goals via the
  owner-lifecycle registry. Hindi / English / Hinglish.

### NOT built / pending

- **Reminders** (opt-in per goal, quiet-hours exemption for user-set times): needs `expo-notifications`
  and device verification; the field is intentionally not shown until it works.
- **Eligible Yatra/Seva credit** (SAN-06): needs those modules; the unique source link is in the schema.
- Multi-device sync (SAN-T03): needs Phase 04 backend; event IDs are already UUIDs for idempotency.

### Evidence

| Check                                           | Result                                                                       |
| ----------------------------------------------- | ---------------------------------------------------------------------------- |
| Sankalp logic tests                             | 15 pass (dates, rules, mala, validation, midnight boundaries)                |
| Real-SQLite ledger tests                        | 4 pass (undo semantics, daily totals, owner isolation) + migration 0004 test |
| Full suite                                      | **100 pass** (mobile 69, tokens 5, i18n 2, tracking-core 19, validation 5)   |
| `tsc`, `expo lint`, `expo export` android + ios | All pass                                                                     |

NOT run on device: tap responsiveness/feel, haptics, calendar rendering, `Intl` time-zone behaviour on
Hermes (Android/iOS), restart persistence.

## Phase 03 addendum — auth rules that need no SMS provider (2026-11-27)

Implemented and unit-tested (11 tests), **not wired to any screen and no sign-in button exists**:

- `core/auth/phone-otp.ts`: Indian mobile validation to E.164, six-digit code validation, request cooldown (30 s) and cap
  (5 per hour, recovering as old requests age out), 5 wrong codes per code, number masking for display and logs (AUTH-03/08).
  Client-side guards only; the server's own limits still apply.
- `core/auth/owner-switch.ts`: guest → account sign-in offers a merge only with the user's confirmation and only when the
  guest has records; interrupted merges resume, completed ones never repeat; account → account never merges and never
  exposes the previous account's records; sign-out returns to the device guest owner and deletes nothing (AUTH-06/07, INT-06/16).

**Still blocked (owner decision / external):** SMS/OTP provider (India DLT sender and template), Supabase phone provider
configuration, session persistence, the sign-in screens, account deletion/export, hometown, legally reviewed terms.
Because of that, backup/sync (outbox) cannot be switched on either. Nothing was enabled to remove a "Coming soon" label:
Shravan, Passport, Parivar and Seva remain off because their phases are not built.

## Phase 03 — Guest identity, onboarding and profile (local scope)

### Implemented (works without any backend)

- **Local guest identity:** the device gets a locally generated UUID guest owner on first run
  (`expo-crypto`), stored in SQLite (`local_owners`) and pointed to by `activeOwnerId`. It is never a
  fabricated server user. All future private records are keyed by `owner_id`.
- **Consent ledger** (migration 0003): append-only `local_consent_events` (a trigger forbids editing
  an event's content; only `sync_state` may advance), purposes `analytics`, `marketing`,
  `cloud_backup`, `hometown_sharing`, each independent and OFF by default. Pure `foldConsent` (latest
  wins, order- and duplicate-safe). Store writes durably BEFORE the UI changes and fails closed if
  the ledger cannot be read. Privacy screen (Settings → Privacy) in all three languages; withdrawing
  is as easy as granting. It states honestly that no usage data is collected yet.
- **Owner-change teardown registry** (`ownerLifecycle`): features register teardowns (location task,
  audio, sync, push, caches) that all run — failure-isolated — before a new owner becomes active
  (AUTH-07, INT-16). Nothing registers yet because those services do not exist.
- **Idempotent guest→account merge contract** (`decideMerge` + `local_merge_journal`): never merges
  without explicit confirmation, never repeats a completed pair, resumes an interrupted merge, rejects
  attaching history to a different owner pair.
- Onboarding already implements language → intro → guest start with no mandatory prompt and no
  location/notification permission at launch (Phase 02).

### Blocked (cannot be done honestly yet)

- **Phone OTP sign-in, session restoration, secure session storage, rate limits, profile on server,
  account deletion/export requests:** need a Supabase project (Phase 04) and an SMS/OTP provider
  (owner decision; India DLT sender/template). No sign-in button exists until this works.
- **Terms & privacy notice acceptance (AUTH-04 mandatory part):** needs legally reviewed text. Consent
  events record the draft label `draft-1` meanwhile.
- **Hometown selection:** needs the canonical city catalogue (Phase 04 backend).
- Account switching on a real sign-in cannot be exercised until sign-in exists; the teardown
  registry and merge decision are unit-tested only.

### Evidence (executed)

| Check                       | Result                                                                                                      |
| --------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Unit tests                  | 59 pass (mobile 41, tokens 5, i18n 2, tracking-core 6, validation 5)                                        |
| New tests                   | consent ledger (6), owner lifecycle (3), merge decisions (4), migration 0003 append-only/unique/cascade (2) |
| `tsc --noEmit`, `expo lint` | Pass, no errors or warnings                                                                                 |
| `expo export` android + ios | Success                                                                                                     |

NOT run: on-device behaviour of guest creation, consent toggles and persistence across restart.

## Phase 02 — UI and design system

### Implemented

- **Theme engine** (`packages/design-tokens`): semantic tokens derived from the owner's four palettes
  (Vrindavan default, Shyam dark, Radha Rani, Govardhan) + "match my phone" (light→Vrindavan,
  dark→Shyam). `themes.test.ts` enforces WCAG AA for text, secondary text, primary, status colours and
  onPrimary on every theme; all four passed without palette adjustment. Instant switching via
  `ThemeProvider`; persisted in SQLite (`device_preferences`, migration 0002).
- **Three languages** (Hindi / English / Hinglish): i18next with bundled resources, typed so Hindi and
  Hinglish cannot drift from English; tests check key parity, interpolation tokens, script (Devanagari
  vs Roman) and the owner-specified nav wording. Fallback to English, never a raw key. Language,
  theme, text size and haptics are changeable at runtime and persist across restarts.
- **Fonts:** Noto Sans + Noto Sans Devanagari (regular/semibold/bold), family chosen by language,
  Devanagari-safe line heights, OS font scaling honoured, optional large/extra-large text preference.
- **Components** (`src/components`): AppText, AppScreen (safe area, pull-to-refresh, offline banner),
  AppHeader, PressableScale (spring press + haptics), PrimaryButton/SecondaryButton, IconButton,
  SpiritualCard/GradientCard, SectionHeader, EmptyState/ErrorState, OfflineBanner, SkeletonLoader,
  ProgressBar/ProgressRing, ThemeSelector (live previews)/LanguageSelector, Toast, ConfirmationDialog,
  CustomTabBar, ActivityDock (reserved slot).
- **Navigation:** Expo Router; custom animated tab bar (Home · Explore · Yatra · Parivar · Profile)
  with a raised Yatra button; onboarding (4 steps) and the app are `Stack.Protected` groups so deep
  links cannot skip onboarding; Shravan/Passport/Sankalp/Seva entry screens; Settings (theme,
  language, text size, touch feedback); not-found screen; development-only Diagnostics.
- **Animations** (Reanimated 4): entrance transitions, spring press feedback, animated tab pill,
  animated progress ring/bar, skeleton pulse. All collapse when the OS "reduce motion" setting is on.
- **Honest availability:** every module is behind a fail-closed feature flag (all off). Their screens
  show "not available yet"; Home shows "Coming soon" chips and a disabled Start Parikrama button. No
  fake data, no dead controls. No sign-in button exists until Phase 03 provides one.

### Evidence (executed, Windows, Node 22.23.2)

| Check                                      | Result                                                               |
| ------------------------------------------ | -------------------------------------------------------------------- |
| `tsc --noEmit` (mobile + packages)         | Pass                                                                 |
| Unit tests                                 | 44 pass (mobile 26, tokens 5, i18n 2, tracking-core 6, validation 5) |
| `expo lint`                                | Pass, 0 errors, 0 warnings                                           |
| `expo export` android + ios (Metro/Hermes) | Success, ~7.7 MB bundles per platform                                |

### NOT run / verification pending (you are testing on device)

- On-device look-and-feel, gestures, animation smoothness, screen-reader (TalkBack/VoiceOver) and
  large-text behaviour, Hindi glyph rendering/clipping, reduced-motion behaviour, theme switching feel.
- Real Android/iOS builds (Windows long-path issue, see Phase 01).
- Performance on a mid-range Android phone (Phase 15 profiling).

### Deferred from the Phase 02 list (built when their feature needs them, to avoid unused code)

BottomSheet, PermissionCard (Phase 05), FormInput/OTPInput (Phase 03), SearchBar (Phase 06+),
AudioMiniPlayer (Phase 07), JourneyStatusBanner (Phase 06), PassportStamp (Phase 08), SankalpCard
(Phase 09), EventCard (Phase 10), NGOCard (Phase 11). The layout slot for the dock exists.
Animated cross-fade on theme change was not added (instant switch only).

### Content review still required

All Hindi and Hinglish copy is a DRAFT written by the assistant; spiritual terminology needs a
native-speaker reviewer before release (KNOWN_LIMITATIONS §A).

## Phase 01 — Project foundation

### Implemented

- npm-workspaces monorepo (`apps/mobile`, six `packages/*`, `supabase/` placeholder dirs, `docs/`).
- Expo SDK 58 / React Native 0.88.1 / React 19.3 / TypeScript 6 strict app, Expo Router (routes in
  `src/app`), New Architecture, React Compiler; web target removed (ADR-002).
- Environment-aware `app.config.ts` (`local`/`staging`/`production` → distinct app name, scheme and
  identifiers), `eas.json` (development, preview, production profiles), `.env.example`.
- `packages/validation`: client-env validation that fails clearly and **rejects privileged Supabase
  keys**; `packages/tracking-core`: Haversine primitive; `packages/api-client`: error envelope, retry
  classification, jittered backoff; `packages/domain`, `packages/i18n`, `packages/design-tokens`
  (owner's four theme palettes transcribed, spacing/radius/touch-target tokens).
- Local SQLite: transactional, checksum-verified migration engine + migration 0001
  (`local_owners`, `local_preferences`), single shared open with FK enforcement.
- `core/auth/secure-credentials`: owner-namespaced SecureStore adapter
  (`AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`, size-guarded).
- `core/telemetry`: redacting logger (coordinates, phone numbers, OTPs, tokens by key and pattern).
- Internal diagnostics screen + config-error screen (not product UI).
- Android manifest hygiene: legacy storage permissions blocked; draw-over-apps blocked in production.
- Docs: AGENTS.md, CLAUDE.md, README, ADR-001…006, KNOWN_LIMITATIONS, CONTENT_ASSET_REGISTER.

### Files / dependencies / migrations

- Migrations: local SQLite `0001 foundation_owners_and_preferences`. No Supabase migrations yet.
- Added dependencies: `expo-sqlite`, `expo-secure-store`, `expo-dev-client` (via `expo install`),
  `zod`, root dev tooling (`eslint ~9.39`, `eslint-config-expo`, `prettier`, `@types/node@22`).
- The three source documents were copied unmodified to `docs/PRODUCT_SPEC.md`, `ARCHITECTURE.md`,
  `ROADMAP.md` (byte-identical to the originals, verified with `cmp`). The originals remain in the
  parent folder.

### Evidence — commands actually executed (2026-11-26, Windows 10, Node 22.23.2)

| Check                                                    | Result                                                                                    |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `npm run typecheck` (7 workspaces)                       | Pass (exit 0)                                                                             |
| `npm run test` (Node test runner)                        | Pass — 26 tests: migrations/real SQLite 9, redaction 6, tracking-core 6, env validation 5 |
| `npm run lint` (`expo lint`)                             | Pass, 0 errors (1 warning fixed afterwards)                                               |
| `npx expo export --platform android --platform ios`      | Success — Hermes bundles built for both platforms (3.2 MB / 3.3 MB)                       |
| `npx expo-doctor`                                        | 20/20 checks passed                                                                       |
| `expo config` for local/staging/production               | Distinct names, schemes and IDs confirmed                                                 |
| `expo prebuild --platform android` + manifest inspection | Success; production manifest permissions: `INTERNET`, `VIBRATE` only                      |
| `npm audit`                                              | 3 moderate (build-tooling `minimatch`), no safe fix — see KNOWN_LIMITATIONS §B            |

> The unit-test count and any later changes are re-run at the end of the phase; see the section
> "Android development build on emulator" below for the on-device result.

### Android development build on emulator

- **Attempt 1 (project at its normal location) — FAILED after 14m33s.** Gradle task
  `:react-native-worklets:buildCMakeDebug[x86_64]` failed with `ninja: error: mkdir(...): No such file
or directory`. Cause: Windows 260-character path limit — CMake object paths under
  `C:\Users\HP\Downloads\Brij App Development\mera-braj\node_modules\react-native-worklets\...` exceed
  it. Not a code defect.
- **Attempt 2 (repo mounted on `subst M:`) — FAILED after 57s.** Task
  `:react-native-gesture-handler:generateCodegenSchemaFromJavaScript`: "this and base files have
  different roots: M:\node_modules\... and C:\Users\HP\Downloads\...". Gradle/codegen mixes the
  virtual-drive path with the real path, so `subst`/junctions cannot work around the long path.
  The mapping and generated `android/` folder were removed.
- **Real fix required (owner/developer machine decision):** build from a repository whose real path is
  short (for example `C:\mb`), or enable Windows long paths (admin registry change). The current
  location `C:\Users\HP\Downloads\Brij App Development\mera-braj` is too deep for React Native's
  native CMake build with the New Architecture. Android Phase 01 on-device verification is therefore
  **NOT RUN / blocked** until then.

### Not run / blocked (Phase 01 exit criteria)

- **iOS development build:** NOT RUN — no macOS/Xcode and no Apple Developer account. iOS JS bundling
  was verified only (Metro export), which does not prove the native build or runtime.
- **Physical Android/iOS device:** NOT RUN. Emulator results do not prove background location, audio,
  battery or OEM behaviour; those are Phase 05/16 gates.
- **EAS cloud build:** NOT RUN (needs owner approval; no EAS project linked).
- **Hermes-specific behaviour of `atob`** in key detection beyond what the emulator run shows.

### Decisions made (need owner awareness)

1. Followed the owner's prompt for the five-tab layout and theme palettes over the older spec (ADR-003,
   KNOWN_LIMITATIONS §C).
2. Placeholder bundle ID `com.merabrij.app` (ADR-005) — **owner to confirm**.
3. Removed the Expo template's `.claude/settings.json` (it enabled a third-party plugin) and nested
   `.git` created by the scaffolder.

### Next implementation step

Phase 02: theme engine from the owner's palettes (with WCAG checks), three-language i18n
(Hindi/English/Hinglish), reusable components, custom animated tab bar (Home · Explore · Yatra ·
Parivar · Profile), onboarding shell, six module entry screens, animation system. Needs: font choice
and licences, brand icon/splash, and the owner's confirmation of palette role mapping.

## Journey photos (YAT-05) — implemented, verification pending
- Saved-journey detail has a Photos section: add from library (max 12), thumbnails, view, remove.
- Each photo is resized to at most 1600 px and re-encoded as JPEG, which drops GPS and camera metadata. Stored only on this phone under the owner's folder. Nothing is uploaded.
- Deleting a journey, or deleting all data on this phone, removes the photo records and files. The data export lists photo records but does not embed the images.
- Checks run: tsc clean, lint clean, app tests 188 pass (record logic: 6 real-SQLite tests), `expo export` android OK.
- NOT RUN: on-device add/remove/delete. It needs a NEW EAS development build (expo-image-picker, expo-image-manipulator and expo-file-system are native). Older builds show "Photos need the latest app update."

## MapLibre map layer (M01-M03, parts of M05/M07): implemented, NOT device-verified
- Installed @maplibre/maplibre-react-native 11.5.1 (compatible with Expo 58, RN 0.88, React 19.3). Plugin added to app.config.ts. A new EAS development build is required.
- New core/maps/ (config, guarded loader, pure route geometry with 5 tests, JourneyMap). Used on the live Yatra screen and saved GPS journeys, with a route-only fallback when the module or style is unavailable.
- Checks run: tsc clean, lint clean, app tests 193 pass, expo export android OK (with --clear), expo config lists the plugin.
- NOT RUN: native build, map load on a device, live follow, fallback on style failure, background/offline/field scenarios (see GPS_FIELD_TEST_REPORT.md).
- NOT DONE: current-location marker before a journey, sacred-place markers, coordinator subscribe/status, offline basemap (disabled by policy), iOS build.
- npx expo-doctor reported 4 failed checks (3 unexpected-error checks, 8 packages with newer expected versions); not yet investigated.

## Map round 2: implemented, NOT device-verified
- Shared Location Coordinator now has subscribe/status (purposes, background flag, revoked flag; never coordinates) and a fix bus (core/location/fix-bus.ts) so Shravan and Passport can later register one consumer each. Fixes reach them only after the durable Yatra write, only while their purpose holds a lease, each consumer isolated, stale callbacks dropped. 5 new tests. No Shravan/Passport consumer exists yet.
- Idle Yatra screen now shows a map with ONE position lookup (no watcher, no background permission). It reads permission without asking; the button asks for foreground location only when tapped, with a plain explanation. A cached position older than 2 minutes is drawn grey and labelled last known; older than 6 hours or with a future timestamp is not shown. Denied, services-off, timeout and map-failure states have text.
- Sacred-place marker contract and one-source layer (core/maps/places.ts, PlacesLayer). The reviewed catalogue is EMPTY by design, so no marker appears and none is invented. A place shows only when published AND reviewed.
- Checks: tsc clean, lint clean, 200 app tests pass. expo install --check lists 8 patch-level updates (expo 58.0.26 to 58.1.0 and 7 expo-* packages); not applied, to avoid changing the stack before device testing.

- Map idle screen location (updated): uses high-accuracy GPS with a bounded refinement watch (stops at 20 m accuracy or after 25 s, and on leaving the screen), shows an accuracy ring and "Accuracy about N m". A cached position is only a labelled placeholder until a real reading arrives. Not device-verified; the true accuracy depends on the phone and sky view.

## Native-module features (round 3): implemented, NOT device-verified
- Shravan audio engine preview (expo-audio): plays a synthetic 24 s test tone (assets/audio/dev-test-tone.wav), play/pause/stop, background playback and lock-screen entry, audio mode doNotMix, listening history recording only the time actually played (accidental taps under 3 s are ignored). Shown ONLY when EXPO_PUBLIC_APP_ENV=dev, under a "Development preview" label; staging/production keep the honest "not available" screen. It is NOT Braj Shravan: no scripts, recordings, triggers, packs or rights exist. The module flag stays off.
- Passport QR scanner preview (expo-camera): camera and its permission only after tapping Scan; reads the structure MBQR1:placeCode:token; stores a QR_PENDING scan (deduplicated, owner-scoped). It cannot verify signature, expiry or place binding (needs the server verifier and partner keys), so it never says visit or proof of presence and never opens a link. Dev builds only.
- Local migration 10: local_listens, local_qr_scans (cascade with the owner). 5 new tests.
- Checks: tsc clean, lint clean, 205 app tests pass, expo export android OK (run from PowerShell; from Git Bash Metro intermittently fails to resolve the @mera-braj workspace packages).
- NOT RUN on a device: playback, lock-screen controls, background audio, interruption (call/other app) behaviour, camera scan.
- NOT DONE: journey share image (react-native-view-shot): the specification says shares exclude the exact route by default and needs a preview; not started. GPS-triggered narration, offline packs, audio focus handling beyond the library defaults.

## Journey share image (round 4): implemented, NOT device-verified
- Installed react-native-view-shot 6.1.1 (autolinked, no config plugin). Loaded through the guarded loader; its own types are not imported because its TypeScript source does not compile under our strict settings.
- Share now opens a preview sheet with the actual card (app name, journey name, distance, date, honest source label). The route outline is added only if the person turns it on (off by default); it is a plain outline with no map, place names or coordinates, and only offered for GPS journeys. The image captured is exactly the preview. If the image modules are missing, the same text message is shared instead.
- Checks: tsc clean, lint clean, 205 tests pass, expo export android OK (PowerShell). NOT RUN: capture and share on a device.
- No further feature needs a new package. NetInfo and secure-store are already installed but unused until sign-in and sync can be wired (blocked on an SMS provider).

## Round 5: remaining local features (implemented, NOT device-verified)
- Sankalp edit goal (SAN-03): name and target only; kind, cadence, unit and start date stay fixed so past entries keep their meaning; archived goals cannot be edited; owner-scoped SQL tested. Changing a target also changes how past periods read against it (no history is rewritten).
- Yatra history (YAT-07): All / This month / This year and All / GPS / Self-recorded filters, a summary (count and total km of the journeys shown), and an honest "stored on this phone only, not backed up yet" line. 3 filter tests. There is still no cloud backup, so no per-journey backup status can exist.
- Passport manual visits (PAS-05): local_visits (migration 11), self-recorded place name, real date not in the future, note; evidence is always MANUAL and labelled self-recorded; delete; 3 tests. Dev builds only (inside the Passport dev preview). No catalogue, collections or stamps.
- Data export now also includes listening history, QR scans and visits. Deleting all data cascades through them.
- Checks: tsc clean, lint clean, 212 app tests pass, expo export android OK (PowerShell).
## Still not implemented, and why
- Sign-in (phone OTP), session persistence, guest-to-account merge UI, account deletion, offline sync wiring: need an SMS provider (India DLT) to test. Writing untested login and data-merge code is a data-loss risk, so it was not written.
- Parivar, Seva: need server tables with RLS and real coordinators/NGO partners; donations stay disabled by decision.
- Real Shravan and Passport catalogue, route catalogue, sacred-place markers: need reviewed content and coordinates.
- Offline basemap: needs a licensed tile source. Notifications beyond reminders and push: need a backend and device-token table.
- Share-with-photo and QR share, hometown (needs city data), iOS build, field GPS validation.

- 2026-11-27: App name under the icon now depends on the build (owner decision, replaces the one-name rule): dev = "Mera Brij Dev" (com.merabrij.app.dev), preview = "Mera Brij Preview" (com.merabrij.app.staging), production = "Mera Brij" (com.merabrij.app). Set in apps/mobile/app.config.ts (displayName). Checked with expo config for all three environments; needs a new build to appear on the phone. In-app text and notifications still say "Mera Brij".

- 2026-11-27: Shravan and Passport are switched ON in development builds only (EXPO_PUBLIC_APP_ENV dev or unset) and shown as "Preview" instead of "Coming soon". They open the labelled developer previews (test tone; self-recorded visits and QR reader). Staging and production keep them off. Parivar and Seva stay "Coming soon": they need server tables and real coordinators/partners. Not device-verified.

## Shravan sample stories: implemented, NOT device-verified
- Installed expo-speech 58.0.4 (loaded through the guarded loader; needs a new build). 4 SAMPLE stories (Giriraj, Mansi Ganga, Radha Kund and Shyam Kund, the spirit of parikrama) in hi/en/hinglish/gu, shown with their text and read aloud by the PHONE voice (text-to-speech), in the audio language chosen in Settings. Hinglish is read by the English (India) voice.
- The text is unreviewed placeholder content written by the developer, marked "Sample content" on screen, and must be replaced by reviewed scripts. It is not narration or a recording. No coordinates, no GPS triggers: manual listening only, no location.
- If the phone has no voice for the language (often Gujarati), the screen says so and the text is still readable. Listening is saved to history as sample (is_fixture), never as real devotional listening.
- Checks: tsc clean, lint clean, 216 tests pass (4 new content/voice tests), expo export android OK. NOT RUN on a device: speech, voice availability per language, stop/interrupt behaviour. Android text-to-speech does not play from a locked screen the way the audio engine does; not tested.

## Content library and Content manager (round 6): implemented, NOT device-verified
- New local content store (migrations 12, 13): local_content (stories, places, communities, events, NGOs, campaigns as validated JSON), local_choices (what the person chose in the Parivar/Seva previews), local_visits.place_id. Content is device-level, not personal data, and is not in the data export or delete-all.
- Sample library, added once per device and marked "Sample content": 4 stories (4 languages), 12 real well-known places in Govardhan/Vrindavan/Mathura/Barsana/Nandgaon with NO coordinates and not reviewed, 2 invented communities, 2 events, 1 invented NGO (not verified) and 2 campaigns. Deleted samples stay deleted.
- Content manager (dev builds, Settings > Development): add, edit and delete every kind; one form generated from per-kind field lists; validation (required English field, numbers, real dates, coordinate ranges, both coordinates or neither, references must exist); deleting a parent removes its children; editing a sample makes it yours. English-only tool. Saved on THIS phone only.
- Module screens now read the library (dev builds only, "Preview" tag): Shravan stories (read aloud by phone voice), Passport places grouped by region with "I visited" (self-recorded visit linked to the place; progress per region), Parivar communities and events with local-only Join and "I will attend", Seva NGOs (Verified / Not verified), campaigns and a local-only "I am interested". No donation, payment, contact or discussion.
- Checks: tsc clean, lint clean, 224 tests pass (content types, SQL, seed validity, choices, migrations), expo export android OK. NOT RUN on a device.
- To make content visible to OTHER users it needs server tables, row-level access rules and a review/publish step; none exist. Until then content added in the manager exists only on the phone it was typed on.
- Regional audio packs are not part of this: they need audio files, a download manager and integrity checks.

- 2026-11-27: The "Coming soon" label is removed everywhere in every environment (Home tiles, Explore cards, module placeholder screen, translations). Where a module is off (staging/production for Shravan, Passport, Parivar, Seva) its tile stays but has no label, and opening it shows the plain "not available yet" message. Dev builds show "Preview" on the four preview modules. Hiding the tiles or enabling those modules in production would be a separate decision; the previews contain sample data, so they stay off in staging/production.

- 2026-11-27: Preview features (Shravan, Passport, Parivar, Seva previews, Content manager, sample data) now run in DEVELOPMENT and PREVIEW (staging) builds and are OFF in production. One switch: previewFeaturesEnabled() in core/config/feature-flags.ts (env unset/dev/staging = on; production or anything unrecognised = off). eas.json now sets EXPO_PUBLIC_APP_ENV per profile (development=dev, preview=staging, production=production), and app.config.ts falls back to EAS_BUILD_PROFILE. IMPORTANT: preview and production cloud builds now validate as staging/production, which REQUIRE EXPO_PUBLIC_SUPABASE_URL (https) and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY as EAS environment variables for those profiles (the .env file is not uploaded to cloud builds); without them the app shows the configuration error screen. Not device-verified.

- 2026-11-27: Spelling fixed: the English and Hinglish text, the sample content and code comments now say "Brij" (Mera Brij, Brij Shravan, My Brij Journey, Brij Yatra Passport, My Brij Parivar). Hindi (ब्रज) and Gujarati (વ્રજ) are unchanged because they are different scripts with their own correct spelling. Identifiers were NOT renamed: database file mera-braj.db, packages @mera-braj/*, link scheme merabraj, location task name. Renaming the database would orphan existing journeys. Sample content already on a device is refreshed to the new spelling once (content seed v2), keeping edits and deletions.

- 2026-11-27: Fixes from the first device log: (1) MapLibre "`id` cannot be changed" in LocationMap and JourneyMap: MapLibre drops empty children before assigning ids, so a layer that appears later shifted the others; the accuracy ring, route line and markers are now always rendered in a fixed order. (2) AppHeader read router.canGoBack() during render; it now uses the useCanGoBack hook. (3) expo-speech is probed with requireOptionalNativeModule before it is required, so a build without it no longer logs a red "Cannot find native module ExpoSpeech" (the feature just reports that it needs the latest build). The "No task registered for key expo-task-manager" warning was NOT traced: the message is not in the installed packages; it is most likely native-side and came from the build that lacks the newest modules. Re-check on the new build. tsc, lint, 225 tests pass; not re-run on a device.

## Screen layout refactor, round 1 (mockup-based): Shravan, Passport, Parivar, Seva - implemented, NOT device-verified, NOT compared against the mockups on a device
- Reference: the nine proposed mockups (Home, Shravan, Passport, Parivar, Seva, Explore, Yatra recording, Journey history, Naam Jap). The mockups use stock photographs that cannot be licensed here, so thumbnails use the app's own bundled illustrations; no photo is used as evidence of a place, group or NGO.
- Shared building blocks (components/discovery.tsx): SearchField, FilterChips, ArtThumb, MediaRow. All four modules read the same content library through typed view builders (story-view, parivar-view, seva-view, passport-progress), so sample data and future published data render through the same components.
- Shravan: catalogue (search, region chips, featured story, virtualised story list, location-based row), story details (language, listen, transcript on demand), full player, downloads, listening history, location-based screen, and one app-wide playback service with a mini player shown under Shravan screens and in the tab dock. Stories with only text are read aloud by the phone voice; the length is an ESTIMATE from word count. The test tone moved to Diagnostics (AudioTestTone). Downloads and location-based listening are honest unavailable screens.
- Passport: cover with real counts, region collections with progress, collection details, place details, stamp gallery, visit history with the manual visit form, QR scanner screen. Counting follows passport-progress rules (distinct places; repeat visits and free-text visits do not move collections). Evidence is always "self-recorded".
- Parivar: city picker, search, Discover / My groups / Events, compact community and event cards, community details, event details, local-only Join and RSVP (clearly labelled as saved on this phone only).
- Seva: hub with hero and four tiles (Volunteer, Contribute goods, Organisations, My Seva), opportunity listing, NGO directory and profile, campaign list/details by type, My Seva (interest). Verified badge only when the content says verified. Donations are not offered.
- Production isolation: Shravan, Passport, Parivar, Seva route stacks and the Content manager are gated by previewFeaturesEnabled(); production shows the plain unavailable screen or redirects. Diagnostics (with the test tone) was already hidden in production. The content manager can only edit this phone's own library; nothing is published from the client.
- The floating blue gear icon in the screenshots is NOT drawn by app code (no app component is positioned in that corner); it matches the Expo development client tools button, which exists only in development builds.
- Checks: tsc clean, lint clean, 240 tests pass (new: story-view, passport-progress, parivar-view, seva-view, campaign type, estimate), expo export android OK.
- NOT DONE in this round (the same brief also covers them): Explore, Yatra setup and recording layout, journey history and details, Sankalp dashboard and Naam Jap, Home, Profile. Also not done: native date picker for manual journeys, route thumbnails, expand-map control, a real offline-cache layer. NOT RUN: any screen on a device, side-by-side comparison with the mockups, language/theme/large-text checks of the new screens.

## Premium devotional UI transformation, round 1 (2026-11-30): foundations only, NOT visually verified
- Done: reference analysis with Pillow-measured colours (docs/design/UI_REFERENCE_ANALYSIS.md), asset manifest, artwork generation prompts, design-system note, visual comparison report (which records that NO comparison was possible).
- Done in code: serif display typography (Cormorant Garamond, Noto Serif Devanagari, Noto Serif Gujarati, SIL OFL, one semibold weight each, ~1 MB) through AppText display prop, applied to screen titles, section headers, the Home wordmark and greeting; time-of-day greeting row on Home (local clock only, 4 languages, tested); typed artwork registry (theme/artwork-keys.ts tested, theme/artwork.ts) and ArtThumb support for real images with vector fallback; passport region cards use the registry. No theme token was changed.
- NOT done and why: rich Radha-Krishna / temple / region artwork (no image generation available; prompts provided; files must come from the owner or a licensed source); side-by-side screenshots (no device or emulator access); Home tile artwork, gold hero CTA, hero blend; Explore re-layout; Yatra, history, Sankalp, Profile polish; reference features outside the approved scope (playlist, favourites, shuffle, seek, speed, sleep timer, locked regions, member counts, campaign progress, completed seva) were deliberately not built.
- Checks: tsc clean, lint clean, 242 tests pass, expo export android OK. The new fonts add about 1 MB to the bundle; a new development build is not required for fonts (JS assets).

## Premium UI transformation, round 2 (2026-11-30): layout work, NOT visually verified
- Artwork system: docs/design/asset-manifest.json (23 slots with path, size, ratio, format, transparency, max size, usage, focal point, text-safe area), slot list and mappers (theme/artwork-keys.ts), generated loader (theme/artwork.generated.ts via `npm run artwork:sync`), and a test that keeps the JSON and the slot list identical. Dropping a file at its path and running the sync enables it with no layout change.
- Shared components: DevotionalHero (maroon and light variants, image fading into the ground, vector fallback), image support in ArtThumb, MediaRow, ActionTile and ImmersiveCard.
- Screens changed: Explore rebuilt (hero, search, category row, region chips, sacred places, stories; content only in dev/preview builds; no routes, distances or map because there are no surveyed routes or reviewed coordinates); Shravan featured card uses DevotionalHero and story artwork; Passport cover is a DevotionalHero followed by a stats strip with real counts (places visited of total, saved journeys, completion %) and stamps that can show an image; Parivar and Seva heroes use DevotionalHero; Home tiles accept the tile artwork slots.
- Theme: Vrindavan primary is now #8C1F30 and background #FDF6EF (measured from the references); the design-token contrast tests pass; other themes untouched. The native splash and notification colours still use the old values until a native rebuild.
- Checks: tsc clean, lint clean, 243 tests pass, expo export android OK. NOT done: visual comparison (needs screenshots from your phone).
- NOT implemented yet from the brief: gold hero button and tile painting on Home beyond the slots, Yatra and journey history layout, Sankalp and Naam Jap layout, Profile and preferences layout, bell icon, map-based place browsing (needs reviewed coordinates).

## Bhakti Sangrah, Phase 1 (2026-12-10): research and design only
- Added `data/bhakti-sangrah/` (146-entry draft catalogue, audio inventory), `data/bhakti-sangrah/_archive/docs/BHAKTI_SANGRAH_PHASE1.md` (archived), and a PROPOSED (not applied) migration in `supabase/proposed/`. No app code, no migration, no dependency changed; Naam Jap and Mera Bhajan untouched.
- 0 audio items approved. 4 files checksum-verified only. Device playback: NOT RUN. Blockers and owner decisions: see section 6 of the report.

## Bhakti Sangrah, Phase 1B (2026-12-10)
- Added dev-only POC `apps/mobile/src/features/bhakti/` (mounted in Diagnostics; `tsc` clean, eslint clean, 319/319 tests incl. 4 new; Naam Jap and Mera Bhajan untouched; no dependency added). NOT run on any device.
- Added `data/bhakti-sangrah/audio-pipeline/`, `audio-poc/` (35 eSpeak samples, local comparison player), reports `data/bhakti-sangrah/_archive/docs/BHAKTI_SANGRAH_PHASE1B.md` (archived) and `docs/bhakti-sangrah/`. 0 audio approved. Indic Parler-TTS blocked on Hugging Face terms.

## Bhakti Sangrah Phase 1C (2026-12-10) — archived: data/bhakti-sangrah/_archive/docs/BHAKTI_SANGRAH_PHASE1C.md
Emulator-only playback POC evidence (tap/auto counting verified); advanced AI audio NOT yet generated (needs owner actions); physical-device/iOS tests NOT RUN. tsc/eslint clean, 319/319 tests pass.
Phase 1C update (2026-12-10): Tiny-TTS executed under approval (40 MP3, machine QC pass, human review pending); human-voice processing route built (`human_to_devotional.py`); more emulator playback tests (pause/seek/offline/background PASS; interruption NOT RUN). No AVD data deleted (ownership uncertain). Kokoro and Indic Parler blocked on owner actions.
Phase 1C update 2 (2026-12-10): Kokoro-82M executed (40 MP3, machine QC pass, no listening review); human pipeline gained harmonium pad/room tone/single-rep/loop; licence evidence for CC0/CC BY-SA recordings recorded; AVD cleanup table prepared (nothing deleted); POC labels + burst report added; remaining emulator tests (interruption, recovery, speed, transitions) NOT RUN.

## Bhakti Sangrah — Supabase catalogue + gallery (2026-12-10, simplified scope)
- Migration `supabase/migrations/20261212000000_bhakti_sangrah.sql` (additive): `bhakti_categories`, `bhakti_deities`, `bhakti_compositions`, `bhakti_audio_variants`, `bhakti_preview_keys`, function `bhakti_preview_ok()`, buckets `bhakti-audio-drafts` (private), `bhakti-audio-public`, `bhakti-artwork`. Publish gates are database constraints/trigger. Validated on PGlite (`supabase/tests/bhakti_sangrah_validation.sql`); **NOT applied to the Supabase project** (see data/bhakti-sangrah/supabase-import/README in docs/BHAKTI_SANGRAH_IMPORT_REPORT.md).
- App: `features/bhakti/` (bhakti-logic + 6 unit tests, bhakti-api, gallery + detail screens), routes `app/bhakti/`, Home row (development/preview builds only), strings in en/hi/gu/hinglish. tsc, eslint, 341 tests pass. Not run on a device against live data.
- Pending (owner list): AI model research, advanced generation, emulator/device tests, Automatic Jaap, Naam Jap integration, offline downloads, playlists, sleep timer, advanced player, background/lock-screen tests, admin portal, R2, infra optimisation, emulator cleanup, production deployment.

## 2026-12-10 — Bhakti Sangrah Supabase integration applied
Migration `20261212000000` applied to the BrijApp project; 146 compositions, 93 audio rows imported and 93 draft files uploaded to the private bucket `bhakti-audio-drafts`. Nothing is published. POC player and repetition counter archived to `data/bhakti-sangrah/_archive/`. Verified by SQL and REST; device/emulator checks NOT RUN. Details: `docs/BHAKTI_SANGRAH_IMPORT_REPORT.md`.

### Mera Bhajan Mode A on device: long recordings, recovery, key preview (2026-12-11)
Implemented, verification pending: streaming memory reductions, in-stage cancel, file-based Android audio path, job restart recovery with crash-loop guard, optional key preview. Tested locally: 81 to 83 engine checks, 335 app tests, tsc clean. Compiled: Kotlin and arm64 native. NOT RUN: any real device. Details in docs/MERA_BHAJAN_MODE_A_ON_DEVICE.md section 9.

## 2026-12-11 — Bhakti Sangrah content collection
63/146 compositions now have draft prayer text (+IAST transliteration), 33 have original unreviewed meanings (en/hi/gu), 99 use 16 shared deity artworks, 4 more compositions have CC0/PD draft recordings (9 unique with audio). Nothing published. Migration `20261213000000` (artwork credit columns) applied. Blockers: `data/bhakti-sangrah/content-blockers.json`. Details: `docs/BHAKTI_SANGRAH_IMPORT_REPORT.md`.

## 2026-12-11 — Bhakti Sangrah content round 2
Texts 63→88 of 146 (all with IAST transliteration and original unreviewed hi/en/gu meanings), artwork 99→124 compositions (22 deity images), audio unchanged at 9 unique compositions (no recording passed the rights checks). Sources and blockers: `docs/BHAKTI_SANGRAH_IMPORT_REPORT.md`, `data/bhakti-sangrah/content-blockers.json`. Nothing published.

## 2026-12-11 — Bhakti Sangrah closure
147 unique compositions: 88 complete texts + 13 naam units (101 with IAST transliteration and original unreviewed hi/en/gu meanings), 9 with audio (97 private draft files), 125 with artwork (22 shared deity images). Duplicates merged (aliases in tags, archive in `data/bhakti-sangrah/_archive/`). Nothing published. Handover: `docs/BHAKTI_SANGRAH_IMPORT_REPORT.md`; status per composition: `data/bhakti-sangrah/content-status.json`; audio list for owner: `data/bhakti-sangrah/audio-pending-for-owner.md`.

## Google sign-in (Firebase client IDs + Supabase Auth) — 2026-12-15

Implemented, unit-tested (7 tests), typechecked; NOT tested on a device. Native Google Sign-In -> ID token -> Supabase `signInWithIdToken`. Needs owner setup (Firebase SHA-1s, Supabase Google provider with nonce check skipped, `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`/`..._IOS_CLIENT_ID`) and a new native build; app version bumped to 1.1.0. See docs/GOOGLE_SIGN_IN_SETUP.md.

## Email + password sign-in — 2026-12-15

Implemented, unit-tested (6 tests; suite 383 pass), typechecked; NOT tested against live Supabase or a device. Login, sign-up (Email tab) and forgot password (6-digit emailed code, new screen). JS only: no new native build. Needs Supabase Reset Password template with {{ .Token }}. See docs/EMAIL_PASSWORD_SETUP.md.

## Push notifications (Android first) — 2026-12-17

Implemented and unit-tested (app 14 + send function 8 tests; suite 400 pass), typechecked; NOT deployed, NOT tested on a phone. Opt-in in Settings > Notifications, tokens in public.push_tokens (migration 20261217000000), send-push Edge Function, in-app tap routing. Needs: migration applied, GOOGLE_SERVICES_JSON EAS file variable, FCM V1 key per package in EAS, function deployed + PUSH_SEND_SECRET, new native build. iPhone push and categories/quiet hours not built. See docs/PUSH_NOTIFICATIONS_SETUP.md.

## App heartbeat — 2026-12-17

Implemented and unit-tested (12 tests), typechecked; NOT applied (migration 20261219000000), send-push NOT redeployed, NOT tested on a phone. Runs automatically for every install (owner decision, no consent toggle); Privacy screen text updated in 4 languages. See docs/APP_HEARTBEAT.md.

## Festival themes — 2026-12-17

Implemented, unit-tested (design-tokens 10 tests incl. WCAG contrast for all 14 themes; app suite 417 pass), typechecked; NOT seen on a phone. 10 festival themes, an automatic "Festival themes" choice driven by a date-window list, manual pick anytime, i18n in 4 languages. Built-in windows cover 2027 only; admin-supplied windows and new palettes not built. See docs/FESTIVAL_THEMES.md.

## Alternate app icons — 2026-12-23

Implemented: 22 alternate icons (10 Signature + 12 Festival) bundled natively on Android (launcher aliases) and iOS (alternate icon sets), local Expo module `expo-app-icon`, config plugin `plugins/app-icons`, gallery at Settings > Appearance > App icon, 4 languages. `version` bumped to 1.4.0 (native change; OTA must not reach 1.3.x). Evidence: typecheck clean, app suite incl. new catalog/asset/i18n tests pass; Android prebuild + Gradle manifest merge, resource link and Kotlin compile of the module succeeded. NOT RUN: on-device icon switching (Android and iOS), iOS compile/prebuild, EAS build. See docs/APP_ICONS.md.

## App icons: Supabase backend + Follow Brij — 2026-12-24

Migration `20261224000000_app_icon_remote_config.sql` APPLIED to production (owner-approved) with `supabase db push`; existing schema unchanged (same table/function/policy/trigger counts and column hash before and after). Validation `supabase/tests/app_icon_validation.sql` passed on the real project and rolled back (no fixtures, audit rows or schedules left; a tampered copy fails as expected). Live state: 22 icons (10 + 12), remote switching OFF, no schedules. Anonymous API checks: RPC answers `enabled:false`; schedule insert, settings update, `updated_by` read and admin functions are all refused. App side: typecheck clean, 488 tests pass, Android bundle builds. NOT RUN: device behaviour, an admin-role session against production (admin permissions were exercised by the rolled-back test with fixture admins). See docs/APP_ICONS.md.

## Web foundation (Phase A) — 2026-12-27

Implemented; browser-verified in Chrome only (signed-in checks used a Supabase-faking harness, not real accounts); typecheck clean, 492 app tests pass, Android and iOS bundles still build. Same Expo codebase now builds for the web: SQLite (wasm), encrypted browser credential store, MapLibre GL map, browser geolocation for Parikrama, IndexedDB file store for photos, Google Identity Services sign-in (needs the site origin added in Google Cloud). Not available on web: local reminders, push, Apple sign-in, Bhajan creation. No visual redesign yet (Phase B). See docs/WEB_COMPATIBILITY_MATRIX.md and the ADR-002 amendment.

## Web design system and adaptive shell (Phase B) — 2026-12-27

Implemented; browser-verified in Chrome only. Not committed or deployed. Design: `docs/WEB_DESIGN_SYSTEM.md`; screenshots: `docs/screenshots/web-phase-b/` (1920, 1440, 1280, 1024, 768, 390 for Home, Yatra, Shravan; plus recording, Hindi, theme menu, collapsed sidebar). Shell (collapsible sidebar, top bar with theme/language menus, mobile bottom bar and drawer), web design-system components, and the first three modules (Home, Meri Braj Yatra, Braj Shravan) redesigned for the browser. The Yatra recording strip no longer overlaps Pause/Finish (it is a layout row under the page). Web bundle: main chunk 7.37 MB to 4.16 MB (gzip 1.47 to 0.98 MB) by serving a generated lucide icon subset and loading maplibre-gl on demand (1.04 MB separate chunk). Checks: `tsc` clean, 492 app tests and 10 design-token tests pass, Android and iOS exports build. NOT RUN: real Supabase accounts/data, real audio playback, Safari/Firefox/mobile browsers, native device regression of the shared edits, Lighthouse, screen-reader pass.

## Web premium visual refinement (Phase B+) — 2026-12-27

Status: implemented; awaiting the owner's visual approval. Not committed, not pushed, not deployed. Phase C not started.

Verified now (latest code):
- `tsc --noEmit` clean; `npm test` 492 pass / 0 fail; design-tokens tests 10 pass.
- Web, Android and iOS `expo export` all succeed (Android 4940 modules, iOS 4942). `maplibre-gl`, the shell storage key, `data-mb` and the reduced-motion CSS are absent from both native bundles.
- ESLint on `src`: 1 error and 3 warnings, all in other sessions' committed files (`features/splash/BrandSplash.tsx`, `core/updates/UpdateAppliedModal.tsx`, `features/auth/AuthParts.tsx`). None are in files changed by the web work; they were not touched.
- Shared files changed (`HomeScreen`, `YatraScreen`, `ShravanScreens`) only gained `export` keywords and optional props (`mapHeight`, `hideMap`); defaults reproduce the old native behaviour.

Verified in Chrome against a faked Supabase backend (mocked-backend verification; no real account or data): Yatra location dialog (desktop centred 560 px, phone bottom sheet), Shravan audio-language dialog (desktop and phone), profile popover, Escape closes each, keyboard tab order with visible outline, reduced-motion disables all 17 animated elements, all four languages and the Shyam (dark) and Diwali (festival) themes on Home / Yatra / Shravan at 1440 px with no page-level horizontal scroll.

NOT RUN: Safari, Firefox, real mobile browsers, a real Supabase account or data, real audio playback (web speech availability untested), Lighthouse, screen-reader pass, Google web sign-in on a real origin, contrast audit of every festival theme, native device regression.

Intermittent web export failure ("Unable to resolve module @mera-braj/design-tokens"): seen 6 times in roughly 15 web exports (it is a different onboarding file each time), never in Android or iOS exports run in the same period. The workspace link and package are intact, the failure comes and goes on identical code, and `--clear` does not fix it (it failed with `--clear` too). Exports run with a private temp directory (`TEMP`/`TMP` pointed at an empty folder, so Metro uses its own cache) succeeded every time (4 of 4: two web, one Android, one iOS). Cause is therefore NOT confirmed, but the evidence points at Metro's shared on-disk cache or file-map being disturbed by other node/Metro processes running from this working tree (there are several long-running node processes from other sessions). Workaround: retry, or build with a private `TEMP`. Not a defect in the app code or the workspace links; it should still be watched in CI.

Bundle (web, production): main chunk 3.89 MB (0.92 MB gzip), entry 1.13 MB, maplibre-gl 1.04 MB lazy.

Review material: `docs/screenshots/web-phase-b-plus-review/` (six images), full set `docs/screenshots/web-phase-b-plus/`, previous design `docs/screenshots/web-phase-b/`. Artwork needs: `docs/WEB_ARTWORK_MANIFEST.md`. Phase C plan: `docs/WEB_PHASE_C_INVENTORY.md`.


## Web Phase B+ round 2 — independent review changes — 2026-12-27

Status: implemented; awaiting visual approval. Not committed, not pushed, not deployed.

Screenshot discrepancy: `docs/screenshots/web-phase-b-plus-review/` (and `web-phase-b-plus/`) were generated from the Phase B+ build; none of its files is byte-identical to any of the 23 Phase B images in `web-phase-b/`. If the reviewer saw older designs, they were looking at the wrong folder. This round's images are in `web-phase-b-plus-r2/` and `web-phase-b-plus-review/` (replaced with the latest 1920 px and 390 px full-page shots, taken from a production-environment build).

Changes (web presentation only; native files are untouched apart from optional props):
- Shell: sidebar is lighter (card surface, hairline edge, 244 px / 76 px rail, soft active pill with a dot, quieter group labels).
- Platform wording: `web/web-copy.ts` overrides the phone-worded strings that the web screens show (this phone, phone settings, phone voice, background recording) with browser wording in all four languages; applied only by the web build; native resources untouched.
- Mera Bhajan: hidden in production web (sidebar, Home card) and `app/bhajan/_layout.web.tsx` redirects direct links to /home in production; development and staging builds keep it. Seva, Passport, Sankalp, Shravan tiles follow their module flags (Home falls back from the feature layout to a plain grid if any module is off). The native Bhajan code is untouched.
- Yatra: slim header; idle = start panel beside a large map; recording = controls column (GPS status, distance, time, Pause, Finish) beside the live map, no onboarding banner or town discovery before them, recording strip not repeated on /yatra; phone-size browsers show distance, time, Pause and Finish above the map. Map loading state with slow-connection note added (`web/maplibre.tsx`); the existing map failure states are unchanged.
- Shravan: twilight "listening room" with aarti rings, arch painting, play/stop/previous/next, "Up next" list and the language / player / history actions beside the player; library as framed-painting cards (phone-size browsers keep compact rows). Only play and stop exist in the audio engine; nothing else is simulated.
- Home: asymmetric two-column feature grid (Yatra large + Passport/Sankalp pair; Shravan tall + Seva), practice panel with live totals or three quick actions, shorter hero and phone-size card heights.
- Artwork integration: `assets/web/**` -> `npm run artwork:sync-web` (also run by `prepare-web.mjs`) -> `src/web/artwork.generated.ts` -> `src/web/artwork.ts` lookups (`hero-*`, `bento-*`, `town-<id>`, `story-<id>`, `yatra-arch-*`). No files exist yet, so every slot still shows its previous art; no placeholders were added.

Checks on the final code: `tsc` clean; 492 app tests + 10 design-token tests pass; ESLint clean on all changed files (the only findings are the three pre-existing files listed above); web (production env), Android (4944 modules) and iOS (4946 modules) exports succeed, with no web-only code in the native bundles. Chrome checks on the production build (mocked backend): Bhajan absent from nav and Home and `/bhajan`, `/bhajan/library` redirect to /home; dialogs, popover, keyboard order, reduced motion; recording at 1440x900 has Pause and Finish at y=471-523 and clickable, at 390x844 at y=268-320 and clickable; five languages/themes at 1440 with no page-level horizontal scroll.

NOT RUN: Safari, Firefox, real phones, real Supabase account/data, real audio, Lighthouse, screen reader, tile-loaded maps (the test machine has no map tile access, so maps show the loading state or the base layer), the artwork integration with real files (no files delivered), festival themes other than Diwali.

## Phase C: web transformation of the remaining screens

- Layout registry: `WIDE_PREFIXES` and `NARROW_EXCEPTIONS` in `src/web/shell/nav-items.ts`. A route is wide only if its prefix is listed and it is not an exception.
- Per-module browser strings: `src/web/copy/<module>.ts` (keys `web.<module>.*`, four languages), applied by `applyModuleCopy` from `applyWebCopy`; native resources are untouched.
- New primitives in `src/web/ui`: `WebTabs`, `WebStat`, `WebEmpty`, `WebListDetail`, `WebFormPage`, `WebTable`, `WebMapPanel`, `WebChoice`, `WebPageHead`, plus `gate-context.ts` and `shell/GateLayout.web.tsx`.
- Web screens live in `features/*/…Web*.tsx` and are imported by `*.web.tsx` route files. Native files only gained `export` keywords, except the small `useGateSplit` branches in `AuthParts.tsx` and `(onboarding)/welcome.tsx` (no effect outside the web split).
- Duplicated logic to keep in step with native: account deletion (settings index), profile edit and notifications load/save, review/manual journey save, journey delete, new sankalp submit, QR save, temple "I visited" save.
- **Expo Router bundles `*.web.tsx` into native builds.** Its native context regex matches `.web` files, so every browser screen was being compiled into the Android and iOS bundles (dead code; Android grew from 4920 to 5024 modules). `metro.config.js` now resolves `*.web` route files under `src/app` to an empty module on native. Android 4920 modules, iOS 4922, no web screens in either bundle.

## Phase C: reproducible web build procedure and Metro resolution fix

- Symptom: `expo export --platform web` failed intermittently with `Unable to resolve module @mera-braj/design-tokens` (a different importer each time). After the B+ notes it also failed 3 of 3 once Phase C code was added, even with a private temp folder, so the shared temp cache was not the (only) cause.
- The workspace packages are NTFS directory junctions in `node_modules/@mera-braj`. Metro's hierarchical lookup through a junction was unreliable. `metro.config.js` now sets `resolver.extraNodeModules` for `api-client`, `design-tokens`, `domain`, `i18n`, `tracking-core` and `validation`, pointing at `packages/<name>`; Metro uses it when the normal lookup finds nothing.
- Result after the change: 6 of 6 exports succeeded on the first attempt (web x3, Android x2, iOS x2 including the final runs). That is a small sample, so the cause is described as probable, not proven; if the error returns, rerun once and report it.
- Procedure: from `apps/mobile`, `node scripts/prepare-web.mjs`, then `EXPO_PUBLIC_APP_ENV=production npx expo export --platform web --output-dir <dir>` (use a private `TEMP`/`TMP` folder if other Metro processes are running on the machine). Native: `npx expo export --platform android|ios`. After a web export, restart any static file server pointed at the output folder (the export deletes `index.html` first).

### Phase C verification (Chrome only, faked Supabase backend, production-env web build)
- `tsc --noEmit` clean; `npm test` 492 pass, 0 fail; ESLint: only the 4 pre-existing problems in other sessions' files (`BrandSplash.tsx`, `UpdateAppliedModal.tsx`, `AuthParts.tsx` warnings).
- Exports: web 2593 modules, Android 4920, iOS 4922, all successful on the first attempt. No browser screen (`HomeWebScreen`, `SettingsWebFrame`, `SevaWebHub`) and no `maplibre-gl` in the native bundles.
- Responsive sweep of 27 redesigned routes at 1920, 1440, 1280, 1024, 768 and 390 px (`docs/screenshots/web-phase-c/`, plus `report-<width>.txt`): no page-level horizontal scroll. Two layout bugs found and fixed during the sweep (form panels wider than a phone screen; a 420 px empty gap in page heads on phones). Remaining off-screen elements are intentional scroll strips (settings pills, filter chips).
- Direct URL load and browser refresh keep the route (`/sankalp/new`, `/settings/theme`, `/passport/scan`, `/seva/ngos`). Keyboard: skip link, sidebar and page controls take focus in order with a visible ring. Reduced motion: no running animations.
- Themes Shyam and Diwali and languages Hindi, Gujarati and Hinglish rendered on Explore, Settings, Passport, Sankalp and Parivar at 1440: no horizontal overflow (`docs/screenshots/web-phase-c/themes-languages/`).
- NOT RUN: Safari, Firefox, real phones, real Supabase account or data (screens were rendered with empty tables, so populated states such as journey detail, a Seva organisation, community events, notification rows and stamps are unverified), real audio, real GPS, map tiles, QR camera path on a real device, Google web sign-in, other festival themes, screen reader, Lighthouse, native devices.
- `/settings/atlas` threw "Cannot read properties of undefined (reading 'find')" under the faked backend (empty atlas tables). It is a closed module, so it was not changed; whether it happens with real data is NOT RUN.

## Web Phase C completion round

Implementation complete for every applicable route (see `docs/WEB_PHASE_C_INVENTORY.md`, "Completion round"). Business behaviour for account deletion, profile edit, notifications, journey save/delete, sankalp creation, QR save and temple visits is shared between native and web. Checks run once: `tsc` clean; 523 tests pass; web, Android and iOS exports succeed; web screens are absent from native bundles. Everything user-visible was verified against a mocked backend only; the owner is testing the browser build. Nothing committed, pushed or deployed.

Local launch: `cd mera-braj/apps/mobile && node scripts/prepare-web.mjs && npx expo export --platform web --output-dir dist-web` then serve `dist-web` with any static server that falls back to `index.html`; for development `npx expo start --web`.
