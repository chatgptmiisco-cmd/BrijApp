# Mera Brij | मेरा ब्रज

Mobile application (Android + iOS) connecting devotees with Braj through six modules: **Yatra**
(offline GPS journeys), **Shravan** (nearby audio stories), **Passport**, **Sankalp**, **Parivar**
(city communities) and **Seva** (verified NGOs). Current scope: roadmap **Phases 01–16, mobile only**
— no admin portal, no dedicated automation framework, no public deployment.

Start with [`AGENTS.md`](AGENTS.md), [`docs/DEVELOPMENT_PROGRESS.md`](docs/DEVELOPMENT_PROGRESS.md)
and [`docs/KNOWN_LIMITATIONS.md`](docs/KNOWN_LIMITATIONS.md).

## Layout

```text
apps/mobile/            Expo (SDK 58) app — routes in src/app, features in src/features, platform code in src/core
packages/               domain · tracking-core · api-client · validation · design-tokens · i18n (consumed from source)
supabase/               migrations, functions, seed (Phase 04)
docs/                   PRODUCT_SPEC · ARCHITECTURE · ROADMAP · DEVELOPMENT_PROGRESS · KNOWN_LIMITATIONS · adr/
```

## Prerequisites (verified on the Phase 01 machine)

- Node `^22.13` or `^24.3` (22.23.2 used) and npm 10
- JDK 17, Android SDK (platforms 34–37, NDK) with `ANDROID_HOME` set, and an emulator or phone
- iOS builds need macOS + Xcode, or EAS cloud builds with an Apple Developer account (not available yet)
- Docker Desktop + Supabase CLI are needed from Phase 04 (local backend); not installed yet

## Setup and commands

```bash
npm install                       # once, at the repo root (npm workspaces)
cp .env.example .env              # optional locally; see "Configuration"

npm run typecheck                 # tsc in every workspace
npm run lint                      # expo lint (ESLint 9 + eslint-config-expo)
npm run test                      # node:test — pure logic incl. migrations on real SQLite
npm run check                     # all of the above
npm run doctor                    # expo-doctor dependency/config health

npm run dev:mobile                # Metro for a development build
cd apps/mobile && npm run android # build + install a development build (needs emulator/device)
```

**Windows: keep the repo at a short path** (for example `C:\mb`). Native Android builds fail under
deep folders such as `C:\Users\<name>\Downloads\<long name>\...` because CMake object paths exceed
Windows' 260-character limit (seen in Phase 01 on `react-native-worklets`); `subst` drives do not
help. Alternatively enable Windows long paths (administrator registry change).

Native background features (location, audio) **cannot** be validated in Expo Go; always use a
development build (`expo-dev-client`). Native dependency changes require rebuilding the app.

## Configuration

Public client config only (see [`.env.example`](.env.example)). `EXPO_PUBLIC_APP_ENV` = `dev` |
`staging` | `production` (defaults to `dev` when unset: development builds and Expo Go; `staging` = preview
build; `production` = production build); staging/production require an https Supabase URL and a publishable key.
**Never** put a service-role/secret key in any `EXPO_PUBLIC_*` variable — the app refuses to start
with a configuration error screen if it detects one. Secrets live only in Supabase function secrets
or the CI secret manager.

Each environment installs as its own app (`com.merabrij.app[.staging|.dev]`) so builds never share
data or backends.

## EAS profiles (`apps/mobile/eas.json`)

`development` (dev client, internal APK, env `dev`) · `preview` (internal, env `staging`) ·
`production` (env `production`). No cloud build, submission or OTA update has been performed, and
none may be without owner approval.
