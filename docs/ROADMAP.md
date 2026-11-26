# Mera Braj — Mobile-first implementation roadmap

**Revision:** 26 November 2026 | **Status:** proposed delivery sequence; no work claimed complete.

## Authority and scope

Read `docs/PRODUCT_SPEC.md` (Master Specification V2, especially §§23–29) and `docs/ARCHITECTURE.md` (Architecture V1) first. This roadmap changes the implementation order at the owner's request: defer the Next.js administration/partner UI and dedicated automation framework until mobile feature development is complete. It does not waive product, privacy, access-control, content-review, field-validation or launch requirements. All six pillars remain in scope. Android and iOS are first-class; pilot geography is Govardhan. Keep core spiritual features free. Payments are a separately gated capability. No live production launch until operations, QA and release gates pass.

## Execution rules

- One monorepo, Expo development builds, strict TypeScript, Expo Router, Supabase Auth/Postgres/Storage/Edge Functions, SQLite, secure credential storage, shared packages, one location coordinator. Pin compatible versions after verification; record ADRs.
- Do not scaffold an admin application or dedicated Maestro/Playwright/pgTAP framework until their respective phases. Preserve API/domain boundaries, stable accessibility IDs and testable pure functions now. Use type checking, lint, build checks, manual security/negative-access checks and focused unit checks for critical algorithms during mobile development; do not defer testing itself.
- Local/staging only until launch approval; isolated credentials and projects. Backend privileged operations, RLS, validation, audit and feature flags are implemented with their respective mobile features, not postponed until admin UI.
- Temporary content operations: reviewed synthetic seed data in local/staging; versioned import scripts or authorised scoped server-side workflows for real reviewed pilot data. Record actor, source, approval and changes; never expose service-role keys to clients or grant pilgrims administrative access. Real community moderation and NGO review must have an authorised operational process before any real pilot; otherwise keep those features private/synthetic.
- For every phase: inspect existing repository, state scope, implement incrementally, run manual acceptance and applicable checks, record evidence and limitations, review diff, commit/PR, update roadmap status. Do not report success without executed evidence. Stop at phase boundary for owner review. Do not begin unrelated features.
- No fabricated geography, spiritual narratives, partner verification, financial transactions, GPS accuracy or store approval. No placeholders presented as live functionality. Use feature flags for unfinished features.

## Phase 1 — Repository and technical foundation (V2-E01 partial)

**Dependencies:** none; owner discovery continues in parallel.

Deliverables:
- Monorepo, `apps/mobile`, shared packages (domain, tracking-core, API client, i18n, design tokens), `supabase`, docs, environment examples, AGENTS.md and CLAUDE.md; reserve admin and test framework work for later.
- Expo TypeScript app, Expo Router, EAS development/preview profiles, local/staging configuration, reproducible dependency lockfile, basic lint/typecheck/build scripts.
- Local SQLite migration runner, secure credential adapter, error/log redaction foundation, environment validation.

**Exit:** clean install and development build launches on Android and iOS; local DB migrates from empty; no privileged keys in bundle; README has actual setup commands. Record untested platforms as blocked.

## Phase 2 — Design system and application shell (V2-E01 partial)

**Dependencies:** 1.

Deliverables: Hindi-first and English localization, font and design tokens, accessible components, safe areas, large text, loading/error/empty/offline states, home, Explore, Yatra, Parivar, Profile navigation, all six module entry screens, persistent mini-player/recording layout slots, settings entry, route/deep-link handling. Use placeholders only inside development builds and label unavailable features.

**Exit:** navigation works, both languages render, no clipped text on representative small and large screens, no broken links, accessibility labels and screen-reader checks.

## Phase 3 — Guest identity, onboarding and profile (V2-E01 partial)

**Dependencies:** 1–2; SMS provider choice for real OTP.

