# Remaining work — Mera Brij

_Compiled 2026-11-26 from a read-only audit of the Master Specification V2, Architecture V1, Product
Enhancements and the Mobile-First Roadmap against the repository. Baseline: `DEVELOPMENT_PROGRESS.md`._

**How to read this.** Status words: **Missing** (not built), **Partial** (some built), **External**
(needs an owner/legal/vendor/field decision or asset, not just code), **Deferred** (postponed by the
roadmap on purpose), **NOT RUN** (code exists, never tested on a real device).
Requirement IDs (AUTH-04, YAT-09, SHR-03 …) refer to the Master Specification V2.

**Reliability note.** Items were found by reading the three documents and grepping the code. Anything
listed under §12 was _not_ verified and may be wrong in either direction. Nothing here has been run
on a phone.

---

## 0. Pending owner action — EAS environment variables (do before relying on any cloud build)

`apps/mobile/eas.json` now sets only `EXPO_ENV` per profile. Nothing else reaches a cloud build, because
`.env` is git-ignored and not uploaded. Until the variables below exist in EAS, cloud builds behave like this:

| Build         | Without the variables                                                                          |
| ------------- | ---------------------------------------------------------------------------------------------- |
| `development` | Works (`dev` needs no Supabase), but EAS Update is **off** (no project ID)                     |
| `preview`     | Opens to the **configuration-error screen** (staging requires the Supabase URL and key)        |
| `production`  | Same configuration-error screen; do not ship until the variables exist                         |

The environment name itself is safe: `app.config.ts` derives `dev` / `staging` / `production` from the EAS
build profile when `EXPO_PUBLIC_APP_ENV` is absent, and the app reads the value baked into its config.

**To do** (run once per environment `development`, `preview`, `production`, from `apps/mobile`):

```
npx eas-cli env:create --name EAS_PROJECT_ID --value ec4da5c6-95ef-4fb7-bbfb-d370a34231f4 --environment <env> --visibility plaintext
npx eas-cli env:create --name EAS_OWNER --value miiscoapp --environment <env> --visibility plaintext
npx eas-cli env:create --name EXPO_PUBLIC_SUPABASE_URL --value https://dptvnpbwbmyjwydqevyh.supabase.co --environment <env> --visibility plaintext
npx eas-cli env:create --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY --value <publishable key from apps/mobile/.env> --environment <env> --visibility plaintext
```

- **Never** create a `service_role` / secret key here; the app refuses to start if it finds one.
- If a build still does not see the variables, add `"environment": "<env>"` to that profile in `eas.json`
  (EAS normally picks it from the profile name; not verified for this CLI version).
- Only one Supabase project exists and it is treated as staging. Do not point `production` at it for a real
  release: create a separate production project first (§4).
- After creating the variables, make a **new build**; existing builds cannot pick them up. Config values
  such as the app ID are native and need a rebuild; JS-only changes can ship as an EAS update.

## 1. Where we are, in one table

| Phase | Area                      | State                                                                         |
| ----- | ------------------------- | ----------------------------------------------------------------------------- |
| 1     | Foundation                | Built; Android/iOS build **NOT RUN** (path issue now fixed by owner)          |
| 2     | UI and design system      | Built; device look/feel, screen reader, large text **NOT RUN**                |
| 3     | Identity and sign-in      | Local guest + consent built; **sign-in blocked** on SMS provider              |
| 4     | Backend and sync          | Schema + RLS applied and access-tested; sync engine built but **not wired**   |
| 5     | GPS and audio             | GPS built (**NOT RUN** on device); audio not started                          |
| 6     | Yatra                     | Core built (**NOT RUN**); map, routes, photos, image card, backup missing     |
| 7     | Braj Shravan              | Not started                                                                   |
| 8     | Passport                  | Not started                                                                   |
| 9     | Sankalp                   | Mostly built; reminders, Yatra/Seva credit, sync missing                      |
| 10    | Parivar                   | Not started                                                                   |
| 11    | Seva                      | Not started                                                                   |
| 12    | Donations (gated)         | Not started                                                                   |
| 13–16 | Integration → QA          | Not started                                                                   |
| 17–19 | Admin, automation, launch | Deferred by design                                                            |

---

## 2. Verification debt (applies to everything already "built")

Nothing below has been proven on hardware. Required by roadmap exits and spec §7.7, §18, §26.4:

- First Android development build from a short path; then a physical Android phone and an iPhone
  (iOS needs a Mac and an Apple Developer account — **External**).
