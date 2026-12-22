# Functionality tracker — Mera Brij

_Created 2026-11-27 from a repository audit and the spec audits (Master Specification V2, Architecture V1, roadmap). This is the single
source of truth for "is it actually done". UI polish is frozen; this tracks function only._

## How to read it

**Status**: `Not implemented` · `Partial` · `Implemented, unverified` · `Verified` · `Blocked` · `Deferred (approval)`.
**Evidence** (only what was actually performed): `AUTO` = unit / real-SQLite / SQL-policy tests executed here; `DEVICE` = seen working
on a physical Android phone (owner screenshots); `—` = none. **"Verified" is used only when AUTO or DEVICE evidence exists for that
behaviour.** A screen existing is never counted as the feature being complete. Environment: one Android phone (development build);
no iOS; no field walk; no real backend user (sign-in does not exist).

## 0. Repository audit (2026-11-27)

| Inventory | Finding |
| --- | --- |
| Routes (22 files) | Real: onboarding ×4, Home, Yatra, Yatra history/detail/review/manual, Sankalp list/new/detail, Settings ×6 incl. privacy/diagnostics. **Placeholders: Explore content, Parivar tab, Shravan, Passport, Seva** (honest "not available" screens, flags off) |
| Local SQLite migrations (6) | owners+prefs, device prefs, consent ledger + merge journal, sankalp definitions + event ledger, yatra sessions/segments/points, sync outbox |
| Server migrations (4, applied to the project) | identity/consent/flags/audit, catalogue, Yatra backup + `upload_yatra_batch` + Sankalp ledger, explicit grants. **No tables yet for** communities, events, seva, passport, stories, notifications, privacy requests, storage |
| Services / repositories | consent, identity, preferences, Yatra persistence + recorder, Sankalp repository, outbox + transport (built, never run against a user), server-flag overlay, secure credential adapter (unused), location lease registry |
| Feature flags | local: yatra ON, sankalp ON, shravan/passport/parivar/seva OFF; server overlay can only turn modules OFF. Not enabled merely to drop labels |
| Hard-coded / mock / placeholder | No mock services. Placeholders: 4 module screens; `reminderTime: null` in Sankalp; Explore only links to the two placeholder modules; owner-supplied hero painting (rights decision recorded); `com.merabrij.app` bundle id is a placeholder; Hindi/Hinglish/Gujarati copy is draft |
| Native modules for remaining work | **Installed 2026-11-27 (owner-approved):** `expo-audio` (background playback, no microphone), `expo-notifications` (local reminders; remote push NOT enabled), `expo-image-picker` (library only), `expo-camera` (QR scanning only), `expo-file-system`, `expo-sharing`, `expo-image-manipulator`. **Not installed:** a map library (provider undecided). **They are NOT in the development build on the phone yet**: a new EAS development build is required, and code using them must stay dormant or guarded until then. No feature uses them yet |
| Tests | 20 test files, 207 tests passing; none exercise a real backend user, a device, or audio |

## 1. Shared foundations