Deliverables: local guest identity, optional sign-in, phone OTP and rate limiting through approved provider, session lifecycle, secure token storage, optional hometown, language/preferences, separate consent and permissions, logout/account-switch isolation, guest-to-account merge contract, account deletion/export request flows and corresponding backend operations as applicable. No location prompt at launch.

**Exit:** guest entry works offline, OTP works in authorised test setup, denied permissions do not block unrelated features, logout prevents access to prior user's local records, repeated merge cannot duplicate records. OTP integration remains explicitly blocked if provider not selected.

## Phase 4 — Supabase, catalogue and durable sync (V2-E01 complete except deferred UI/framework)

**Dependencies:** 1–3.

Deliverables: separate environments, reviewed migrations, UUIDs, UTC timestamps, RLS and roles, private storage policies, region/place/route version catalogue, versioned publication states, typed API contracts, SQLite repositories and durable outbox, consent-aware cloud backup, idempotent upserts, retry/backoff/conflict handling, server flags and basic audit. Build minimal authorised seed/import workflow, not admin UI. Synthetic local catalogue; surveyed real data only after review.

**Exit:** empty DB rebuilds, users cannot access each other's records, unpublished content is private, offline writes survive restart, replay is idempotent and optional backup stays off until enabled.

## Phase 5 — Shared location and audio feasibility (V2-E02)

**Dependencies:** 1–4; target real phones, reviewed prototype story and surveyed point for field use.

Deliverables: single LocationCoordinator with purpose leases (Yatra/Shravan/Passport), module-scope background task, permission handling, durable active session/stop marker, timestamp ordering/filtering, location replay harness, audio focus and lock-screen playback prototype, proximity/dwell detection simulation. Commit GPS points before optional consumers; isolate errors and stop when no active lease remains. Map adapter independent of GPS.

**Exit:** on real Android/iOS, combined walk demonstrates recording, downloaded audio trigger and visit suggestion; no duplicate location tasks; disabling audio does not stop recording; no committed data loss or duplicate triggers in controlled cases. Record battery, interruptions and OS limits. If unreliable, resolve native fallback or narrow feature claims before proceeding.

## Phase 6 — Meri Braj Yatra (V2-E03 partial)

**Dependencies:** 5.

Deliverables: choose route/free walk, preflight permissions, start/pause/resume/finish/discard, distance and active duration, quality/gap labels, map display if provider selected, background recording, recovery, private journey history/details, optional photos, shareable commemorative card with privacy preview, optional backup. No claim of official completion or fabricated gap interpolation.

**Exit:** offline and locked-screen journey survives representative interruptions; measured results compared to reference route; pause/stop semantics, account isolation, replay and sync verified; share card excludes private track by default.

## Phase 7 — Braj Shravan (V2-E03 complete)

**Dependencies:** 5–6; approved scripts, narration rights, surveyed triggers.

Deliverables: regional pack catalogue, manifest/version/integrity validation, download/resume/remove, manual home listening, transcript, language and short/detailed variants, GPS autoplay opt-in, queue, dwell/cooldown, quiet zones, mini player, playback controls, audio interruption/headset policy, offline triggers and publication/revocation handling. No location required for home listening.

**Exit:** correct eligible story triggers once, offline pack plays, corrupted pack safely rejected, interruptions do not cause surprise autoplay, manual listening works without location, stopping Shravan leaves Yatra running.

## Phase 8 — Braj Yatra Passport (V2-E04 partial)

**Dependencies:** 4–7.

Deliverables: lifetime private passport, regional collections, stamp catalogue, manual visit entries, GPS presence suggestions requiring appropriate confirmation, separately labelled authorised QR check-ins when available, visit history, optional private notes and share preview, offline sync/deduplication. Do not equate audio listening or proximity with darshan.

**Exit:** repeated visit detection does not create duplicate unintended stamps, manual/GPS/QR sources are distinguishable, offline progress survives restart, private visits remain private. Complete initial combined Yatra/Shravan/Passport field pilot before broad rollout.

## Phase 9 — Mera Sankalp (V2-E04 complete)