- Background GPS with screen locked, battery saver, phone call, app switching, swipe-away, reboot (GPS-T\*).
- Distance accuracy against a known reference walk; tune `DEFAULT_TRACKING_CONFIG` (rest radius, GAP > 60 s,
  5–10 m displacement filter are provisional, spec conflicts §C-5/§C-6).
- Battery and memory profiling; monotonic-time handling for active duration (currently wall-clock — **Missing**).
- TalkBack/VoiceOver, large text, clipped Hindi glyphs, reduced motion, Hermes `Intl` dates/time zones.
- Field gates: ≥12 walks on 4 Android + 2 iPhones, two full Govardhan parikramas, 4–6 h combined walk,
  battery ≤ 8 pp/h, 95 % trigger reliability (30 positive + 30 negative encounters per device class).
- A fresh-database rebuild from migrations (needs Docker or a second Supabase project; **not demonstrated**).

---

## 3. Identity, sign-in, privacy (Phase 3, spec §5, §15)

- **AUTH-03 phone OTP** — Missing, **External**: choose SMS provider; India DLT sender/template registration.
- **AUTH-07 session lifecycle** — Partial: secure token adapter exists but unused; session refresh, logout,
  revocation, expiry UI, account-switch on a real sign-in all missing. Teardown registry has no registrants
  except location.
- **AUTH-08 OTP abuse controls** and OTP input component — Missing (depends on AUTH-03).
- **AUTH-04 terms/privacy acceptance** — Missing, **External** (legally reviewed text; consent ledger uses `draft-1`).
  Age self-confirmation — Missing.
- **AUTH-05 hometown** — Missing: needs canonical `cities` data (table exists, no data).
- **AUTH-06 guest→account merge** — Partial: decision logic unit-tested; no UI, no real sign-in.
- **AUTH-02** — warn that uninstalling may lose unsynced guest data — not found.
- Account **deletion and export** (in-app flows, server functions, external web deletion URL for stores,
  deletion-ledger replay after backup restore) — Missing.
- Profile screens: backup/sync status, export/delete, support, legal, permissions — Missing; only
  Settings and Privacy exist.
- Privacy engineering: retention/purge jobs (90-day raw traces, logs, analytics, 30-day backups),
  retention notice, threat model document mapped to tests, upload allow-list + magic-byte checks,
  dependency scanning/SBOM, secret-rotation plan, grievance contact path — Missing.
- iOS permission strings are English only; Hindi strings missing.
- Local database encryption / OS file protection decision (ADR) — Missing; disk-full and corrupt-DB handling — Missing.

## 4. Backend and sync (Phase 4, spec §13–14)

**Wire the sync that already exists**

- Nothing enqueues or drains the outbox. Needs: enqueue on save (journeys, goals, events, consent), drain on
  foreground/connectivity, backup on/off screen, sync status UI, "local-only" indicators. Blocked by sign-in.
- Server steps still missing from the sync protocol (§14.3): **finalize** with manifest and missing-range check,
  **pull/restore** by cursor with tombstones and stale-cursor resync, metadata edits with expected version,
  **photo upload** (signed URL, EXIF strip, resize), Wi-Fi-only option, persisted ack/sequence coverage.
- Sankalp: no mapper wiring, no `policy_version`/sync version, no progress RPC, no events batch response shape.
- Read the server `cloud_backup` flag in the app (exists in seed, unused).

**Cloud tables not yet created** (28 of 42 in the §13.2 table):
`yatra_media`, `communities`, `community_memberships`, `community_interest`, `events`, `event_rsvps`,
`event_comments`, `user_blocks`, `reports`, `moderation_actions`, `seva_organisations`, `partner_memberships`,
`partner_verifications`, `seva_opportunities`, `seva_participations`, `seva_updates`, `occasion_reminders`,
`notification_preferences`, `device_tokens`, `notification_outbox`, `campaigns`, `analytics_events`,
`analytics_daily_aggregates`, `privacy_requests`, `admin_roles`, `job_outbox`, and the gated payment set
(`payment_orders`, `payment_events`, `payment_transactions`, `refunds`, `receipts`).
V2 additions (§28.1) also missing: `places`, `place_revisions`, `collections`, `collection_places`,
`story_topics`, `story_revisions`, `story_pack_versions/assets`, `story_reports`, `listening_history`,
`passport_visits`, `passport_media`, `checkin_qr_keys`, `checkin_redemptions`, `sankalp_reminders`, NGO/campaign/
pledge/donation tables, `financial_ledger_entries`, `settlement_batches`, `reconciliation_items`,
`receipt_revisions`. Also `profiles.age_eligible`.

**Other backend gaps**

