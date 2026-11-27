# What is done — Mera Brij

_Snapshot: 2026-11-26. Companion to `REMAINING_WORK.md` (what is left) and `DEVELOPMENT_PROGRESS.md` (phase-by-phase evidence)._

**Read this first.** "Done" here means written, and checked by the tests, type check, lint, bundle export or a
database test listed below. A first run on **one physical Android phone** (development build, 2026-11-27,
screenshots) is recorded in §10; **nothing has been tried on iOS** and no field walk has been done.

---

## 1. Summary

| Area                                   | State                                                              |
| -------------------------------------- | ------------------------------------------------------------------ |
| Project foundation and tooling         | Done                                                               |
| Design system, themes, four languages (hi/en/hinglish/**gu**) | Redesigned 2026-11-27 (premium Bhakti refactor); **not yet seen on a phone** |
| Guest identity and consent             | Done locally; real sign-in not built                               |
| Yatra (journey recording)              | Core done; map, routes, photos, image share card missing           |
| Sankalp (goals and jap counter)        | Mostly done; reminders and Yatra credit missing                    |
| Backend (Supabase)                     | Schema, security rules and access tests applied and passing        |
| Cloud sync (app side)                  | Engine built and unit-tested; not connected to any screen          |
| Server feature flags                   | Done (can only switch modules off)                                 |
| EAS Update (over-the-air updates)      | Configured and linked to the EAS project; nothing published yet    |
| App icon, name, app ID                 | Done (icon is a first draft for owner approval)                    |
| Shravan, Passport, Parivar, Seva       | Placeholder screens only                                           |

## 2. Foundation (Phase 1)

- npm-workspaces monorepo: `apps/mobile` plus six packages (`api-client`, `design-tokens`, `domain`, `i18n`,
  `tracking-core`, `validation`), `supabase/`, `docs/`, `tools/`.
- Expo SDK 58, React Native 0.88, React 19, strict TypeScript, Expo Router, New Architecture, React Compiler.
- Environment handling: `dev | staging | production` (defaults to `dev`; follows the EAS build profile when
  unset). Each environment has its own app ID and link scheme. Config validation rejects any privileged
  (service-role / secret) Supabase key.
- Local SQLite with a versioned, checksum-verified migration engine (6 migrations so far).
- Secure credential storage adapter; a logger that redacts coordinates, phone numbers, OTPs and tokens.
- Android manifest hygiene: legacy storage permissions blocked; draw-over-apps blocked in production.
- Docs: README, AGENTS.md, CLAUDE.md, six ADRs, known limitations, content asset register.

## 3. Design system and shell (Phase 2)

- Four owner-supplied themes (Vrindavan, Shyam, Radha Rani, Govardhan) plus "match my phone". Contrast checks
  (WCAG AA) pass on every theme.
- Four languages: Hindi, English, Hinglish, Gujarati, with tests that keep them in step. Hindi/Hinglish copy is a
  draft awaiting a native-speaker review.
- Noto Sans / Noto Sans Devanagari fonts; large-text preference; reduced-motion support.
- Component library (screens, headers, buttons, cards, progress, dialogs, toasts, tab bar, offline banner…).
- Navigation: onboarding (4 steps), five tabs (Home, Explore, Yatra, Parivar, Profile), settings, privacy,
  not-found, development-only diagnostics. Deep links cannot skip onboarding.
- Every unfinished module is switched off and says "not available yet"; no fake data.

## 4. Identity and consent (Phase 3, local scope)

- Locally generated guest identity (no server user needed).
- Append-only consent ledger: analytics, marketing, cloud backup, hometown sharing; all off by default;
  withdrawing is as easy as granting; a privacy screen in all three languages.
- Owner-change teardown registry and an idempotent guest-to-account merge decision (unit-tested only).

## 5. Yatra and GPS (Phases 5–6, GPS side)

- Tracking engine (`packages/tracking-core`): validates and filters location fixes, handles pause, gaps,
  jumps and interruptions without inventing distance; replay harness with a synthetic walk generator.
- Location lease registry (one native task, several purposes, failure isolation).
- Recorder: start, pause, resume, finish, discard; durable storage per batch; recovery after the app is killed;
  one open journey per user enforced by the database.
- Screens: Yatra tab with live panel, review and save, history, detail with delete, manual past journey,
  lifetime stats (GPS and self-recorded kept separate), journey banner on every tab, text share preview.

## 6. Sankalp (Phase 9, offline)

- Goals (binary / count / duration; daily / weekly / monthly / cumulative), templates, pause / archive / delete.
- Append-only event ledger (progress is always summed, corrections are new events), undo, month calendar,
  digital mala counter, calendar rules tested across midnight, month and leap-year boundaries.
- No streaks, ranks or leaderboards.

## 7. Backend and sync (Phase 4)

**Supabase project `dptvnpbwbmyjwydqevyh`** (labelled production, treated as staging):

- Four migrations applied: identity and consent, catalogue, Yatra backup and sync, explicit table grants.
- Tables: `cities`, `profiles`, `privacy_preferences`, `consent_events`, `feature_flags`, `audit_logs`,
  `routes`, `route_versions`, `yatra_sessions`, `yatra_segments`, `yatra_points`, `sync_batches`,
  `sankalp_definitions`, `sankalp_events`.
- Row-level security on all 14 tables. Cloud backup of private data requires the user's backup consent,
  checked in the database. Finalised journeys and points cannot be edited.
- `upload_yatra_batch`: replaying a batch returns the original result; a changed batch with the same ID is
  rejected as a conflict.
- Access tests (`supabase/tests/access_tests.sql`) run against the project: **all passed**. They also found and
  fixed a real defect (missing table grants).

**App side (unit-tested, not wired to screens):** local outbox with retries and backoff, consent gate, owner
isolation, ordered groups; mappers and bounded batches; Supabase transport and error classification; public-key
client; server feature-flag overlay that cannot switch anything on.

## 8. Release setup

- **EAS Update:** `expo-updates` installed, runtime-version policy, channels `development` / `preview` /
  `production`, update scripts, runbook in `docs/EAS_UPDATE.md`. Linked to EAS project `@miiscoapp/mera-brij`
  (ID in `app.config.ts`). Nothing published.
- **`eas.json`:** your version (local app-version source, cache off, three profiles plus simulator).
- **Name:** "Mera Brij" in every environment (Hindi stays मेरा ब्रज). **App ID:** `com.merabrij.app`
  (`.staging`, `.dev` suffixes). Still a placeholder until confirmed. Link scheme still `merabraj`.
- **Icon set:** original peacock-feather design (icon, Android adaptive and themed, splash), generated by
  `tools/generate-icons.py`. First draft for approval.
- Stray root `app.json` / `eas.json` (created by running EAS from the wrong folder) removed.

## 9. Checks that were actually run

| Check                                              | Result                                                          |
| -------------------------------------------------- | --------------------------------------------------------------- |
| Unit tests, all workspaces                         | 162 pass, 0 fail (mobile 121, api-client 6, design-tokens 5, i18n 2, tracking-core 22, validation 6) |
| `tsc` (type check), `expo lint`                    | Pass                                                            |
| `expo export` for Android and iOS                  | Pass (before the latest config edits; re-run before a release)  |
| `supabase db push --remote`                        | 4 migrations applied; local and remote lists match              |
| Access / security-rule tests on the project        | All passed                                                      |
| `eas project:info` / `eas config`                  | Finds `@miiscoapp/mera-brij`, owner `miiscoapp`, `.dev` package |

## 10. First device evidence, and what is still not proven

**Seen working on a physical Android phone (screenshots, development build, app env `dev`):**
launches and navigates (Home, Explore, Yatra, Parivar, Profile, Settings); name "Mera Brij" and version 1.0.0
shown; the hero painting renders; four-theme switching works (Shyam dark verified); Hindi, English and Hinglish
all switch live and Devanagari text renders without visible clipping; modules that are off show "Coming soon" /
"Not available yet"; a GPS journey **started, showed "GPS signal: Good", 0.2 km and 11:03 active time, and a
persistent "Recording" banner on every tab**; the start screen returned afterwards.

**Seen going wrong:** the live journey card showed "Part of this journey could not be recorded. That part is
not counted." This may come from the "database is locked" errors that occurred earlier (since fixed in the
database layer) or from the gap logic; it needs a fresh walk to tell. The Explore screen's subtitle says "Six ways
to stay connected" but lists only two modules.

**Still not proven:**

- **Not yet checked on a device:** recording with the screen locked or the app in the background, battery, distance accuracy against a
  known walk, permission prompts, screen reader and large text, icon appearance, update download. The first
  run was a development build; no cloud build finish was confirmed to me.
- **iOS:** not built (needs a Mac and Apple Developer account).
- **Not connected:** sync outbox (nothing enqueues or sends), because sign-in does not exist yet.
- **Not started:** Shravan, Passport, Parivar, Seva, donations, notifications, maps, photos, analytics.
- **Owner actions still open:** SMS provider, map provider, Supabase variables in EAS for staging/production
  builds, turn off anonymous and email sign-in in Supabase, confirm the app ID and the EAS owner account.

See `REMAINING_WORK.md` for the complete list.
