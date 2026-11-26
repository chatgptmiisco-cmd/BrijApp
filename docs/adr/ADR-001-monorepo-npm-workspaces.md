# ADR-001 — Monorepo with npm workspaces

- **Status:** Accepted · **Owner:** engineering · **Review:** at Phase 17 (admin app joins)
- **Context:** Mobile, shared pure packages (tracking algorithm, validation, tokens) and later an admin
  app and Supabase code must share types and be changed together. Architecture §1 ADR-001 proposed a
  monorepo with npm workspaces unless an existing team standard says otherwise (none exists).
- **Decision:** `apps/*` and `packages/*` as npm workspaces, one lockfile, one root toolchain
  (TypeScript, ESLint, Prettier, `@types/node`). Packages are consumed from source (`main:
./src/index.ts`); Metro and `tsc` resolve them through the workspace symlinks. Native/Expo
  dependencies live in `apps/mobile`.
- **Consequences:** `npm install` at the root only. ESLint/Prettier must be root devDependencies or
  npm nests them and shared plugins cannot resolve them (seen in Phase 01). Switching to pnpm/yarn
  later is mechanical.
- **Alternatives:** pnpm (stricter isolation, needs extra Metro/Expo config); separate repos (loses
  atomic cross-package changes).