- Private storage buckets and policies — none exist.
- Edge Functions / scheduled workers / durable job queue — `supabase/functions` is empty; no pg_cron purge jobs.
- Versioned `/v1` API surface, request correlation IDs, cursor pagination (max 50), machine-readable schema
  (OpenAPI) and contract tests; idempotency-key scoping for non-Yatra mutations.
- `supabase/config.toml`, root `db:*` scripts, generated DB types, an authorised seed/import workflow, a
  **synthetic catalogue** (seed has flags only), PostGIS (unchecked), audit-log writer functions.
- RLS tests still missing for removed member, blocked user, wrong-city coordinator, suspended partner, finance,
  expired admin, and for storage access.
- Separate staging and production projects (currently one project labelled PRODUCTION, treated as staging).
  Production backups/PITR plan — **External**. Turn off anonymous sign-ins and email signup (**owner action**).

## 5. Yatra (Phase 6, spec §6–7)

- **Route catalogue and selection UI** (server tables exist; no data, no screens). Real route geometry and
  survey — **External**. Ordinal titles ("11th Parikrama"), Yatra-count goals ("21 parikramas").
- **Map display** — Missing, **External** (provider ADR undecided); map adapter independent of GPS.
- **Photos** (`expo-image-picker`, private storage, EXIF strip) and **image share card** with privacy preview,
  optional name, QR/app link (only a text share exists) — Missing. Data export — Missing.
- History filter by date/route; backup status indicator — Missing. Seva participation count in lifetime stats.
- Links from a finished journey to Shravan, Passport, Sankalp (goal credit, SAN-06) — Missing.
- Recovery-against-OS, pause/segment behaviour, relaunch — **NOT RUN**.
- `local_media_queue` and `sync_checkpoint` tables; account-level lease for a session recording on another
  device — Missing. Backend recompute/shared fixtures — Missing.
- Sankalp scoped to completed sessions with manual-entry opt-in, recalculated on edit (§6.4) — Missing.
- Spike-failure fallback ADR if background recording proves unreliable — **External** (depends on field results).

## 6. Braj Shravan (Phase 7, spec §23) — not started

Pack catalogue and list; start screen (language, mode, autoplay, output); **audio engine** (`expo-audio`, none
installed) with state machine, checkpoints, "heard at 80 %", single playback owner; **lock-screen controls**, audio
focus, headset/call/interruption handling; **trigger engine** (on-device spatial index, entry/exit radius, dwell,
accuracy ceiling, quiet zones, jump rejection, queue of 3, once-per-session dedup, autoplay toggle, nearby list);
**offline packs** (signed manifest, hash/length checks, atomic activation, resume/cancel, Wi-Fi-only, delete,
private storage); transcripts, short/detailed variants, language labelling; in-app attribution, story-type label,
report-issue; listening history and resume; Shravan session with own start/stop independent of Yatra; local
tables (pack registry, trigger state, audio history); revocation/takedown handling; SHR-T01…T16.
**External:** surveyed Govardhan coordinates, reviewed scripts, narration/audio rights, device spike showing
locked-screen auto-trigger works (else native fallback ADR).

## 7. Passport (Phase 8, spec §24) — not started

Place and collection catalogue with browse screens and seed data; **presence engine** (accuracy ≤ 25 m, 2–3 fixes
over ≥ 30 s) and suggestion queue; manual and historical check-in; canonical place card with multiple visits,
evidence types, 6 h de-dup, tombstones; auto-save setting; private notes and photos; stamp share cards; links to
Shravan/Yatra/events; guest merge of visits; offline sync mappers; **partner QR check-in** (camera, signed/rotating
tokens, key issuance — **External**); PAS-T01…T10; initial combined field pilot.

## 8. Sankalp (Phase 9, spec §25)

- Reminders (opt-in per goal, time, quiet hours, snooze, redacted lock-screen text): needs `expo-notifications`,
  scheduling, UI, `sankalp_reminders` table; device verification.
- Goal types: eligible-Yatra count, eligible-Seva count, optional private contribution count.
- **SAN-06** auto-credit from Yatra/Seva with user-linked source and reversal on delete (schema ready, nothing writes `auto` events).
- Schedule types: custom weekdays and one-time goals; day 29–31 monthly fallback (unverified).
- History period views and provenance filter; jap session sequence/ID, screen-awake/low-brightness mode,
  reset-with-confirmation, widget double-credit protection (unverified); goal **edit** (create/pause/archive/delete exist).
- Cloud sync/multi-device (SAN-T03), Profile/Yatra deep links to commitments, SAN-T05/06/07/09/10 on device.

## 9. Parivar (Phase 10, spec §8) — not started

