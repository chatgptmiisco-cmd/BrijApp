# Architecture Decision Records

One file per decision: context, decision, consequences, status, owner, review date. Numbering follows
`docs/ARCHITECTURE.md` §1 where an ADR exists there; new decisions append.

| ADR                                                | Title                                                   | Status                                       |
| -------------------------------------------------- | ------------------------------------------------------- | -------------------------------------------- |
| [001](ADR-001-monorepo-npm-workspaces.md)          | Monorepo with npm workspaces                            | Accepted (reversible)                        |
| [002](ADR-002-expo-sdk-58-stack.md)                | Expo SDK 58 stack and pinned versions                   | Accepted; re-verify at each SDK bump         |
| [003](ADR-003-theme-palettes.md)                   | Owner theme palettes supersede spec §4.1 palette        | Accepted (owner instruction)                 |
| [004](ADR-004-local-database-migrations.md)        | SQLite migration engine and local DB rules              | Accepted for Phase 01; encryption open       |
| [005](ADR-005-environments-and-app-identifiers.md) | Environments, identifiers and public config             | Accepted; bundle IDs need owner confirmation |
| [006](ADR-006-tooling-and-checks.md)               | Tooling versions and what "checks" mean before Phase 18 | Accepted                                     |