**Dependencies:** 3–4; cross-module links depend on 6–8.

Deliverables: private custom and suggested goals, daily naam jap counter, configurable target, event ledger, reminders, progress/calendar/history, edit/pause/archive, day-boundary rules, offline-first counting and optional eligible Yatra event credits. No public devotional rankings or coercive streak penalties.

**Exit:** rapid taps and restart preserve committed count, undo is consistent, duplicate journey events do not credit twice, timezone/date boundaries verified, reminders opt-in and private.

## Phase 10 — Mera Braj Parivar (V2-E05)

**Dependencies:** 3–4; real coordinators and moderation capacity for real users.

Deliverables: opt-in city groups, search/join/leave, coordinator roles, satsang/group yatra/seva events, details, capacity-safe RSVP/cancel, moderated activity discussion, reporting/blocking, event updates, scoped server access. No unrestricted DMs, contact exports or live location sharing. Implement authorised moderation backend actions with audit; operator UI deferred.

**Exit:** private groups and cross-community permissions verified, RSVP capacity/cancellation consistent, abuse reporting and moderation process demonstrated. Synthetic/private only until real operations are ready.

## Phase 11 — Meri Seva (V2-E06)

**Dependencies:** 3–4; partner governance and due diligence.

Deliverables: verified NGO directory, public partner profile, reviewed campaigns, volunteering/goods opportunities, RSVP and cancellation, evidence/impact updates, support and complaints, scoped NGO data policies, backend approval/suspension and audit. Founding NGO uses same verification criteria as external NGOs; related-party disclosure where appropriate.

**Exit:** unapproved NGO cannot publish, suspension hides affected opportunities, no unrelated donor/volunteer access, attendance and impact evidence distinguish actual from planned. No real listing until independent verification and operational readiness.

## Phase 12 — Donations (V2-E07, conditional)

**Dependencies:** 11; legal, finance, recipient, store and payment-provider approvals.

Deliverables when authorised: donor-selected beneficiary checkout, server-generated payment order, integer minor units, verified webhook signature, idempotency, receipt and tax eligibility labels, donation history, refunds/support, reconciliation, dual-approved beneficiary changes. Sandbox only until authorised; no client-side success flag treated as payment proof. Without approvals, keep capability disabled and defer production activation; this does not block completion of six non-monetary pillars.

**Exit:** approved sandbox scenarios for success/failure/cancel/pending/replay/refund and reconciliation pass; recipient identity matches order/settlement/receipt. Live activation requires separate operational and financial release gate after admin is ready.

## Phase 13 — Engagement and cross-module experience

**Dependencies:** 6–11; donation UI only if approved.

Deliverables: dynamic home shortcuts, unified private activity history, profile summaries, optional reminders and push notifications, consent-aware deep links and QR attribution, recording/player global state, post-Yatra visit/goal review, privacy-safe share links, settings and support.

**Exit:** end-to-end journey from guest Yatra to audio, passport and optional goal credit; later sign-in and community/seva discovery work without duplicate events. Notifications and marketing remain independently optional.

## Phase 14 — Offline integration, privacy and resilience

**Dependencies:** 6–13.

Deliverables: sync conflict/retry recovery, process kill handling, low storage, poor network, pack versions, permission revocation, account switching, private data deletion/export, optional archive and retention, secure logs, API errors and feature kill switches. Complete privacy/security review and threat model.

**Exit:** airplane mode and network transitions do not lose committed local writes; retries are idempotent; no cross-account or unauthorised access; no exact GPS or OTP in logs. Document OS-imposed gaps honestly.

## Phase 15 — UI polish, performance and accessibility

**Dependencies:** 13–14.

Deliverables: consistent premium design, Hindi/English review, senior-friendly controls, screen-reader/large text validation, loading states, battery/memory/storage profiling, audio and image download performance, startup and navigation responsiveness, representative long walk profiling.

