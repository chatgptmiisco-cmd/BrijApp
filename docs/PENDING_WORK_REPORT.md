# Mera Brij: what is pending in the complete app

Date: 2026-11-27. Compared against: `Mera_Braj_Mobile_First_Development_Phases.md` (19 phases), `Mera_Braj_Developer_Master_Specification_V2.md` (sections 1-29, especially §21 open decisions and the phase exit criteria) and `Mera_Braj_Architecture_V1.md` (data model, module and QA sections).

How this was made: the phase deliverables and exit criteria and the spec's section list and open decisions were read in full. Per-requirement status comes from `FUNCTIONALITY_TRACKER.md` and the code, not from a fresh line-by-line read of the 400 KB of spec text, so a minor requirement that appears only in the body of the spec may be missing here.

Evidence words: **AUTO** = automated tests/type-check/lint/export ran (212 app tests pass). **DEVICE** = seen on a real phone by the owner. **None** = no verification. Nothing in this report is "production ready". No iOS build, no field GPS walk and no real signed-in user has been tested.

## 1. Summary

| Area | State |
| --- | --- |
| Phases 1-2 (foundation, design system, shell) | Done in code; Android build runs; iOS never built |
| Phase 3 (guest, onboarding, sign-in) | Guest + onboarding + consent done; **sign-in blocked** |
| Phase 4 (Supabase, sync) | Schema/RLS for implemented tables done and tested; **sync built but never run**; most tables missing |
| Phase 5 (location, audio feasibility) | Location coordinator done; **never field-tested**; audio only a test-tone preview |
| Phase 6 Yatra | Mostly built; **unverified on device (locked screen, kill, accuracy)**; no routes, no backup |
| Phase 7 Shravan | **Not built** (engine preview only); content blocked |
| Phase 8 Passport | **Not built** (manual visits + QR scan preview, dev only) |
| Phase 9 Sankalp | Built; reminders, edit and Yatra credit new and unverified on device |
| Phase 10 Parivar | **Not built** |
| Phase 11 Seva | **Not built** |
| Phase 12 Donations | **Deferred by design** (needs approvals) |
| Phase 13 Engagement | Partly (Home dashboard); push, deep links, unified history not built |
| Phase 14 Offline/privacy | Local export/delete done; cloud parts and threat model pending |
| Phase 15 Polish/perf/accessibility | Not done; no profiling or screen-reader audit |
| Phase 16 Feature completion and manual QA | Not started |
| Phases 17-19 (admin, automation, release) | **Deferred** until mobile is complete, as the roadmap says |

## 2. Phase-by-phase

### Phase 1 Foundation: mostly done
Done: monorepo, Expo 58 / RN 0.88, Expo Router, SQLite migrations (11), env validation, EAS profiles, log redaction, AGENTS/CLAUDE docs.
Pending: iOS dev build (needs Apple account + Mac); clean-install check on a second machine; secure credential adapter exists but is unused until sign-in.

### Phase 2 Design system and shell: done in code, not audited
Done: four languages (Hindi, English, Hinglish, Gujarati), themes, accessible components, tabs, all six module entry screens, activity strip, large-text handling.
Pending: native-speaker review of Hindi/Hinglish/Gujarati copy; Gujarati never seen on a device; screen-reader and clipped-text checks on small/large phones; Explore tab has no real content; deep-link handling not built.

### Phase 3 Identity and profile: guest done, sign-in blocked
Done: offline guest identity, language, consent ledger and withdrawal, no location prompt at launch, owner-switch rules (unit tested).
Pending:
- Phone OTP sign-in, session persistence/refresh, sign-out, account switch, **needs an SMS provider (India DLT)**. Rules and limits are coded and tested, UI is deliberately not built.
- Terms/privacy acceptance and age confirmation: need legally reviewed text.
- Hometown: needs a city list.
- Guest-to-account merge: decision rules tested; no per-feature record move and no UI.
- Account deletion and server export: need sign-in and backend.
- Supabase dashboard: turn off anonymous and email sign-in (owner action).

