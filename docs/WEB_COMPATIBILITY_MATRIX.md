# Web (Phase A) compatibility matrix

Date: 2026-12-27. Status: Phase A foundation implemented. The Expo app now builds for the browser from the same codebase (`apps/mobile`). No visual redesign yet (Phase B). Nothing here is deployed or committed.

How "verified" is used: **VERIFIED** = I ran it in Chrome 159 (Playwright, Windows) and looked at the result. **NOT RUN** = built but not exercised. All signed-in checks used a harness that answers Supabase network calls with a fake user and empty tables (nothing from it ships in the app), so they prove the UI and the local storage work, not that real accounts or real data load.

## Run / build
- `npm run web` (in `apps/mobile`): copies the map worker, then `expo start --web`.
- `npm run web:build`: static single-page export to `apps/mobile/dist`. Host it with a rewrite of every path to `index.html`. No special headers needed (checked with and without cross-origin isolation).
- Needs the same `EXPO_PUBLIC_*` variables as the phones (Supabase URL and key, Google web client ID).

## Architecture
Shared features, data and business logic; the browser differences sit in `src/web/` and are swapped in by Metro **only for the web platform** (`metro.config.js`), so Android and iOS never load them. Where a feature already had a `Platform`/optional-module guard it was reused. Where the logic itself differs, a `.web.ts` file sits next to the native one (`location-driver`, `google-sdk`, `init`).

## Matrix

| Area | Native implementation | Web implementation | Limits on web | Status | Verification |
|---|---|---|---|---|---|
| App boot, onboarding, routes, deep links, refresh, back/forward | Expo Router | Expo Router + react-native-web, static SPA | Needs host rewrite to index.html | Done | VERIFIED: direct URLs, refresh, browser back/forward, `/` to onboarding to login |
| Local database | expo-sqlite | expo-sqlite (WebAssembly SQLite in the browser) | Per browser profile; cleared if the person clears site data | Done | VERIFIED in Chrome: owner, preferences, journeys, photo record survive reload. Safari/Firefox NOT RUN |
| Secure credentials | Keychain / Keystore | `src/web/secure-store.ts`: AES-GCM, non-extractable key in IndexedDB, ciphertext in localStorage | Cannot protect against script running in the page (XSS); disk/localStorage copies are protected | Done | VERIFIED: session restored after reload (with the harness session) |
| Email + password, phone OTP, reset | Supabase Auth | Same code | Phone OTP needs the SMS provider as on phones | Shared | Login screen posts to Supabase and routes on success (harness). Real Supabase NOT RUN (no test account) |
| Google sign-in | Native Google SDK | Google Identity Services (`google-sdk.web.ts`), same Google web client ID, ID token to Supabase | Owner must add the site address to the client's "Authorized JavaScript origins"; Google can hide the prompt after repeated dismissals | Implemented | Button shows. NOT RUN (needs the origin added and a real account) |
| Sign in with Apple | Native (iOS) | Not offered | Web Apple sign-in needs an Apple Services ID and return URL | Not built | n/a |
| Maps | MapLibre native | maplibre-gl behind the same components (`src/web/maplibre.tsx`) | Basemap tiles from OpenFreeMap as on phones | Done | VERIFIED: Braj basemap, live route line, markers, camera moves. Atlas map screen NOT RUN (its data call returns a different shape in the harness) |
| Location, Parikrama recording | Background task + foreground service | Browser geolocation (`location-driver.web.ts`), same pipeline | Foreground only: positions stop when the tab is closed or the screen locks | Done | VERIFIED with simulated GPS: Recording, route, 0.1 km, time, no gap warning. Real GPS NOT RUN |
| Always-on "nearby places" | Background task | Same pipeline, foreground only | As above | Shared | NOT RUN |
| Profile photo, journey photos | image picker, manipulator, file system | Same modules; files in IndexedDB (`src/web/file-system.ts`) | Stored in the browser, not on disk | Done | VERIFIED: picked, resized, saved, shown, survives reload. Journey photos use the same code, NOT RUN |
| Camera / QR scan | expo-camera | expo-camera (getUserMedia + BarcodeDetector) | Chrome/Edge only: Safari and Firefox lack BarcodeDetector. HTTPS required | Shared | Camera stream starts (fake camera). Real QR decode NOT RUN |
| Audio playback (Shravan, Bhakti) | expo-audio | expo-audio (HTML audio) | No lock-screen or background controls | Shared | NOT RUN (no real audio data in the harness) |
| Read aloud | expo-speech | Browser speech synthesis | Voices depend on the browser and OS | Shared | NOT RUN |
| Audio recording (voice for Naam Jap) | expo-audio | Browser MediaRecorder via expo-audio | Saving "own voice" needs a synchronous file copy and reports "could not keep" on web | Partial | NOT RUN |
| Mera Bhajan record / upload / generate | Native + cloud | Not supported on web | Closed module (no changes); hidden on production web (nav and Home entries removed, direct routes redirect to Home); available only in development/staging builds | Excluded | Verified in a production-env build, mocked backend |
| Local reminders (Sankalp) | expo-notifications | Hidden on web | Browsers cannot schedule notifications for a closed tab | Unavailable | VERIFIED hidden by guard (no crash) |
| Push notifications | Expo push (FCM/APNs) | Not built | Web Push needs a service worker, VAPID keys and a new sender in `send-push` (backend change, needs separate approval) | Not built | n/a |
| Notification inbox | SQLite | Same | Fills only from in-app events on web | Shared | Screen loads |
| Share / export | expo-sharing | Web Share API where present | Not in every desktop browser | Shared | NOT RUN |
| Clipboard | expo-clipboard | navigator.clipboard | HTTPS | Shared | NOT RUN |
| Haptics, app icon switching, bhajan engine, OTA updates | Native | Not applicable or no-op | n/a | n/a | Screens load, no crash |
| Heartbeat | Supabase RPC | Same code; reports platform `other` | Web installs count as `other` | Shared | NOT RUN |
| Languages (en/hi/gu/hinglish), themes | i18n, tokens | Same | Fonts load from the bundle | Shared | Hindi VERIFIED (and persists). Gujarati, Hinglish, other themes NOT RUN |
| Tabs / swipe pager | pager-view | Same navigator; bottom bar | Swipe not exercised; Phase B replaces with a sidebar | Shared | Tabs navigate |
| Layout | Mobile | Stretched mobile layout | Phase B | Not started | Renders at 1920/1440/1024/768/390 without errors |