Opt-in city groups, search/join/leave, coordinator roles, satsang/group-yatra/seva events, capacity-safe RSVP
with waitlist, moderated event discussion, report/block, event updates, interest request when a city has no
community, coordinator request, scoped server access, moderation backend actions with audit (PAR-01…PAR-11,
PAR-T01…T07). **External:** real coordinators, moderation staffing and rules, 24 h triage, grievance contact —
keep synthetic/private until ready.

## 10. Seva (Phase 11, spec §9, §27) — not started

Verified NGO directory and public profiles, campaigns, goods pledges, volunteering opportunities with RSVP and
cancellation, evidence/impact updates (planned vs actual), support and complaints, approval/suspension with
audit, scoped NGO data policies, My Seva history, occasion reminders (SEV-01…SEV-08, NGO-T01…T18).
**External:** owner's NGO legal identity and related-party disclosure, independent verification, due diligence
and restricted document storage, two-person approval, a real partner.

## 11. Donations (Phase 12, spec §27.4–27.5) — gated, not started

Server-created order in integer minor units, signed webhook with replay protection, idempotency, receipts and
tax labels, refunds, reconciliation, ledger, dual-approved beneficiary changes, sandbox scenarios (PAY-T01…T07),
feature flags (`donations_*`, `tax_receipts`, `foreign_contributions`). **External:** legal, finance (80G/FCRA),
store policy and payment-provider approvals. Does not block the six non-monetary pillars.

## 12. Cross-module, resilience, polish, QA (Phases 13–16)

- **Notifications/push** (Braj Ki Pukaar): `expo-notifications`, token table, outbox jobs, quiet hours 21:00–08:00,
  frequency cap, per-category controls, lock-screen privacy; FCM/APNs credentials (**External**); notification centre.
- Deep links and QR attribution: link domain, allow-list, owner-gated private screens, "QR never starts tracking",
  campaign attribution, landing page and QR poster (**External**).
- Dynamic Home (recent history, next event, seva update, active-journey card), unified activity history, profile
  summaries, global recording/player state, post-Yatra review, privacy-safe share links, feedback/support channel.
- Global "Stop location-based features" control; coordinator `subscribe`/`status`/quality API (unverified);
  persisted lease metadata; multi-purpose foreground notification.
- Offline integration (Phase 14): conflict recovery, low storage, pack versions, permission revocation across
  consumers, account switching, deletion/export, archive/retention, error surfaces, kill-switch drills,
  full privacy/security review.
- Analytics (§16.3): event dictionary, consent-gated pipeline, KPIs (activation, retention, save rate, sync
  recovery), aggregates with k ≥ 20 suppression. Currently emits nothing (matches the Privacy screen).
- Observability: crash reporting (**External** vendor choice), metrics, alerts, synthetic canary; NFR targets
  never measured (cold start p75 3 s, 300 ms feedback, p95 500 ms/1.5 s, 99.5 % availability, 100/500-user and
  100k-account capacity, RPO 24 h / RTO 4 h).
- Polish and accessibility (Phase 15): WCAG 2.2 AA audit, 44/48 targets, large text, premium design review,
  Hindi/English copy review, performance profiling, long-walk profiling.
- Manual QA (Phase 16): 6+ devices, regression across guest/account/offline/permissions/interruptions/negative
  access, staging builds, feature inventory, **signed owner acceptance**.
- Integration scenarios INT-01…INT-18 mostly unverified; INT-06/13 blocked by sign-in.

## 13. Repository, docs and process gaps

- **CI/CD**: no `.github/workflows`; no PR pipeline, signed builds, migration checks, rollback checks. No EAS
  project linked (needs owner approval). Only a local `npm run check`. Not a git repository, so no commit/PR
  history, no PR template, no protected branches, no independent-review record.
- **Docs required by the architecture**: `DATA_MODEL.md`, `API_CONTRACTS.md`, `DESIGN_SYSTEM.md`,
  `PRIVACY_SECURITY.md`, `TEST_STRATEGY.md`, `GPS_FIELD_TEST_REPORT.md`, `RELEASE_CHECKLIST.md`, `RUNBOOK.md`,
  feature-ID traceability matrix, ERD/RLS plan, device test protocol, threat model, incident/recovery playbook,
  owner decision register.
- **ADRs**: only 6 of the ~17 the architecture calls for. Missing: location coordinator, audio, map provider,
  admin, CI/test tooling, outbox, OTP provider, i18n/tokens, payments, privacy/redaction, tab layout, SQLite
  encryption, TanStack Query (optional).
