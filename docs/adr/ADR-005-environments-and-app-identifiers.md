# ADR-005 — Environments, identifiers and public configuration

- **Status:** Accepted; **bundle/package ID base needs owner confirmation**
- **Decision:** Three environments — `dev` (development build and Expo Go; the default when unset), `staging` (preview build), `production` — selected by
  `EXPO_PUBLIC_APP_ENV` (set per EAS build profile). Identifiers: `com.merabrij.app` (production),
  `.staging`, `.dev`, with environment-specific URL scheme (the display name is the same in every environment: "Mera Brij"), so builds coexist on a device
  and never share a backend. Only public config uses `EXPO_PUBLIC_*`; `packages/validation`
  (`parseClientEnv`) fails clearly at startup, requires https Supabase config outside `dev`, and
  **rejects any service-role or `sb_secret_` key in every environment**. Production builds block the
  legacy storage and draw-over-apps Android permissions.
- **Consequences:** The `com.merabrij.app` base is a placeholder and is permanent after a store release.
  The owner must confirm the identifier, domain/brand clearance (spec §29.5 notes a similar name exists
  in the market) and the Apple/Google developer accounts. OTA updates are off until an EAS project id
  exists; `runtimeVersion.policy = appVersion` ensures updates only reach compatible builds.
