# ADR-006 — Tooling versions and pre-automation checks

- **Status:** Accepted
- **Decisions:**
  - **ESLint pinned to 9.39.x, not 10.** `eslint-plugin-react` (via `eslint-config-expo`) supports ESLint
    `^9.7` at most; ESLint 10 crashes rule loading. Re-evaluate when the plugin supports 10.
  - **Unit checks use the Node built-in test runner** (`node --test`, TypeScript type-stripping on Node
    22.18+). This is intentionally not a "dedicated automation framework" (deferred to Phase 18). It
    covers pure critical logic only: geodesic distance, env validation, migrations (against real
    SQLite), log redaction.
  - `allowImportingTsExtensions` is enabled so test files can import `./x.ts` under Node's resolver;
    production modules keep extensionless imports for Metro.
  - Root `npm run check` = typecheck + lint + test across all workspaces.
- **Not covered** (by design until Phase 18): UI/E2E, RLS/pgTAP, on-device behaviour. These remain
  manual-verification items recorded in `docs/DEVELOPMENT_PROGRESS.md`.
