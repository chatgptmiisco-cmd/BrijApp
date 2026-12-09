# Mera Braj | मेरा ब्रज — Application Architecture V1

**Date:** 26 November 2026  
**Audience:** Product owner, developers, QA, DevOps, Codex and Claude Code  
**Status:** Proposed implementation baseline; no code, deployment, field test or external approval implied.  
**Source of truth:** `docs/PRODUCT_SPEC.md` (Mera Braj Developer Master Specification V2). Its sections 23–29 supersede earlier overlapping requirements. This architecture elaborates the previous architecture discussion, not a replacement product specification.

## 1. Architecture principles and decisions

Build one modular monolith with a React Native mobile client, a Next.js administration/partner application and a shared Supabase backend. Use feature boundaries, not independently deployed microservices. Support all six pillars in the architecture from day one but implement them in independently reviewed increments. Initial geography is Govardhan; expansion is catalogue-driven. Android and iOS are first-class; responsive web is for operations, not a promise of full mobile feature parity.

- Offline-first private actions; cloud backup is an explicit choice, not a prerequisite to a pilgrimage.
- Single location coordinator, shared canonical place catalogue, one identity and one activity history; no independent GPS task per feature.
- Privacy by default, least privilege, clear source labels, no competition based on devotion, no live tracking or raw location analytics.
- Core spiritual features free. Donation capability off by default until independent legal, recipient, finance, provider and store approval.
- Failures are isolated: recording must not fail because narration, map rendering, media upload or optional sync fails.
- No simulated production verification, invented sacred geography, unreviewed religious content or fabricated test results.
- Prefer measurable reliability over feature quantity; do not imply GPS proves darshan or official parikrama completion.

| Decision | Proposed choice | Status |
|---|---|---|
| ADR-001 | Monorepo, npm workspaces (or existing team standard), one lockfile | Proposed |
| ADR-002 | Expo development builds + Expo Router + strict TypeScript | Master baseline; versions TBD |
| ADR-003 | Supabase Auth/Postgres/Storage/Edge Functions, PostGIS for catalogue | Master baseline; region TBD |
| ADR-004 | SQLite durable local store; SecureStore for credentials/keys | Master baseline; encryption ADR required |
| ADR-005 | TanStack Query for remote cache, Zustand for ephemeral UI, Zod for validation | Proposed defaults |
| ADR-006 | One LocationCoordinator with purpose-specific leases | Mandatory V2 |
| ADR-007 | Expo Audio first, native fallback if measured failures | Proposed; device spike required |
| ADR-008 | Map adapter independent of recording | Provider undecided |
| ADR-009 | Next.js admin and scoped partner portal in one deployable app | Proposed |
| ADR-010 | GitHub Actions, Maestro, Playwright, pgTAP and TS unit runner | Proposed; team approval |
| ADR-011 | Durable sync and server outbox, no client cron reliance | Master baseline |
| ADR-012 | Phone OTP via Supabase-compatible SMS; local guest profile | Provider undecided |
| ADR-013 | Separate environment projects/build identities; signed release and OTA compatibility | Master baseline |
| ADR-014 | Hindi-first + English, shared design tokens; accessible UI | Master baseline |
| ADR-015 | Payment adapter isolated and disabled | Mandatory gate |
| ADR-016 | Privacy/redaction/retention and observability provider | Policy/provider TBD |
| ADR-017 | Five bottom tabs: Home, Explore, Yatra, Parivar, Profile | Proposed UX; validate with users |

Each ADR records context, alternatives, decision, consequences, status, owner, review date and evidence. No paid or irreversible choice is authorised by this file. Verify supported dependency versions against official docs at kickoff; pin versions and commit lockfile rather than guessing a current SDK.

## 2. System context and deployment units

```mermaid
flowchart TD
 M[Android and iOS mobile] --> L[(SQLite and private files)]
 M --> A[Supabase Auth and RLS API]
 L --> S[Durable sync worker]
 S --> A
 W[Next.js admin and scoped partner portal] --> A
 A --> D[(Postgres and PostGIS)]
 A --> O[Object storage]
 A --> F[Privileged RPC and Edge Functions]
 F --> D
 F --> O
 D --> J[Durable jobs and outbox]
 J --> N[Push and notification provider]
 F -. approved later .-> P[Payment adapter]
 P -. signed webhook .-> F
 D --> G[Privacy-safe aggregates]
```

Mobile owns local activity, location, playback, and UI. Supabase owns authenticated access, server validation, authoritative shared data, approved catalogues and privileged transitions. Next.js provides role-scoped operations; a server route is not an authorisation bypass. Server workers handle publication, notifications, reconciliation, expiry and deletion jobs. No separate Express backend initially. Extract a worker/service only if measured scaling, isolation or runtime constraints justify it.

### 2.1 Technology stack

| Concern | Technology / policy |
|---|---|
| Mobile | React Native, Expo development builds, Expo Router, strict TS |
| Location | Expo Location, TaskManager; native module fallback behind adapter |
| Audio | Expo Audio, OS media lifecycle, local downloaded files |
| Local persistence | Expo SQLite, migrations, transactional writes, file protection |
| Secure identity storage | Expo SecureStore or reviewed platform-backed implementation |
| State | Zustand for ephemeral UI; TanStack Query for server cache; SQLite is durable source |
| API contracts | Zod schemas, generated database types, typed API client, versioned contracts |
| Backend | Supabase Postgres, Auth, RLS, RPC, Edge Functions, Storage |
| Spatial | PostGIS server catalogue; deterministic on-device spatial algorithms |
| Admin | Next.js TypeScript, accessible components, server-enforced roles and MFA |
| Notifications | Expo Notifications proposed; scheduled worker/provider; local reminders best effort |
| Build | EAS development, preview and production profiles; EAS Update compatible runtime only |
| QA | Unit tests, component tests, SQLite integration, pgTAP, Maestro, Playwright, device field testing |
| Monitoring | Redacted structured logs, crash reporting, queue health, alerts; vendor undecided |

## 3. Repository architecture

```text
mera-braj/
  AGENTS.md
  CLAUDE.md
  README.md
  package.json
  package-lock.json              # if npm chosen
  tsconfig.base.json
  .gitignore
  .env.example
  .github/workflows/
    ci.yml
    staging.yml
    release.yml
  apps/
    mobile/
      app/                       # route files only; thin screen adapters
        _layout.tsx
        index.tsx
        (onboarding)/
        (auth)/
        (tabs)/
          _layout.tsx
          home/
          explore/
          yatra/
          parivar/
          profile/
        shravan/
        passport/
        sankalp/
        seva/
        settings/
      src/
        features/
          auth/
          home/
          yatra/
          shravan/
          passport/
          parivar/
          sankalp/
          seva/
          profile/
          catalogue/
        core/
          location/             # coordinator, task registration, leases
          audio/                # native player adapter, focus, queue
          storage/              # SQLite, migrations, transactions, file registry
          sync/                 # outbox, retry, pull, conflict, account isolation
          auth/                 # session lifecycle, guest identity
          permissions/
          notifications/
          network/
          telemetry/
          config/
        components/
        providers/
        hooks/
        stores/
        i18n/
        utils/
      assets/
      tests/
      app.config.ts
      eas.json
      package.json
    admin/
      app/
        (auth)/
        (staff)/
        (partner)/
        api/
      src/
        features/
        server/                 # auth guard, scoped queries, privileged adapters
        components/
      tests/
      package.json
  packages/
    domain/                    # pure entities, policies, event types
    tracking-core/             # pure GPS/quality/geometry calculations
    api-client/                # typed transport and error mapping
    validation/                # shared runtime contracts
    design-tokens/             # portable colours, typography, spacing
    i18n/                      # shared locale keys
  supabase/
    config.toml
    migrations/
    functions/
    tests/
    seed.sql                    # synthetic data only
  tests/
    e2e/
    fixtures/gps/
    load/
  scripts/
  docs/
    PRODUCT_SPEC.md
    ARCHITECTURE.md
    DATA_MODEL.md
    API_CONTRACTS.md
    DESIGN_SYSTEM.md
    PRIVACY_SECURITY.md
    TEST_STRATEGY.md
    GPS_FIELD_TEST_REPORT.md
    RELEASE_CHECKLIST.md
    RUNBOOK.md
    adr/
```

### 3.1 Feature and import boundaries

Each feature may contain `screens`, `components`, `hooks`, `services`, `repositories`, `store`, `types`, `validation`, `tests` and a public `index.ts`. Create folders only when needed. Screens call feature hooks/use cases; use cases apply domain policies and call repository interfaces; repositories implement SQLite/API adapters. Pure shared packages do not import React, Expo, Next.js, storage SDKs or application code. Features consume another feature only via its public contract or shared domain events. Core must not depend on screens. Route files do not own business logic. Server-only code and privileged credentials must never be imported into mobile/browser bundles. Enforce boundaries with lint and review.

```mermaid
flowchart TD
 R[Route and screen] --> H[Hook or controller]
 H --> U[Use case and domain policy]
 U --> I[Repository interface]
 I --> L[SQLite adapter]
 I --> A[API adapter]
 U --> E[Typed domain events]
```

## 4. Feature ownership and contracts

| Feature | Owns | Depends on | Emits / exposes |
|---|---|---|---|
| Auth/profile | Guest owner, session, preferences, consent, account merge | Secure storage, Auth, local DB | Session changes, account lifecycle |
| Catalogue | Approved regions, places, routes, versions and collections | PostGIS, local catalogue cache | Versioned snapshots and lookup |
| Yatra | Session, segments, GPS points, elapsed/distance, history, export/share | Coordinator, tracking-core, DB, optional sync | Journey finalized, quality, eligible goal source |
| Shravan | Story packs, trigger state, playback queue/history, reports | Catalogue, coordinator, audio adapter, file registry | Story playback state, optional history |
| Passport | Visits, evidence labels, stamps, collections | Catalogue, optional coordinator, QR verifier | Visit saved, eligible private progress |
| Sankalp | Definition, calendar, jap counter, event ledger, reminders | SQLite, optional sync, Yatra source contracts | Goal progress, correction, archived state |
| Parivar | Membership, events, RSVP, moderation | Auth, approved communities, online server actions | Membership/event state |
| Seva | Verified organisations, campaigns, volunteering, goods | Auth, catalogue, server approval, restricted partner workflows | Participation/pledge state |
| Payments (gated) | Approved order, signed webhooks, ledger, refunds, receipts | Server-only provider adapter, finance review | Authoritative reconciliation status |
| Home | Read-only aggregate view and shortcuts | Feature public read models | No independent business data |

Cross-feature events use versioned envelopes with stable event ID, owner scope, event type, source ID, UTC occurrence, schema version and minimal payload. Durable progress changes use local transaction/outbox; UI-only notifications may use ephemeral subscriptions. Consumers must be idempotent. Listening alone never creates a confirmed passport visit. Journey-derived goal credit requires eligible source and user policy; corrections/deletions reverse via source linkage. Do not make a failed optional event roll back committed route samples.

## 5. Mobile application shell and design

Proposed bottom tabs: Home, Explore, Yatra, Parivar, Profile. Home exposes all six pillars; Explore offers approved places, maps and Shravan; Passport and Sankalp accessible via home/profile; Seva accessible directly from home. Global mini player and recording status remain visible where appropriate. Deep links validated against allowed routes; private screens require current owner; QR acquisition links never start tracking.

- First open: language selection, guest start, optional sign-in and hometown later. Ask permissions only when starting relevant action, and explain background purpose independently.
- Theme: ivory background, maroon primary, restrained gold accent, ink text and green success; exact colour tokens and fonts are proposals pending design review. Provide semantic dark-mode tokens if implemented; ensure contrast, larger text, screen reader names, focus order, non-colour status and large targets. Do not hard-code locale strings or use colour alone.
- Every screen defines loading, empty, error, offline, permission-denied, stale-cache and success states as applicable. Avoid fake content or data. Unimplemented modules in internal preview must be clearly labelled and disabled for public release.
- Locale keys and pluralisation centralised; Hindi and English from foundation. Store timestamps UTC, use explicit calendar timezone for goals and local event display. Never translate identifiers or API error codes.
- Suggested provider composition: error boundary, environment validation, local DB bootstrap, identity/session, locale/theme, query provider, global activity/player UI. Native location task definition must be imported at module scope and not rely on component lifecycle. Gate private UI until correct account partition is loaded.

## 6. Foundation implementation plan (V2-E01)

| Ticket | Deliverable | Acceptance evidence |
|---|---|---|
| F01 | Repo, workspace, lockfile, strict TS, lint/format | Clean checkout reproducible install and checks |
| F02 | Mobile and admin skeletons | Both boot locally; Android/iOS development build evidence |
| F03 | Env contract and isolated local/staging configuration | Missing/invalid config fails clearly; no secrets in bundles |
| F04 | Design tokens, typography, accessibility, i18n | Hindi/English switch, persisted preference, large text checks |
| F05 | Router, home and six module shells | Navigation/back/deep-link tests; honest placeholder labels |
| F06 | Local DB migrations and guest identity | Offline cold start and restart; migration repeat/recovery tests |
| F07 | Auth, preferences, consents and session lifecycle | OTP staging, cancel/expiry, sign-out/account switch isolation |
| F08 | Initial backend migration, RLS and private storage | Empty DB reset, owner/stranger/anon negative tests |
| F09 | Typed API client and durable outbox skeleton | Retry after ambiguous failure, idempotency and owner isolation tests |
| F10 | Admin shell, role guard, flags | Wrong-role direct URL/API denial; sensitive flags off |
| F11 | CI and EAS config | Type/lint/unit/DB gates and preview build run record |
| F12 | ADRs, README, AGENTS, CLAUDE, test strategy | Exact run commands, known gaps, owner decision register |

Do not implement live GPS/audio promises in F01–F12; interfaces and synthetic fixture plumbing are sufficient until E02. Discovery E00 remains a parallel owner activity. Foundation exit requires reproducible local/staging builds, actual negative access tests, no secrets, and a reviewed PR. Do not advance solely because the UI looks complete.

### 6.1 Bootstrap command outline (not executed)

Select supported Node/npm/Expo/Next/Supabase CLI versions first. Use official scaffold commands with the reviewed versions, not arbitrary latest installs. Suggested root scripts after workspace setup: `dev:mobile`, `dev:admin`, `lint`, `typecheck`, `test`, `test:db`, `test:e2e`, `db:start`, `db:reset`, `db:types`. Document actual working commands in README. Typical local Supabase lifecycle is `supabase start`, `supabase db reset`, and database type generation; requires Docker and selected CLI. Use Expo development builds for native background testing, not Expo Go as proof. EAS preview updates only reach compatible installed builds; native changes require rebuilding. No production deployment or service purchase in the foundation ticket.

### 6.2 Initial configuration contract (illustrative names)

```dotenv
EXPO_PUBLIC_APP_ENV=local
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
# Server-side only; configure securely outside source control:
SUPABASE_SERVICE_ROLE_KEY=
```

Use only actual key format supported by selected Supabase version. Never put privileged keys, signing keys, webhook secrets or SMS credentials in `EXPO_PUBLIC_`/`NEXT_PUBLIC_` variables. Do not commit populated env files. Validate URLs and environment match; for physical device use reachable local backend address, not device localhost. Configure native bundle IDs, Android package names and URL schemes after owner approval; isolate staging from production. Use separate SMS/test numbers and synthetic seed data.

## 7. Detailed authoritative engineering contracts

The remaining sections reproduce relevant material from the supplied V2 Master Specification with original numbering preserved under headings marked **Source contract**. This keeps exact table names, field requirements, endpoint inventory, QA IDs and release rules rather than creating an incompatible simplified schema. If earlier architecture discussion used shorthand (`journeys`, `user_visits`, `ngos`, `donations`), use the canonical V2 entities below instead. Section 28 extends Section 13; Section 29 controls sequencing; Section 26 controls GPS ownership. No redundant alias tables or duplicate API implementations.



---

## Source contract — 2. Scope, assumptions and delivery priorities

### 2.1 Release definitions

| Stage | Scope | Exit condition |
|---|---|---|
| P0 technical spike | Offline/background GPS, local persistence, recovery, real-device walk tests | Evidence against agreed GPS gates; no critical data-loss defects |
| P1 private pilot | Home, guest/account, Hindi/English, Yatra, history, sankalp, sharing, basic admin, feedback | Initial 100 consenting adult testers; support and monitoring active |
| P2 community pilot | City directory, membership, events, moderated discussions, community coordinators | Seeded real communities; moderation and privacy controls operational |
| P3 seva pilot | Verified partner directory, volunteer registration, completion updates, optional personal reminders | Partner due diligence; proof workflow; complaints handled |
| P4 paid services | Only approved physical service payment or donation pathways, reconciliation, receipts, refunds | Legal, store and payment-provider approval; finance acceptance tests |
| P5 expansion | Other Braj routes, cities, group travel services and opt-in family location sharing | Validated demand and sustainable operations |

The six pillars are the intended unified product. The first public release may include all six only if all corresponding release gates are satisfied. Section 29 defines the revised delivery sequence. Do not show empty buttons implying a service is available. Use feature flags to hide unfinished modules; pilot builds may include a clearly labelled preview or waitlist.

### 2.2 Explicit exclusions until separately approved

- Turn-by-turn temple navigation, generic Gita/video library, a public catalogue or streaming service of bhajans or commercial devotional songs (the owner-approved private Mera Bhajan studio in 2.3 is NOT such a library), AI astrologer, AI guru, ritual advice or doctrinal verification.
- Public live tracking, automatic friend suggestions based on precise location, contact-book imports, unrestricted direct messages, public follower counts, public donation totals or leaderboards.
- Marketplace, paid membership, transport booking, official temple integration, international donations, cash handling, pooled wallet, cryptocurrency, automated religious certification.
- Child accounts, public family profiles, advertising SDKs, cross-app identity matching, biometric identification.
- Medical/emergency dispatch or guaranteed safety monitoring. Display verified official emergency information only after local validation.


### 2.3 Approved amendment (2026-12-09): Mera Bhajan, a private personal bhajan studio

The owner explicitly approved **Mera Bhajan (मेरा भजन)**: a private, personal devotional recording and AI music creation studio. It resolves the earlier conflict with the "bhajan library" exclusion in 2.2, which still applies to everything outside this definition.

**In scope.** A signed-in or guest person may record or upload their OWN devotional singing, keep it in a private personal library, have it turned into (a) their own voice with generated instrumental accompaniment, or (b) a clearly labelled AI-sung version, listen, download, and explicitly share their own recordings and generated songs.

**Not in scope (still excluded).** A public catalogue of commercial devotional songs; a streaming platform; a collection of copyrighted music by external artists; a public social feed of bhajans; imitation of identifiable real singers; persistent voice cloning; use of recordings for model training without separate explicit consent.

**Rules.** Recordings stay on the phone until the person gives informed consent to upload them for generation (what is sent, which provider processes it, why, retention, how to delete). Everything is private by default and owner-only; staff cannot browse recordings. Generated AI singing is always labelled as AI-generated. A mode or option is shown only when a working engine supports it. Quotas and spending limits apply. Heavy audio processing runs in a separate worker, never inside the mobile app or Supabase Edge Functions. No payments are introduced. This amendment adds a feature to the product; the six module pillars and all other exclusions are unchanged.


### 2.4 Mera Bhajan architecture: Supabase backend and external serverless workers

**Supabase is the only general-purpose backend.** It holds authentication, the PostgreSQL database, private Storage (bucket `bhajans`, owner-only folders, signed URLs), row-level security, the consent record (`bhajan_ai`), generation jobs, quotas, cost tracking, generated-output metadata, per-mode kill switches (`feature_flags`: `bhajan.mode_a`, `bhajan.mode_b`), Edge Functions and Realtime job status. No Python backend, FastAPI app, Redis, second database or permanently running server is added.

