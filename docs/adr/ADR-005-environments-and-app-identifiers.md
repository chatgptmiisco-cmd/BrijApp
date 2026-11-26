# ADR-005 — Environments, identifiers and public configuration

- **Status:** Accepted; **bundle/package ID base needs owner confirmation**
- **Decision:** Three environments — `local`, `staging`, `production` — selected by
  `EXPO_PUBLIC_APP_ENV` (set per EAS build profile). Identifiers: `com.merabraj.app` (production),
  `.staging`, `.dev`, with environment-specific app name and URL scheme, so builds coexist on a device
  and never share a backend. Only public config uses `EXPO_PUBLIC_*`; `packages/validation`
  (`parseClientEnv`) fails clearly at startup, requires https Supabase config outside `local`, and
  **rejects any service-role or `sb_secret_` key in every environment**. Production builds block the
  legacy storage and draw-over-apps Android permissions.
- **Consequences:** The `com.merabraj.app` base is a placeholder and is permanent after a store release.
  The owner must confirm the identifier, domain/brand clearance (spec §29.5 notes a similar name exists
  in the market) and the Apple/Google developer accounts. OTA updates are off until an EAS project id
  exists; `runtimeVersion.policy = appVersion` ensures updates only reach compatible builds.
