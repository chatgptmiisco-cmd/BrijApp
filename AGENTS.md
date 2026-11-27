# Mera Brij — engineering instructions (Codex, Claude Code, humans)

## Source of truth

Read, in this order of authority for implementation: the owner's latest instructions, then
`docs/ROADMAP.md` (sequencing), `docs/PRODUCT_SPEC.md` (functional requirements; §§23–29 are
normative V2 extensions), `docs/ARCHITECTURE.md` (technical design) and `docs/adr/` (decisions).
If instructions conflict, stop the affected work and report it to the product owner. Never invent
business facts, partner approvals, coordinates, religious content or test results.

Known unresolved inconsistencies in the source documents are listed in
`docs/KNOWN_LIMITATIONS.md` ("Specification conflicts"). Do not silently pick a side.

## Scope (owner's current instruction)

- Build **only the six original modules**: Yatra, Shravan, Passport, Sankalp, Parivar, Seva.
- Roadmap **Phases 01–16 (mobile) only**. Do **not** build the admin portal, the dedicated
  automation framework (Maestro/Playwright/Appium/pgTAP suites) or any public deployment.
- The additional concepts excluded by the owner (Aaj Ka Braj, Virtual Parikrama, Personal Yatra
  Planner, Spiritual Memory Book, Braj Gyan, Family Spiritual Journey, extra Seva Impact features,
  Braj Ki Pukaar) and any `PRODUCT_ENHANCEMENTS` document must not be read or implemented.
- No new features, vendors, paid services or scope without explicit owner approval.

## Non-negotiable rules

- No fabricated functionality, production mock data, hardcoded personal data or fake success.
- Never commit secrets or use live payment credentials. The service-role/secret key never enters the
  mobile bundle (`EXPO_PUBLIC_*` is public). `packages/validation` rejects privileged client keys.
- All private resources enforce server-side ownership/RLS. Client-side-only authorisation is a bug.
- Yatra local persistence precedes cloud sync. Never manufacture GPS fixes or claim force-stop
  immunity. One LocationCoordinator; no per-feature GPS tasks.
- Permission denial, offline, crash/relaunch, retries, duplicates and deletion are normal cases.
- Keep precise location out of analytics, logs and ads. Log only through `core/telemetry/logger`.
- Monetary features stay disabled until legal, store, partner and provider approval.
- Hindi, English, Hinglish and Gujarati (four first-class languages; every new screen or string ships with all four from the start), themes, accessibility, and loading/empty/error/offline states are
  required for every user-facing feature. No hardcoded visible strings or theme colours in screens.
- No destructive DB migrations, production deployments, purchases or external communication
  without human approval.

## Expo SDK 58 specifics

- Routes live in `apps/mobile/src/app/`. Keep route files thin; logic goes in `src/features/*`.
- Expo APIs change every SDK. Before using an Expo/EAS/React Native API, read the installed
  package's types in `node_modules/<pkg>/build/*.d.ts` and the versioned docs
  (`https://docs.expo.dev/versions/v58.0.0/`, index at `https://docs.expo.dev/llms.txt`).
- Install native dependencies with `npx expo install <pkg>` from `apps/mobile` (resolves the
  SDK-compatible version). Run tooling dependencies (ESLint, Prettier, `@types/node`) from the root.
- Pure modules that need Node tests import siblings with an explicit `.ts` extension only in the
  test file; keep those modules free of Expo/React imports.
- Files exercised by Node tests must use only erasable TypeScript (no enums, no constructor parameter
  properties, no namespaces): Node's type stripping rejects them.
- `EXPO_PUBLIC_*` variables must be referenced as literal `process.env.EXPO_PUBLIC_X`.

## For every task

1. State requirement IDs, acceptance criteria, scope, assumptions and risks.
2. Inspect the current code and tests; preserve existing work.
3. Implement the smallest coherent solution with meaningful checks.
4. Run `npm run typecheck`, `npm run lint`, `npm run test` and any applicable build check. Do not
   claim anything passed unless it was executed; mark the rest `NOT RUN` with the exact manual steps.
5. Update `docs/DEVELOPMENT_PROGRESS.md` (and `KNOWN_LIMITATIONS.md`, ADRs) with real evidence.
6. Submit a focused diff for independent review; do not approve or deploy your own work.

## V2 mandatory addendum

- Shared GPS: exactly one permission-aware coordinator with independent purpose leases. No silent
  24/7 tracking, no upload of proximity fixes, no fabricated distance.
- Shravan: explicit session/autoplay consent, surveyed places, rights-cleared human-reviewed
  content, deterministic offline trigger queue, honest device limits. No invented devotional or
  historical claims, no unverified coordinates.
- Passport: private, voluntary visit records with a clear evidence source; hearing a story or being
  nearby is never a verified visit or spiritual achievement.
- Sankalp: private event-ledger progress, idempotency, corrections, calendar rules, source linkage;
  no public devotion rankings or guilt mechanics.
- NGO: the founding NGO gets no verification bypass; all organisations are scoped and independently
  approved. Monetary features remain OFF until signed approvals.
- Do not add unapproved features, vendors, paid contracts or misleading screens. No ad profiling or
  sale of visitor data.
- Every PR: requirement IDs, test evidence (including `NOT RUN`), migrations/RLS, threat analysis,
  accessibility/localisation, known gaps, rollback and review instructions.

## Completion report format

Implemented (IDs + observable behaviour) · Files/migrations · Tests executed (commands, counts) ·
Tests NOT executed (why, manual steps) · Known limitations and open decisions · Security/privacy and
rollback notes · Reviewer handoff.