**Modal is used only as serverless compute** for audio processing and AI inference, and holds no application data. Two independent apps, each scaling to zero and each deployable and switchable on its own: `mera-bhajan-mode-a` (CPU: cleaning, accompaniment from the singer's performance, mixing, mastering) and `mera-bhajan-mode-b` (one GPU: ACE-Step 1.5 cover). The code is `services/bhajan-worker/` (the same code runs locally for debugging: `python -m bhajan_worker.cli`). Each app also exposes one tiny trigger endpoint that only starts a job and returns.

**Flow.** (1) The app uploads the recording to `bhajans/<user_id>/<bhajan_id>/` after the person gives `bhajan_ai` consent. (2) Edge Function `bhajan-generate` authenticates the caller, checks the mode switch, validates the input and that the file exists, registers the recording and calls `create_bhajan_job` (ownership, consent, idempotency key, daily quota in one SQL function). (3) It asks the mode's Modal trigger to start the job and returns `202` at once; it never waits for generation. (4) The Modal function claims the job atomically by id (`bhajan_worker_claim`), reads the recording, processes it, uploads the MP3 to the same private bucket and calls `bhajan_worker_complete` (or `bhajan_worker_fail`). (5) The app watches its job and output rows through Supabase Realtime and plays or downloads the result through short-lived signed URLs.

**Reliability.** Idempotent job creation; one atomic claim so a duplicate dispatch does nothing; stage updates that never override a cancel request; bounded retries (2); 30-minute stall recovery and re-dispatch of undelivered jobs by Edge Function `bhajan-sweep` (run every 5 minutes); execution timeouts on the Modal functions; failed jobs keep an error category; the source recording is never deleted by a failure.

**Secrets.** The Supabase service-role key and the worker shared secret live only in Modal secrets and Supabase secrets. The mobile app holds neither, and neither Modal credentials nor the service-role key ever reach it. Audio, lyrics and file names are never logged.

### 2.3 Proposed assumptions

Initial users are adults (18+) in India, Android-first rollout with iOS developed in parallel. Initial route catalogue includes a locally validated Govardhan route; other routes are configurable but unpublished until surveyed. The owner reports operating an NGO; its legal identity and eligibility remain to be verified. No approved partner, route geometry, SMS provider, brand clearance, app store approval or payment account has been confirmed. Use synthetic data in development. Do not introduce unapproved third-party dependencies, contracts, or expenditure.


---

## Source contract — 3. Personas, journeys and permissions

### 3.1 Personas

| Persona | Primary need | Design implications |
|---|---|---|
| First-time pilgrim | Capture the journey without learning a complex app | QR attribution, clear start button, simple Hindi |
| Repeat pilgrim | Preserve lifetime records and personal sankalp | History, milestones, manual import, repeat flow |
| Older/less technical visitor | Easy reading, large controls, low battery use | Accessible type, minimum steps, offline mode |
| Devotee living outside Braj | Local events and remote seva | City membership, event reminders, trusted updates |
| Family/group organiser | Coordinate people without exposing contacts | Invite links, RSVP, optional private group |
| City coordinator | Publish legitimate activities | Scoped roles, moderation, event controls |
| Seva partner | Manage service opportunities and proof | Scoped portal, verification, audit trail |
| Support/moderation/finance staff | Resolve issues and prevent abuse | Least-privilege roles, auditable actions |

### 3.2 Reference journey

1. Visitor sees an authorised QR poster before starting Govardhan parikrama.
2. Opens landing page with install links or an existing-app deep link; chooses Hindi/English.
3. Starts tracking as a guest; foreground permission prompt appears in context. Background permission explained separately if needed for locked-screen recording.
4. Walks with screen locked; GPS points persist locally even if data service is unavailable. App reports degraded tracking rather than inventing missing distance.
5. Finishes, reviews summary, optionally saves a photo, shares a privacy-safe card, signs in when ready to back up history.
6. Voluntarily selects hometown and joins an approved community; discovers upcoming group yatra.
7. Registers for a seva volunteering opportunity or follows a verified initiative.
8. Receives only chosen reminders, revisits Braj, adds another journey.

### 3.3 Roles and access boundaries

- Guest: local recording, local history, browse cached/public catalogue as available; no community posting or payment.
- Member: owns private profile, journeys, sankalps, RSVPs, shares and notification preferences.
- Community coordinator: manage assigned community and events; cannot export member phone numbers or inspect private routes.
- Moderator: handle assigned reports and restricted content; no finance or full user exports.
- Partner operator: manage own approved organisation, opportunities, attendance and proofs only.
- Finance operator: transactions, reconciliation, receipts, refunds; no route history.
- Support operator: case-scoped limited access; masked identifiers by default.
- Admin: operational management subject to role scope; not automatically entitled to read every private record.
- Super-admin: tightly restricted role management, audited break-glass access, MFA; never used for normal daily operations.

All role checks must be server-enforced. Never trust a client-provided role, organisation ID or user ID for authorisation.


---

## Source contract — 4. UX and navigation

### 4.1 Visual direction

Premium, peaceful, modern Indian visual design. Proposed palette: warm ivory `#FAF5E9`, deep maroon `#742C32`, muted gold `#A57937`, ink `#282522`, leaf green `#3B6B52`. Use gold as an accent, not as low-contrast body text. Support light/dark mode where feasible; honour OS text scaling. Use licensed Devanagari and Latin typography (e.g. Noto Sans Devanagari / Noto Sans); do not rely on a decorative font for controls. Subtle Braj-inspired art and photography with verified licensing and respectful representation. Avoid excessive saffron gradients, crowded temple illustrations and generic AI-designed cards.

Design tokens: semantic colours, spacing 4/8/12/16/24/32, radii 8/12/16, body type 16–18 logical units, interactive targets at least 44 pt iOS / 48 dp Android where practical. Meet WCAG 2.2 AA for applicable UI; test TalkBack/VoiceOver, font scaling and reduced motion. Do not rely on colour alone for errors/status. Key interactions need textual labels in both languages.

### 4.2 Navigation

Bottom tabs: **Home | Yatra | Parivar | Seva | Profile**. Home prominently shows `Start Parikrama / परिक्रमा शुरू करें` while in pilot geography or when the user selects a route; active session state must remain visible across tabs. Do not require GPS to show the start action. Feature-flag unavailable tabs; no dummy screens. Notifications accessible from Home; settings/account deletion accessible from Profile. Deep links must resolve safely on logged-out/installed/uninstalled devices and never grant access merely because a link was opened.

### 4.3 Screen inventory

| Area | Screens and required states |
|---|---|
| Entry | Splash, language, welcome, optional sign-in, OTP, consent, hometown (skip), home empty/returning/active |
| Yatra | Route list/detail, permission education, recording, pause, interruption recovery, finish/review, history, detail, manual entry, sankalp list/edit, share card preview, local-only/sync status |
| Shravan | Explore, pack downloads, nearby places, player/queue, transcript, story history |
| Passport | Collections, place detail, visit confirmation, stamp history and sharing |
| Sankalp | Today, custom goal, jap counter, progress/history, reminder settings |
| Parivar | City selection, community discovery/details, join/request, member view, events, create/manage event for role, RSVP/cancel, moderated event discussion, report/block |
| Seva | Verified organisations, opportunity list/detail, volunteer register/cancel, status/history, completion updates, optional occasion reminders; conditional payment/status/receipt screens |
| Profile | Account, language, privacy, permissions, notifications, backup/sync, export/delete, support, legal, sign-out |
| Admin | Role-based dashboard, catalogue, community, event, partner, reports, finance, campaign, privacy requests, audit log |

Every screen must handle: initial loading, empty state, offline cached state, stale data indication, recoverable error, permission denied, session expiry, and restricted content where applicable. No endless spinners. Error messages should explain the next action without leaking internal stack traces. Provide explicit success feedback only after durable state change.

### 4.4 Home behaviour

Returning users see greeting, active/draft journey, recent history, optional next local event and verified seva update. New users see one primary action and contextually relevant shortcuts to Shravan, Passport, Parivar, Sankalp and Seva. Keep the home uncluttered and expose all six modules in the home/module directory. Do not personalise by inferred religious beliefs or background location. If there is no community, say so and offer an optional interest request; if no verified seva exists, do not invent opportunities. Home modules should degrade independently if one service fails.


---

## Source contract — 5. Authentication and onboarding

### 5.1 Functional requirements

- AUTH-01: Select Hindi or English before sign-in; remember preference locally; change any time.
- AUTH-02: `Continue as guest` available for Yatra. Guest records have locally generated IDs and remain visible across restarts. Explicitly explain that uninstalling may lose unsynced local data.
- AUTH-03: Phone OTP sign-in with country code; default +91, validate E.164 on server. Use supported SMS provider and Supabase Auth or a reviewed equivalent. Do not create an insecure custom OTP system.
- AUTH-04: Separate mandatory terms/privacy notice from optional marketing, analytics, hometown and community sharing. Use versioned notice and record affirmative choices. Age eligibility self-confirmation before account/community actions; no unnecessary DOB collection.
- AUTH-05: Hometown optional, searchable against canonical city/state IDs, changeable; display only chosen public fields after opt-in. No contact book upload.
- AUTH-06: Existing guest journeys may be associated with a newly authenticated account after explicit confirmation. Idempotent merge, preview if conflicts, do not silently attach one person's local history to another account.
- AUTH-07: Session refresh, logout, account switch, revocation and deletion; stop location task on logout/account switch after warning about active/unsynced recordings. Never leak prior user's cached data to another account.
- AUTH-08: OTP rate limits by account/phone/IP/device signal as appropriate, resend cooldown, bounded attempts, generic messages to prevent account enumeration, accessible OTP input and no OTP logged.

### 5.2 Onboarding acceptance

New visitor can reach the primary start action in at most three intentional navigation steps after language choice, excluding OS prompts. Aim for median onboarding under 30 seconds on pilot devices (measure, not guarantee). Denying notifications or hometown must not block Yatra. No marketing or analytics toggle enabled without required consent. Existing users restore their own history only.


---

## Source contract — 6. Yatra: personal spiritual journeys

### 6.1 Route catalogue

Each route is a versioned record: display name in Hindi/English, region, optional surveyed geometry, approximate length range, accessibility/caution note, start options, source, survey date, reviewer, publish state. Route selection is for categorisation and optional context, not mandatory navigation. Support starting anywhere on a valid loop. Route lengths are estimates; do not hardcode 21 km as a requirement or award completion solely from distance. Support custom journey and alternate route variants; content owner signs off on local facts. Map display optional; recording must work without map tiles.

### 6.2 Recording and summary

| ID | Requirement |
|---|---|
| YAT-01 | Start GPS recording with selected route or custom name; prevent two active sessions on one installation |
| YAT-02 | Display active/elapsed time, estimated recorded distance, signal quality, pause/resume/finish; optional steps only if actual supported sensor data exists |
| YAT-03 | Persist recording state and points transactionally; offline operation; recover on relaunch |
| YAT-04 | Manual pause excludes paused time and movements; break segments rather than draw a connecting straight line |
| YAT-05 | Finish is durable locally before sync; review title/date, add notes/photos; discard with explicit confirmation |
| YAT-06 | User may label a journey completed, partial or abandoned; distinguish GPS-recorded, interrupted and manually entered journeys |
| YAT-07 | History by date/route, view details, filter, delete with confirmation, backup status; avoid duplicate counts |
| YAT-08 | User may enter prior journeys manually with approximate dates/distances; never generate a fake GPS trace |
| YAT-09 | Lifetime dashboard: saved journey count, user-marked completed parikramas, estimated GPS distance, manual distance separately, seva participation count; exclude discarded/deleted items |
| YAT-10 | Personal sankalp: optional goal count or frequency, linked route(s), start date, target date optional, progress, pause/edit/archive; progress derived from qualifying unique sessions |
| YAT-11 | Shareable commemorative card in Hindi/English, optional chosen name/photo, journey/date/distance, app link, no personal phone or exact route by default |
| YAT-12 | User may export own data; private photo upload with EXIF/location metadata removed by default |

### 6.3 Digital journey card

Example copy: `मेरी 11वीं गिरिराज परिक्रमा` / `My 11th Giriraj Parikrama`, `Recorded distance: 20.8 km`, date, `मेरा ब्रज`. The number must be calculated from actual saved qualifying records, not a fixed design value. For manual entries label as self-recorded, for interrupted sessions label estimates appropriately. Do not use an official seal, government logo, temple certification claim or precise map unless the user deliberately enables it. Show preview and allow removing personal details before invoking the native share sheet. The QR/deep link should promote the app, not expose private records. Sharing is optional; no reward conditioned on public sharing.

### 6.4 Sankalp behaviour

Example: user sets 21 Govardhan parikramas from a selected date; count only eligible self-marked completed sessions within scope. Manual historical entries can be included only if chosen explicitly and labelled. Recalculate on edit/delete. Do not make religious promises, pressure someone to meet a target, or notify excessively. Missed goal is neutral (`You can continue whenever you wish`).


---

## Source contract — 7. GPS tracking engineering specification

This is the highest-risk technical module and the first engineering spike. No implementation may claim continuous recording after every OS termination or force-stop. Platform behaviour varies by OS version, manufacturer, permissions and power policy. Field evidence determines launch claims.

### 7.1 Proposed implementation

Use React Native + Expo development builds, TypeScript, reviewed stable versions of `expo-location`, `expo-task-manager`, `expo-sqlite`, secure storage and optional map component. Register location handler at module scope (available to background runtime). Use native background location capabilities, Android foreground service/visible notification as applicable, iOS location background mode and appropriate permissions. Expo Go and simulators are not sufficient for validating production background recording [R1–R3]. If spike fails, evaluate a native Swift/Kotlin module or supported tracking library via ADR; do not switch stack or buy a licence silently.

### 7.2 Permission flow

1. On explicit start, explain purpose and foreground use; request foreground location.
2. If approximate-only, display lower accuracy warning; offer precise permission only when needed, or manual journey.
3. Explain locked-screen/background use and request the necessary OS permissions in a separate contextual step; handle denied/restricted/one-time grants and changes in settings.
4. If background permission denied, offer foreground-only with clear interruption warning. If no location permission, manual record remains available.
5. Tracking indicator visible during active recording; pause/finish stops collection as designed. No automatic tracking on arrival, app startup, community activity, marketing or geofences unrelated to an explicitly initiated session.
6. If permission or system location is revoked mid-walk, mark an interruption; show recovery instructions, never silently invent data.

### 7.3 State machine

```mermaid
stateDiagram-v2
    [*] --> IDLE
    IDLE --> PREPARING: explicit start
    PREPARING --> RECORDING: durable session and task registered
    PREPARING --> IDLE: denied or setup failed
    RECORDING --> PAUSED: manual pause
    PAUSED --> RECORDING: resume creates segment
    RECORDING --> INTERRUPTED: task failure / permission loss / detected gap
    INTERRUPTED --> RECORDING: resume creates segment
    INTERRUPTED --> FINISHING: finish partial
    PAUSED --> FINISHING: finish
    RECORDING --> FINISHING: finish
    FINISHING --> SAVED_LOCAL: atomic finalize
    SAVED_LOCAL --> [*]
    RECORDING --> DISCARDED: confirm discard
    PAUSED --> DISCARDED: confirm discard
    INTERRUPTED --> DISCARDED: confirm discard
```

Separate recording state from sync state (`LOCAL_ONLY`, `PENDING`, `SYNCING`, `SYNCED`, `RETRYABLE_ERROR`, `ACTION_REQUIRED`). Server sync failures must not change a saved recording into a failed pilgrimage. Persist transitions before publishing UI updates. Recovery of `PREPARING` or `FINISHING` must be idempotent. If OS stopped the process, detect the gap on next launch or callback; state alone is not proof recording continued.

### 7.4 Local storage design

Local SQLite tables: `local_sessions`, `local_segments`, `local_points`, `sync_outbox`, `local_preferences`, `local_media_queue`, `sync_checkpoint`. Use transactional writes and migration tests. `session_id` and `point_id` UUID generated locally, stable on retry. Each segment has increasing `sequence_no`; each point has coordinates, UTC capture time, received time, accuracy in metres (nullable only if explicitly marked unavailable), optional altitude/speed/bearing, segment ID and quality classification. Persist bounded batches from the OS callback as soon as delivered; do not keep the only copy in React state or a timer. Use an atomic sequence allocation and uniqueness constraints. Local files/app DB must use OS protection and additional encryption where threat model requires; keep keys/tokens in platform secure storage, not general SQLite or AsyncStorage. Do not expose guest files to other signed-in profiles. Handle disk full and corrupt storage explicitly; never claim a save succeeded if commit failed.

### 7.5 Sampling and filtering (initial tunable defaults)

These are engineering hypotheses, not validated thresholds. Keep configuration versioned and recorded per session. Spike should compare alternatives on real routes and walking styles.

| Parameter | Starting value / rule |
|---|---|
| Desired update interval | 5–10 seconds while moving; OS may deliver at different rates |
| Desired minimum displacement | Approximately 5–10 metres, subject to field calibration |
| Horizontal accuracy | Prefer <= 30 m; 30–60 m degraded; > 60 m exclude from distance initially |
| Out-of-order timestamps | Preserve received metadata if needed; no duplicate or negative-time distance |
| Gap | > 60 s initially creates an uncertain segment break; never interpolate an unobserved route as actual distance |
| Impossible motion | Flag outliers using distance/time, accuracy and neighbour consistency; initial walking speed threshold 3.5 m/s, not a universal definition of pilgrimage |
| Stationary jitter | Suppress using accuracy-aware displacement and consecutive fixes; test slow walking and resting explicitly |
| Steps | Optional, real sensor only; do not infer steps from distance without an explicitly labelled estimate |

Distance uses Haversine/geodesic calculation between accepted adjacent fixes in the same continuous segment. Do not connect across pause, interruption, invalid long gaps or a suspected vehicle transition. Preserve sufficient quality evidence to explain uncertainty, subject to retention policy; reject invalid lat/lon/time, duplicate callback data and extreme jumps. Use deterministic shared algorithm/test fixtures on mobile and backend; record algorithm version. Avoid map snapping as source of actual distance. A backend may recompute summary for consistency, but should preserve original value/version and explain material changes.

```text
onLocationBatch(batch):
  resolve current local recording and segment transactionally
  if no RECORDING session: ignore and do not retain incoming coordinates
  for fix in chronological order:
    validate coordinate and timestamp; deduplicate stable fingerprint/ID
    classify accuracy, gap, motion plausibility, stationary jitter
    if gap/interruption: close previous segment and open a new segment
    persist accepted point plus necessary quality metadata
    if consecutive accepted fixes in same continuous segment:
      add geodesic distance according to versioned filter
    update summary/checkpoint in same transaction
  commit before notifying UI or scheduling sync
```

Review concurrent callbacks vs finish/pause, late batched points, clock changes, overlapping foreground/background listeners and device restart. Use monotonic time where available for active duration; persist wall-clock and recovery information for cross-restart handling. Never infer active time for an unknown gap. Define elapsed time separately from confirmed active/moving time; show unknown intervals as needed.

### 7.6 Offline and recovery behaviour

- Start, pause, resume, finish and review locally with airplane mode and no preloaded map where location services remain available.
- Save first; cloud synchronise later with authenticated opt-in. Local-only user may share a summary without uploading coordinates.
- On relaunch, reconcile persisted state and OS registration. Offer resume/finish/discard with last known update time. Never draw a fake connection over an interruption.
- On app swipe-away, force-stop, reboot, OS process kill or battery restriction, platform may stop delivery. Recover committed points and label the gap; not promise automatic restart. Test by OS/vendor and record supported behaviour.
- On a session already running on another signed-in device, do not merge streams into one journey automatically; server stores separately or asks user to resolve. Enforce one active session per local installation; optional account-level lease only when online, not a blocker to offline use.
- Network retry: exponential backoff with jitter; explicit retry; Wi-Fi-only optional for photos; do not poll continuously.
- Account deletion/logout: cancel background task, isolate and clear appropriate caches/credentials, handle unsynced record export/discard with user confirmation.

### 7.7 Proposed field acceptance gates

| Metric | Pilot target; revise only with owner approval |
|---|---|
| Distance accuracy | Median absolute percentage error <= 5%, p90 <= 10% on uninterrupted good-signal reference walks >= 2 km; report degraded/slow-walk cohorts separately |
| Reference method | Independently measured route or calibrated reference instrument; no comparing with fixed assumed route length |
| Screen locked | At least 90% of expected route coverage on uninterrupted supported-device pilot walks; define coverage using timed reference segments, not exact callback interval |
| Data durability | Zero loss of committed accepted points in controlled crash/relaunch tests; no duplicate saved points on retry |
| Offline | 100% pass of defined offline start/pause/finish/relaunch/sync test cases with permissions available |
| Battery | Target <= 15 percentage points over a 4-hour locked-screen test on agreed healthy reference devices; report temperature, starting charge and device variability |
| Stationary | <= 100 m false distance over a 30-minute stationary open-sky test, subject to pilot calibration |
| Recovery | Clearly mark gaps and recover committed history in all controlled interruption scenarios; no fabricated distance |

Minimum spike evidence: 12 full/representative walks across at least 4 physical Android devices (include low/mid-range and aggressive battery management) and 2 physical iPhones; supplement with replayed traces, stationary and slow/assisted walks, short controlled interruptions and offline tests. Include at least two complete Govardhan parikramas under typical conditions before public Yatra launch. Expand sample size before making any reliability marketing claim. Report sample sizes, error distributions, unsupported conditions and raw anonymised measurements. A failed target blocks launch or requires an explicit limited-scope owner decision and honest UX disclosure.


---

## Source contract — 8. Parivar: community and group activities

### 8.1 Design intent

Local communities are organised around real-world action: group yatras, satsangs, shared planning, volunteering. A member can discover a community in a voluntarily selected hometown or another city without revealing exact location. Membership is opt-in and never automatically created from a pilgrimage. No general social feed or unrestricted 1:1 messaging in initial release.

### 8.2 Functional requirements

| ID | Requirement |
|---|---|
| PAR-01 | Search canonical city/state directory; browse approved communities by city, language and activity type |
| PAR-02 | Community page shows name, description, coordinator display identity, rules, next events; count only if privacy threshold allows |
| PAR-03 | Join/request/leave; public discovery does not imply public membership list; approval mode configurable; block/rejoin rules documented |
| PAR-04 | Member profile visibility defaults to minimal display name; optional avatar/city visibility; no phone number exposure |
| PAR-05 | Coordinator creates draft event with title, category, start/end IST/timezone, venue (public or member-only), capacity, organiser, instructions, cancellation terms; publish subject to configured moderation |
| PAR-06 | RSVP going/waitlist/cancel; transactional capacity to prevent overbooking; promotion on cancellation with notification; no automatic charges |
| PAR-07 | Event details, reminders, updates/cancellation, invite link, optional check-in by organiser; membership leave revokes restricted access |
| PAR-08 | Optional event-scoped comments in authenticated approved groups, text-only initially, rate-limited; report/block/delete own post; moderators can hide/remove and audit |
| PAR-09 | Coordinator request workflow with identity/organisation review, owner assignment and revocation; no raw identity documents in public tables |
| PAR-10 | Empty city: optional request for community formation; staff sees aggregate demand, not a public list of interested people |
| PAR-11 | Member can report harassment, scams, unsafe events, spam and impersonation; block another member; support appeal |

### 8.3 Community and event lifecycle

Community: `DRAFT -> REVIEW -> ACTIVE -> SUSPENDED -> ARCHIVED`; membership: `REQUESTED -> ACTIVE -> LEFT/REMOVED/BANNED`; event: `DRAFT -> REVIEW -> PUBLISHED -> COMPLETED/CANCELLED`; RSVP: `GOING / WAITLISTED / CANCELLED / ATTENDED` (attendance only by authorised flow). Every transition has actor, time, reason and authorisation checks. Event edits affecting venue/date notify opted-in registrants; cancelled events reject new RSVPs and invalidate reminders. A blocked user's content must not surface to blocker where technically applicable; moderators retain restricted evidence only as justified.

### 8.4 Safety operations

Publish community rules and grievance/contact channels. No unverified transport guarantees, solicitation, exposed personal addresses, doxxing, religious hate, harassment, scams or medical claims. Include moderator queue, severity and escalation, suspension/appeal, audit and deletion rules. Staff coverage and incident policy are launch prerequisites. Proposed urgent-report triage within 24 hours during pilot; do not advertise a 24/7 emergency response unless staffed. Events involving minors or travel bookings require separate policy approval. Do not enable group chat if moderation capacity is missing.


---

## Source contract — 9. Seva: verified participation and contributions

### 9.1 Scope and trust model

Initial Seva is a verified opportunity directory and volunteer workflow. Candidate categories: Gau Seva, Bhandara/Ann Seva, Jal Seva, Braj Swachhta, accessibility assistance and other approved local initiatives. No partner is automatically trusted because of a name, photo or religious affiliation. A `Verified` label means the specific documented checks were performed, not guaranteed impact or government endorsement. Display verification date, responsible organisation, opportunity details and complaint channel.

### 9.2 Partner onboarding

Collect only necessary legal name, contact, address, registration and bank/payment eligibility documents where applicable, authorisations, operating location and references. Store restricted documents separately, encrypted and with expiry/access logging. Staff verifies identity, registration, bank beneficiary ownership, responsible contact and ability to deliver; finance/legal reviews any paid pathway. Record reviewer, evidence references, date, scope, recheck date and outcome. Two-person approval for beneficiary changes or financial enablement. Suspend partner on credible unresolved fraud; stop new registrations/payments and preserve legitimate user support paths.

### 9.3 Functional requirements

| ID | Requirement |
|---|---|
| SEV-01 | Browse published opportunities by type, location/date, availability and verified partner |
| SEV-02 | Detail: activity, organiser, place/date, eligibility, capacity, accessibility, safety requirements, expected outcome, whether physical/remote, fee or free status if approved |
| SEV-03 | Register for free volunteering, cancel, waitlist, receive instructions; use minimal contact sharing after explicit notice |
| SEV-04 | Partner confirms attendance/completion; user sees status and can dispute incorrect record |
| SEV-05 | Partner posts actual updates/photos with appropriate permission; staff can reject misleading or duplicate evidence; distinguish partner-reported vs independently verified |
| SEV-06 | Personal history and optional seva sankalp; show participation separately from payment; private by default |
| SEV-07 | Optional birthday/anniversary reminder using month/day only where possible, no full family DOB required; user controls frequency and can delete reminder |
| SEV-08 | Report suspicious partner, opportunity, payment or proof; case tracked with support response |
| SEV-09 | If separately authorised, physical-service booking/payment or legitimate donation flow with transparent classification, beneficiary, fees, refund terms, receipt and reconciliation |

Opportunity states: `DRAFT`, `IN_REVIEW`, `PUBLISHED`, `FULL`, `COMPLETED`, `CANCELLED`, `SUSPENDED`. Participation states: `REQUESTED`, `CONFIRMED`, `WAITLISTED`, `CANCELLED`, `ATTENDED`, `COMPLETED`, `DISPUTED`. Payment and fulfilment states are independent; successful payment is not proof of completed seva.

### 9.4 Optional paid module — gated, not MVP default

Do not assume Razorpay, UPI, Apple Pay or any single checkout mechanism is approved for every activity. Donations, physical services and digital subscriptions are different business/legal/store categories. Legal and finance must establish who receives money, whether platform is an intermediary, provider onboarding, taxation/receipts, refund policy, settlement, domestic/foreign donation eligibility and required registrations (including FCRA implications where relevant). Do not accept foreign donations or represent a payment as tax-deductible until verified. Never issue a fabricated 80G receipt. Apple has specific nonprofit fundraising conditions [R6–R7]; Google Play policy must be reviewed [R8]. Hide all monetary UI until approval and actual integration. Prefer direct settlement to appropriately verified recipient via approved provider rather than operating an unlicensed pooled wallet. No raw card/UPI credentials stored.

Proposed payment workflow after approval:

1. Backend validates published offer, beneficiary, capacity, amount/currency and fee breakdown; create server-priced order with stable idempotency key and expiry.
2. Client opens approved payment provider checkout. Client success callback is provisional only.
3. Backend verifies signed webhook from raw body using provider-supported method; checks provider order, amount, INR and allowed state transitions; persist unique webhook event and transaction in atomic workflow.
4. Reconcile ambiguous/missing callbacks via authenticated provider API/finance job. Never treat screenshots or unverified client claims as paid.
5. Show pending/confirmed/failed/refund status; issue receipt only for confirmed funds and correct legal issuer. Partner completes service independently with evidence.
6. Refunds are server/admin authorised, idempotent, amount bounded by captured less previously refunded; provider confirmation required. Finance reconciles settlements and discrepancies daily when payments enabled.

Payment state example: `CREATED -> PENDING -> CAPTURED | FAILED | EXPIRED`; captured may transition to `PARTIALLY_REFUNDED` or `REFUNDED`, disputes handled separately. Out-of-order/repeated events must never downgrade a captured payment to pending or create duplicate receipts. A late capture after local expiry triggers reconciliation; not ignored. Use integer minor units (paise), ISO currency, immutable order price snapshot and ledger entries, no floats. Disable new payment initiation by feature flag during incidents; continue webhook handling/refunds/reconciliation.


---

## Source contract — 10. Cross-module engagement and notifications

### 10.1 Engagement loops

- Yatra saved -> optional share -> invited user opens app -> joins own journey.
- Yatra saved -> optional hometown community suggestion -> user joins -> group event RSVP -> next Yatra.
- Community event -> group seva opportunity -> volunteer attendance -> personal history -> next event.
- User-created sankalp or occasion -> optional reminder -> meaningful action -> private progress.

Do not make one module depend on signing up to another. Never auto-join a group, enroll in seva or create a recurring payment. Avoid gamified religious merit, streak-loss anxiety or repeated solicitation.

### 10.2 Notifications

Use Expo notifications/APNs/FCM as appropriate with local reminders where reliable. Registration occurs only after contextual OS permission. Store multiple device tokens per user securely; revoke on logout, delete invalid tokens; deduplicate by notification ID. Use an outbox/job to create reminders from durable events. Categories: active journey local status, user-selected sankalp reminders, RSVP changes, moderated community announcements, seva updates, account/security and optional marketing. Transactional notices are distinct from marketing; push delivery is best effort, and authoritative updates remain visible in app. Default quiet hours proposed 21:00–08:00 local time for non-urgent messages, optional frequency limit (e.g. 3 non-transactional notifications/week), per-category controls and one-tap opt-out. Do not reveal religious activities, names, precise locations or amounts in lock-screen messages by default. Respect locale and timezone; cancellation/update invalidates prior reminders. No secret tracking pixels or sensitive identifiers in push payloads.


---

## Source contract — 11. Admin and partner portal

Responsive Next.js web admin with separate authentication and MFA for privileged roles. Route access plus backend authorisation. Every list supports scoped search/filter, pagination, accessible empty/error states, and minimal PII. Bulk export disabled by default. Admin operations must not use unrestricted database credentials in the browser.

| Area | Capabilities |
|---|---|
| Dashboard | Aggregate pilot funnel, journey saves/sync errors, active communities/events, verified partner count, report queue, system health; no live map of individual pilgrims |
| Route catalogue | Create/version/translate geometry, lengths, safety notes, sources, reviewers, draft/publish/retire, rollback |
| Users/support | Masked lookup via authorised case, account status, reset/revoke sessions when authorised, privacy request support; never view OTP or passwords |
| Community | City catalogue, community approval, coordinator assignment/revocation, reports, content moderation, event cancellation |
| Partner | Due diligence checklist, restricted verification docs, status/history, recheck reminders, opportunities and proof review |
| Finance (gated) | Orders, provider references, reconciliation exceptions, receipts, refunds, settlement reports, dual approval for beneficiary changes |
| Campaigns | Create approved physical QR locations/UTM identifiers, active dates, anonymised performance aggregates; no individual religious targeting |
| Notifications | Template management Hindi/English, preview/test, role-restricted audience, consent checks, audit, rate limits |
| Privacy | Export/deletion requests, consent notice versions, retention jobs and exceptions, grievance queue |
| Audit | Actor, action, affected resource, time, reason, request ID and redacted change summary; append-only, access-controlled |
| Feature flags | Environment-scoped rollout; emergency payment/community disable; flags enforced server-side for sensitive features |

### 11.1 Partner self-service

Approved operator signs in to scoped web portal, sees only own organisation and opportunities. Creates draft opportunity, reviews RSVP roster with minimum required fields, confirms attendance, submits actual completion evidence, responds to disputes through support. Cannot publish own verification, change approved bank beneficiary, access unrelated pilgrims or download unrestricted contacts. Coordinator portal follows equivalent scope. For pilot, staff may perform operations on behalf of a partner with explicit recorded authorisation; never use shared staff logins.

### 11.2 Operations workflow examples

- Partner registration -> operations review -> legal/finance if paid -> independent approval -> publish directory -> periodic recheck -> suspension if needed.
- Report -> acknowledge -> severity triage -> assigned reviewer -> decision with reason -> notification/appeal -> archive/minimise evidence.
- User deletion -> verify request -> stop account access and notifications -> purge private data/media and derived individual analytics -> retain only legally necessary restricted records -> completion status -> backups expire according to policy.
- Refund -> finance case -> validate remaining captured amount -> required approval -> provider operation -> webhook/reconciliation -> receipt adjustment and user status.


---

## Source contract — 12. System architecture and repository

### 12.1 Proposed stack

| Layer | Technology / decision |
|---|---|
| Mobile | React Native, Expo development builds/EAS, TypeScript strict, Expo Router; native modules when validated necessary |
| Local persistence | SQLite; secure storage for credentials/keys; OS file protection and documented encryption choice |
| Backend | Supabase Postgres + Auth + Storage + Edge Functions or server-side service for privileged business logic; PostGIS for optional route geometry |
| Admin | Next.js + TypeScript, accessible component library, server-side role checks, MFA |
| Data fetch | Query/cache library (e.g. TanStack Query), runtime schema validation (e.g. Zod); durable sync separate from UI cache |
| Maps | Provider selected by ADR based on licensing, costs, map availability in Braj, offline display and privacy; tracking independent of maps |
| Jobs | Durable Postgres job/outbox + scheduled workers, retry/dead-letter handling; no reliance on client cron |
| Payments | Provider adapter only after approved business/store/legal model; sandbox then restricted production rollout |
| Observability | Structured redacted logs, crash reporting, metrics and alerts with consent/privacy configuration; no raw GPS/OTP in logs |
| CI/CD | Git-based PR workflow, reproducible installs, test environments, migration checks, signed release builds, rollback playbooks |

Select compatible supported stable versions and pin lockfiles during kickoff; this document intentionally does not mandate a potentially stale SDK version. Record actual version choices and native compatibility in an Architecture Decision Record (ADR). Use monorepo unless an existing organisation standard requires separation. Avoid unnecessary microservices; separate modules by domain boundaries and scale based on measured load.

```mermaid
flowchart TD
    M[Mobile app Android and iOS] --> L[Local SQLite and secure storage]
    M --> A[Auth and API boundary]
    L --> S[Durable sync worker]
    S --> A
    W[Admin and partner web] --> A
    A --> D[(Postgres with RLS and PostGIS)]
    A --> O[Private object storage]
    D --> J[Outbox and background jobs]
    J --> N[Push provider]
    A --> P[Approved payment adapter - optional]
    P --> H[Verified webhook endpoint]
    H --> D
    D --> G[Privacy-safe aggregate reports]
```

### 12.2 Repository layout

```text
mera-braj/
  AGENTS.md                     # canonical engineering instructions
  CLAUDE.md                     # references AGENTS.md and shared docs
  README.md                     # exact local setup and commands
  docs/
    PRODUCT_SPEC.md             # this specification
    ARCHITECTURE.md
    DATA_MODEL.md
    API_CONTRACTS.md
    DESIGN_SYSTEM.md
    PRIVACY_SECURITY.md
    TEST_STRATEGY.md
    GPS_FIELD_TEST_REPORT.md
    RELEASE_CHECKLIST.md
    RUNBOOK.md
    adr/
  apps/
    mobile/
      app/                      # Expo Router routes
      src/
        features/{auth,yatra,parivar,seva,profile}/
        tracking/               # background task, state machine, algorithm
        storage/                # SQLite and migrations
        sync/                   # persistent outbox and reconciliation
        components/
        i18n/
      tests/
    admin/
      app/
      src/
      tests/
  packages/
    domain/                     # pure business logic, types, validation
    tracking-core/              # deterministic distance/quality algorithm
    api-client/                 # typed contracts, error handling
    i18n/                       # shared strings where appropriate
    design-tokens/
  supabase/
    migrations/
    functions/
    tests/                      # database and RLS tests
    seed.sql                    # synthetic development data only
  tests/
    e2e/
    fixtures/gps/               # synthetic or expressly consented/redacted
    load/
  scripts/
  .github/workflows/            # or approved CI provider
  .env.example                  # placeholders only
  package.json
  lockfile
```

### 12.3 Environments and secrets

Local, staging, production use separate backend projects, app identifiers or build profiles, storage, auth, SMS and payment credentials. Staging must never use live donation credentials or copied raw production data. CI holds secrets in secret manager; no `.env` committed. Mobile and web bundles may contain only public client config; privileged keys remain server-side. Protect branches; migrations reviewed, reproducible from empty DB; production backups and point-in-time recovery plan before launch. Prefer backward-compatible expand/migrate/contract schema changes with older supported mobile clients. Native changes require new store builds; OTA updates must match runtime versions and store rules, not bypass review or enable hidden features.


---

## Source contract — 13. Data model and access control

### 13.1 General conventions

Use UUID primary keys, `timestamptz` in UTC, explicit foreign keys and check constraints, controlled enum/status values, created/updated timestamps, version field where optimistic concurrency needed. Use nullable fields intentionally; don't insert dummy values. Display time in Asia/Kolkata for local activities with stored timezone and locale. Money uses bigint minor units and ISO currency. Index foreign keys and query predicates. Use soft deletion only when necessary for sync/audit with bounded purge; hard-delete or anonymise personal records on legitimate erasure unless law requires retention. Store exact route points and private media separately from public catalogues. Partition high-volume points only if performance measurements justify it.

### 13.2 Logical entities (initial schema contract)

This is a logical model, not copy-paste SQL. Developer supplies ERD, migrations, precise column constraints, policies and seeds before implementing clients. Fields shown are essential, not exhaustive. Include `created_at`, `updated_at`, owner/scope IDs where applicable.

| Table | Key fields and relationships |
|---|---|
| `profiles` | `id` references auth user, display_name, locale, optional city_id, avatar_ref, account_status, age_eligible; phone lives in auth unless business need approved |
| `privacy_preferences` | user_id PK, community_visibility, optional analytics/marketing, route_backup, notification preferences |
| `consent_events` | id, user_id, purpose, notice_version, action grant/withdraw, timestamp, source; append-only restricted |
| `cities` | id, name_hi/en, state, country, active; canonical unique city/state |
| `routes` | id, slug, region, status, current_version_id |
| `route_versions` | id, route_id, version, name_hi/en, approx length bounds, optional geometry, source, survey/reviewer, accessibility notes, publish date |
| `yatra_sessions` | id client UUID, user_id, route_version_id optional, source GPS/manual, start/end, recorded_distance_m, manual_distance_m nullable, elapsed/active seconds, user_completion_status, quality_status, algorithm_version, sync version, deletion marker |
| `yatra_segments` | id, session_id, segment_no, start/end, break_reason, unique(session_id,segment_no) |
| `yatra_points` | id, session_id, segment_id, sequence_no, captured_at, latitude/longitude or geography point, accuracy_m, quality, optional sensor metadata; unique(session_id,sequence_no) |
| `yatra_media` | id, session_id, owner_id, private storage key, content_type, moderation/upload state, deletion state |
| `sankalps` | id, user_id, goal_type, target_count, route filter, start/target_date, include_manual, status; progress derived, not editable directly |
| `communities` | id, city_id, name, description, join_policy, status, rules_version |
| `community_memberships` | community_id, user_id, role, status, joined_at; unique(community_id,user_id) |
| `community_interest` | city_id, user_id, opt-in state; private, aggregate reporting only |
| `events` | id, community_id, organiser_id, title, description, start/end, timezone, venue, visibility, capacity, status, version |
| `event_rsvps` | event_id, user_id, state, queue_order, attendance_actor; unique(event_id,user_id) |
| `event_comments` | id, event_id, author_id, body, moderation_state, edited_at; no unmoderated uploads initially |
| `user_blocks` | blocker_id, blocked_id, unique pair; no self-block |
| `reports` | id, reporter_id, resource_type/id (validated), category, restricted details, severity, status, assigned_to |
| `moderation_actions` | id, report_id, actor_id, action, reason, time, appeal_status |
| `seva_organisations` | id, legal_name, public_name, approved location/contact, status, verification_scope, verified_at, recheck_at |
| `partner_memberships` | organisation_id, user_id, role, status; unique pair |
| `partner_verifications` | id, organisation_id, reviewer_id, restricted evidence references, outcome, validity, notes |
| `seva_opportunities` | id, organisation_id, category, description, availability/capacity, location, schedule, type, status, version, approved_price_id optional |
| `seva_participations` | id, opportunity_id, user_id, state, attendance/completion dates, evidence status, dispute state; uniqueness according to occurrence |
| `seva_updates` | id, opportunity_id, organisation_id, content/media ref, reported_at, review_status, verification level |
| `occasion_reminders` | id, user_id, optional label, month/day, timezone, reminder offsets, enabled; private |
| `payment_orders` (gated) | id, user_id, opportunity_id, beneficiary ref, amount_minor, currency, price snapshot, provider, provider_order_id unique, state, idempotency_key |
| `payment_events` (gated) | id, provider, external_event_id unique within provider, verified_at, redacted payload/hash, processing_state |
| `payment_transactions` (gated) | id, order_id, provider_payment_id unique, capture/refund amount, state, reference |
| `refunds` (gated) | id, order_id, amount, reason, approver, provider_refund_id unique, state, idempotency_key |
| `receipts` (gated) | id, order_id, legal issuer, number unique per issuer, status, private file_ref |
| `notification_preferences` | user_id, category, enabled, quiet hours, locale |
| `device_tokens` | id, user_id, installation_id, provider_token (restricted), platform, status, last_seen |
| `notification_outbox` | id, recipient_id, category, template_id, dedup_key, scheduled_at, status, attempts |
| `campaigns` | id, public campaign slug, approved placement, start/end, active; no visitor identity encoded |
| `analytics_events` | id, random scoped analytics identifier where consented, event_name, coarse fields, time bucket, schema_version; no route coordinates or phone |
| `analytics_daily_aggregates` | day, approved coarse dimension keys, count, suppressed flag; no user IDs |
| `privacy_requests` | id, user_id, type, state, verification, deadline, outcome, restricted staff notes |
| `admin_roles` | user_id, role, scope_type/id, status, assigned_by, expiry |
| `audit_logs` | id, actor, role/scope, action, entity reference, reason, request ID, redacted metadata; append-only |
| `sync_batches` | id, user_id, installation_id, session_id, client_batch_id, checksum, result; unique scoped key |
| `job_outbox` | id, type, resource_id, dedup_key, status, attempts, next_attempt_at, lease/expiry, last_error_code |

### 13.3 Relationships and invariants

```mermaid
erDiagram
    PROFILES ||--o{ YATRA_SESSIONS : owns
    ROUTE_VERSIONS o|--o{ YATRA_SESSIONS : categorises
    YATRA_SESSIONS ||--o{ YATRA_SEGMENTS : contains
    YATRA_SEGMENTS ||--o{ YATRA_POINTS : contains
    PROFILES ||--o{ SANKALPS : creates
    CITIES ||--o{ COMMUNITIES : hosts
    PROFILES ||--o{ COMMUNITY_MEMBERSHIPS : joins
    COMMUNITIES ||--o{ COMMUNITY_MEMBERSHIPS : contains
    COMMUNITIES ||--o{ EVENTS : organises
    EVENTS ||--o{ EVENT_RSVPS : accepts
    PROFILES ||--o{ EVENT_RSVPS : registers
    SEVA_ORGANISATIONS ||--o{ SEVA_OPPORTUNITIES : offers
    SEVA_OPPORTUNITIES ||--o{ SEVA_PARTICIPATIONS : accepts
    PROFILES ||--o{ SEVA_PARTICIPATIONS : registers
    PROFILES ||--o{ PAYMENT_ORDERS : initiates
    PAYMENT_ORDERS ||--o{ PAYMENT_TRANSACTIONS : reconciles
```

- Segment and point must belong to same session and owner; enforce database-level relationship or transactional function validation, not UI only.
- GPS and manual source fields mutually consistent; invalid latitudes/longitudes, negative distances or refund amounts rejected.
- Only one current published route version per route; old sessions retain version references even after catalogue changes.
- Unique community membership, RSVP, participation occurrence and sync idempotency keys.
- Capacity claims atomic with row lock or equivalent; waitlist promotion ordered, retry-safe.
- Payment amounts cannot be client-overridden; captured/refunded totals reconciled transactionally; receipt uniqueness.
- Derived aggregate progress never incremented blindly by a retry; recompute or maintain idempotently.

### 13.4 RLS and access matrix

Enable RLS on all exposed tables; default deny with explicit policies and minimal column grants. Use database functions for protected state transitions, validate `auth.uid()`/scope internally and carefully review security-definer/search_path; don't trust user-editable auth metadata. Supabase RLS is necessary but not a substitute for API and storage authorisation [R4].

| Resource | Read | Write |
|---|---|---|
| Public catalogue | Anyone for published approved rows only | Scoped staff |
| Profile/private preferences | Owner; explicitly scoped support where necessary | Owner for allowed fields, staff only through controlled workflow |
| Routes recorded by user, notes, photos | Owner only by default | Owner and authorised sync service |
| Community directory | Published fields public | Scoped coordinator draft, moderator publish |
| Member-only events/comments | Active eligible members; scoped moderation | Member allowed actions; coordinator scoped |
| RSVP roster | Own RSVP; organiser minimum event fields | Owner RSVP action, organiser attendance only |
| Seva organisation/opportunity | Approved public fields | Partner draft, staff approval |
| Participation | Own and assigned partner minimum data | Owner registration, scoped partner attendance |
| Partner verification documents | Approved reviewer only | Approved reviewer; restricted upload workflow |
| Financial records | Owner's own receipt/status; finance scoped | Verified server/finance functions only |
| Analytics | Privacy-safe aggregate authorised viewers | Ingestion/job; no client direct aggregate writes |
| Audit/roles | Scoped security/admin | Controlled server functions; immutable audit events |

Test anonymous, authenticated owner, unrelated user, removed member, blocked user, wrong-city coordinator, suspended partner, finance and expired admin role for both direct REST and storage access. Private buckets with owner/scope policies, short-lived signed URLs, file type/size validation and no public paths for personal media. Avoid leaking rows through search, count, RPC, realtime, error messages or predictable storage object keys.


---

## Source contract — 14. API contracts and synchronisation

### 14.1 Standards

Versioned domain API (`/v1/...` logical contract; implementation may use Edge Functions/RPC with documented mapping). JSON, TLS, typed request/response schemas, authenticated JWT verified server-side, explicit authorisation, request correlation ID. Use RFC 3339 UTC dates, ISO currency, cursor pagination with deterministic ordering, max page size 50 initially, structured errors. Validate all inputs and bound body sizes. Supabase direct reads permitted only for appropriately RLS-protected resources and tested contracts. Privileged operations through server endpoints/functions. Document OpenAPI or equivalent machine-readable schema and contract tests. Do not implement both redundant custom APIs and unreviewed direct writes.

Example error:

```json
{
  "error": {
    "code": "EVENT_FULL",
    "messageKey": "events.capacityReached",
    "retryable": false,
    "requestId": "req_01example"
  }
}
```

HTTP mapping: 400 validation, 401 auth expired, 403 forbidden (or 404 to avoid private-resource disclosure), 404 missing, 409 conflict/version/state, 429 limit, 503 temporary outage. Never expose database details. UI localises message keys, preserves unsaved user work. Use idempotency keys for mutating operations subject to retries; key scope includes actor and operation, mismatched payload returns conflict.

### 14.2 Endpoint inventory

| Method / logical endpoint | Purpose |
|---|---|
| POST `/auth/otp/request`, `/auth/otp/verify` | Auth provider integration; no parallel custom OTP database |
| GET/PATCH `/me`, `/me/preferences` | Own account and preferences |
| POST `/me/consents` | Record purpose-specific changes |
| GET `/catalog/routes`, `/catalog/cities` | Versioned published catalogue, cacheable |
| POST `/yatra/sessions` | Create/upsert owned local session idempotently |
| PUT `/yatra/sessions/{id}/batches/{batchId}` | Idempotent point/segment upload |
| POST `/yatra/sessions/{id}/finalize` | Validate manifest, recompute/confirm summary |
| GET `/yatra/sessions`, `/{id}` | Paginated owner history and detail |
| PATCH/DELETE `/yatra/sessions/{id}` | Allowed metadata changes or tombstone deletion |
| POST `/yatra/sessions/{id}/media/upload-intent` | Scoped upload URL; confirm after upload |
| GET/POST/PATCH/DELETE `/sankalps...` | Owner goals; progress derived |
| GET `/communities?cityId=...`, `/{id}` | Discover approved groups |
| POST/DELETE `/communities/{id}/membership` | Join/request/leave |
| GET/POST/PATCH `/communities/{id}/events...` | Events, scoped draft/approval |
| PUT/DELETE `/events/{id}/rsvp` | RSVP/waitlist/cancel |
| GET/POST `/events/{id}/comments` | Authorised event discussion |
| POST `/reports`, PUT/DELETE `/me/blocks/{userId}` | Safety controls |
| GET `/seva/organisations`, `/seva/opportunities...` | Approved directory |
| POST `/seva/opportunities/{id}/participations` | Volunteer register |
| PATCH `/seva/participations/{id}` | Scoped cancel/attendance/dispute action |
| GET `/me/seva-history`, POST/PATCH `/me/occasions...` | Private history/reminders |
| POST `/payments/orders` | Gated approved checkout initiation |
| POST `/payments/webhooks/{provider}` | Signed provider webhook, not client-authenticated |
| GET `/payments/orders/{id}`, `/receipts/{id}` | Owner payment status/receipt |
| POST `/admin/refunds` | Authorised finance workflow |
| POST/DELETE `/devices/tokens...` | Opt-in push registration/revocation |
| POST `/privacy/export`, `/privacy/deletion` | Verified data rights workflows |
| GET `/privacy/requests/{id}` | Own request status |
| POST `/analytics/events` | Allowlisted consented events only |
| `/admin/...` | Scoped route, community, partner, moderation and aggregate operations; detailed contract by module |

### 14.3 Offline sync protocol (Yatra)

1. Create local UUID session and versioned manifest. Store session, segments and points before any network attempt.
2. On explicit account backup enablement and connectivity, upload session metadata. Server validates identity and ownership; binds immutable session UUID to user. Same ID from another owner rejected.
3. Send bounded batches (initial target <= 200 points or 128 KiB, whichever lower; tune) with stable batch UUID, hash, segment identifiers, sequence ranges and algorithm version. Never send guest precise coordinates to analytics or crash tools.
4. Server transaction checks auth, session, batch uniqueness/hash, point ownership, timestamp/coordinate validity and sequence constraints. Same batch and hash returns original acknowledgement; same batch ID with changed hash returns conflict. Duplicate point IDs are accepted only if payload matches; mismatches require resolution.
5. Persist acknowledgement and sequence coverage locally. Retry after timeout even if server may have committed; acknowledgement cannot depend on ephemeral memory. Do not delete local points simply because HTTP request was sent.
6. Finalize with declared segment/point counts and final sequence/checksum manifest; server checks missing ranges and returns canonical summary/version. Client retries missing batches. Local-only completed journey remains available during sync failures.
7. Pull history updates using opaque cursor/change sequence plus tombstones; handle stale cursors with bounded resync. Metadata edits use expected version and conflict resolution; GPS point stream immutable after finalization except approved deletion/correction protocol. Never silently overwrite another device's notes. Deletion tombstones prevent stale device resurrection.
8. Photos upload independently using scoped signed URL and content verification; failure does not block core journey save. Strip metadata, resize/compress and retry within limits.

Example batch (illustrative synthetic coordinates; not surveyed route):

```json
{
  "sessionId": "00000000-0000-4000-8000-000000000001",
  "batchId": "00000000-0000-4000-8000-000000000002",
  "algorithmVersion": "1",
  "points": [
    {"id":"00000000-0000-4000-8000-000000000003","segmentNo":1,"sequence":1,"capturedAt":"2026-11-26T04:00:00Z","latitude":27.0,"longitude":77.0,"accuracyM":12,"quality":"accepted"}
  ]
}
```

Ack contains batch ID, accepted/duplicate count, acknowledged ranges, server session version, request ID. Errors distinguish retryable (network/429/5xx) from invalid payload/auth/ownership requiring user or engineering action. Use capped retry with jitter and bounded queues; retain critical records while showing clear storage warnings. Background sync is best effort; foreground resume triggers reliable queue processing. No guarantee of OS executing arbitrary periodic jobs.


---

## Source contract — 15. Privacy, security and regulatory readiness

### 15.1 Data minimisation by purpose

Braj visitor and community data can reveal religious interests and exact movement. Treat as high-sensitivity in product design irrespective of statutory category. The commercial asset is a trusted service and aggregate demand insights, not identifiable pilgrim lists. India DPDP Act implementation has phased commencement under the November 2025 Gazette [R5]; design for future obligations now and have counsel verify applicable law, commencement dates and notices before release. This document is not legal advice.

| Data | Purpose | Default / proposed retention |
|---|---|---|
| Phone/auth ID | Authentication, account recovery | Account lifetime; restricted necessary security retention after closure |
| Display name, locale | User experience | Account lifetime; editable/deletable |
| Hometown | Optional community discovery | Until removed; no public exposure by default |
| GPS points | Explicit journey recording | Local only unless backup chosen; cloud raw precise traces proposed 90 days unless user explicitly chooses longer route archive; summary remains until deleted |
| Photos/notes | Private memories | Until user deletes; strip EXIF; no public default |
| Membership/RSVP | Deliver chosen activity | Until leave/cancellation and justified operational period; no sale/export |
| Seva participation | Deliver and track participation | Until user deletion subject to legitimate retention needs |
| Occasion month/day | User-requested reminder | Until removed; no unrelated family data |
| Payments/receipts | Approved financial transaction | Statutory retention determined by finance/legal; restricted and separated from product profile |
| Security/audit logs | Security and accountability | Proposed 90 days for ordinary technical logs, 12 months for restricted audit, subject to legal/security review |
| Analytics | Approved product measurement | Proposed raw consented events 90 days, aggregate longer with suppression; no fingerprinting |
| Backups | Recovery | Proposed rolling 30 days, document actual provider config and deletion replay after restore |

These periods are proposed product defaults, not claims of legally required periods. User-facing retention notice must match implementation. Preserve intentional long-term history summaries even when raw trace expires; tell user exact route will no longer be recoverable. Allow deletion of individual records and optional full archive export. No automatic continuous location collection or sale to advertisers.

### 15.2 Required controls

- Purpose-specific notices in Hindi and English; consent withdrawal as easy as grant; versioned records. No forced marketing acceptance, no bundling optional location backup with core functionality.
- Device-local history remains useful without signup. Permission settings distinguish OS location permission from cloud storage choice.
- User export/deletion available inside app; provide required external web deletion mechanism for store compliance. Verify identity proportionately. Remove account, private storage, push tokens, joins and individual analytics where required; retained financial/legal records isolated, explained and access restricted. Reapply deletion ledger if backups restored. Avoid keeping deleted profiles searchable.
- No minors in initial account/community scope; age confirmation and reporting process. Do not infer age from photos. If child accounts proposed later, design parental consent and child-safety policies separately.
- No raw location, phone, donation history, membership list, names or free-text notes in analytics payloads, push metadata, exception reports or third-party ad SDKs. No targeted advertising based on inferred beliefs or devotional activity.
- Consent withdrawal stops future processing for purpose, invalidates scheduled jobs and revokes sharing links as applicable. Support grievance/contact path, access/correction and deletion process.

### 15.3 Security engineering

Threat model: account takeover (OTP abuse), IDOR/RLS bypass, community stalking, malicious upload, coordinator/partner impersonation, fake seva proof, webhook forgery, refund fraud, admin misuse, secrets leak, dependency vulnerabilities, denial of service, backup exposure, privacy re-identification. Map each to test and control.

Controls: TLS, encryption at rest and mobile storage protection, least privilege, server-side validation, CSP/CSRF controls as relevant, MFA for staff, short-lived access tokens/secure refresh, device/session revoke, rate limits, upload allowlist and magic-byte validation, file size limits, malware checks where applicable, secret rotation, dependency scanning/SBOM, code scanning and protected branches. Use audited server actions for status changes. Redact request/response logs; allowlisted crash metadata; prohibit printing auth headers. Review security-definer functions, RPC grants, storage and realtime policies. Reject replayed webhook IDs and authenticate signatures. Apply admin separation of duties; time-limited break-glass with reason and audit. Never ship production database service-role keys or payment secrets to clients.

### 15.4 Aggregate data sharing policy

Only release approved aggregates: e.g. monthly visitor interest by broad city/state, broad travel timing, app feature usage. Minimum cell size proposed >= 20 distinct eligible users, larger thresholds where sensitive, suppress small cells and complementary totals, disallow arbitrary drill-down/cross filters that permit re-identification; review repeated queries and releases. No raw event/route exports, no attendee lists, no individual religious inference, no phone-based advertising audiences. Distinguish active app participants from total pilgrimage footfall; estimates not official statistics. Contracts prohibit re-identification and resale; legal/privacy review before external reports. If an aggregate cannot be safely disclosed, don't disclose it.


---

## Source contract — 16. Business model, acquisition and analytics

### 16.1 Physical acquisition experiment

Start with approved placements in Govardhan: partner dharamshalas, local businesses and permitted parikrama entry points. Seek permissions; no obstruction or misrepresentation as temple/government official. QR poster message: `परिक्रमा तो हर बार करते हैं… इस बार अपनी यात्रा को यादगार बनाइए। अपनी परिक्रमा रिकॉर्ड करें, अपने शहर के ब्रज भक्तों से जुड़ें और ब्रज की सेवा करें।` Include free download, store links, Hindi/English landing, plain QR campaign slug and support link. Do not ask field representatives to record visitor phone numbers in spreadsheets. Help people install voluntarily and explain recording permission. Test alternate messaging: personal history vs shareable memory vs local community, without sensitive ad profiling.

Pilot with first 100 adult testers, then target 1,000 consenting visitors if results justify. Measure denominator: counted approaches/QR scans separately from downloads (store reporting may be aggregated), first opens and meaningful actions. Do not claim attribution when platform cannot reliably provide it; use approved store/deep-link mechanisms, no device fingerprinting. Interview users who decline or uninstall using voluntary surveys. Validate community demand with real coordinators and seva with verified partners before paid build.

### 16.2 Revenue options (later)

| Channel | Model and condition |
|---|---|
| Group yatra/accommodation/transport | Disclosed referral or booking commission for approved providers; travel safety/contract/refund review |
| Local merchant listings | Contextual sponsorship clearly labelled; no sensitive profile targeting |
| Physical seva arrangements | Transparent service fee only when appropriate, legally permissible and disclosed; no diversion of donations |
| Premium non-core tools | Optional digital features; platform billing review before implementation; core Yatra/Parivar/Seva remains free |
| Aggregate insights | Privacy-reviewed non-identifiable statistics only; not personal data trading |

No payment revenue forecast is a requirement. Establish unit economics after actual conversion, repeat use, service margin, support cost, SMS/maps/storage costs, refund rate and merchant demand. No paid reviews or inducements for positive ratings.

### 16.3 Analytics event dictionary

Allowlist typed properties; every event schema reviewed for privacy. Examples below are pseudonymous opt-in analytics, not necessary security/transaction logs. No precise GPS, phone, message text, photo or user-entered religious labels. Do not transmit raw user IDs to external analytics providers unless separately justified and approved; prefer first-party analytics.

| Event | Allowed properties (examples) |
|---|---|
| `landing_opened` | campaign slug, platform class, language |
| `first_open` | coarse campaign attribution if available, app version, platform |
| `onboarding_completed` | locale, guest/account flag, duration bucket |
| `tracking_started` | route category ID if approved, mode foreground/background, app version |
| `tracking_saved` | duration/distance buckets, quality category, offline flag; no exact trace |
| `tracking_interrupted` | coarse reason code, OS major version, elapsed bucket |
| `sync_completed` / `sync_failed` | batch count bucket, retry bucket, error code; no session content |
| `share_sheet_opened` | card template, locale; cannot infer actual recipient or delivery |
| `community_joined` | coarse approved region bucket, no group member identity |
| `event_rsvp_changed` | category, state, no exact venue/participants |
| `seva_participation_changed` | broad activity category and state if consented |
| `feedback_submitted` | category only, no free text in analytics |

Core KPIs: install/QR conversion where measurable; activation = first saved journey OR opted-in community RSVP OR volunteer registration within 7 days of first open; D7/D30 retention = cohort with meaningful action on day 7/30 (also report weekly windows separately); journey save rate = unique started sessions with durable save / unique started sessions; sync recovery = pending sessions synced within 24h of eligible reconnection; share intent = share sheet openings / saved sessions (not actual social posts); community retention = members participating in real activities within period; seva fulfilment = completed verified participations / eligible confirmed participations. Use privacy-safe aggregation, clearly separate pilot observations from forecasts. Track denominator and consent sampling bias.


---

## Source contract — 17. Non-functional requirements and operational readiness

### 17.1 Proposed service targets

| Dimension | Proposed initial target |
|---|---|
| Accessibility | Essential flows in Hindi/English, screen reader and enlarged font; WCAG 2.2 AA where applicable |
| Mobile startup | p75 cold start <= 3 seconds to useful shell on agreed mid-range test device; offline shell <= 5 seconds |
| Local tracking action | Visible pause/start feedback <= 300 ms after committed state under reference conditions; OS permission/fix time reported separately |
| Backend read performance | p95 <= 500 ms server processing for indexed simple reads under agreed load; report end-to-end mobile latency separately |
| Critical write | p95 <= 1.5 s server processing under pilot load; payments provider time separate |
| Availability | Target 99.5% monthly for core online APIs in pilot, excluding documented dependency impact only if metric explicitly defined; Yatra local functionality independent |
| Stability | >= 99.5% crash-free sessions in pilot; no known critical tracking data loss |
| Capacity test | Synthetic workload for 100 concurrent active online users initially, then 500; 100k accounts and 1M summary rows seed test; simulate batched GPS writes, not constant per-point network requests |
| Recovery | Proposed cloud RPO <= 24 h / RTO <= 4 h for pilot; tighter financial RPO and provider-led reconstruction before payment release |
| Privacy | Zero unauthorised disclosure in tested policies; no PII/precise GPS in telemetry samples |

Targets are engineering proposals, not SLA promises. Record workload distribution, device/OS, network conditions, region, dependency cost and baseline. Scale after measurement. Calculate expected point volume: 4-hour walk at 5 s nominal = ~2,880 fixes; 1,000 such sessions = ~2.88M points before filtering, motivating batched writes and bounded raw retention. Test map tile costs and bandwidth separately.

### 17.2 Monitoring and alerts

Monitor API error/latency, OTP request failure, tracking recovery codes, sync backlog age, DB/storage utilisation, job retries/dead letters, notification failures, moderation queue age, partner recheck expiry, finance discrepancies (when enabled). Alerts route to named owners; thresholds in runbook, avoid alert storms. Use synthetic canary with fake accounts in staging and non-destructive production checks. No exact coordinates in logs. Client diagnostics opt-in where required; provide user support reference without sending raw GPS trace by default.

### 17.3 Incident and recovery playbook

Classify P0 security/data loss/payment integrity; P1 core flow unavailable; P2 degraded secondary function; P3 cosmetic. Stop affected rollout/feature, preserve restricted evidence, assign incident commander, assess impact, communicate accurately, recover from tested rollback/backup, verify data integrity, document root cause and prevention. For compromised account revoke sessions and rotate secrets. For payment outage disable initiation but keep reconciliation/refunds. For GPS defect advise users of affected build and preserve local records; no fabricated repair of missing coordinates. Test restore to isolated environment and reapply deletion ledger. Staff availability and legal incident reporting obligations must be reviewed before launch.


---

## Source contract — 18. QA strategy and acceptance test matrix

### 18.1 Testing layers

- Pure unit tests: state transitions, geodesic math, point filters, duration, pause/gaps, sankalp progress, idempotency rules, money arithmetic, validation, i18n keys. Deterministic clocks and fixtures. Target >= 85% branch coverage on critical tracking/payment/domain logic, not coverage as substitute for behaviour.
- Integration: local SQLite migrations/atomicity/concurrency, background handler invocation, API contracts, auth, Postgres transactions, RLS/storage policies, jobs, webhook sandbox, retry semantics. Run against real local/staging services where feasible.
- E2E: mobile with Maestro or approved equivalent, web admin with Playwright; critical flows use synthetic accounts and test services. OS background/permissions often require physical manual/device-lab tests, not merely emulator automation.
- Field: GPS spike protocol in section 7, real devices and real walks; gather consented measurements, not public pilgrim traces. Compare screen locked, offline, slow/rest, dense areas and power policies. Record actual vs reference values and limitations.
- Security: abuse/IDOR/RLS tests, OWASP mobile/API/web review, secret/dependency scanning, admin role tests, privacy deletion/restore, payment replay and reconciliation.
- Accessibility/localisation: Hindi text truncation, font scaling, screen reader, contrast, language switch, date/currency formats, network errors and elder-friendly navigation.
- Performance: seeded load, queue catch-up, memory, battery, long-session storage, crash recovery and update migration. No destructive load test against production without approval.

### 18.2 Acceptance cases (minimum, expand into executable test plan)

Each case must record build, environment, test data, expected vs actual, device/OS when applicable, evidence and defect IDs. No marking passed if not executed. `P0` indicates release-blocking critical scenario; `P1` essential; `P2` important non-blocking only with explicit review.

| Test | Priority | Scenario and expected result |
|---|---|---|
| AUTH-T01 | P1 | New guest selects Hindi and starts recording without OTP/hometown; language persists |
| AUTH-T02 | P0 | OTP incorrect/expired/replayed/rate limited; no session obtained, no secret leakage |
| AUTH-T03 | P0 | Sign in after guest journey, confirm association; retry produces one record; reject cross-user attachment |
| AUTH-T04 | P0 | Switch accounts/logout with cached data; previous history/notification token not visible or active |
| AUTH-T05 | P1 | Token expires offline; recording still saves locally; sync requests auth on reconnection |
| AUTH-T06 | P1 | Deny optional analytics/marketing/notifications; core functionality remains available |
| GPS-T01 | P0 | Foreground/background permissions granted; actual locked-screen walk records and persists points on supported device |
| GPS-T02 | P1 | Background denied -> foreground-only clear warning; all location denied -> manual entry |
| GPS-T03 | P0 | Airplane mode with location available: start, walk, pause, resume, finish; record survives relaunch |
| GPS-T04 | P0 | Crash during batch write; committed points retained; uncommitted transaction consistent; recover state |
| GPS-T05 | P0 | Force-stop/swipe-away/reboot where OS stops task; honest gap, no invented distance, restore committed points |
| GPS-T06 | P0 | Pause for 30 minutes while moving; exclude paused motion/time and connecting segment |
| GPS-T07 | P0 | Permission revoked/GPS disabled mid-session; interruption labelled; resume with new segment |
| GPS-T08 | P1 | Outlier, invalid coordinate, duplicate, backward timestamp and delayed batch; deterministic safe summary |
| GPS-T09 | P1 | Stationary jitter and slow/assisted walking; meet calibrated bounds and report accuracy uncertainty |
| GPS-T10 | P0 | Simultaneous foreground/background callback and finish; no double points or post-finish collection |
| GPS-T11 | P0 | Disk full, migration failure, or database unavailable; no false saved confirmation; actionable error |
| GPS-T12 | P1 | Walk starts at different valid point/route variation; no forced arbitrary completion length |
| GPS-T13 | P1 | Battery saver, incoming call, WhatsApp switch, low power mode; record actual supported behaviour |
| GPS-T14 | P1 | 4-hour route battery and reference error meets pilot gates; record deviations |
| GPS-T15 | P0 | Device clock changes/timezone changes; no negative duration or phantom route |
| SYNC-T01 | P0 | Server commits batch but response lost; retry returns same ack, no duplicate distance |
| SYNC-T02 | P0 | Same batch ID altered payload; conflict, original preserved |
| SYNC-T03 | P0 | Finalize missing sequence ranges; rejects incomplete manifest, resume missing upload |
| SYNC-T04 | P0 | A attempts B session ID/segment/media read or write; denied via API, REST and storage |
| SYNC-T05 | P0 | Delete cloud session then sync stale device; tombstone prevents resurrection |
| SYNC-T06 | P1 | Photos fail while core summary syncs; clear independent retry |
| SYNC-T07 | P1 | Two devices edit same notes; version conflict resolved without silent loss |
| YAT-T01 | P1 | Manual historical journey clearly labelled, no synthetic GPS; history totals correct |
| YAT-T02 | P1 | Sankalp counts only qualifying unique records; edit/delete recalculates |
| YAT-T03 | P0 | Share preview defaults exclude phone and exact route; no private record accessible via app QR |
| YAT-T04 | P1 | Deleting individual journey removes media/derived progress per retention policy |
| PAR-T01 | P1 | Hometown skipped; community discovery optional; no auto-join |
| PAR-T02 | P0 | Non-member/removed member attempts restricted event/comment/roster read; denied |
| PAR-T03 | P0 | Concurrent last-seat RSVPs; exactly one confirmed, other waitlisted; retry safe |
| PAR-T04 | P1 | Cancellation promotes waitlist once and cancels stale reminders |
| PAR-T05 | P0 | Wrong-city coordinator attempts publish or roster access; denied and audited |
| PAR-T06 | P0 | Report/block abusive content; hidden per policy, moderation action audited |
| PAR-T07 | P1 | Event date changes/cancelled; participants see accurate state and opted-in update |
| SEV-T01 | P0 | Unverified/suspended organisation cannot publish or accept new participation/payment |
| SEV-T02 | P1 | Free volunteer register/cancel/waitlist; no payment required |
| SEV-T03 | P0 | Partner A attempts B records/evidence; denied |
| SEV-T04 | P1 | Completion dispute visible; payment alone never marks completed seva |
| SEV-T05 | P0 | Partner uploads unapproved evidence; not publicly labelled verified |
| SEV-T06 | P1 | Occasion reminder opt-out/delete prevents subsequent notifications |
| PAY-T01 | P0 | Client modifies amount/beneficiary; server rejects or uses authoritative price; gated module off by default |
| PAY-T02 | P0 | Invalid webhook signature/amount/currency/order; no capture state or receipt |
| PAY-T03 | P0 | Duplicate/out-of-order valid webhook; one capture/receipt, state not downgraded |
| PAY-T04 | P0 | Callback lost/late capture after expiry; reconciliation resolves without duplicate payment |
| PAY-T05 | P0 | Concurrent refunds exceed available balance; reject excess; idempotent provider calls |
| PAY-T06 | P0 | Payment confirmed but seva incomplete; separate statuses; accurate receipt issuer |
| PAY-T07 | P0 | Payment feature disabled mid-incident; new checkout blocked, existing callbacks/refunds processed |
| PRIV-T01 | P0 | User withdraws analytics/marketing/backup; future processing for purpose stops |
| PRIV-T02 | P0 | Export own data, not another user's; expiring authenticated download |
| PRIV-T03 | P0 | Account deletion removes private data, tokens, queues, media; legal retention isolated; backup restore replays deletion |
| PRIV-T04 | P0 | Inspect logs, analytics and notifications; no raw GPS/phone/OTP/payment secrets |
| PRIV-T05 | P0 | Small aggregate cells suppressed; no drill-down re-identification |
| ADMIN-T01 | P0 | Staff without correct role cannot invoke privileged actions even via direct request |
| ADMIN-T02 | P0 | Admin role revoked/MFA failure blocks access; privileged action audit complete |
| ADMIN-T03 | P0 | Partner beneficiary change requires independent approval; same actor cannot self-approve |
| UX-T01 | P1 | Hindi, font scaling, TalkBack/VoiceOver, all essential actions and errors readable |
| UX-T02 | P1 | Slow/offline/error/empty screens show retry or action; no permanent loading |
| OPS-T01 | P0 | Fresh staging deploy from repository/migrations; no manually hidden required setup |
| OPS-T02 | P0 | Backup restore drill and rollback; verify data/permission consistency |
| OPS-T03 | P1 | Mobile update from prior schema with unsynced session preserves committed data |

Payment cases apply only when paid module is enabled, but feature flag denial is tested in all releases. For any P0 failure, block affected release. Do not suppress flakiness without root-cause ticket and owner-approved mitigation.


---

## Source contract — 19. Milestones, backlog and release gates

### 19.1 Original foundation sequencing (V2 implementation order superseded by section 29.1)

| Epic | Deliverable | Dependencies / gate |
|---|---|---|
| E00 Discovery | Confirm name/brand, pilot scope, data notice, local route survey, user interviews, ownership and repo | Product owner sign-off |
| E01 Foundation | Monorepo, CI, staging, lint/types/test, i18n/design tokens, auth/RLS skeleton | Reproducible builds |
| E02 Tracking spike | Local state machine, background permissions, SQLite, field test report | GPS gate in section 7; fallback ADR if missed |
| E03 Yatra | Guest/auth merge, history, sankalp, share card, sync, privacy controls | GPS + data durability and RLS tests |
| E04 Pilot admin | Route catalogue, aggregate funnel, support/privacy workflow, flags | Staff permissions, runbook |
| E05 Parivar | City discovery, members, events, RSVP, safety/moderation | Real seeded communities and coverage |
| E06 Seva | Verified partners, directory, volunteering, updates, history | Actual verified partners and dispute workflow |
| E07 Payments (optional) | Approved checkout, webhook, reconciliation, refunds, receipts | Legal/provider/store approval, independent financial review |
| E08 Release | Device regression, privacy/store declarations, load/security review, staged rollout | All applicable gates; owner acceptance |
| E09 Improve | Pilot feedback, retention analysis, fixes, next-route expansion | Evidence-based backlog |

### 19.2 First sprint backlog (suggested order)

- Create repo and docs; record ADR for mobile/background tracking approach, map independence and offline storage.
- Define tracking state machine, deterministic geometry utilities and test fixtures; implement pure tests first.
- Build minimal real-device development app with start/pause/resume/finish/recovery and local database. No cloud requirement for this spike.
- Implement permission education, tracking indicator, quality label and local history; log privacy-safe diagnostics.
- Execute controlled offline, crash, battery and locked-screen tests on physical devices; record results and field plan.
- Set up Supabase local/staging and initial RLS policy tests in parallel; do not block local tracking proof on production services.
- Review architecture and field results before investing in full UI, social or payments.

### 19.3 Definition of done for each ticket

- Acceptance criteria linked to feature IDs and tests; implementation complete for all declared states, including failure/offline/permissions where applicable.
- No fake service responses in production, no TODO in critical path, no silent fallback, no hardcoded user data, no secret in repository.
- Code formatted, linted, typechecked, tests actually executed; report commands/results and non-executed cases explicitly.
- Migration, authorisation, security/privacy, analytics and i18n reviewed where relevant. Accessibility verified for user-facing changes.
- Independent code review; defects resolved or formally risk-accepted (P0 never waived for critical security/payment/data loss).
- Screenshots/video or test evidence for UI; API examples for backend; runbook updated; rollback/feature flag where necessary.
- Owner/demo acceptance for epic. Passing build is not equivalent to functional completion.

### 19.4 Go/no-go checklist

- [ ] Owner confirms scope, app name/brand, country, age policy, legal notices and partner permissions.
- [ ] GPS pilot acceptance report reviewed; unsupported platform behaviour accurately disclosed.
- [ ] Zero open P0 defects; P1 risks reviewed with explicit scope decision.
- [ ] Guest/offline/sync/recovery and RLS cross-account suite pass on candidate build.
- [ ] Hindi/English, accessibility and representative physical-device test pass.
- [ ] Privacy export/delete, consent withdrawal, retention jobs and backup restore tested.
- [ ] Real community coordinators, moderation coverage and verified seva partners exist for enabled modules.
- [ ] Payment module remains off unless separate legal/store/provider/finance gate passes.
- [ ] App Store/Google Play declarations and background location justification accurately match shipped features; privacy policy and account deletion URL functional.
- [ ] Monitoring, support contacts, on-call ownership, rollback/kill switch and runbook verified.
- [ ] Signed builds and staged release approved; pilot feedback reviewed before expansion.


---

## Source contract — 20. Codex / Claude / human development workflow

### 20.1 Roles and workflow

Proposed allocation: Codex as primary implementer, Claude Code as independent architect/reviewer; reverse or split based on real spike results. A human product owner/QA approves acceptance and production release. Neither agent is inherently guaranteed more accurate. Both follow the same source of truth. Do not allow an agent to mark its own changes production-ready without independent evidence.

1. Human defines task/feature IDs, scope and acceptance criteria. Agent reads repository instructions and relevant docs; identifies unknowns, risks and proposed plan.
2. Architect/reviewer challenges assumptions, data model, failure modes and API contracts; record ADR when needed. Do not create conflicting instructions in two agent files.
3. Implementer creates a focused branch/worktree, writes tests and code, updates docs/migrations. Use synthetic data only; no live credentials.
4. CI runs mandatory checks; agent reports actual command output and failures. If a physical device test is unavailable, mark `NOT RUN` and provide reproduction procedure.
5. Independent reviewer inspects diff, tests, permissions and edge cases. Findings must identify severity, file/function, reproduction and expected correction, not vague praise.
6. Implementer addresses findings; run regression. Human validates field behaviour, business/legal decisions and release gates.
7. Merge only after approved checks. Do not let parallel agents edit same files/migrations without coordinating ownership. Rebase carefully; preserve user changes; never destructive reset without explicit authorisation.

### 20.2 Copy-ready root `AGENTS.md` instructions

```markdown
# Mera Braj Engineering Instructions

## Source of truth
Read docs/PRODUCT_SPEC.md, relevant architecture/API/security/test docs and ADRs before modifying code. If instructions conflict, stop affected work and report the conflict to the product owner. Do not invent missing business facts or partner approvals. This repo builds a unified Yatra, Shravan, Passport, Parivar, Sankalp and Seva app; core spiritual features are free and privacy-first.

## Non-negotiable rules
- No fabricated functionality, production mock data, hardcoded personal data or fake success responses.
- Never commit secrets, use live payment credentials, or access production personal data in development.
- All private resources enforce server-side ownership/RLS; test owner and non-owner access.
- Yatra local persistence precedes cloud sync. Never manufacture missing GPS fixes or claim force-stop immunity.
- Permission denial, offline, crash/relaunch, retries, duplicates and deletion are normal cases, not optional extras.
- Keep precise location private; do not send it to analytics, logs or ads.
- Monetary features are disabled until legal, store, partner and provider approval. Server verifies payment status; no client-trusted capture.
- Hindi and English, accessibility, loading/error/empty/offline states are required for relevant features.
- Do not introduce dependency, paid vendor, architecture or schema changes without documented reasoning and required approval.
- No destructive DB migrations, production deployments, purchases or external communication without human approval.

## For every task
1. State feature IDs, acceptance criteria, scope, assumptions and risks.
2. Inspect current code and tests before changing anything; preserve existing work.
3. Add meaningful unit/integration/security tests and implement the smallest coherent solution.
4. Run lint, typecheck, targeted tests, and applicable regression/migration checks. Do not claim tests passed unless actually run.
5. Document commands/results, files changed, migrations, privacy/security implications and remaining gaps.
6. Submit focused diff for independent review; do not approve or deploy your own code.

## Completion format
- Implemented: feature IDs and observable behaviour
- Files/migrations changed
- Tests executed: commands, pass/fail counts, evidence
- Tests not executed: reason and exact manual steps
- Known limitations and open decisions
- Security/privacy and rollback considerations
- Reviewer handoff
```

### 20.3 Copy-ready `CLAUDE.md` instructions

```markdown
# Claude Code — Mera Braj

Follow AGENTS.md and docs/PRODUCT_SPEC.md as canonical shared requirements. Read applicable ADRs. When assigned review work, inspect the implementation independently before suggesting changes. Prioritise data integrity, offline recovery, GPS accuracy limitations, access control, community safety, payment correctness and maintainability. Report concrete findings with severity, evidence, reproduction, location and recommended fix. Do not rewrite unrelated code or change product scope. Never claim production readiness solely from static inspection. Mark unavailable tests NOT RUN. When implementing, follow the same acceptance and review process as any contributor.
```

### 20.4 Original developer/AI kickoff prompt (use V2 prompt in section 29.4 instead)

```text
You are the lead engineer for Mera Braj. Read docs/PRODUCT_SPEC.md completely and treat it as the proposed product and engineering baseline. We are building one Android/iOS product combining personal pilgrimage tracking, GPS-triggered storytelling, pilgrimage passport, city-wise activity communities, private sankalp tracking and verified seva, with an admin portal. Do not attempt to generate the entire app in one unreviewed change.

First deliver: a concise architecture proposal and ADRs, repo structure, implementation backlog mapped to requirement IDs, identified uncertainties, threat model outline, test strategy and an executable GPS technical spike plan. Recommend compatible pinned dependencies and explain alternatives. Use synthetic data only. Do not activate payments or production services. No feature should be described as complete without test evidence.

Then implement only E01/E02 on separate reviewed changes: minimum Expo development build with explicit location permissions, persistent SQLite recording state and point batches, start/pause/resume/finish, local history, recovery after interruption, quality labels and deterministic distance tests. Demonstrate offline operation and document actual platform limits. Provide exact setup/build/test commands, device test matrix and field acceptance report template. Preserve all user data and do not fake location samples outside test fixtures. If tests cannot run on hardware, mark NOT RUN. Stop before expanding scope until the owner reviews the spike evidence.
```

### 20.5 Independent review prompt

```text
Review the current Mera Braj implementation against the specification and PR acceptance criteria. Inspect actual code, migrations and tests. Focus on silent data loss, duplicated or fabricated GPS distance, background task termination, race conditions, account switching, RLS/storage bypass, unsafe public community exposure, consent/retention and payment integrity if enabled. Rank findings P0/P1/P2/P3; cite file/function and reproduction; distinguish confirmed bugs from hypotheses and tests not run. Do not approve solely because CI is green. Propose minimal fixes and additional tests. Return review findings before modifying code unless assigned implementation explicitly.
```


---

## Source contract — 21. Open decisions and external dependencies

| Decision | Proposed default | Owner / prerequisite |
|---|---|---|
| Brand and legal entity | Mera Braj working name | Owner verifies trademark/domain/store availability and legal entity |
| Initial geography | Govardhan | Local route survey, permissions and ground team |
| Language | Hindi + English | Native-speaker copy and accessibility review |
| Age | Adult accounts only | Legal/product review |
| Tracking stack | Expo development build first | Real-device spike; native fallback if necessary |
| Map provider | Undecided | Cost/licensing/offline/privacy ADR |
| SMS/auth vendor | Supabase-compatible provider | India SMS sender/template requirements, costs and deliverability review |
| Cloud route archive | Optional; proposed 90-day precise point default | Owner/privacy review; explicit archive choice |
| Community model | Activity-based, moderated, no open DMs | Real coordinators and moderation staffing |
| Verified seva partners | Founding NGO proposed; none assumed verified | On-ground legal/operations verification |
| Payments | Off by default; later approved pathway | Finance, legal, recipient and store/provider approval |
| Family location sharing | Deferred | Separate consent, revocation, abuse/threat model and acceptance tests |
| Budget/timeline | Unspecified | Developer estimate after spike and prioritised backlog |
| Pilot targets | Proposed, not measured | Owner approval after reference-device/field data |
| Analytics | Minimal first-party opt-in, aggregate only | Privacy review and lawful implementation |
| Production hosting/region | Select during ADR | Latency, residency, cost, backups and legal review |

Do not silently resolve these decisions by choosing a paid vendor, claiming a partner is verified, treating an approximate route length as ground truth, or enabling unapproved data collection. Where a technical choice is reversible, document a proposed default and proceed in local/staging; irreversible, legal, financial and public-release choices need owner approval.


---

## Source contract — 22. Official technical and policy references

References checked or identified during preparation on 26 November 2026. Re-check current versions and policies before implementation and store submission. The detailed targets and requirements above are proposed project design, not statements that these sources guarantee the behaviour.

- **R1:** Expo Location documentation — https://docs.expo.dev/versions/latest/sdk/location/ — foreground/background permissions, platform restrictions, location task configuration.
- **R2:** Expo TaskManager — https://docs.expo.dev/versions/latest/sdk/task-manager/ — background task support and development-build limitations.
- **R3:** Expo resilient activity tracker guide — https://expo.dev/blog/how-to-build-a-resilient-activity-tracker-with-expo — background tracking patterns and practical permission considerations.
- **R4:** Supabase Row Level Security — https://supabase.com/docs/guides/database/postgres/row-level-security — database policy enforcement and testing guidance.
- **R5:** Government of India Gazette, notification G.S.R. 843(E), 13 November 2025 — https://egazette.gov.in/WriteReadData/2025/267647.pdf — phased commencement of DPDP Act provisions; many core provisions scheduled 18 months after publication. Verify any subsequent amendments and applicable requirements with counsel.
- **R6:** Apple App Review Guidelines — https://developer.apple.com/app-store/review/guidelines/ — privacy, account deletion, user-generated content, payment/fundraising and location-related review requirements.
- **R7:** Apple Pay for Donations — https://developer.apple.com/apple-pay/nonprofits/ — nonprofit eligibility/approval and donation integration conditions.
- **R8:** Google Play Developer Policy Center — https://play.google.com/about/developer-content-policy/ — verify current payment, user data, background location, account deletion and user-generated content policies directly before submission.
- **R9:** Supabase PostGIS guide — https://supabase.com/docs/guides/database/extensions/postgis — optional spatial catalogue implementation; verify current setup.
- **R10:** W3C WCAG 2.2 — https://www.w3.org/TR/WCAG22/ — accessibility target and reference for applicable web/mobile design checks.

---


---

## Source contract — 23. Braj Shravan — GPS-triggered spiritual audio companion

### 23.1 Product contract

Shravan is an opt-in, hands-free, location-aware audio experience, not a playlist of generic religious material. A pilgrim starts an Explore/Shravan session explicitly (standalone or alongside Yatra), selects language and audio mode, downloads an optional offline pack, locks the phone and walks. When the device enters the vicinity of a surveyed story point, the app automatically plays the appropriate reviewed story, subject to the user's autoplay, audio route, quiet-zone and interruption settings. No tapping at every location; no microphone access; no continuous background surveillance outside an active session. A user can also browse and manually listen from home without location permission. No paid devotional access or ads interrupting stories.

Initial content: pilot around Govardhan, using actual surveyed locations and reviewed scripts. Example candidates for research only: Daan Ghati, Mansi Ganga, Jatipura, Kusum Sarovar, Radha Kund and Shyam Kund; do not seed unverified coordinates, claim a prescribed route, or invent narratives. Add Vrindavan, Barsana, Nandgaon and other regions by publishing data rather than shipping app updates. Support multiple paths, start points, travel directions, temple entry restrictions, wheelchair users, cycling/driving users and slow walkers; do not encourage phone interaction while driving.

### 23.2 Functional requirements

| ID | Requirement / observable behaviour |
|---|---|
| SHR-01 | Home has a prominent `सुनते हुए ब्रज जानें / Explore Braj with audio` action; route pack list displays language, coverage, actual size, last update and offline readiness. |
| SHR-02 | Start screen: language, short/detailed mode, autoplay on/off, output preference, background explanation, download option; no account needed for offline listening. |
| SHR-03 | Once started with autoplay enabled, detect nearby eligible story points using shared location engine; play automatically without requiring a tap. |
| SHR-04 | Nearby list shows approximate distance and uncertainty; user can manually select a story; do not treat proximity as having visited the site. |
| SHR-05 | Now-playing mini player and full player: place, title, verified editorial attribution, duration, elapsed position, play/pause, seek, speed, skip, replay, queue, transcript and stop session. |
| SHR-06 | Support Hindi and English where reviewed variants exist; Braj Bhasha and children's versions later or if content is approved; missing language is labelled, never silently replaced. |
| SHR-07 | Continue current audio on locked screen/background where supported; start subsequent GPS-triggered stories only if the runtime can legally and reliably do so; test actual devices before claims. |
| SHR-08 | Offline pack contains story manifest, local points, approved audio, transcript, rights/attribution and optional thumbnails; no network dependency for selection or playback. |
| SHR-09 | Multiple nearby points queue deterministically; never overlap narration or cut off a story merely because another point becomes eligible. |
| SHR-10 | Same story automatically plays at most once per session by default; repeat manually or reset for a new session. Persist play/skip history across process recovery. |
| SHR-11 | Respect calls, audio focus, headphone disconnect, quiet zones, manual pause, route changes and stop; no surprise speaker playback on headset loss by default. |
| SHR-12 | Content updated via admin, with multilingual drafts, reviewer approval, geofence validation, preview and version rollback. |
| SHR-13 | Show audio and text attribution, story type (tradition/history/mixed), report issue; moderation can disable a story/point from future online triggers. |
| SHR-14 | Current audio available independent of Yatra recording; stopping either module does not stop the other unless explicitly chosen; stopping Shravan clears its queue and releases its location demand. |
| SHR-15 | Private listening history and resume position; guests stay local; optional account sync of story IDs/positions only, never coordinates. |
| SHR-16 | Disable autoplay anywhere at any time; manual playback still works. If precise GPS unavailable, show manual browsing and clear status, not false proximity. |

### 23.3 Story content model and editorial SOP

One canonical place ID shared with Passport; a place can have many distinct story topics and each topic may have multiple language/style variants. Each published variant has a stable story ID and immutable revision ID, locale, narration mode, title, summary, transcript, audio URI, SHA-256, MIME type, duration, narrator/rights metadata, references, reviewer notes, publication date, review date and optional quiet-zone instruction. Separate public references from private editorial evidence. Distinguish devotional tradition from documented history; avoid absolute historical claims when evidence is uncertain. Do not generate scripts automatically from coordinates or use an LLM's unsupported assertions as a source. AI may help draft/translate if human experts review every published language, pronunciation and meaning; synthetic voices require valid rights and accurate disclosure where applicable. No imitation of identifiable narrators without permission. Do not record visitors or embed beneficiary-identifying images without permission. Story rights include recording, editing, redistribution, offline caching and commercial-use scope.

Editorial workflow: researcher surveys site with coordinates/geometry, permitted listening location, approach directions and photos; writer creates transcript and sources; local knowledgeable reviewer checks religious/cultural claims; language reviewer checks locale and pronunciation; audio producer records/normalises; QA verifies file hashes, duration, intelligibility, transcript alignment and safe trigger areas; publisher approves and signs off on pack. Changes create immutable new versions. Reviewer cannot self-approve material they authored without a documented exception and second approval. Emergency takedown is effective online immediately, offline when device next checks manifest; explain this limitation and use bounded offline validity for sensitive withdrawals. Do not interrupt normal already-downloaded content with a login screen.

### 23.4 Geospatial trigger specification

Use on-device spatial index (SQLite R-tree or equivalent, or indexed bounding box plus Haversine; PostGIS on server for catalogue editing). Preload only relevant pack points. Candidate point has entry/exit radius or reviewed polygon, optional direction/route hint, priority, minimum dwell, accuracy ceiling, quiet-zone flag, trigger type (`proximity`, `dwell`, `manual_only`), editorial status, region and validity window. Example starting defaults (tunable per surveyed point, NOT accepted geography): entry 100 m, exit 150 m, accuracy <= 35 m, age <= 20 s, two qualifying fixes spanning >= 8 seconds, queue expiry 5 minutes or leaving a configured proximity envelope. Do not blindly require dwell for every location: a walk-by story can use two spaced fixes; crowded or ambiguous locations require stricter evidence. For tight clusters prefer a cluster introduction followed by choices or reviewed route ordering; no false claim that a user entered a temple.

Use the same accepted fix stream as appropriate, but audio proximity has a separate accuracy policy from distance accumulation. Compute distance to POI geometry independently from Yatra route matching. Consider uncertainty near boundaries; conservative trigger when confidently within or corroborated by multiple fixes; reject stale, invalid, mock/test-only or out-of-order data as appropriate. First reliable fix after activation can trigger a location the user is already near. Exit radius > entry radius prevents oscillation. Dedup by `(session_id, story_id)`; queue all appropriate candidates only up to bounded length (proposed max 3), rank by configured priority, proximity, confidence, time then stable ID. Revalidate queued candidates before playback; allow a short reviewed corridor for stories whose subject has just been passed. Manual actions override automatic ones. If GPS jumps across a large region, no bulk triggering of every point on interpolated line. Never invent a fix from route geometry. Treat overlapping GPS uncertainty honestly.

```text
onLocationFix(fix):
  if !shravanSession.active || !autoplayEnabled: return
  if !qualityPolicy.accepts(fix): markLocationUncertain(); return
  if quietZone.contains(fix): applyQuietZonePolicy(); return
  candidates = index.near(fix, maxSearchDistance)
  updatePresenceWithHysteresis(candidates, fix)
  eligible = candidates.filter(published && localeAvailable && evidenceSatisfied)
  eligible = eligible.filter(notPlayedOrSkippedThisSession && notAlreadyQueued)
  queue.insertBounded(rankDeterministically(eligible))
  persistQueueAndPresenceAtomically()
  if player.isIdle && !userPaused && audioPolicy.allowsPlayback:
      playNextStillRelevantAvailableItem()
```

The pseudocode is a behavioural contract, not a claim that JS callbacks are guaranteed when OS suspends the app. Prototype on real devices; if JS cannot safely start a new item while locked, evaluate native location-to-audio orchestration (Android foreground service and media session; iOS permitted location/audio lifecycle), not a hidden silent-audio keepalive or fake background task. Platform restrictions are real; if the launch gate fails, expose foreground-only auto mode explicitly or defer automatic background mode with owner approval. Never mislabel manual mode as the requested hands-free feature.

### 23.5 Audio state and lifecycle

`OFF -> READY -> LISTENING_FOR_LOCATION -> BUFFERING -> PLAYING -> LISTENING_FOR_LOCATION`, with `USER_PAUSED`, `INTERRUPTED`, `OFFLINE_ASSET_MISSING`, `LOCATION_UNAVAILABLE`, `ERROR`, `STOPPED` branches. Location engine state and audio player state independent. Single playback owner, single queue mutation serializer, explicit audio-focus handling; no duplicate player instances after remount. Mark automatically triggered as started only after player confirms start; mark heard at e.g. 80% playback or actual end (proposed metric), skipped separately. Persist checkpoints throttled (e.g. every 10 seconds, on pause/end/interrupt). Resume after interruption only if OS allows, user didn't pause/stop, output still allowed and content relevant; ask after headphones disconnect. Phone calls/music interaction follow native audio focus; no forced volume change, audio mixing or microphone. Sleep/lock screen controls and metadata; Android sustained playback requires appropriate media controls/service; iOS background audio session configuration. Use pinned `expo-audio` version compatible with chosen Expo SDK or a vetted native player; validate using development builds, not Expo Go alone. Background geofence count/OS throttling must not be assumed unlimited; active-session position processing is preferred, with native bounded regions only as an approved optimization.

### 23.6 Offline pack delivery

Pack key `(region, locale, mode, version)`, signed/versioned manifest with minimum app version, license metadata, POIs, story variants, asset hash/length, validity and delta references. Download to temp directory, verify HTTPS, expected length/hash and manifest authenticity, atomically activate only complete validated packs; retain old valid pack until success. Resume partial downloads where supported, cancel, show progress and available storage; allow Wi-Fi-only and manual delete. Store assets in durable app-private storage not purge-prone cache; Android/iOS backup policy excludes bulk files where appropriate. Do not assume all assets fit; show real sizes. Proposed target 20–80 MB per language route pack, to be validated using real audio. Use compressed mono voice format supported on target devices, measure intelligibility, avoid excessive loudness. If audio absent offline, show available transcript/manual choices, mark not played, no repeated alerts. No network calls in critical trigger path for installed packs. Anonymous download signed URLs or public licensed assets must not reveal user identity or precise location. Manifest cache/expiry and tamper handling require tests.

### 23.7 CMS and screens

Mobile: Explore, pack list/detail/download manager, nearby points, player/queue, transcript, story detail, story history, language/mode, permission and privacy settings. Admin: map editor, coordinate review, trigger simulator (draw walk and inspect predicted events), cluster/quiet-zone editor, story source/transcript editor, locale status matrix, audio uploader/preview/hash, rights register, review queue, publication/rollback, report handling, pack build status and asset health. All sample tracks labelled synthetic. Never put real visitor tracks in CMS previews. Publisher may test a draft pack in staging without exposing it to production users.

### 23.8 Acceptance criteria

| Test | Given / when / then |
|---|---|
| SHR-T01 | User enables autoplay and walks through surveyed entry area with good fixes: one correct approved story starts automatically within agreed latency. |
| SHR-T02 | Walk within overlapping noisy geofences: stable order, no overlapping audio or repeat loop. |
| SHR-T03 | Start near a point: eligible story triggers once after evidence; stale cached GPS does not trigger. |
| SHR-T04 | Lock screen for 45+ minutes, walk past several points: record actual trigger/play behaviour on each target OS; gate must pass for any marketed background support. |
| SHR-T05 | Download pack then airplane mode with GPS available: all included stories, titles, transcripts and points work offline; no server dependency. |
| SHR-T06 | Interrupt download/kill app: previous pack remains usable, partial asset cannot become published/ready. |
| SHR-T07 | User declines location: manual browsing/player works, no hidden location access. |
| SHR-T08 | User pauses or disables autoplay, then crosses points: no auto audio until explicitly reenabled. |
| SHR-T09 | Incoming call/headset disconnected: no unexpected speaker playback; resume rules respected. |
| SHR-T10 | Stop Yatra while Shravan active; Shravan continues; stop Shravan while Yatra active; recording continues. |
| SHR-T11 | Force-stop/reboot/permission revocation: actual interruption surfaced, no fabricated play log, no claim of auto-restart. |
| SHR-T12 | Locale missing or asset corrupt: no wrong-language or fabricated playback; actionable fallback. |
| SHR-T13 | Publisher withdraws content: online devices stop selecting it after refresh; offline limitations explicitly documented. |
| SHR-T14 | User crosses quiet zone: configured silence/notice policy respected; no intrusive audio. |
| SHR-T15 | Guest listens, signs in, signs out/switches account: private history preserved only under approved ownership; no cross-user leak. |
| SHR-T16 | Malicious manifest or altered asset: rejected; no executable content/path traversal. |

Proposed field gates: at least 95% of eligible test encounters trigger correct audio within 15 seconds of confirmed presence under supported conditions, zero duplicate auto-starts per story/session, zero simultaneous narration, zero auto-start after explicit stop, and documented false-trigger rate <= 2% of negative test encounters. These are engineering targets, not current measured performance. Test at least 30 positive and 30 negative encounters per representative device class, in both directions and multiple start points, including real congestion and screen lock; report denominators and confidence limits, repeat at larger scale before broad launch.


---

## Source contract — 24. Braj Yatra Passport — lifetime pilgrimage record

### 24.1 Product and UX

A personal digital passport showing visited sacred destinations, not a competition or official religious credential. Users can browse collections before travel, add a place during travel or manually after travel, revisit a place, attach private memories and listen to its Shravan story. The catalogue must accommodate variant traditions, routes and collections without suggesting one count is religiously mandatory. Include region and category filters, visited/unvisited status, personal favourites, accessible descriptions, and a visually appealing stamp for each approved place. Passport shows unique places separately from visits; no public leaderboard, compulsory rituals, travel pressure or paid verification. A stamp is an app record of presence or self-report, not darshan proof. Default private. Share only chosen stamps or a redacted summary with user preview; no exact route, coordinate, precise timestamp, home city or identity by default.

Collections are configurable: Govardhan circuit, Vrindavan, 84 Kos, sacred kunds, vanas, Krishna leela sites, temples, and other reviewed groupings. Catalogue must not impose a single official list where traditions differ. Every place belongs to zero or more collections; one visit counts once toward each applicable collection. Display collection revision and membership changes; archived place still appears in a historical visit. No assumption that a collection has exactly 50 places, or that all 84 Kos itineraries are identical.

| ID | Requirement |
|---|---|
| PAS-01 | Browse published collections and places offline from installed catalogue; show progress with explicit denominator and current collection revision. |
| PAS-02 | Place detail: multilingual name, region, reviewed significance, available stories, stamp art, photos, access notes, references and check-in options. |
| PAS-03 | Shared engine detects possible arrival after quality/dwell criteria; prompt to save stamp or queue a local suggestion; no auto-publication. |
| PAS-04 | Optional user setting automatically saves private eligible presence records within an active visit; default off; reversible. |
| PAS-05 | Manual check-in / historical entry with date precision, optional notes and self-reported label; no fabricated GPS or QR verification. |
| PAS-06 | Authorised partner QR scan where supported, with signed/versioned place or rotating token, expiry and clear distinction from on-site confirmation. |
| PAS-07 | One canonical passport place card with multiple visit records; edit/delete individual visits and notes; recalculate progress deterministically. |
| PAS-08 | Private photo attachment, remove EXIF/location by default, store privately; allow notes and accessibility needs without requiring images. |
| PAS-09 | Place detail links to Shravan in correct locale, Yatra summary and relevant community event (if published). Hearing a story alone never records a visit. |
| PAS-10 | Export passport and selected shareable stamp cards; guest records local, sync/merge only after explicit sign-in choice. |
| PAS-11 | Offline GPS/manual visits persist locally with source and pending sync; QR requiring server verification remains pending until validated. |
| PAS-12 | Admin can merge duplicate place IDs with alias map, archive entries and revise stamps/collections without losing existing history. |

### 24.2 Check-in evidence and deduplication

Evidence enum `MANUAL`, `GPS_PROXIMITY`, `PARTNER_QR`, `QR_PENDING`, `LEGACY_IMPORT`; user-facing descriptions reflect what was actually established. GPS: separate stricter place presence policy than Shravan; proposed starting defaults accuracy <= 25 m, 2–3 fixes spanning >= 30 seconds inside surveyed footprint or radius, not simply passing nearby. For tiny or overlapping sites require manual confirmation or authorised QR; location alone cannot prove entering temple. Static signed QR identifies approved place only and can be copied; do not describe it as verified physical presence. Rotating partner token can provide stronger evidence but still not proof of worship. Verify signature with pinned public key/server, audience, place ID, expiry, nonce, replay policy, partner status; no personal info in QR, no arbitrary URL launch. Static QR may work offline with known public key and valid catalogue; revocation freshness limits clearly shown. No blockchain requirement.

Use UUID visit IDs generated locally, unique `(owner, client_visit_id)` on server. For automatic suggestions suppress duplicate within same place/session or configurable dwell-window (proposed 6 hours); manual repeat visits allowed with explicit confirmation. Never silently merge genuinely separate visits, delete evidence or change manual record to GPS. Do not require users to physically visit a site to create a manual memory. For place merges resolve old IDs through stable aliases and maintain original evidence. Derived counts use distinct canonical place IDs, not total stamp issuance or retries. If user deletes last visit, place becomes unvisited in personal progress. QR statuses: `PENDING`, `ACCEPTED`, `REJECTED`, `EXPIRED`; failure can be saved as manual only with consent.

### 24.3 Passport local storage, cloud, screens

`passport_visits_local` holds UUID, guest/account namespace, canonical place ID, catalogue version, local date/time precision, source, confidence summary (not raw fixes), sync state, deletion tombstone. Photos and notes private. Minimal evidence for GPS is place ID and method; exact latitude/longitude not needed in cloud by default. Keep raw proximity events only as needed during session, then purge. Server accepts legitimate manual records and validates catalogue ID, owner, allowed source; a client GPS assertion is not trusted as anti-fraud proof; no rewards tied to physical verification. Preserve offline timestamps and timezone; prevent future dates beyond small clock-skew tolerance unless planning feature separately approved. Use Asia/Kolkata for displayed Braj visit dates with local date explicitly retained. Backdated dates may be day/month/year approximate, displayed honestly.

Screens: passport cover, collections, collection detail, place grid/list, place detail, check-in confirmation, QR scanner (camera permission only on tap), manual history entry, visit timeline, photo/notes editor, share preview, privacy/export/delete, offline/stale catalogue status. Admin map and collection editor shared with Shravan, stamp asset upload/rights, merge review, QR issuance/revocation/audit and report queue.

### 24.4 Acceptance criteria

| Test | Expected |
|---|---|
| PAS-T01 | Valid dwell near approved point prompts once; moving past briefly does not record verified presence. |
| PAS-T02 | Listening from home does not mark visited; location denied allows manual entry. |
| PAS-T03 | First and repeat visits show 1 unique place and 2 visits; retry does not create extra records. |
| PAS-T04 | Offline create/edit/delete then sync/retry, including guest merge: no duplicates or resurrected deletions. |
| PAS-T05 | QR forged, expired, revoked, copied or wrong place: rejected/labelled accurately; no privilege escalation. |
| PAS-T06 | Collection revision/alias merge preserves histories and recomputes counts; archived visit remains viewable. |
| PAS-T07 | Photo/share preview contains only explicitly selected fields, EXIF stripped; unrelated users cannot fetch media. |
| PAS-T08 | Stop all location consumers: no arrival alerts; no background geofences left. |
| PAS-T09 | Manual backdated entry clearly labelled; inaccurate GPS never upgraded to stronger evidence. |
| PAS-T10 | Passport export/deletion handles visits, assets, tombstones and derived summaries correctly. |


---

## Source contract — 25. Mera Sankalp — spiritual habit and commitment tracker

### 25.1 Product intent and features

A private, daily-use space that helps the user maintain self-chosen spiritual practices at home and connect Yatra/Seva to longer commitments. No streak pressure, competitive ranks, guilt, automatic religious judgement, or claim that completion guarantees divine outcomes. Users can create or use optional templates: daily naam jap, 108/1008 repetitions, time spent reading, meditation, weekly satsang, 21 parikramas, monthly volunteering, annual seva participation, custom count/duration/checklist. Donation amount is not a public badge or ranking. Core free. Support low literacy, large tap targets, Hindi-first copy, accessible haptics optional. No microphone or speech recognition required for naam jap. User can change or skip a practice, pause for illness/travel, archive and start again without losing historic data.

| ID | Requirement |
|---|---|
| SAN-01 | Create/edit/archive a personal sankalp with title, type, target, unit, schedule, start/end optional, timezone and optional reminders. |
| SAN-02 | Types: binary completion, repetition count, duration, eligible Yatra count, eligible Seva attendance count, optional explicitly enabled private contribution count, custom numeric. |
| SAN-03 | Today dashboard shows due commitments, progress and quick add/complete/undo, next date, paused state. |
| SAN-04 | Digital jap mala supports single-tap increments, +/- correction, optional vibration every count or mala (e.g. 108), optional sound off by default, durable session counts. |
| SAN-05 | Manual log with date and count/duration; correction/delete recomputes progress, never changes unrelated source records. |
| SAN-06 | Yatra and eligible completed Seva can auto-credit only when user links that source type and scope; qualifying event linked uniquely and reversal supported. |
| SAN-07 | Daily, weekly, monthly, custom weekdays and one-time cumulative goals; local calendar and timezone semantics documented. |
| SAN-08 | Reminders opt-in per goal, configurable time and quiet hours; no shame or pressure; user can disable or snooze. |
| SAN-09 | History by calendar, period and lifetime totals; distinguish recorded, imported, corrected and automated entries. |
| SAN-10 | Offline jap/logs, durable local state, optional account backup and idempotent sync; multiple devices converge correctly. |
| SAN-11 | Pause/resume and archive; missed schedules do not automatically reset lifetime progress; edit schedule effective date explicit. |
| SAN-12 | Private by default; no friend/city visibility or cross-promotion based on private spiritual habits; optional user-initiated share redacts exact details. |

### 25.2 Data and calendar semantics

Goal definition immutable version per change: `goal_id`, owner, title, type, unit, target integer/decimal as appropriate, cadence, weekdays/anchor, timezone IANA, effective date, optional end date, state, auto-source filter. Use positive targets, bounded values (e.g. counts <= 1 billion, durations <= realistic per log), no floating-point money arithmetic. Log event is source of truth, UUID/idempotency key, type, signed delta or replacement/correction link, occurred_at UTC, local_date, timezone snapshot, provenance, optional source ID and revision, deleted_at. Progress = sum of valid log contributions in requested period, clamped only for display (do not silently discard extra jap). Goal status and totals derived from log; avoid counter-only updates. Binary daily goals count once per day, even repeated taps; multiple count logs per day allowed. Source links unique `(goal_id, source_type, source_id)`; source deletion/cancellation creates reversal, not duplicate negative records. Avoid awarding credit based on unverified payment; if user explicitly chooses a donation-related personal goal, captured and not refunded donations only, distinct from volunteering, subject to policy review.

Calendar policy: timezone default device or Asia/Kolkata for India pilot, chosen on creation and stable until user changes for future periods; weekly starts Monday by default, monthly calendar boundaries, custom weekdays. Local date recorded once for a log; timezone change not retroactively rewriting prior entries. Monthly recurrence on day 29–31 needs explicit last-day fallback or skip choice. Use DST-aware time library; UTC timestamp for sync, timezone-aware local period key for completion. Handle clock changes with warnings, not deletion. Past entries may be corrected by owner; no artificial streak metrics that punish misses. Long-term goals count from chosen start, not automatically from account creation.

### 25.3 Jap counter reliability

Local SQLite transaction on every tap or durable append of tap events with monotonic per-session sequence; visual update must reconcile on write failure, never silently lose count. Batch sync to server after locally committed events, dedup by event ID; offline multiple device counts append independently; same offline event sent twice counted once. Store session ID, goal ID, increment, local date, optional correction reference. Undo is an explicit durable correction with bounds; reset current display only with confirmation, preserve or discard committed session explicitly. Avoid double credit if multiple active widgets listen to same hardware events. Timer uses monotonic elapsed clock while active; persist checkpoints, don't assume sleep/background time was practice time; ask on resume if interrupted. No promise of arbitrary screen-off taps or volume-key capture. Offer screen-awake low-brightness mode or accessible controls; native screen-off/hardware interactions only if approved and proven on each OS without intercepting system functions. Never force screen brightness, vibration or audio without setting. Use battery-friendly UI.

### 25.4 Screens and integrations

Home shows Today Sankalp card with quick action even away from Braj; Profile and Yatra deep links to all commitments. Dedicated Sankalp dashboard, create/edit template, jap counter, timer, history calendar, goal details, pause/archive, reminder settings, sync/error state. Yatra finish offers optional link to a qualifying goal, not forced; Seva completion/verified attendance can credit a linked goal; Passport visit count may be optional future goal type only after approval. No need for NGO/coordinator access to private goal data. Admin manages approved optional templates and translations only; no individual spiritual habit dashboard or marketing segments. Analytics may count opt-in generic feature use without titles, counts, goals or religious classification.

### 25.5 Acceptance criteria

| Test | Expected |
|---|---|
| SAN-T01 | Create daily 108 jap goal, log 108 offline, reopen: exact count, completed today, tomorrow independent. |
| SAN-T02 | Rapid taps, undo, crash, duplicate sync: committed counts match deterministic event ledger. |
| SAN-T03 | Two devices log offline same day: union by event IDs, no lost count or duplicate. |
| SAN-T04 | Link 21 Yatras; save qualifying journey twice/retry, edit/delete it: credit exactly once then correct reversal. |
| SAN-T05 | Volunteer registration alone doesn't count completion; partner attendance dispute reverses eligible source credit per approved rule. |
| SAN-T06 | Change timezone/month schedule/clock across midnight: historic dates stable and next reminder correct. |
| SAN-T07 | Archive/pause goal stops reminders; resume keeps history; delete removes private data and derived cache. |
| SAN-T08 | Decline notifications/haptics: full manual use remains possible. |
| SAN-T09 | Other user/admin/NGO cannot read habit logs; no goal contents in analytics, notifications on lock screen redacted by default. |
| SAN-T10 | Screen reader, large font, rapid touch, low vision; counter accessible and no forced vibration/sound. |


---

## Source contract — 26. Shared location platform and integrated journey experience

### 26.1 Architectural boundary

There must be one mobile LocationCoordinator per process/installation, not three independently registered background GPS tasks. Consumers: `YatraRecorder` (persisted points), `ShravanTriggerEngine` (transient proximity), `PassportPresenceEngine` (transient arrival evidence). Consumers acquire/release explicit session leases with declared purpose, foreground/background demand, accuracy and sampling preferences. Coordinator computes an appropriate policy from active permitted consumers; no consumer can silently upgrade permission or retain location after stop. User sees separate module controls and a global `Stop location-based features` action. Start Shravan and Passport exploration without starting Yatra recording; location used transiently only. When Yatra starts, already-active engine may share eligible fixes after independent consent. Passport manual use needs no location. Do not infer home location from sessions or create permanent device geofences. Each consumer receives only required data; precise fix stream stays on device unless Yatra user explicitly enables approved cloud route backup.

```mermaid
flowchart TD
  UI[Explicit feature sessions and permissions] --> LC[LocationCoordinator]
  OS[Native OS location and task callbacks] --> LC
  LC --> Q[Quality normalization and ordered event stream]
  Q --> Y[Yatra recorder and SQLite segments]
  Q --> S[Shravan spatial trigger and audio queue]
  Q --> P[Passport presence and suggestion engine]
  S --> A[Offline assets and native media player]
  P --> C[User confirm or opted-in private check-in]
  Y --> DB[Local durable activity store]
  C --> DB
  DB --> SY[Authenticated optional sync]
  Y --> G[Private sankalp source linkage]
```

### 26.2 API and lifecycle contract

```typescript
// Illustrative interfaces, not production code; implement and test in selected SDK.
type Purpose = 'yatra' | 'shravan' | 'passport';
type LocationLease = { id: string; purpose: Purpose; sessionId: string; background: boolean; consentVersion: string };
type Fix = { id: string; latitude: number; longitude: number; timestampMs: number; receivedAtMs: number; horizontalAccuracyM: number | null; speedMps: number | null; headingDeg: number | null; source: string };
interface LocationCoordinator {
  acquire(request: LocationLease): Promise<{ granted: boolean; reason?: string }>;
  release(leaseId: string): Promise<void>;
  subscribe(purpose: Purpose, consumer: (fix: Fix) => void): () => void;
  status(): Promise<{ activePurposes: Purpose[]; permission: string; quality: string; lastFixAgeMs?: number }>;
  stopAll(reason: 'user' | 'revoked' | 'logout' | 'account-switch' | 'fatal'): Promise<void>;
}
```

Register native task at module scope, serialize lease mutation, persist active session metadata in local storage, prevent duplicates when UI remounts or app process recovers. Background handler checks persisted owner/session/consent and stop marker before each dispatch; reject callbacks from older generation after stop. Use monotonic sequence and device timestamp for ordering; location sampling may batch; use original fix timestamp for route metrics. Transactionally persist Yatra before downstream nonessential events; errors in audio or passport must not lose recorded points. Consumer exceptions isolated; backpressure drops only transient duplicate proximity events with explicit diagnostics, not committed route samples. Foreground service notification accurately reflects active purposes; stop when none remain. Never retain GPS for analytics or ads. Permission revocation/power restriction updates state and suspends affected consumers. Restart only via supported user actions or proven OS behaviour. Do not use background push/silent audio to bypass OS limits.

### 26.3 Integrated experience (reference journey)

1. Pilgrim scans approved physical QR; store/deep link campaign attribution only, no tracking before consent. First open language selection then `Start Parikrama`, `Listen to Braj`, `My Sankalp`, `Find my city community` shortcuts. Guest start in seconds; hometown optional and asked after value delivered.
2. Pilgrim starts Yatra, optionally enables Shravan and downloads Govardhan pack (or already installed). Permission explanation describes location and audio separately. No mandatory donations, notifications or sign-in.
3. Walking: one fix stream feeds recording, nearby narration, and opted-in passport suggestions. Mini audio player and recording elapsed state visible across tabs. Phone lock: supported background paths continue; interruptions clearly recorded.
4. When passing a reviewed point, correct story plays, and a separate eligible stamp suggestion is saved silently for later review (no modal while walking). Listening is not a check-in. No forced public sharing.
5. Finish: record actual measured distance and quality, passport suggestions review, story summary, optional goal credit, share preview. No claim of official spiritual completion.
6. User optionally signs in to back up history and joins hometown community. At home, Today Sankalp card supports daily private practice; community events show next yatra; Seva displays verified NGOs with real campaigns and volunteering.
7. User donates only through enabled approved flow to a chosen NGO or volunteers; receipts and impact updates appear independently; personal goal linkage optional. No coercion or preferential status. On next Braj visit, same passport and journey history continue.

### 26.4 Real-device release gates

Run combined 4–6 hour representative walks with screen locked, offline, intermittent network and calls. Record actual OS/version, model, OEM battery policy, permission configuration, pack version, battery start/end, screen-on time, GPS accuracy/gaps, story trigger outcomes, duplicate counts, passport suggestions and crash recovery. Compare against independently surveyed/reference distance, no claim that map length is ground truth. Benchmark Yatra only vs Yatra+Shravan+Passport; proposed combined battery target <= 8 percentage points/hour on reference devices under defined test conditions, adjust after evidence, not guarantee. Use same route and conditions across devices, repeat runs and report variability. Add automated fixture replay for ordering/noise, plus hardware field validation. All launch claims conditional on passing these gates; native fallback ADR required if background auto audio is not dependable. No silent degradation marketed as fully working.


---

## Source contract — 27. Multi-NGO Seva marketplace — founding NGO and external partners

### 27.1 Operating model and governance

The owner reports operating an existing NGO. Treat this organisation as a proposed founding partner, not as automatically approved, an exclusive recipient, or the legal operator of every donation. Identify the actual legal entity operating the app, the existing NGO, and their relationship before onboarding. The same verification rubric, publication gates, evidence standard and complaints process apply to all NGOs. Disclose related-party relationships on relevant profiles; separate platform admins, organisation staff and financial reviewers. No privileged ability to divert money, change beneficiary accounts or bypass reviews. Donations to external NGOs must be attributed to the donor-selected legal beneficiary; never transfer to the founding NGO by default. Users may donate, volunteer, offer goods or simply browse. No obligation to donate to unlock Yatra, Shravan, Passport or Sankalp. Do not use donation amounts as public devotion scores.

### 27.2 NGO onboarding and re-verification

| ID | Requirement |
|---|---|
| NGO-01 | Public application portal accepts legal name, registration type/number, state, authorised representative, contact, mission, operating region, public description and consent to verification. Save draft securely; do not show applicant publicly. |
| NGO-02 | Restricted evidence submission: registration certificate, authority to act, applicable PAN/tax documents, verified bank/provider beneficiary proof, eligibility evidence for any tax benefit/foreign contributions, and any required supporting documents. Counsel defines required documents by entity type. Do not require Aadhaar or full beneficiary identity without lawful necessity. |
| NGO-03 | Verification reviewer checks authenticity via relevant official records and independently confirms control of contact and settlement identity; record method, dates, expiry, exceptions, reviewer and evidence. Never treat OCR, AI or document upload alone as verification. |
| NGO-04 | Separate checks for legal registration, platform due diligence, donation eligibility, tax-benefit eligibility and campaign approval. Public badges explain exact scope and last checked date, not a government endorsement or guarantee of impact. |
| NGO-05 | Require dual approval for activating donations and changing beneficiary details; re-verify changes; suspend new payments while pending. Notify organisation owners and finance; maintain audit trail. |
| NGO-06 | Organisation roles: owner, editor, volunteer coordinator, finance viewer. Invitations are scoped, expiring, revocable; no shared admin accounts. Each organisation sees only its own records and the minimum donor/volunteer information necessary. |
| NGO-07 | Publish profile and volunteer opportunities only after approval. Payment enablement is a separate per-NGO and per-campaign gate. Suspended organisations cannot publish or receive new funds via app; prior receipts, support and reconciliation remain available. |
| NGO-08 | Scheduled re-verification and expiry monitoring, owner notifications, action queue and escalation; approval is not perpetual. Allow resubmission and documented appeal. |
| NGO-09 | Private evidence encrypted at rest in restricted storage, short-lived access URLs, audited access, malware scanning, file size/type checks, and approved retention schedule; no sensitive document exposed in public profile. |
| NGO-10 | Fraud and complaint channel available on each profile and campaign; moderation can temporarily suspend visibility/funding and preserve evidence; finance investigates open orders and donor support independently. |

Organisation states: `DRAFT -> SUBMITTED -> IN_REVIEW -> NEEDS_INFORMATION -> APPROVED | REJECTED`; approved can become `SUSPENDED`, `EXPIRED`, or `CLOSED`. Need-information resumes review after resubmission. Separate `verification_scope`, `fundraising_status`, `provider_status`, `tax_status`. Avoid a single boolean that enables all privileges. Require a versioned verification decision and approved public profile snapshot. Rejection reason private; public notice only as needed. Founding NGO must go through these controls.

### 27.3 Campaigns, volunteering and goods

Campaign fields: organisation, immutable beneficiary ID, category (gau seva, food, education, health, environment, community welfare, other approved category), title/locales, story, location at appropriate granularity, planned outcome, budget/target in integer paise where relevant, currency, opening/closing dates, funding policy (keep-what-is-raised vs approved alternative), restricted/unrestricted purpose, planned disbursement/usage, fee disclosure, refund policy, applicable tax status, photos with permissions, reviewer and version. Require project-specific evidence and realistic targets; never seed fake projects or donor totals. A campaign can be information-only, volunteer, goods or approved fundraising; these methods can coexist. Volunteer workflow uses original section 9 attendance/dispute lifecycle; goods workflow records pledge, agreed drop-off, partner receipt, acceptance/rejection and completion, with no claim of a cash donation. No home-address disclosure to strangers. For vulnerable beneficiaries, minimise identifiers and prohibit exploitative photos without proper consent.

Campaign states: `DRAFT -> REVIEW -> PUBLISHED -> PAUSED | CLOSED | COMPLETED | SUSPENDED`; editing material claims, financial recipient, funding goal or use of funds creates a revision requiring review. Published campaigns show confirmed net collected amount (captured less confirmed refunds, under defined currency and settlement semantics), freshness timestamp and distinct donor count only if privacy-approved; never inflate totals from created orders or client callbacks. Show fulfilled outcome separately from money received. NGO submits dated progress report and cost/outcome evidence; platform reviewer labels partner-reported versus independently checked and records limitations. Publish corrections; no retroactive rewriting of receipts or financial ledger. Support campaigns without numeric goals. At completion, show actual results and remaining funds disposition according to disclosed policy and legal approval.

### 27.4 Donor user journey and financial controls

1. Browse verified organisations and approved projects. Show legal beneficiary, purpose, verification scope, tax benefit eligibility if confirmed, fee/settlement/refund terms and clear distinction between volunteering, goods and donation. Anonymous public identity optional; anonymity does not override legally required recipient/payment records.
2. User selects campaign and amount (custom or preset within approved bounds). Collect only information required for transaction and optional lawful tax receipt. No prechecked recurring donation, unsolicited upsell or automatic marketing consent. Show final recipient and fee allocation before confirmation.
3. Server validates campaign/beneficiary/eligibility, domestic contribution checks, currency, limits, approval, current version and idempotency. Use a licensed/approved provider with appropriate merchant or beneficiary setup; prefer direct settlement to selected NGO. No app wallet, commingling, manual transfer reconciliation by screenshot or collection on behalf of unapproved NGOs. Foreign contribution eligibility is not established by INR, IP, or user's selected country; block unapproved pathways until legal/finance approved. Do not assume provider supports every recipient model.
4. Open only the store-policy compliant checkout or permitted external flow selected in an ADR for each platform. If approval is absent, donation button is unavailable, not a workaround to bypass review. Do not miscategorise donation as digital purchase, membership or physical service. No paid perks tied to contributions.
5. Treat client return as provisional. Verify signed webhook over original body, match recipient/merchant, provider reference, currency, amount and order; durable inbox, unique external event, transaction/ledger updates atomic, retry idempotently. Handle callback before return, late capture, duplicate and out-of-order events, wrong beneficiary, partial refunds and chargebacks. Reconcile provider settlement records and ledger independently. Never credit the wrong NGO.
6. Show pending, confirmed, failed, refunded or disputed accurately. Issue one acknowledgement/receipt per confirmed eligible transaction from the correct legal issuer; a payment acknowledgement is not automatically an 80G certificate. Tax documents follow applicable requirements and approved issuer workflow; collect tax information only when needed. Refunds follow disclosed rules and applicable law; append correction records rather than editing financial history. Send secure receipt link, not tax IDs in email/push.
7. My Seva shows contributions, goods, volunteer history and project updates privately. Users opt in separately to a sankalp link; payment is not proof of completed physical service. They may withdraw marketing consent or leave NGO updates without losing statutory receipt access. Account deletion follows legal retention schedule for financial records; isolate retained records from ordinary product access.

### 27.5 Finance operations and release gate

Maintain per-beneficiary, per-currency immutable ledger entries for captured donations, fees, reversals, settlements and reconciliation adjustments; document accounting method with finance (not an app-managed balance). Reconciliation imports carry provider settlement batch, transaction references, net/gross and fees; missing/duplicate/mismatched items create work queue and block automated settlement claims. Segregate finance initiator and approver for sensitive operations. No administrator can set `CAPTURED` manually; verified provider evidence plus approved audited adjustments only. Cash movement, refunds and provider configuration are not permitted in staging. Feature flags: `ngo_directory`, `ngo_applications`, `volunteering`, `donations_global`, `donations_by_ngo`, `donations_by_platform`, `tax_receipts`, `foreign_contributions` (default false). Emergency pause disables new attempts while keeping webhook, reconciliation, refund and receipt support active. Store/provider/legal approvals, founder/entity disclosure, correct beneficiary setup, fraud and grievance procedures, sandbox evidence and controlled finance sign-off are release blockers. Consult official Indian Income Tax and FCRA sources and qualified counsel; no claim that the app or founding NGO currently has any particular registration, approval or tax status.

### 27.6 NGO acceptance test matrix

| ID | Scenario / pass condition |
|---|---|
| NGO-T01 | Unverified founding NGO or external applicant cannot publish or initiate donations; verification criteria identical. |
| NGO-T02 | Two different NGOs: editor cannot list, modify, download private evidence or view donors of the other; API and storage enforce scope. |
| NGO-T03 | Expired/revoked approval blocks new donation order but existing transaction reconciliation/receipts remain available. |
| NGO-T04 | Change bank beneficiary: dual review, temporary pause, no substitution on existing order; attacker with editor role denied. |
| NGO-T05 | Campaign revision changes purpose/goal: material changes reviewed, old order snapshot remains immutable. |
| NGO-T06 | Donation for NGO A, forged client callback or webhook for NGO B: rejected/held, no receipt or counter increase. |
| NGO-T07 | Replayed webhook, duplicate client request, concurrent retries: single captured entry/receipt, correct total. |
| NGO-T08 | Pending payment followed by late capture, duplicate success, older failure: no invalid downgrade; reconcile exactly once. |
| NGO-T09 | Partial refund, second refund, chargeback: correct net totals; prevent excess refund; receipt correction and donor notification. |
| NGO-T10 | Unsupported foreign contribution or unknown eligibility: blocked through server, no alternative checkout bypass. |
| NGO-T11 | Tax status absent/expired: no tax deduction claim; normal acknowledgement only when allowed. |
| NGO-T12 | App deletion/privacy request: eligible product records removed, legally retained financial records scoped and access audited. |
| NGO-T13 | Volunteer no-show and goods pledge not delivered: no completed-seva or sankalp credit until eligible evidence. |
| NGO-T14 | Suspicious campaign reported: reviewer pauses new orders, routes complaint, protects existing donor access. |
| NGO-T15 | Two finance staff reconcile settlement; discrepancy detected; no public false settlement claims. |
| NGO-T16 | Platform flags off, offline, provider unavailable: clear unavailable state, no duplicate or invented payment. |
| NGO-T17 | Donor chooses public anonymity: no name in public campaign, receipt remains accessible privately. |
| NGO-T18 | NGO uploads sensitive or malicious attachment: quarantined, never publicly accessible; reviewer access logged. |


---

## Source contract — 28. V2 data contracts, API additions and platform administration

### 28.1 Logical database additions

Extend section 13 rather than duplicating user/account/catalogue/payment tables. IDs are UUID unless otherwise agreed; timestamps UTC, schedules IANA timezone, money integer minor units. Migrations and RLS tests mandatory. Replace the original simple `sankalps` schema with versioned definition and append-only progress events (migrate existing records without losing provenance). Keep precise candidate fixes in local transient storage only; a saved passport visit may sync a place ID/date and optional user-provided evidence, not raw GPS samples.

| Entity | Key fields / invariants |
|---|---|
| `places` | canonical id, slug, region, category, status, current_revision_id; shared by Passport/Shravan |
| `place_revisions` | place_id, version, locales, surveyed point/polygon, accuracy/source, entry/exit thresholds, quiet/closure notes, approval, publication; unique place/version |
| `collections`, `collection_places` | slug, revision, title, ordering, place_id, required/optional, approval; unique collection/place; no claim of official completeness |
| `story_topics` | place_id, title, theme, tradition/history/mixed, status |
| `story_revisions` | topic_id, locale, mode, version, text/audio asset/hash/duration, rights, reviewer, attribution, source refs, publication; immutable published revision |
| `story_pack_versions`, `story_pack_assets` | region, locale, manifest checksum, published revision list, required bytes, minimum schema, retired_at, asset integrity; atomic install |
| `story_reports` | story/revision/place, category, reporter optional, moderation state; no raw listening location |
| `listening_history` | owner, story_id, optional revision, progress seconds, played/updated timestamp, local sync version; private, optional backup |
| `passport_visits` | owner, place_id, client_uuid, visited_at/local date, source manual/GPS-assisted/authorised QR, confidence label, evidence version, note, privacy, deletion; unique owner/client UUID |
| `passport_media` | owner/visit, private object key, mime, EXIF stripped on share, deletion status |
| `checkin_qr_keys` | place/partner, public key or server verifier metadata, status/expiry; private signing keys never in app/database public schema |
| `checkin_redemptions` | approved nonce/subject/time evidence, owner/visit, replay prevention, expiry; restrict access |
| `sankalp_definitions` | owner, type, target/unit, schedule, timezone, start/end, policy_version, archived/status, sync version |
| `sankalp_events` | client event UUID, goal, owner, local date, signed delta, source type/id, correction_of, occurred_at, policy_version; unique owner/event; prevent duplicate qualifying source |
| `sankalp_reminders` | goal, schedule, timezone, enabled; private; OS notifications best effort |
| `ngo_applications` | organisation_id, submitted_by, revision, state, evidence refs, review record, expiry; restricted |
| `ngo_verification_checks` | organisation_id, check_type, method, result, reviewer, date/expiry, protected evidence; auditable |
| `ngo_beneficiary_versions` | organisation_id, provider beneficiary token, masked public detail, version, status, dual approvals; no raw bank details unless required |
| `seva_campaigns`, `campaign_revisions` | organisation, type, purpose, goal_minor nullable, policy, timeline, approved beneficiary version, content, status/revision; published snapshot immutable |
| `campaign_updates` | campaign_id, organisation, reported outcome, evidence, review state, verification level, correction relation |
| `goods_pledges` | campaign, owner, quantity/unit, state, accepted timestamp, evidence ref, dispute |
| `donation_orders` | owner, campaign, campaign_revision, beneficiary_version, amount_minor, currency, fee snapshot, provider order, status, scoped idempotency key; extend shared payment model if possible |
| `financial_ledger_entries` | beneficiary/currency, transaction ref, event type, signed minor units, immutable source id, correction_ref; unique event/type |
| `settlement_batches`, `reconciliation_items` | provider, beneficiary, batch ref, expected/actual, state, discrepancy code, review actors; restricted finance scope |
| `receipt_revisions` | order, legal issuer, document kind, sequence, correction reference, protected file, delivery state |

Use private local SQLite tables for active location leases, fix quality queue, story trigger state, downloaded pack registry, passport presence candidates, guest ownership and durable outbox. Do not create a cloud table for all shared location fixes. Public content uses approved read-only views or versioned manifests; private resources enforce owner RLS including joins, nested relationships and storage paths. Organisation scope enforced by server membership checks, not client-provided organisation ID. Financial/verification tables deny general authenticated access; expose minimal views/RPCs. Admin audit cannot include full tax documents, exact routes or private goal text. Deletion propagates media, caches, synced data, tokens, and derived progress according to approved retention rules.

### 28.2 Additional API inventory

Use original API standards, authenticated actor derived from token, cursor pagination, explicit version conflicts, stable error codes, rate limiting and idempotency for durable writes. These are logical endpoints; Supabase RPC/Edge Functions or equivalent may implement them after ADR. Guest offline functionality must not require a backend request.

| Method/path | Purpose and boundary |
|---|---|
| GET `/v2/places`, `/v2/collections` | Approved public catalogue; version/ETag, locales, region |
| GET `/v2/shravan/packs`, `/v2/shravan/packs/{id}/manifest` | Published version and signed integrity manifest; no precise GPS in query |
| POST `/v2/stories/{id}/reports` | Moderated content report; no location trace |
| PUT `/v2/me/listening/{storyId}` | Optional authenticated listening progress; owner only |
| GET/POST `/v2/me/passport/visits` | Owner's visits, client UUID idempotency, source label; validate place reference and permitted fields |
| PATCH/DELETE `/v2/me/passport/visits/{id}` | Owner changes/deletion; conflict version and tombstone |
| POST `/v2/passport/qr/validate` | Verify authorised proof, expiry/nonce, place binding; rate-limited, no universal secret |
| GET/POST `/v2/me/sankalps` | Private definition list/create |
| PATCH `/v2/me/sankalps/{id}` | Versioned changes, archive/pause; no direct mutable aggregate |
| POST `/v2/me/sankalps/events/batch` | Idempotent events, ownership, source linkage and corrections; return accepted/rejected/conflict per ID |
| GET `/v2/me/sankalps/{id}/progress` | Recomputed from definitions and accepted events, calendar version |
| POST `/v2/ngo/applications` | Submit own application; no public auto-publish |
| GET/PATCH `/v2/ngo/{id}/application` | Scoped representative; draft revision |
| POST `/v2/admin/ngo/{id}/review` | Authorised reviewer, scope, evidence and reason; dual approval where required |
| GET `/v2/ngos`, `/v2/ngos/{id}/campaigns` | Only public approved profile/revisions, freshness and eligibility |
| POST `/v2/ngo/{id}/campaigns` | Scoped editor; draft, review gate |
| POST `/v2/campaigns/{id}/goods-pledges` | Owner pledge, validation, offline retry idempotency |
| POST `/v2/campaigns/{id}/donation-orders` | Gated server-side creation, immutable approved recipient/price snapshot |
| GET `/v2/me/donations/{id}` | Owner status/receipt metadata, no client-side status authority |
| POST `/v2/payments/{provider}/webhook` | Raw body signature, provider event deduplication; no client auth assumption |
| POST `/v2/admin/finance/refunds` | Scoped dual approval, amount limits, provider confirmation |
| GET `/v2/me/receipts/{id}` | Owner, short-lived protected URL; legal issuer metadata |
| POST `/v2/admin/content/publish` | Reviewer approval + distinct authorised publisher, immutable revision and audit |

Illustrative batch contract: `{ "batchId":"uuid", "deviceId":"uuid", "events":[{"eventId":"uuid","goalId":"uuid","type":"MANUAL_DELTA","delta":1,"localDate":"2026-11-26","policyVersion":1}] }`; server ignores any claimed owner, validates date/definition constraints, returns `{ "accepted":[], "duplicates":[], "rejected":[], "conflicts":[], "serverVersion":12 }`. On a reused batch ID with different checksum return conflict; no partial data silently dropped. Retried events retain original IDs. Use outbox per owner, account-switch isolation, exponential backoff with jitter, deletion wins over stale updates unless user explicitly recreates a new object.

### 28.3 Admin information architecture

Single admin portal with dedicated navigation: Overview (aggregate only); Users and privacy requests; Route/Place Catalogue (survey/version/quiet zones); Shravan Studio (scripts, audio, review, publish, pack builds); Passport Collections (place membership, QR issue/revoke); Community (city directory, mandali organisers, events, reports); Seva (NGO applications, due diligence, campaign review, volunteering/goods, disputes); Finance (approved transaction states, reconciliation, receipts/refunds, restricted evidence); Acquisition (approved QR campaign placements and funnel); System (flags, job health, incident log, role/scope audit). Admin cannot browse private sankalp text, precise GPS or listening history as a routine operation. Support uses user-granted diagnostic reference and minimum access; every exceptional access requires reason and audit. Local story reviewers may approve only assigned content, not NGO verification or finance. No production data export by default; aggregate reports suppress small cells and never identify devotional affiliations of individuals.

### 28.4 Expanded analytics and privacy

Events permitted only under approved consent and purpose: `shravan_session_started`, `pack_download_completed`, `story_playback_started/completed` (no precise place/location or individual devotional content in marketing analytics), `passport_visit_saved` (count/source category only), `sankalp_created`, `sankalp_checkin_completed` (no text, type or count unless necessary and approved; aggregate only), `ngo_directory_opened`, `volunteer_rsvp_confirmed`, `donation_checkout_started`, `donation_confirmed` (financial systems retain necessary details separately; product analytics should avoid amounts and NGO identity), `community_event_joined`, `yatra_saved`, `share_intent`. Never send exact tracks, private stories, goals, donor names, phone, tax identifiers or joined community identity to ad networks. Aggregate cohort and city metrics use self-reported optional hometown, broad time buckets, minimum group thresholds and protections against re-identification; never sell personal data. Separate marketing opt-in, consent withdrawal, location-purpose controls, optional backup and private defaults. Do not infer religious belief, income or health from behaviour. Commercial insight uses aggregate demand; sponsorship must not affect NGO verification or spiritual content ranking.


---

## Source contract — 29. V2 release sequencing, integrated QA and implementation agent contract

### 29.1 Delivery plan (supersedes section 19 sequencing where different)

| Phase / epic | Required deliverables | Exit gate |
|---|---|---|
| V2-E00 Discovery | Confirm brand, content rights, route survey, entity/NGO governance, pilot community leads, target phones and budget | Owner decisions, actual evidence, ADR register |
| V2-E01 Foundation | Monorepo, mobile development builds, Next admin, local SQLite, auth/RLS, CI, i18n, design tokens, feature flags, privacy | Reproducible local/staging builds, negative access tests |
| V2-E02 Shared GPS/audio spike | LocationCoordinator, durable Yatra, location replay, one surveyed story prototype, locked-screen audio, passport presence simulation | Real device combined walk; honest interruption handling; no data loss/duplicate triggers |
| V2-E03 Yatra + Shravan | Journey recording/history/share, reviewed offline packs, auto narration, manual mode, CMS workflow | Section 7/23/26 gates plus rights and local review |
| V2-E04 Passport + Sankalp | Shared place catalogue, private stamps, collections, goal/event ledger, jap counter, offline sync and linked progress | Section 24/25 gates and guest/account merge |
| V2-E05 Parivar | City groups, mandali organisers, events/RSVP, moderated activity discussions, real coordinators | Safety and moderation readiness, seeded authentic communities |
| V2-E06 NGO and non-monetary Seva | Founding and external NGO verification, public campaigns, volunteering/goods, evidence, support | Actual due diligence, private evidence controls, disputes |
| V2-E07 Donations | Recipient-specific approved checkout, legal policy, reconciliation, receipts, fraud/refunds | All section 27 financial gates; feature disabled until sign-off |
| V2-E08 Launch | Integrated regression, device matrix, privacy/store submission, performance, monitoring, field acquisition experiment | Go/no-go evidence for each released feature; no placeholders |
| V2-E09 Expansion | More surveyed regions/content packs, real community growth, pilot learnings | Retention, reliability, sustainable support economics |

Plan six modules together, implement in reviewed increments. Initial private pilot should validate the combined Yatra+Shravan+Passport experience rather than delay Shravan until after all community work. Sankalp can be developed in parallel after shared local database/event contract. Public launch target is all six non-monetary pillars where operationally ready; donations only if separately authorised, no implied commitment to date. Do not postpone core accessibility, privacy or offline requirements. If native platform limits prevent reliable auto-trigger behaviour, document limitations and choose native module fallback or restrict claim/availability before release.

### 29.2 Integrated release scenarios

| ID | E2E scenario and acceptance |
|---|---|
| INT-01 | Guest installs, denies marketing and skips hometown, starts offline Yatra with downloaded Shravan pack: all core actions work without account. |
| INT-02 | Active Yatra, Shravan and Passport use one registered location task; stopping audio leaves recording intact; stop-all releases all location demand. |
| INT-03 | Screen lock, incoming call, Bluetooth disconnect, poor GPS, temporary network loss: saved route durable, no surprise playback, honest gap/quality labels; audio resumes only per policy. |
| INT-04 | Start from arbitrary point, reverse walk, revisit near boundary: correct story selection, no repeat unless requested, no false stamp, no fabricated route. |
| INT-05 | Process killed between committed fix, story event and visit suggestion: restore durable states, no duplicate points/auto audio/confirmed stamps; disclose lost OS fixes. |
| INT-06 | Guest finishes, signs in, merges twice, syncs two devices: exact journey/visit/goal event IDs; no duplicate source credit or cross-account data. |
| INT-07 | User records a manual passport visit and manually listens at home: no GPS permission required or false GPS-confirmed claim. |
| INT-08 | Story revision is unpublished or pack corrupt: current published manifest enforced online; offline version labelled, integrity failure blocks affected content; manual safe fallback. |
| INT-09 | Private sankalp reminder at home, completion logged offline: private progress and notifications, no public exposure or disclosure of goal text. |
| INT-10 | Join local group, RSVP, organiser changes event, user cancels: correct membership/capacity, no unwanted contacts, safe notifications. |
| INT-11 | Founding and external NGO reviewed under same policy; donor explicitly selects external NGO; verified order, settlement and receipt match selected recipient; no cross-NGO access. |
| INT-12 | Global donations disabled: all other pillars remain operational; in-flight webhooks/refunds continue. |
| INT-13 | Delete account with active recording and pending sync: stop location, revoke sessions, delete eligible content, prevent resurrection; finance retention isolated. |
| INT-14 | Hindi/English locale change, large text, screen reader, offline empty state across all six modules: usable labels, no clipped primary actions. |
| INT-15 | User revokes location mid-session: Yatra records gap; Shravan and Passport suspend automatic actions, manual playback/visit logging remains possible. |
| INT-16 | Guest A logs out/account B logs in on shared phone: no private route, goal, passport, receipt or downloaded private evidence leakage. |
| INT-17 | Simulate 100 concurrent users RSVPing to final capacity; campaign donation retries and batch sync concurrently; enforce constraints and measure latency under agreed load. |
| INT-18 | Real pilot walk with screen locked, audio pack offline and passport suggestions enabled: evidence report signed by QA, content reviewer and product owner; not just emulator success. |

### 29.3 Agent instructions addendum (copy into AGENTS.md and CLAUDE.md)

```markdown
## Mera Braj V2 mandatory addendum
- The canonical spec includes six modules: Yatra, Shravan, Passport, Parivar, Sankalp and Seva. Sections 23–29 are normative V2 extensions; use their more specific requirements for overlapping V1 material.
- Shared GPS: exactly one permission-aware coordinator with independent leases. Do not run silent 24/7 tracking, upload proximity fixes, fabricate distance or claim OS force-stop immunity.
- Shravan: explicit session/auto-play consent, surveyed places, rights-cleared human-reviewed content, deterministic offline trigger queue, respectful interruptions and honest device limits. Do not invent devotional/history claims or unverified coordinates.
- Passport: private, voluntary visit records with clear evidence source, never equate hearing a story with physical visit or spiritual achievement.
- Sankalp: private event-ledger progress, idempotency, corrections, calendar rules and source linkage; no public devotion rankings or guilt mechanisms.
- NGO: founding NGO gets no verification bypass; all organisations scoped, independent approval, transparent project evidence. Monetary features remain OFF until signed approvals; recipient-specific checkout, webhook verification, ledger, reconciliation and receipt correctness are required.
- Do not add unapproved features, vendors, paid contracts, secret production access or misleading screens. No default ad profiling or selling individual visitor data.
- For each PR provide requirement IDs, test evidence (including NOT RUN), migrations/RLS, threat analysis, accessibility/localisation, known gaps, rollback and review instructions. Independent review by another agent/human before merging critical changes.
```

### 29.4 Developer kickoff prompt (V2, supersedes original kickoff prompt)

```text
Read docs/PRODUCT_SPEC.md in full. Build one production-quality Android/iOS app and role-scoped admin portal for Mera Braj, with six integrated modules: Meri Braj Yatra (offline GPS), Braj Shravan (automatic nearby audio storytelling), Braj Yatra Passport, Mera Braj Parivar (city and existing mandali communities), Mera Sankalp (private habit tracker) and Meri Seva (founding NGO plus verified external NGOs). Respect the combined user journey and module independence. Do not implement the whole app in one change.

First return an architecture and ADR package, feature-ID traceability matrix, logical ERD/RLS plan, location and audio feasibility spike, device test protocol, content review workflow, privacy threat model, NGO/payment gating plan, estimated phased backlog and open owner decisions. Pin supported versions after checking official docs. Do not deploy, purchase services, enable live donations, create fake NGO verification or publish unreviewed religious content. Use synthetic fixtures for tests only.

Then implement V2-E01 and V2-E02 in separately reviewed PRs: shared coordinator, durable SQLite recording, deterministic synthetic location replay, one labelled test audio point, offline pack and media lifecycle, passport candidate simulation and real-device tests. Demonstrate lock-screen and network interruption behaviour with honest limitations. Include run commands, tests, actual results, battery/accuracy report, and known gaps. Do not proceed to broad feature development until the product owner reviews the evidence. Use Codex or Claude as implementer and the other as independent reviewer; human sign-off is mandatory for field, legal and financial gates.
```

### 29.5 Decision and reference additions

Owner must approve: exact brand (similar name already identified in market), app operating entity and founding NGO legal relationship, content advisers and rights clearance, initial surveyed places and trigger radii, audio languages/voice, passport collection editorial authority and evidence labels, optional cloud backup retention, target devices and accuracy/battery gates, city/mandali moderation staffing, NGO review standard, payment-provider/beneficiary routing, fee/tax/foreign-contribution rules and store-specific donation pathway. None is represented as confirmed by this specification except the owner's statement that they operate an NGO. Technical defaults are proposals until demonstrated.

Additional reference starting points (verify current official docs and applicable requirements before selecting APIs or accepting contributions): Expo Audio https://docs.expo.dev/versions/latest/sdk/audio/ ; Expo SQLite https://docs.expo.dev/versions/latest/sdk/sqlite/ ; Android foreground service guidance https://developer.android.com/develop/background-work/services/fgs ; Apple Core Location https://developer.apple.com/documentation/corelocation ; Apple AVFoundation https://developer.apple.com/documentation/avfoundation ; Income Tax Department https://www.incometax.gov.in/ ; Ministry of Home Affairs FCRA portal https://fcraonline.nic.in/ . These links are reference starting points, not assertions of current eligibility or platform capabilities. Review OS target-version restrictions, Google Play background location declarations, Apple fundraising policy, provider recipient rules and relevant Indian laws with responsible specialists.

---


---

## 8. Architecture integration and review checklist (proposed additions)

### Local persistence and sync design

- Use separate owner namespaces or databases for guest/account records; never show a previous account's private data during session restoration. Guest ID generated locally, not a fabricated Supabase user. Keep a durable merge journal and mapping, require explicit backup/merge consent, repeat safely after interruption.
- SQLite migration history records version and checksum. Apply migrations transactionally where supported; test upgrade from each supported version and recovery after crash. Avoid destructive fallback on migration error. Enable foreign keys on connections; benchmark WAL and checkpoint behaviour on target devices before choosing settings.
- Suggested local tables: schema_migrations, local_owners, active_location_leases, local_yatra_sessions/segments/points, catalogue_versions, story_pack_registry, story_trigger_state, audio_history, passport_candidates/visits, sankalp_definitions/events, outbox, sync_cursors and merge_journal. Actual columns follow source contracts; transient candidates expire locally and must not appear in analytics.
- Outbox row proposal: id, owner_id, operation, entity_id, payload_version, payload or protected reference, idempotency_key, dependency_id, status, attempts, next_attempt_at, last_error_code, created_at. State pending → in_flight → acknowledged; retryable failure returns pending, permanent validation/conflict requires explicit resolution. Recover expired in-flight leases. No network request inside a long SQLite write transaction.
- Server-side shared mutations use atomic SQL/RPC and constraints. Durable job worker claims rows atomically, uses bounded retry with jitter, lease expiry and dead-letter review. Exactly-once effects require idempotency; delivery itself may be repeated.
- Remote cache is not the sync engine. Invalidate query cache after accepted mutations; private caches cleared on identity change. Pull by stable cursor/tombstone, not last local clock time. Unauthorised queued jobs must stop; deletion must not be undone by stale clients.

### Security and threat model starter

| Threat | Control | Evidence |
|---|---|---|
| Cross-account data access | RLS + server scope checks + isolated local partition | Owner/stranger/anon REST, RPC, storage tests |
| GPS collection outside session | Purpose leases, persisted stop marker, no telemetry coordinates | Denial/revocation/logout/restart device tests |
| Malicious QR or deep link | Allowlisted routes, verified proof, expiry/nonce, no embedded universal secret | Invalid/replayed QR tests |
| Privilege escalation | Non-user-editable role grants, MFA, separate review and publish roles | Wrong-role and revoked-role tests |
| Pack corruption or stale content | Manifest integrity, versioned atomic install, reviewed publication | Interrupted download and invalid checksum tests |
| OTP abuse | Provider rate limits, throttling, no OTP logging | Abuse/expiry negative cases |
| Duplicate progress or donations | Stable IDs, transactional constraints, signed webhooks, reconciliation | Duplicate/reorder/replay tests |
| Leakage through logs/media | Redaction, private storage, metadata stripping, short-lived URLs | Log scan and unauthorised URL tests |
| Lost device / deletion | Platform protection, credential revocation, deletion propagation | Account switch, backup and deletion tests |

### CI/CD and operational gates

PR pipeline: install from lockfile → lint → strict typecheck → unit/component tests → local Supabase reset/migration/RLS tests → integration and contract tests → build checks → publish actual reports. Staging pipeline runs reviewed migrations and test data only; deploy preview admin/mobile builds with isolated configuration. Production pipeline requires owner approval, passing release gates, backup/recovery plan, compatible API/schema, signed build and verified runtime version. Use expand/migrate/contract for schema changes. Rollback app/OTA to compatible known-good version; do not blindly reverse destructive migrations. Prefer forward-fix database changes and tested restores. Feature flags must be enforced by server for privileged functionality, and fail closed if unknown.

### Architecture traceability

| Requirement family | Implementation owner | Verification source |
|---|---|---|
| Auth, onboarding, privacy | mobile auth / backend identity | Master sections 3, 5, 15, 18 |
| Yatra and GPS quality | mobile yatra / tracking-core / coordinator | Sections 6, 7, 18, 26, 29 |
| Shravan | mobile shravan / audio / admin studio | Section 23 SHR requirements and acceptance cases |
| Passport | mobile passport / catalogue / QR verifier | Section 24 and 29 |
| Sankalp | mobile sankalp / domain ledger | Section 25 and 29 |
| Parivar | mobile parivar / admin community | Sections 8, 18, 29 |
| Seva and NGO | mobile seva / scoped partner and review | Sections 9, 27, 28, 29 |
| API, DB, sync | backend / mobile core | Sections 12–15, 28 |
| Release and field validation | QA / DevOps / owner | Sections 17–20, 26, 29 |

Before coding each ticket, expand this mapping to exact source requirement IDs and link executable test IDs and PR evidence. Do not claim test coverage merely from this table.

## 9. Copy-ready instruction for the first implementation PR

Read `docs/PRODUCT_SPEC.md` completely, then `docs/ARCHITECTURE.md`. Treat V2 sections 23–29 as controlling where earlier sections overlap. Implement V2-E01 only, in small reviewed PRs using the F01–F12 backlog. Start by inspecting the actual repository (if any), documenting selected compatible versions and ADRs, and proposing the first minimal diff. Set up a reproducible monorepo, Expo mobile shell, Next.js admin shell, local Supabase, SQLite guest persistence, Hindi/English, auth/RLS, typed API boundary, durable outbox foundation, feature flags, CI and tests. Add six clearly labelled entry points but do not pretend unimplemented features work. Keep payments disabled. Use synthetic seed data, no production credentials. Include exact commands, actual test output, changed files, known gaps and open owner decisions. Stop at foundation review before implementing V2-E02 in its own PR. Claude independently reviews the Codex change (or reverse if chosen). No unapproved deployment or purchases.

## 10. Open decisions and limitations

The additional folder names, workspace manager, Zustand, Expo Notifications, GitHub Actions, pgTAP, UI tab layout, design tokens and local outbox column names are proposed implementation decisions, not explicitly owner-approved. The source contract determines actual product behaviour. Map and SMS providers, hosting region, credentials, repository access, dependency versions, legal entity, donation pathway, verified NGO evidence, surveyed coordinates, approved story scripts/rights, device matrix and production retention policy remain unresolved. The architecture can be reviewed and local synthetic scaffolding started without settling all these decisions; field and financial release gates cannot be waived. No repository or runnable code has been created by this document, no tools or dependencies installed, and no tests executed.