- Structure deviations to accept or fix: `src/app` instead of `app`, no `(auth)` group, single-file module routes,
  no `core/audio`, `core/notifications`, `providers/`, no `tests/fixtures/gps`, empty `scripts/`, no error boundary,
  no lint-enforced feature import boundaries or per-feature `index.ts`, no cross-feature event envelope.
- Tab order differs from the spec (owner's prompt wins, ADR-003): Home · Explore · Yatra · Parivar · Profile.
- Test coverage not measured against the 85 % branch target; no API contract, storage, webhook or security tests.

## 14. External decisions and assets (not code)

SMS/OTP provider (India DLT) · map provider · final bundle ID (`com.merabrij.app` is a placeholder) · brand
legal entity · hosting region · separate production project · iOS: Mac + Apple Developer account · EAS cloud
build approval · real Braj route survey and Govardhan geography · reviewed spiritual scripts, narration and
temple-media rights, content advisers · native-speaker review of Hindi/Hinglish copy · legal review of terms,
privacy, age policy · cloud route-archive retention · moderation staffing and city coordinators · verified NGO
partners and evidence capacity · payment/finance/legal approvals · push credentials · crash-reporter choice ·
device matrix and budget · pilot targets and 100-tester plan · analytics privacy review · brand icon/splash and font
licence review.

## 15. Product enhancement ideas (proposals — none approved, none built)

Per `Mera_Braj_Product_Enhancements.md`; nothing may be built without owner approval.

| Idea                        | Doc tier / scores         | Needs                                                                         |
| --------------------------- | ------------------------- | ----------------------------------------------------------------------------- |
| Aaj Ka Braj (daily content) | Top-3 (5/5/3)             | Tithi/festival source, content review, media rights, events source; ~Phase 13 |
| Virtual Parikrama           | Top-3 (4/5/5)             | Reviewed route distances/milestones, Shravan engine, virtual-vs-physical split |
| Personal Yatra Planner      | Top-3 (5/3/4)             | Verified local info, place catalogue, map provider, accessibility data        |
| Spiritual Memory Book       | Scored (3/5/4)            | Journey photos, private buckets, export/delete                                |
| Braj Gyan                   | Scored (4/4/4)            | Shravan catalogue, advisers, rights, review workflow                          |
| Family Spiritual Journey    | Scored (4/5/4)            | Parivar, invitations/permissions, adult-only policy, privacy review           |
| Seva Impact                 | Scored (3/4/5)            | Meri Seva, NGO verification, evidence model                                   |
| Braj Ki Pukaar              | Cross-cutting             | Notifications, consent/quiet hours, job outbox, deep-link validation          |

Open product decisions: devotee validation, temple/media rights, content advisers, adult-only family policy,
NGO evidence capacity, effort/cost assessment.

## 16. Deferred by design (roadmap Phases 17–19)

- **17 Admin/partner portal** (Next.js, RBAC + MFA, CMS, Shravan Studio, moderation and NGO review UI, finance
  reconciliation, aggregate dashboard, `apps/admin`). Until then, content changes use audited scripts only.
- **18 Automation** (Maestro, Playwright, pgTAP, CI regression, `tests/e2e`, `tests/load`). The current
  `supabase/tests/access_tests.sql` is a manual SQL check, not that framework.
- **19 Release** (production isolation, backups, monitoring and alerts, store assets and approvals, signed
  builds, staged pilot, support staffing, go/no-go per feature, expansion plan).

## 17. Not verified by the audit

Exact columns of `sankalp_definitions`/`route_versions`/`profiles` against spec fields; whether PostGIS is
enabled; whether the coordinator exposes `subscribe`/`status`; Sankalp custom-weekday/one-time schedules,
28–31 day fallback and period history; whether Home shows more than the Sankalp card; whether a guest
"data may be lost on uninstall" notice exists; whether AGENTS.md/CLAUDE.md contain the §29.3 addendum; whether
`docs/*.md` still match the originals; every on-device behaviour; and the test counts quoted in the progress
doc (different phases quote 100, 121 and 139 — later counts supersede earlier ones).

## 18. Suggested order

1. Build and test what exists on a real Android phone (clears the largest verification debt).
2. Decide the SMS provider → finish Phase 3 sign-in → wire the outbox, backup screen and restore (Phase 4).
3. Finish Yatra (route catalogue with synthetic data, photos, image card, map once provider chosen).
4. Phase 5 audio spike on a real phone, then Shravan, then Passport (these share the location coordinator).
5. Sankalp reminders and cross-module credit; then Parivar and Seva with synthetic data only.
6. Phases 13–16, then Phases 17–19 on separate owner instruction.