## Results
- Typecheck clean. App tests 492 pass, 0 fail. Design-token tests 10 pass.
- Lint: my new web files are clean. 4 errors remain in `BrandSplash.tsx` and warnings in two other files; none are in files changed here (pre-existing).
- Native regression: Android and iOS Metro bundles build (4917 / 4919 modules) and contain none of the web adapters. NOT RUN: a full native build on a device or emulator, and the native location, sign-in and file flows on a phone. The location code was refactored (driver split, same calls); only unit-level and bundle-level checks cover it.
- Web bundle: about 7.3 MB main chunk plus a 1.1 MB entry (unminified measure of the static export, not tuned). Optimisation is Phase B/C work.
- Browsers tested: Chrome 159 only.

## Screenshots
`docs/screenshots/web-phase-a/`: welcome, login, home, Parikrama recording with map, profile photo after reload, Hindi, QR camera, and home/seva at five widths.

## Needs the owner (nothing was changed outside the app)
1. Google sign-in on web: add the site's address to the Google web client's "Authorized JavaScript origins".
2. A test account for end-to-end checks of real data on web.
3. Decide Web Push (separate approval, backend change) and Apple on web (Apple Services ID).

## Not done in Phase A
Dynamic routes with real ids (`/journey/[id]`, `/shravan/[id]`, `/community/[id]` etc.), Safari/Firefox, accessibility audit, performance tuning, offline/PWA, real-data checks.

## Phase B additions

- Web shell and design system: `docs/WEB_DESIGN_SYSTEM.md`. Redesigned: Home, Meri Braj Yatra, Braj Shravan (Chrome only; screenshots in `docs/screenshots/web-phase-b/`).
- Session storage review: Supabase sessions are kept by `src/web/secure-store.ts` (AES-GCM; the key is a non-extractable CryptoKey in IndexedDB; ciphertext in `localStorage`). This stops casual reading of storage and copying the stored value to another browser, but it cannot defend against script running in the page, and unlike the phone keystore it is per-origin and cleared with site data. Recommended on deployment: strict Content-Security-Policy (no inline script, allow only the Supabase, Google sign-in and map tile origins), HTTPS only, no third-party scripts.
- Bundle: main JS chunk 4.16 MB (0.98 MB gzip) after the icon subset; maplibre-gl 1.04 MB loads only when a map is shown; sqlite wasm 641 KB. Not yet done: route-level splitting of the i18n resources (about 0.6 MB) and the Atlas data.

## Phase B+ additions

| Area | Status |
|---|---|
| Modal dialogs (Yatra location, Shravan audio language, all `BottomSheet` users) | Verified in Chrome with mocked backend: centred card on desktop, bottom sheet at phone width, Escape closes |
| Profile popover, sidebar, language and theme menus | Verified in Chrome, mocked backend |
| Keyboard navigation (skip link, tab order, focus outline) | Verified in Chrome for shell and menus; no screen-reader audit |
| Reduced motion | Verified: all web animations off under `prefers-reduced-motion: reduce` |
| Languages (en, hi, gu, hinglish) and themes (default, Shyam, Diwali) | Visual check on Home / Yatra / Shravan at 1440 px; other festival themes and widths not rechecked |
| Shravan audio on web | NOT TESTED with real speech output; controls limited to play/stop/previous/next |
| Native regression | Android and iOS bundles build; no web-only code in them; not run on a device |
| Safari, Firefox, mobile browsers, Lighthouse, real account | NOT RUN |
| Browser wording (replaces "this phone" in shared strings shown by Home, Yatra, Shravan) | Applied by the web build only, four languages; other screens still use phone wording until Phase C |
| Yatra recording layout (Pause / Finish above the fold at 1440x900 and 390x844) | Verified in Chrome with simulated GPS (mocked backend); real GPS accuracy and background behaviour NOT RUN on web |
| Map loading state | Verified (tiles unreachable on the test machine); tile-loaded rendering NOT RUN |

## Phase C update
Redesigned for the browser (Chrome verified only): sign-in and onboarding, Explore and towns, Profile, Settings, Notifications, Shravan detail screens, Yatra journeys, Passport, Sankalp, Parivar and the Seva directory screens. Wrapper only: Bhakti, Seva register/manage/admin. Unchanged phone layout: Atlas, Bhajan (not offered on production web), developer screens. QR scanning needs Chrome or Edge (BarcodeDetector) over HTTPS; elsewhere the manual code field is used. Safari and Firefox: NOT RUN.