| ID | Requirement | Status | Evidence | Gap / next step |
| --- | --- | --- | --- | --- |
| AUTH-01 | Language choice (hi/en/hinglish/gu), immediate, persisted | Implemented, partly verified | AUTO (parity, tokens, scripts); DEVICE (en, hi, hinglish switching) | Gujarati never seen on a device; copy needs native review |
| AUTH-02 | Guest mode, offline | Verified | DEVICE, AUTO | Uninstall-data-loss warning not shown |
| AUTH-03 | Phone OTP | **Blocked** | AUTO (validation, limits) | SMS provider (India DLT) not chosen; no sign-in UI by design |
| AUTH-04 | Terms/privacy acceptance, age confirm | **Blocked** | — | Needs legally reviewed text |
| AUTH-05 | Hometown | Not implemented | — | Needs canonical city data (none seeded) |
| AUTH-06 | Guest→account merge | Partial | AUTO (decision rules) | Record moves per feature (Yatra, Sankalp…) and UI not built |
| AUTH-07 | Session lifecycle, logout, account switch isolation | Partial | AUTO (owner-switch rules, teardown registry) | Session persistence/refresh and sign-out flow need sign-in |
| AUTH-08 | OTP abuse controls | Partial | AUTO (client limits) | Server limits depend on provider |
| DB-01 | Supabase schema, RLS, grants, idempotent batch upload | Verified (for implemented tables) | AUTO (remote access tests passed) | 28 spec tables still missing (see §10) |
| SYNC-01 | Durable outbox, consent-gated backup, retry | Implemented, unverified end-to-end | AUTO (unit, fake transport) | Nothing enqueues/drains; needs sign-in; no pull/restore, finalize, storage |
| FLAG-01 | Server feature flags, fail-closed | Verified | AUTO | `cloud_backup` flag not read by app |
| PERM-01 | Location permission flow, contextual | Implemented, unverified | AUTO (flow), DEVICE (prompt shown) | Background-permission paths not device-tested |
| PRIV-01 | Consent ledger, withdrawal | Verified | AUTO, DEVICE | — |
| PRIV-02 | In-app data export and deletion | **Partial: local part implemented, logic verified** | AUTO (5+1 tests) | Account/cloud deletion and the external web deletion URL are blocked on sign-in and backend; UI not seen on a device |
| I18N-01 | Four-language resources for all screens | Implemented | AUTO | Review pending (§11) |

## 2. Meri Braj Yatra and shared location (GPS-\*, YAT-\*)

| ID | Requirement | Status | Evidence | Gap / next step |
| --- | --- | --- | --- | --- |
| YAT-01 | Start journey; one open journey per owner | Verified | AUTO (DB constraint), DEVICE | Optional route selection missing |
| YAT-02 | Live distance, active time, GPS quality, status | Verified | AUTO, DEVICE (recording ran) | Accuracy vs reference walk not measured |
| YAT-03 | Background / locked-screen recording and recovery | Implemented, unverified | AUTO (persistence, recovery logic) | **No locked-screen or kill test on a device**; the "part could not be recorded" gap note appeared once |
| YAT-04 | Pause / resume with segment breaks (never joined) | Verified | AUTO | Device interruptions untested |
| YAT-05 | Name, note, photos | Partial | AUTO (name, note) | Photos not implemented (needs native picker + storage) |
| YAT-06 | Finish with completion state; discard with confirmation | Verified | AUTO | — |
| YAT-07 | History, detail, delete | Partial | AUTO | No date/route filter, no backup-status indicator |
| YAT-08 | Route catalogue and selection | **Not implemented** | — | No surveyed data; a clearly-labelled development fixture is the only honest option |
| YAT-09 | GPS vs self-recorded kept separate | Verified | AUTO | — |
| YAT-10 | Sankalp linkage (eligible Yatra progress) | **Implemented, logic verified** | AUTO (10 real-SQLite tests); UI never seen on a device | See SAN-06 |
| YAT-11 | Share (private by default) | Partial | AUTO (text preview) | Image card, photo, QR not built |
| YAT-12 | Export / photo upload / deletion propagation | Partial | AUTO (local export + delete) | Photos and cloud deletion not built; export of very large journeys omits raw points (share sheet limit, stated in the file) |
| MAP-01 | Map display | **Blocked** | — | Map provider undecided; the path is drawn from real points, not a map |
| GPS-01 | Never fabricate points or fill gaps | Verified | AUTO | — |
| GPS-02 | Shared Location Coordinator for Yatra / Shravan / Passport | Partial | AUTO (lease registry) | `subscribe`/`status`, global stop control, multi-purpose notification not built |
| GPS-03 | Accuracy, battery, field gates | Not implemented | — | Needs real walks |

## 3. Braj Shravan (SHR-\*)

All **Not implemented** (screen is a placeholder). Missing: audio engine (`expo-audio` not installed), story catalogue and packs, offline packs with integrity checks,
manual listening, GPS-triggered narration, queue/dwell/quiet zones, lock-screen controls, audio focus/interruptions, listening history, audio language use
(the preference is stored; nothing plays). **Blocked on content:** surveyed triggers, reviewed scripts, narration rights. Development fixtures must be
labelled if used. Needs a new native build.