### Phase 4 Supabase, catalogue, sync: partial
Done: 4 migrations applied, RLS and grants on all existing tables, tested; idempotent Yatra batch upload RPC; server feature flags (fail closed); outbox, backoff, consent gate (unit tested).
Pending:
- **28 spec tables missing**: yatra_media, communities, memberships, events, RSVPs, comments, blocks, reports, moderation_actions, seva_* (organisations, opportunities, participations, updates, verifications), occasion reminders, notifications, device_tokens, campaigns, analytics, privacy_requests, admin_roles, job_outbox, passport/story/pack tables, storage buckets, payment tables (gated).
- Region/place/route version catalogue with publication states: only a skeleton; no seed data.
- Sync is never exercised: nothing enqueues or drains; no pull/restore, finalize or storage upload. Needs sign-in.
- Separate staging and production Supabase projects (the one project is used as staging although labelled production).
- Server `cloud_backup` flag is not read by the app.

### Phase 5 Shared location and audio feasibility: code done, field gate not met
Done: LocationCoordinator with purpose leases, one background task, permission flow, durable session and stop marker, recovery on launch, subscribe/status, fix bus for Shravan/Passport, replay-style tests of the pipeline.
Pending (this phase's exit is a real-phone walk): combined Yatra + audio trigger + visit suggestion walk; battery, interruption and OS-limit records; Android battery-saver behaviour; iOS; GPS sampling (5 s / 5 m) is an untuned guess; proximity/dwell detection simulation not built.

### Phase 6 Yatra: mostly built, unverified
Done: start/pause/resume/finish/discard, distance and active time, quality and gap labels, segments never joined, recovery logic, history with filters, detail, manual journeys, photos (local, EXIF stripped), share as image with privacy preview, Sankalp credit, local export/delete, MapLibre map with route-only fallback, pre-journey position.
Pending:
- **Device proof**: locked-screen, kill, offline and interruption tests; distance vs reference walks; two full Govardhan walks (spec target).
- Route catalogue and route selection (no surveyed data).
- Map: native build never run; offline basemap disabled (no licensed source); dark map style missing; attribution/licence screen.
- Cloud backup, per-journey backup status, photo upload, deletion propagation (need sign-in + backend).
- Share: photo and QR variants.

### Phase 7 Braj Shravan: not built
Done: audio engine preview (test tone, background, lock-screen, history), listening-history storage. Dev builds only, labelled "not narration".
Pending: everything product-facing: story/region pack catalogue, manifest and integrity checks, download/resume/remove, manual listening with transcripts, language and short/detailed variants, GPS autoplay opt-in, queue, dwell/cooldown, quiet zones, mini player, interruption and headset policy, offline triggers, publication/revocation. **Blocked on content**: approved scripts, narration rights, surveyed trigger points, and server tables.

### Phase 8 Passport: not built
Done: self-recorded visits (dev only), QR parser and pending scan store (dev only), place-marker contract (empty catalogue).
Pending: lifetime passport and collections, stamp catalogue, GPS presence suggestions with confirmation, verified QR check-ins (needs server verifier, partner keys, signed tokens), duplicate-visit rules, notes/photos, share preview, sync/dedup, server tables. **Blocked on a reviewed place catalogue and surveyed coordinates.**

### Phase 9 Sankalp: built
Done: goals, Naam Jap counter and mala, ledger and undo, calendar/history, pause/archive/delete, edit name and target, daily reminders (local, opt-in), Yatra credit, day-boundary logic tested.
Pending: device checks of reminders and the new screens; custom weekdays and one-time dates; period filters in history; Seva credit; reminders from the server/push; sync of the new columns.

### Phase 10 Parivar and Phase 11 Seva: not built
Pending: all of it. Server tables and RLS, city groups, coordinator roles, events and capacity-safe RSVP, moderated discussion, reports and blocks, moderation actions with audit (Parivar); NGO directory, verification and suspension, campaigns, opportunities, RSVP, impact evidence, complaints, scoped partner policies (Seva). **Blocked on real coordinators, moderators and independently verified NGO partners**, which are not code.

### Phase 12 Donations: deferred by design
Needs legal, finance, recipient, store and payment-provider approvals. Stays off. Nothing built, as intended.

### Phase 13 Engagement: partial
Done: Home dashboard from real data, persistent recording strip.
Pending: unified private activity history, profile summaries, push notifications (needs backend + credentials; only local reminders exist), consent-aware deep links and QR attribution, audio strip, post-Yatra review of visits/goals, privacy-safe share links, support entry.

### Phase 14 Offline, privacy, resilience: partial
Done: local export and delete, consent ledger, redacted logs, owner isolation (local + RLS).
Pending: sync conflict recovery, process-kill and low-storage handling on devices, pack versions, permission-revocation tests, cloud deletion/export, retention and archive, kill switches beyond module flags, **formal privacy/security review and threat model**.

### Phase 15 Polish, performance, accessibility: not done
Pending: battery/memory/storage profiling, long-walk profiling, startup and navigation timing, senior-friendly and screen-reader validation, image/audio download performance. Premium visual refinement was deferred by the owner in favour of functionality.

### Phase 16 Feature completion and manual QA: not started
Pending: regression on 6+ devices (4 Android / 2 iOS), field evidence, content review, feature inventory, signed owner acceptance. This is the gate for "feature complete".

### Phases 17-19: deferred
Admin and partner portal, automation framework (Maestro, Playwright, pgTAP), release (production isolation, store assets, signed builds, monitoring, pilot, go/no-go). All depend on phase 16 and external approvals. Production deployment needs explicit owner approval.

## 3. Open decisions and external dependencies (spec §21) and their state

| Decision / dependency | State |
| --- | --- |
| SMS/auth vendor (India DLT) | **Not chosen**: blocks all sign-in, sync, backup, accounts |
| Map provider | Decided for now: MapLibre + OpenFreeMap (no cost); offline needs a licensed source |
| Legal text (terms, privacy, age) and entity | Not provided |
| Route survey, places, story scripts, narration rights | Not provided: blocks routes, markers, Shravan, Passport |
| Founding NGO and verification | Not provided: blocks Seva |
| Coordinators and moderation staffing | Not provided: blocks Parivar |
| Payments approvals | Not provided: donations stay off |
| Push credentials (FCM/APNs) | Not provided |
| Apple developer account and a Mac | Not available: no iOS build |
| Production Supabase project and region ADR | Not created |
| Native-speaker copy review | Not done |
| Pilot and accuracy targets, budget, timeline | Unspecified; field data does not exist yet |
| Cloud route archive default | Proposed (90 days, opt-in); not built |

## 4. Verification gaps that apply to almost everything

- No test on a real iPhone; no iOS build.
- The newest Android build has not been made: maps, photos, reminders, sharing, audio, QR, share image all await a new development build and device testing.
- No field GPS evidence (accuracy, battery, locked screen).
- No signed-in user ever existed, so server-side flows are untested with real accounts.
- Hindi/Hinglish/Gujarati wording has not had native review.

## 5. Suggested order (what unblocks most)

1. Make the new development build and device-test everything built so far (maps, GPS walk, photos, reminders, share, audio, QR). This turns many "unverified" items into evidence or bugs.
2. Choose the SMS provider. This unlocks sign-in, merge, sync, backup, account deletion and the cloud half of Phase 14.
3. Provide route and place data (coordinates, names per language, reviewer). This unlocks route selection, sacred-place markers, Passport and Shravan triggers.
4. Provide Shravan scripts and narration rights, then pack and player work can proceed.
5. Name real coordinators and an NGO partner, then build and test Parivar and Seva on staging.
6. Legal text, production project, iOS account, push credentials, then phases 15-16, and only after that admin, automation and release.
