# ADR-004 — SQLite migration engine and local database rules

- **Status:** Accepted for Phase 01 · **Open:** at-rest encryption, WAL tuning, guest/account
  partitioning model (Phase 03)
- **Context:** Offline-first recording requires a durable local store whose schema can evolve across
  app updates without data loss (spec §7.4, OPS-T03).
- **Decision:** A small engine (`apps/mobile/src/core/storage/migrations.ts`) over `expo-sqlite`:
  append-only numbered migrations; each migration and its history row commit in one exclusive
  transaction; applied migrations are checksum-verified (edited history is rejected); a database with
  unknown newer migrations is refused (no silent downgrade); no destructive fallback. Foreign keys are
  enabled per connection. The engine depends only on a structural `MigrationDb` interface so it is
  tested against real SQLite (Node `node:sqlite`) in `migrations.test.ts`.
- **Consequences:** Device-specific behaviour (the SQLite builds bundled for Android/iOS) is only proven
  by running a build. Data for later phases is added as new migrations following the canonical V2
  entities. Encrypting the database (for example SQLCipher) is NOT done; it needs an ADR once the
  threat model (spec §7.4) is reviewed. Still to decide: guest vs account isolation as one database
  with owner-keyed rows (current schema) versus one database file per owner.