## 4. Braj Passport (PAS-\*)

All **Not implemented** (placeholder). Missing: place and collection catalogue (no surveyed data), visit records and stamps, manual check-ins, GPS
presence suggestions, QR check-ins (camera + partner keys), notes/photos, share, sync. Needs server tables and a native camera module.

## 5. Mera Sankalp (SAN-\*)

| ID | Requirement | Status | Evidence | Gap / next step |
| --- | --- | --- | --- | --- |
| SAN-01 | Goals: binary/count/duration × daily/weekly/monthly/once | Implemented | AUTO, DEVICE (list, create) | Custom weekdays, one-time dates not offered |
| SAN-02 | Naam Jap counter, undo, mala | Verified (logic) | AUTO | New mala-ring UI not device-seen |
| SAN-03 | Pause / resume / archive / delete | Implemented | AUTO | Edit goal missing |
| SAN-04 | Calendar and history | Implemented | AUTO | Period filters missing |
| SAN-05 | Duplicate-safe ledger, undo as correction | Verified | AUTO | — |
| SAN-06 | Eligible Yatra/Seva credit | **Yatra credit implemented, logic verified**; Seva credit not implemented | AUTO | Credits only COMPLETED GPS journeys, active linked goals, exactly once, atomically with the save; reversal on delete. Not seen on a device; server column and sync mapper pending; journeys saved before a goal was linked are not back-credited |
| SAN-07 | Reminders | Not implemented | — | Needs `expo-notifications` + new build |
| SAN-10 | Backup / multi-device sync | Blocked | — | Needs sign-in |

## 6. Braj Parivar (PAR-\*) and 7. Meri Seva (SEV-\*)

All **Not implemented** (placeholders). Parivar needs server tables and policies (communities, memberships, events, RSVP with capacity locking, comments,
reports, blocks), coordinator/moderator roles enforced by RLS, and real coordinators and moderation capacity (external). Seva needs organisation, campaign,
opportunity and participation tables, verification and suspension workflow (backend only; the portal is deferred) and real verified partners (external).
**Donations: Deferred (approval)** — legal, finance, payment provider and store approvals; real-money donation stays disabled.

## 8. Cross-module and platform (INT-\*)

| ID | Requirement | Status | Evidence | Gap / next step |
| --- | --- | --- | --- | --- |
| INT-01 | Home dashboard from real data | Implemented, unverified | AUTO (selection rules) | Shravan/Passport/events/seva cards await their modules |
| INT-02 | Persistent activity strip (recording) | Implemented | DEVICE (earlier build) | Audio strip awaits audio |
| INT-03 | Notifications / reminders / push | Not implemented | — | Native module + backend tokens |
| INT-04 | Profile management | Partial | DEVICE | Guest only; no account profile |
| INT-05 | Account deletion / export | Partial | AUTO (local) | Local export and delete done; account deletion blocked on sign-in |
| INT-06 | Offline recovery across restarts | Partial | AUTO (SQLite) | Device kill tests not run |
| INT-07 | User data isolation | Verified (local + server RLS) | AUTO | Not exercised with real accounts |

## 9. Blockers that need you (external)

SMS/OTP provider (India DLT) · map provider · legal text (terms/privacy/age) · real route survey and story content/rights · NGO partners and verification ·
community coordinators and moderators · payment/finance/legal approvals · push credentials · Apple developer account and a Mac for iOS · native-speaker review
of Hindi/Hinglish/Gujarati · separate production Supabase project · turning off anonymous/email sign-in in the dashboard.

## 10. Missing server tables (from the architecture's data model)

`yatra_media`, `communities`, `community_memberships`, `community_interest`, `events`, `event_rsvps`, `event_comments`, `user_blocks`, `reports`, `moderation_actions`,
`seva_organisations`, `partner_memberships`, `partner_verifications`, `seva_opportunities`, `seva_participations`, `seva_updates`, `occasion_reminders`, `notification_*`,
`device_tokens`, `campaigns`, `analytics_*`, `privacy_requests`, `admin_roles`, `job_outbox`, passport/story/pack tables, payment tables (gated), storage buckets.

