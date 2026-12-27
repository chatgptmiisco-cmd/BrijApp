# ADR-002 — Expo SDK 58 stack and pinned versions

- **Status:** Accepted · **Verified:** 2026-11-26 · **Review:** every SDK upgrade
- **Context:** The owner requires the latest stable, mutually compatible Expo stack and forbids
  beta/canary/RC packages. `npm view expo dist-tags` showed `latest = 58.0.26` (canary/next tags
  ignored). Compatible versions were taken from the official `expo-template-default@sdk-58`
  (58.0.35) and `npx expo install`, not guessed.
- **Decision (installed versions):**

| Package                                  | Version                               | Why                                                                         |
| ---------------------------------------- | ------------------------------------- | --------------------------------------------------------------------------- |
| expo                                     | ~58.0.26                              | latest stable SDK                                                           |
| react-native                             | 0.88.1                                | pinned by SDK 58 template                                                   |
| react                                    | 19.3.0                                | pinned by SDK 58 template                                                   |
| expo-router                              | ~58.0.32                              | file-based navigation (routes in `src/app`)                                 |
| react-native-reanimated / worklets       | 4.7.1 / 0.13.0                        | animation system; New Architecture only                                     |
| react-native-gesture-handler             | ~3.3.0                                | gestures                                                                    |
| react-native-screens / safe-area-context | ~4.30.1 / ~5.11.1                     | router peers                                                                |
| expo-sqlite                              | ~58.0.18                              | durable offline store                                                       |
| expo-secure-store                        | ~58.0.3                               | credentials                                                                 |
| expo-dev-client                          | ~58.0.21                              | development builds (native background features cannot be proven in Expo Go) |
| typescript                               | ~6.0.3                                | template pin                                                                |
| zod                                      | ^4.1 (resolved 4.6.x)                 | runtime validation                                                          |
| Node                                     | 22.23.2 (engines `^22.13 \|\| ^24.3`) | SDK 58 engine requirement                                                   |

- **Dropped from the template:** `react-dom`, `react-native-web`, `@expo/ui`, `expo-glass-effect`,
  `expo-symbols`, `expo-web-browser` (Android/iOS only; re-add through `npx expo install` when a
  feature needs them). The template's `reactCompiler` and `typedRoutes` experiments are kept.
- **Consequences:** New Architecture is the only runtime in this SDK line; any library added later must
  support it. Native dependency changes require a new development build. Remaining planned stack items
  (TanStack Query, Zustand, i18next, Supabase client, expo-location / task-manager / audio /
  notifications / haptics / linear-gradient / blur, react-hook-form, Skia, an icon library) are added in
  the phase that first uses them, each via `npx expo install` where Expo-managed.

## Amendment 2026-12-27: web is now a supported platform

- **Decision (owner approved 2026-12-27):** Mera Brij targets three platforms from the one Expo codebase: Android, iOS and a signed-in responsive web app. This reverses the "Android/iOS only" line above for `react-dom` and `react-native-web`.
- **Added:** `react-native-web` and `react-dom` (Expo-pinned via `npx expo install`), `@expo/metro-runtime`, and `maplibre-gl` (browser map engine behind the existing map components). No new backend, schema or API.
- **Configuration:** `web: { bundler: 'metro', output: 'single' }` in `app.config.ts`; `.wasm` added to Metro asset extensions (expo-sqlite runs SQLite as WebAssembly in the browser).
- **Isolation rule:** browser replacements live in `apps/mobile/src/web/` and are aliased in `metro.config.js` for the web platform only (`expo-secure-store`, `expo-file-system`, `@maplibre/maplibre-react-native`); platform-specific logic uses `.web.ts` next to the native file. Android and iOS bundles contain none of it.
- **Not changed:** the product spec's separate Next.js admin web (`apps/admin`) and the showcase site (`apps/portfolio`).
- **Consequences / open items:** see docs/WEB_COMPATIBILITY_MATRIX.md (Web Push, Apple on web, Safari/Firefox QR, background location are not available in a browser).