**Exit:** actual performance measurements and limitations documented, no known critical accessibility defects, field readiness against approved targets; no unsupported battery or accuracy guarantees.

## Phase 16 — Mobile feature completion and manual QA

**Dependencies:** 1–15, with conditional donation exceptions documented.

Deliverables: integrated manual regression on Android/iOS, guest/account/offline/permission/interruptions/negative access scenarios, staging builds, issue triage and fix verification, field evidence, content review, feature inventory and signed owner acceptance for mobile feature completion. Proposed V2 targets require review: 6+ devices (4 Android/2 iOS), two full representative Govardhan parikramas, distance and trigger reliability metrics, no committed GPS loss in controlled crash cases. See PRODUCT_SPEC §§7,23–26,29 for full targets and conditions.

**Exit:** six non-monetary modules feature-complete, no critical mobile blockers, all excluded/gated functionality clearly flagged, staging QA evidence. This is not a public production readiness declaration; admin and automation remain outstanding.

## Phase 17 — Admin and partner portal (deferred until mobile complete)

**Dependencies:** 16.

Deliverables: Next.js, secure server-side RBAC/MFA, audited role separation, user/support/privacy management, region/place/route version CMS, Shravan Studio (audio, translations, triggers, packs), passport and Sankalp catalogue tools, community/moderation tools, NGO verification and scoped partner portal, campaign/evidence management, notifications/flags, approved finance reconciliation/refunds/receipts if eligible, aggregate dashboard. Replace temporary content processes with production-ready scoped workflows. Do not grant client privileged keys.

**Exit:** negative cross-role/NGO access tests, draft-review-publish-rollback verified, real support/moderation workflow staffed, financial approvals where applicable, audit evidence and operations runbook.

## Phase 18 — Dedicated automation framework (deferred until mobile complete)

**Dependencies:** 16; admin UI coverage requires 17.

Deliverables: Maestro mobile journeys, Playwright admin web, API integration and Supabase/RLS tests (pgTAP or approved equivalent), tracking-core fixture/unit tests, synthetic GPS replay, sync/idempotency and payments sandbox tests, CI PR/scheduled regression, reports/artifacts and reproducible test data. Use stable test IDs added during mobile phases. Avoid treating hardware GPS field tests as replaceable by automation.

**Exit:** deterministic smoke/regression suites execute in isolated staging/local environments, failures visible in CI, critical access and integrated flows covered, flakiness tracked and manual hardware checks retained.

## Phase 19 — Release and expansion (V2-E08/E09)

**Dependencies:** 16–18 and external approvals.

Deliverables: production isolation/backups/rollback, monitoring and redacted incident alerts, privacy policy and consent review, account deletion, store assets and permission declarations, signed iOS/Android release builds, staged pilot rollout, approved content and verified community/NGO operations, support staffing, feedback and measured expansion plan. Donations only after separate approval and reconciliation readiness. Subsequent regions use surveyed catalogue and content packs rather than new architecture.

**Exit:** documented go/no-go for every exposed feature, manual and automated regression evidence, store approval, operational readiness, no unresolved critical security/privacy/safety defects. Production deployment and release require explicit owner approval.

## Parallel discovery and open decisions

Start route survey, spiritual content review/rights, map provider ADR, SMS provider selection, NGO legal governance, real coordinator recruitment, hosting region, device matrix and budget in parallel with phases 1–4. These are V2-E00 dependencies, not optional omissions. No fixed timeline or cost estimate without repository inspection, staffing and field feasibility evidence.

## Agent kickoff prompt

Read PRODUCT_SPEC.md, ARCHITECTURE.md and this ROADMAP.md completely. This roadmap supersedes earlier delivery sequencing only for deferring admin UI and dedicated automation. Implement Phase 1 only. Keep mobile architecture compatible with later admin and automation. Do not build the admin portal or dedicated E2E automation yet. Implement applicable security, manual verification and build checks. Record decisions, actual results and blockers in a phase report and stop for owner review. Never claim functionality is complete without evidence.