## 11. Build order and completion log

Order: (1) this tracker → (2) shared foundations that need no external decision: local data export/deletion, Location Coordinator API → (3) Yatra gaps that are
buildable and testable → (4) Sankalp–Yatra credit (SAN-06) → then modules in dependency order as blockers clear. Each completed item below records its evidence.

| Date | Item | Evidence |
| --- | --- | --- |
| 2026-11-27 | Tracker created from audit | repository inventory and spec audits |
| 2026-11-27 | Native modules installed and configured (least privilege); Android prebuild verified: permissions added are media-playback foreground service, camera, notifications, audio settings; microphone and storage stay removed. Found and fixed a conflict where the photo-picker plugin removed the camera permission the QR scanner needs | `expo prebuild` manifest inspected; `expo export` android+ios OK |
| 2026-11-27 | SAN-06 / YAT-10: Yatra credit for Sankalp goals (migration 7, atomic with journey save and delete) | 10 real-SQLite tests incl. atomic rollback, idempotency, reversal, owner isolation; 4-language copy; tsc + lint clean |
| 2026-11-27 | PRIV-02 (local): export a copy and delete all data on this phone | 6 real-SQLite tests (isolation, cascade, refusal while recording, idempotent delete, share-size guard); 4-language copy |

- 2026-11-27: YAT-05 journey photos implemented (local, EXIF-stripped, cleanup on delete). AUTO: record logic tests, tsc, lint, export. DEVICE: not run (new dev build needed).

- 2026-11-27: MAP-01 MapLibre/OpenFreeMap map on live Yatra and journey detail with route-only fallback: implemented; AUTO (geometry tests, tsc, lint, export); DEVICE not run. MAP-02 offline basemap: disabled by policy. MAP-03 sacred-place markers and pre-journey current location: not started.

- 2026-11-27: MAP-03 pre-journey current position (one lookup, stale label), sacred-place marker contract (empty catalogue), COORD-01 subscribe/status + fix bus: implemented; AUTO tests/tsc/lint; DEVICE not run.

- 2026-11-27: SHR engine preview (test tone, history, lock-screen) and PAS-06 QR scan parsing and pending storage: implemented in dev builds only; AUTO (SQL and parser tests, tsc, lint, export); DEVICE not run. Real Shravan and Passport remain Not implemented (content, server verifier).

- 2026-11-27: YAT-07 share as image with preview and optional route outline: implemented; AUTO tsc/lint/export; DEVICE not run.

- 2026-11-27: SAN-03 edit goal, YAT-07 history filters and local-only indicator, PAS-05 manual visits (dev), export of listens/scans/visits: implemented; AUTO tests/tsc/lint/export; DEVICE not run.

- 2026-11-27: SHR manual listening preview with 4 sample stories x 4 languages read by phone TTS: implemented in dev builds; AUTO tests/tsc/lint/export; DEVICE not run. Real content, packs, triggers still not implemented.

- 2026-11-27: Content library + Content manager (stories, places, communities, events, NGOs, campaigns) and dev previews of Passport places, Parivar and Seva: implemented; AUTO tests/tsc/lint/export; DEVICE not run. Real multi-user content needs server tables and publishing.

- 2026-11-27: UI refactor round 1: Shravan, Passport, Parivar, Seva rebuilt to the mockup layouts on shared components and typed view builders; AUTO tests/tsc/lint/export; DEVICE not run. Explore, Yatra, History, Sankalp, Home, Profile pending.

- 2026-11-30: UI transformation foundations (reference analysis, asset manifest and prompts, serif typography, greeting row, artwork registry): implemented; AUTO tsc/lint/tests/export; DEVICE and visual comparison not run. Artwork, Explore and the remaining screens pending.

- 2026-11-30: UI round 2: artwork JSON manifest + sync, DevotionalHero, Explore, Passport stats strip, hero/tile/story image slots, reference maroon in Vrindavan: implemented; AUTO tsc/lint/tests/export; visual comparison pending device screenshots. Yatra, history, Sankalp, Profile layouts pending.
