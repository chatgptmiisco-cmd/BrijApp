# Web Phase C implementation inventory

Date: 2026-12-27. Status: **inventory only. Nothing in Phase C is implemented.** Prepared by reading `apps/mobile/src/app` (every route file), `web/shell/nav-items.ts`, `docs/WEB_DESIGN_SYSTEM.md`, `docs/WEB_COMPATIBILITY_MATRIX.md` and `docs/KNOWN_LIMITATIONS.md`. Admin and portfolio apps are out of scope.

Phase C must cover the entire signed-in web app. Phase B/B+ redesigned only 3 screens; everything else renders inside the web shell as the phone layout in a 780 px column (`isWideRoute` in `web/shell/nav-items.ts` returns true only for `/home`, `/yatra`, `/shravan`, `/`).

## 1. Status vocabulary

- **REDESIGNED**: has a `*.web.tsx` route file and a `*WebScreen.tsx` feature file using `src/web/ui`.
- **MOBILE-IN-SHELL**: the phone screen unchanged, shown in the shell's 780 px readable column. Works, but is a stretched phone layout.
- **Needs dedicated desktop layout**: Y/N is my judgement of how badly a phone layout fits at 1100+ px. "N" means a light wrapper (WebPage + WebHero/SectionHead, wider gutters) is enough.
- **Web verification**: only Phase A checked these with a fake-Supabase harness; per the matrix, most of the screens below have never been exercised in a browser with real data. "Renders without errors at five widths" was only claimed for Home and Seva.

## 2. Existing reusable pieces

Web UI (`src/web/ui`): `WebPage`, `Grid`/`Span`, `Panel`, `WebHero`, `ModuleCard`, `ImageCard`, `SectionHead`, `WebButton`, `Arch`, `Reveal`, `WebDialog`, `Popover`, `WebPressable`/`WebLink`, `tracking.ts`, `breakpoints.ts`. Shell: `WebShell.web.tsx`, `nav-items.ts`, `BottomSheet.web.tsx` (desktop dialog / mobile sheet).

Phone components already web-safe and reusable (per design-system doc): `SkeletonLoader`, `FilterChips`, `SearchField`, `ListGroup`, `EmptyState`, `FormInput`, `PressableScale`, `TownArt`, `AppText`, `Buttons`, `Toggle`, `SegmentedControl`, `StatusPill`, `ConfirmationDialog`, `ActivityDock`. Exported pieces of Phase B screens: `StartPanel`, `ActiveJourney`, `StatsCard` (Yatra, with `mapHeight`), Shravan story cards and `MiniPlayerBar` (`ShravanScreens.tsx`).

Components Phase C will need that do not exist yet (candidates): `WebFormPage` / split-pane auth frame, `WebListDetail` (master-detail two-pane), `WebTabs` (underlined desktop tabs), `WebTable` (admin-style lists for seva manage), `WebStat` tile, `WebEmpty`, `WebMapPanel` (wraps `src/web/maplibre.tsx` with side list), `WebPlayerBar` (desktop full-width player). Treat as proposals.

## 3. Route inventory

Route files: 73 screen routes (excluding 14 `_layout.tsx` files). Feature file is where the screen component lives. Size: S = under a day, M = 1 to 3 days, L = 3+ days (including artwork review and verification across 4 languages and themes).

### 3.1 Entry, splash, not-found

| Route | File | Feature / component | Status | Dedicated layout? | Reuse | Artwork | Web limits | Size |
|---|---|---|---|---|---|---|---|---|
| `/` | `app/index.tsx` | `splash/splash-state` redirect | logic only, no UI | N | none | none | none | S |
| `/splash` | `app/splash.tsx` | `splash/BrandSplash` (shell hidden here) | MOBILE-IN-SHELL | N (centered, full-viewport scaling check) | `BrandMark` | brand mark only | 4 lint errors pre-existing in `BrandSplash.tsx` | S |
| `*` not-found | `app/+not-found.tsx` | `components/art/Art`, `States` | MOBILE-IN-SHELL | N (WebPage + hero) | `WebHero`, `WebButton` | one 404 illustration (optional) | none | S |

### 3.2 Onboarding (shell hidden on these routes via `bare` in `WebShell.web.tsx`)

| Route | File | Feature / component | Status | Dedicated? | Reuse | Artwork | Web limits | Size |
|---|---|---|---|---|---|---|---|---|
| `/welcome` | `(onboarding)/welcome.tsx` | `onboarding/OnboardingFrame`, `components/art/Art` | MOBILE-IN-SHELL | Y: full-bleed split screen, art left, content right | `WebHero` pattern, `WebButton` | landscape hero (Radha-Krishna / Braj dawn), 16:9 at 1920 | none | M |
| `/intro` | `(onboarding)/intro.tsx` | `OnboardingFrame`, `IntroArt`, `guide/WelcomeStory` | MOBILE-IN-SHELL | Y: story carousel in a centered card with side art | `Reveal`, `Panel` | 3-5 story panels | none | M |
| `/language` | `(onboarding)/language.tsx` | `onboarding/LanguageCards` | MOBILE-IN-SHELL | Y: 4 language cards in a row | `Grid`, `ImageCard` | none (script specimens) | none | S |
| `/start` | `(onboarding)/start.tsx` | `OnboardingFrame`, `Buttons` | MOBILE-IN-SHELL | N | `WebButton` | reuse welcome art | none | S |

Shared: `OnboardingFrame` is the one place to adapt; all four screens inherit. Expect one frame change plus four small edits.

### 3.3 Auth (shell hidden)

| Route | File | Feature / component | Status | Dedicated? | Reuse | Artwork | Web limits | Size |
|---|---|---|---|---|---|---|---|---|
| `/login` | `(auth)/login.tsx` | `auth/AuthScreens` `LoginPhoneScreen` | MOBILE-IN-SHELL | Y: split-pane (art left, form right) | `FormInput`, `WebButton` | portrait hero | Phone OTP needs SMS provider (matrix); Google web via GIS needs owner's authorised origin, NOT RUN; Apple not offered on web (`apple-sdk.ts`) | M |
| `/login-email` | `(auth)/login-email.tsx` | `LoginEmailScreen` | MOBILE-IN-SHELL | uses the same split frame | same | same | real Supabase NOT RUN | S |
| `/signup` | `(auth)/signup.tsx` | `SignupScreen` | MOBILE-IN-SHELL | uses split frame | same | same | same | S |
| `/verify` | `(auth)/verify.tsx` | `VerifyCodeScreen` | MOBILE-IN-SHELL | uses split frame (OTP boxes: paste support) | same | same | same | S |
| `/reset-password` | `(auth)/reset-password.tsx` | `ResetPasswordScreen` | MOBILE-IN-SHELL | uses split frame | same | same | email link landing needs verifying on the web origin | S |

All five are in one 625-line file, so a single `AuthFrame.web` plus a `*.web.tsx` wrapper covers them. Logic stays.

### 3.4 Tabs

| Route | File | Feature / component | Status | Dedicated? | Reuse | Artwork | Web limits | Size |
|---|---|---|---|---|---|---|---|---|
| `/home` | `(tabs)/home.web.tsx` | `home/HomeWebScreen` | REDESIGNED | done | n/a | see Phase B+ artwork manifest | none new | done |
| `/yatra` | `(tabs)/yatra.web.tsx` | `yatra/YatraWebScreen` | REDESIGNED | done | n/a | see manifest | foreground-only GPS; background location not possible; recording stops with tab/screen lock | done |
| `/explore` | `(tabs)/explore.tsx` | `explore/ExploreScreen` (217 lines) | MOBILE-IN-SHELL | Y: bento grid of towns, atlas, passport, festival shelf | `Grid`, `ImageCard`, `SearchField`, `SectionHead` | town photography and illustrations, explore header banner | none | M |
| `/parivar` | `(tabs)/parivar.tsx` | `parivar/ParivarScreens` `ParivarHub` | MOBILE-IN-SHELL | Y: communities list plus events side column | `Grid`, `Panel`, `ListGroup` | community and event covers, sangat illustration | push for event reminders unavailable; real data NOT RUN | M |
| `/profile` | `(tabs)/profile.tsx` | `profile/ProfileScreen` (507 lines) | MOBILE-IN-SHELL | Y: two-column (identity card + sections) | `Panel`, `ListGroup`, `Avatar` | profile cover banner (optional) | profile photo stored in browser IndexedDB, not on disk; Google/Apple link state; account deletion flow (web deletion URL not built) | M |

`(tabs)/_layout.web.tsx` already replaces the pager (Slot, tab bar height 0).

### 3.5 Explore / towns / temples / presence

| Route | File | Feature / component | Status | Dedicated? | Reuse | Artwork | Web limits | Size |
|---|---|---|---|---|---|---|---|---|
| `/brij-towns` | `app/brij-towns.tsx` | `presence/TownScreens` `BrijTownsScreen` | MOBILE-IN-SHELL | Y: town card grid + map toggle | `ImageCard`, `Grid`, `TownArt`, `WebMapPanel` | one photograph or illustration per town (49 curated places per town live in Supabase) | basemap from OpenFreeMap | M |
| `/town` | `app/town.tsx` | `TownScreen` | MOBILE-IN-SHELL | Y: hero, places grid, mini-map, side facts | `WebHero`, `ImageCard`, map panel | town hero (photo) plus place thumbnails | same | M |
| `/temple` | `app/temple.tsx` | `TempleScreen` | MOBILE-IN-SHELL | Y: gallery + detail + visit/passport CTA | `WebHero`, `Panel` | temple photography (authentic only) | share via Web Share where present | M |
| `/nearby` | `app/nearby.tsx` | `NearbyScreen` | MOBILE-IN-SHELL | Y: map + list split | map panel, `ListGroup` | none | browser geolocation, foreground only, permission dialog already built for Yatra (reuse), no background | M |
| `/event/[id]` | `app/event/[id].tsx` | `parivar/ParivarScreens` `EventDetailsScreen` | MOBILE-IN-SHELL | N (detail page in wide column) | `WebHero`, `Panel` | event cover | reminder via notifications unavailable on web | S |
| `/community/[id]` | `app/community/[id].tsx` | `CommunityDetailsScreen` | MOBILE-IN-SHELL | Y (master-detail: feed + members) | `WebListDetail` | community cover | real data NOT RUN | M |
| `/settings/location-tracking` | `settings/location-tracking.tsx` | `presence/PresenceScreens` | MOBILE-IN-SHELL | N | settings pattern | none | background "nearby" tracking not possible on web: must explain, not offer a dead toggle | S |

Dynamic routes (`/town`, `/temple` take params) were never exercised in Phase A.

### 3.6 Yatra journeys (module root is redesigned; children are not)

| Route | File | Feature / component | Status | Dedicated? | Reuse | Artwork | Web limits | Size |
|---|---|---|---|---|---|---|---|---|
| `/journey/history` | `journey/history.tsx` | `yatra/JourneyScreens` `JourneyHistoryScreen` | MOBILE-IN-SHELL | Y: table / card grid with route thumbnails, year filter | `Grid`, `FilterChips`, `WebTable` | none (route thumbnails from data) | data local to browser profile (SQLite wasm) | M |
| `/journey/[id]` | `journey/[id].tsx` | `JourneyDetailScreen` | MOBILE-IN-SHELL | Y: large map + stats side panel + photos | map panel, `StatsCard`, `Panel` | none | map via maplibre-gl; photos in IndexedDB; export is share-as-text via Web Share/Clipboard; `ShareCardSheet` image card unverified | M |
| `/journey/review` | `journey/review.tsx` | `JourneyReviewScreen` | MOBILE-IN-SHELL | N | `Panel`, `FormInput` | none | same | S |
| `/journey/manual` | `journey/manual.tsx` | `ManualJourneyScreen` | MOBILE-IN-SHELL | N | `FormInput`, `WebDialog` | none | date/time pickers need browser-native check | S |

### 3.7 Shravan and Bhakti Sangrah (Bhakti Sangrah is a closed module: web layout wrapper only, logic closed)

| Route | File | Feature / component | Status | Dedicated? | Reuse | Artwork | Web limits | Size |
|---|---|---|---|---|---|---|---|---|
| `/shravan` | `shravan/index.web.tsx` | `shravan/ShravanWebScreen` | REDESIGNED | done | n/a | 50 story illustrations (manifest) | audio via HTML audio; no lock-screen controls | done |
| `/shravan/[id]` | `shravan/[id].tsx` | `ShravanScreens` story screen | MOBILE-IN-SHELL | Y: now-playing page, art left, transcript/text right | `WebHero`, `WebPlayerBar` | story illustration (large, 4:3) | audio and read-aloud (browser speech synthesis; voices vary); not exercised with real audio | L |
| `/shravan/player` | `shravan/player.tsx` | `ShravanScreens` player | MOBILE-IN-SHELL | Y (see above; merge treatment with `[id]`) | `WebPlayerBar` | same | same | M |
| `/shravan/history` | `shravan/history.tsx` | `ShravanScreens` | MOBILE-IN-SHELL | N | `ListGroup`, `Grid` | none | none | S |
| `/shravan/downloads` | `shravan/downloads.tsx` | `ShravanScreens` | MOBILE-IN-SHELL | N | `ListGroup` | none | downloads rely on `expo-file-system`; on web they land in IndexedDB (`web/file-system.ts`), not on disk: needs verification and clear copy | M |
| `/shravan/location` | `shravan/location.tsx` | `ShravanScreens` | MOBILE-IN-SHELL | N | `Panel`, map panel | none | foreground-only browser geolocation, no background coordinator ("cold background runtime has no Shravan consumers", known limitation) | S |
| `/bhakti` | `bhakti/index.tsx` | `bhakti/BhaktiGalleryScreen` (272) | MOBILE-IN-SHELL (also embedded in Shravan web tab) | Y: gallery grid (wrapper only, logic closed) | `Grid`, `ImageCard` | bhakti cover art per collection | none new | M |
| `/bhakti/[id]` | `bhakti/[id].tsx` | `BhaktiDetailScreen` (252) | MOBILE-IN-SHELL | Y: wrapper only | `WebHero`, `Panel` | per-item art | audio playback NOT RUN | M |
| `/bhakti/player` | `bhakti/player.tsx` | `BhaktiNowPlaying` | MOBILE-IN-SHELL | Y: wrapper only (`WebPlayerBar`) | `WebPlayerBar` | none | same | M |

`shravan/_layout.tsx` adds `MiniPlayerBar` at the bottom of every Shravan screen; on web this is a second player surface alongside `ActivityDock`. Needs reconciling in Phase C (one player strip, not two).

### 3.8 Passport

| Route | File | Feature / component | Status | Dedicated? | Reuse | Artwork | Web limits | Size |
|---|---|---|---|---|---|---|---|---|
| `/passport` | `passport/index.tsx` | `passport/PassportScreens` `PassportHome` | MOBILE-IN-SHELL | Y: stamp wall (grid of stamps) + progress | `Grid`, `Panel`, `WebStat` | stamp artwork per place (4 exist: banke-bihari, daan-ghati, krishna-janmabhoomi, mansi-ganga) | location-gated stamping is foreground only | M |
| `/passport/collection` | `passport/collection.tsx` | `CollectionScreen` | MOBILE-IN-SHELL | Y: filterable grid by town | `Grid`, `FilterChips` | stamp set | none | M |
| `/passport/place` | `passport/place.tsx` | `PlaceDetailsScreen` | MOBILE-IN-SHELL | Y: detail with map | `WebHero`, map panel | place photo | none | S |
| `/passport/history` | `passport/history.tsx` | `PassportHistoryScreen` | MOBILE-IN-SHELL | N | `ListGroup` | none | none | S |
| `/passport/scan` | `passport/scan.tsx` | `PassportScanScreen` | MOBILE-IN-SHELL | N (centered camera panel) | `Panel`, `WebDialog` | none | camera via getUserMedia plus BarcodeDetector: Chrome/Edge only, Safari/Firefox cannot scan; needs HTTPS; needs a manual-code fallback on web | M |

### 3.9 Sankalp

| Route | File | Feature / component | Status | Dedicated? | Reuse | Artwork | Web limits | Size |
|---|---|---|---|---|---|---|---|---|
| `/sankalp` | `sankalp/index.tsx` | `sankalp/SankalpScreens` `SankalpHomeScreen` | MOBILE-IN-SHELL | Y: goal cards grid + streak panel | `Grid`, `Panel`, `Progress` | mala/lotus motifs (icons exist), module banner | local reminders hidden on web (`expo-notifications` throws on web by design) | M |
| `/sankalp/new` | `sankalp/new.tsx` | `NewSankalpScreen` (long form) | MOBILE-IN-SHELL | Y: multi-step form as dialog or two-column stepper | `FormInput`, `WebDialog`, `WebFormPage` | none | reminder options must be hidden or explained | M |
| `/sankalp/[id]` | `sankalp/[id].tsx` | `SankalpDetailScreen` | MOBILE-IN-SHELL | Y: progress ring + log + calendar side by side | `Panel`, `WebStat` | none | "own voice" for Naam Jap: MediaRecorder, copy returns "could not keep" on web (matrix: Partial, NOT RUN) | L |

Sankalp is the largest feature (1,917 lines incl. services); reminder UI must be tested with notifications unavailable.

### 3.10 Seva (module is behind a server flag; production shows a plain "not available" screen until the owner approves; see `seva/_layout.tsx` and `docs/SEVA_DIRECTORY.md`)

| Route | File | Feature / component | Status | Dedicated? | Reuse | Artwork | Web limits | Size |
|---|---|---|---|---|---|---|---|---|
| `/seva` | `seva/index.tsx` | `seva/SevaScreens` `SevaHub` | MOBILE-IN-SHELL | Y: category bento + featured NGOs | `Grid`, `ImageCard`, `SearchField` | category art (module tile exists), seva banner | none | M |
| `/seva/ngos` | `seva/ngos.tsx` | `OrgListScreen` | MOBILE-IN-SHELL | Y: filter sidebar + grid, map toggle | `FilterChips`, `Grid`, map panel | NGO logos (data) | none | M |
| `/seva/ngo` | `seva/ngo.tsx` | `OrgProfileScreen` | MOBILE-IN-SHELL | Y: profile with gallery, donate panel | `WebHero`, `Panel`, `WebDialog` | NGO imagery (data), media viewer | live donations disabled (known limitation); photo viewing via data | M |
| `/seva/donations` | `seva/donations.tsx` | `seva/SevaDonations` (234) | MOBILE-IN-SHELL | N (list) | `ListGroup` | none | payment sandbox/UI only | S |
| `/seva/media` | `seva/media.tsx` | `seva/SevaMedia` | MOBILE-IN-SHELL | N | `Grid`, lightbox | none | file picker -> `<input type=file>` via expo-image-picker (verified for profile photo, unverified here) | S |
| `/seva/requests` | `seva/requests.tsx` | `seva/SevaRequests` | MOBILE-IN-SHELL | N | `ListGroup` | none | none | S |
| `/seva/register` | `seva/register.tsx` | `SevaManageScreens` | MOBILE-IN-SHELL | N (wide form) | `WebFormPage`, `FormInput` | none | same | M |
| `/seva/manage` | `seva/manage.tsx` | `SevaManageScreens` | MOBILE-IN-SHELL | Y (table-like management) | `WebTable` | none | none | M |
| `/seva/admin` | `seva/admin.tsx` | `SevaManageScreens` | MOBILE-IN-SHELL | N (review queue; keep in app, not the admin console) | `WebTable` | none | none | S |

### 3.11 Mera Bhajan (closed module: web layout wrapper only, logic closed; the native engine must not be touched)

| Route | File | Feature / component | Status | Dedicated? | Reuse | Artwork | Web limits | Size |
|---|---|---|---|---|---|---|---|---|
| `/bhajan` | `bhajan/index.tsx` | `bhajan/HomeAndLibrary` `BhajanHomeScreen` | MOBILE-IN-SHELL | Y: wrapper only, library hero + create actions | `WebHero`, `Grid` | flute / bhajan hero | **Record, upload, generate: not supported on web** (matrix, "Excluded"); engine is native (`bhajan-runtime`). Web shows Bhajan in the sidebar and a Home card (`HomeWebScreen.tsx` line 171) even though the matrix says it is absent from production: see open question 1 | M |
| `/bhajan/library` | `bhajan/library.tsx` | `BhajanLibraryScreen` | MOBILE-IN-SHELL | Y: wrapper only (grid) | `Grid`, `ListGroup` | cover art per bhajan | playback NOT RUN | M |
| `/bhajan/[id]` | `bhajan/[id].tsx` | `BhajanDetailScreen` (293) | MOBILE-IN-SHELL | wrapper only | `WebHero`, `WebPlayerBar` | none | same | M |
| `/bhajan/record` | `bhajan/record.tsx` | `RecordScreen` (335) | MOBILE-IN-SHELL | N: on web show an "available in the phone app" panel, no layout work | `Panel`, `EmptyState` | none | microphone recording not supported on web for this module; do not enable | S |

### 3.12 Settings, notifications, profile editing

| Route | File | Feature / component | Status | Dedicated? | Reuse | Artwork | Web limits | Size |
|---|---|---|---|---|---|---|---|---|
| `/notifications` | `notifications.tsx` | `notifications/NotificationsInboxScreen` | MOBILE-IN-SHELL | Y: inbox list + preview pane | `WebListDetail` | none | fills only from in-app events; no push on web (backend change needed) | M |
| `/settings` | `settings/index.tsx` | `settings/SettingsScreens` `SettingsScreen` (272 lines for 4 screens) | MOBILE-IN-SHELL | Y: settings with left sub-nav | `WebListDetail`, `ListGroup` | none | app-icon, haptics rows not applicable | M |
| `/settings/theme` | `settings/theme.tsx` | `ThemeScreen` | MOBILE-IN-SHELL | Y: theme gallery (14 swatches, live preview) | `Grid`, `Panel` | theme/festival preview art | none | S |
| `/settings/language` | `settings/language.tsx` | `LanguageScreen` | MOBILE-IN-SHELL | N | `ListGroup` | none | none | S |
| `/settings/audio-language` | `settings/audio-language.tsx` | `AudioLanguageScreen` | MOBILE-IN-SHELL | N | `ListGroup` | none | none | S |
| `/settings/profile` | `settings/profile.tsx` | `profile/EditProfileScreen` | MOBILE-IN-SHELL | N (centered form) | `WebFormPage` | none | photo to IndexedDB (VERIFIED in Phase A) | S |
| `/settings/notifications` | `settings/notifications.tsx` | `settings/NotificationsScreen` | MOBILE-IN-SHELL | N | `Toggle` | none | push and local reminders not available: must show honest "not on web" state | S |
| `/settings/about` | `settings/about.tsx` | `profile/AboutScreen` | MOBILE-IN-SHELL | N | `Panel` | brand mark | none | S |
| `/settings/app-icon` | `settings/app-icon.tsx` | `app-icon/AppIconScreen` | native-only feature | hide on web | none | none | icon switching not applicable: hide route/row on web (currently "screens load, no crash") | S |
| `/settings/atlas` | `settings/atlas.tsx` | `atlas/AtlasScreen` (476), `atlas-data` | MOBILE-IN-SHELL. Braj Atlas is closed: web layout wrapper only, logic closed | Y: map-first split (list left, map right), wrapper only | map panel, `SearchField`, `FilterChips` | 15 atlas icon PNGs exist (`assets/atlas-icons`) | Atlas screen is NOT RUN on web (matrix: data call returns different shape in harness); big public dataset (1,305 entries) should be loaded page by page; route-level code split pending | L |
| `/settings/content` | `settings/content.tsx` | `content/ContentManager` | preview only | N | none | none | redirects to /home when not dev/staging (`previewFeaturesEnabled`); not part of production | S |
| `/settings/content-list` | `settings/content-list.tsx` | `ContentManager` | preview only | N | none | none | same | S |
| `/settings/content-edit` | `settings/content-edit.tsx` | `ContentManager` | preview only | N | none | none | same | S |
| `/settings/diagnostics` | `settings/diagnostics.tsx` | `diagnostics/DiagnosticsScreen` | internal only | N | none | none | redirects when `appEnv === 'production'` | S |

## 4. Platform limitations (consolidated, consistent with the matrix and known limitations)

- **Location**: foreground browser geolocation only; no background tracking, no foreground-service notification, no "nearby places" while the tab is closed (affects Yatra, Nearby, Passport stamping, Shravan location, location-tracking settings). Real GPS NOT RUN.
- **Maps**: `maplibre-gl` through `src/web/maplibre.tsx`; verified basemap, route line, markers; Atlas NOT RUN. OpenFreeMap has no uptime guarantee.
- **Audio**: HTML audio via `expo-audio`; no lock-screen or background controls; NOT RUN with real audio. Read-aloud uses browser speech synthesis (voices vary).
- **Recording / microphone**: Mera Bhajan record, upload and generate not supported on web (closed, excluded). Naam Jap own-voice saving partial.
- **Storage**: SQLite wasm, secure-store (AES-GCM, IndexedDB key), files in IndexedDB; all per browser profile, cleared with site data; journey photos not backed up (known limitation).
- **Push and reminders**: not built; `expo-notifications` is intentionally unavailable on web. Web Push needs a service worker, VAPID keys and a `send-push` change (backend, separate approval).
- **Auth**: Google via Google Identity Services (owner must add the origin to authorised JavaScript origins; NOT RUN); Apple not offered; phone OTP needs the SMS provider; real Supabase NOT RUN (no test account).
- **Camera / QR**: Chrome and Edge only (BarcodeDetector); HTTPS required.
- **Pickers**: image picker becomes a browser file input; verified for profile photo only.
- **Sharing / clipboard**: Web Share API where present, `navigator.clipboard` over HTTPS; not in every desktop browser. Share cards (`ShareCardSheet`) unverified.
- **Haptics, app icon, OTA updates, background fetch**: not applicable; no-ops, but rows should be hidden rather than shown dead.
- **Browsers**: only Chrome 159 tested. Safari and Firefox NOT RUN.
- **Not built yet**: PWA/offline, accessibility audit beyond keyboard/focus basics, route-level splitting of i18n and Atlas data (bundle: 4.16 MB main chunk).

## 5. Shared work that blocks many screens (do first)

1. `WebFormPage`, `WebListDetail`, `WebTabs`, `WebTable`, `WebStat`, `WebPlayerBar`, `WebMapPanel` primitives in `src/web/ui`.
2. A route-level generic fallback so that every un-redesigned screen at least gets WebPage gutters and a title (the wide-route check in `isWideRoute` is a whitelist; move to a per-route "layout: wide | readable | bare" registry in `nav-items.ts`).
3. One player surface for web (`ActivityDock` vs `MiniPlayerBar` in `shravan/_layout.tsx`).
4. Honest "not on web" states for reminders, push, background location, app icon, Bhajan recording.
5. Per-language and per-theme verification harness reuse (the Phase A fake-Supabase harness plus screenshot script).

## 6. Required artwork (summary; the full manifest is a separate deliverable)

Existing in repo: 8 banners, 4 decorative, 8 icon motifs, 2 place photos (Banke Bihari, Kusum Sarovar), 4 passport stamps, 3 story illustrations, tile paintings, 15 atlas icons, one Radha-Krishna miniature (`assets/images/braj`). Painted town scenes are in code (`TownArt`). The repo licence for the Radha-Krishna painting is unconfirmed (known limitation).

Phase C needs, beyond the Phase B+ manifest: onboarding/auth hero art (landscape 16:9 and portrait 4:5), per-town hero for every Brij town, temple photography (authentic only), the full stamp set for passport, community/event covers, Sankalp and Seva banners, 404 illustration, theme preview art, Bhakti collection covers. Authentic location photography must be separated from devotional illustration, no stock or placeholder imagery.

## 7. Proposed implementation sequence (waves)

1. **Wave 1: Foundations and gate screens (M-L).** Primitives from section 5, layout registry, honest "not on web" states, not-found and splash polish. Rationale: every later wave depends on these, and the first-run path (onboarding, auth) is what every new visitor sees. Includes onboarding (4 routes) and auth (5 routes) with the split-pane frame.
2. **Wave 2: Explore, towns, temples, nearby (L).** `/explore`, `/brij-towns`, `/town`, `/temple`, `/nearby`. Rationale: the Explore tab is the second primary destination and carries the heaviest artwork and map needs; confirms `WebMapPanel` early.
3. **Wave 3: Profile, settings, notifications (M).** `/profile`, `/settings/*`, `/notifications`. Rationale: the shell already links Profile, Settings and Notifications in the top bar and sidebar; mostly forms and lists, low risk, high coverage (14 routes).
4. **Wave 4: Shravan depth and player (L).** `/shravan/[id]`, `/shravan/player`, history, downloads, location; Bhakti routes as wrapper only (logic closed). Rationale: continues the already redesigned module; settles the single player surface.
5. **Wave 5: Yatra depth (M).** `/journey/history`, `/journey/[id]`, review, manual. Rationale: Yatra root is done; its children are the most natural next step and reuse map panel and stats.
6. **Wave 6: Passport and Sankalp (L).** Passport (5), Sankalp (3). Rationale: both are flagged modules with visual identity (stamps, mala) and need their artwork supplied; Sankalp carries the reminder/own-voice limits.
7. **Wave 7: Parivar (M).** `/parivar`, `/community/[id]`, `/event/[id]`. Rationale: depends on real data and moderation behaviour; schedule after the data account is available.
8. **Wave 8: Seva (M-L).** 9 routes. Rationale: server-flagged and not yet released in production; build last among the user modules so it can follow the owner's release decision.
9. **Wave 9: Atlas and Mera Bhajan (L, wrapper only).** `/settings/atlas` and `/bhajan/*`. Rationale: both closed modules; web layout wrappers only, logic untouched; Atlas is large (map-first, 1,305 entries) and needs a real-data test.
10. **Wave 10: Hardening.** Safari and Firefox pass, real-account end-to-end, accessibility audit, route-level code split, performance, reduced motion in all new screens, 4 languages by 14 themes screenshot sweep.

## 8. Count summary

| Measure | Count |
|---|---|
| Total screen routes (excluding `_layout.tsx`) | 73 |
| Redesigned for web | 3 (`/home`, `/yatra`, `/shravan`) |
| Mobile layout inside shell (not yet redesigned) | 70 |
| of which need a dedicated desktop layout | about 42 (my judgement; see below) |
| of which need only light WebPage wrapping, form centering or hiding | about 28 |
| Dev/internal-only or native-only routes among these | 5 (`settings/content`, `content-list`, `content-edit`, `diagnostics`, `app-icon`) |
| Closed-module routes (wrapper only, logic closed) | 8 (Bhajan 4, Bhakti 3, Atlas 1) |
| Layout files (`_layout.tsx`) | 14 |

The breakdown of "dedicated": Explore, Parivar, Profile (3); towns, town, temple, nearby (4); community (1); notifications (1); journey history and detail (2); passport index, collection, place (3); sankalp 3; seva index, ngos, ngo, manage (4); settings index and theme (2); shravan [id], player (2); bhakti 3; bhajan index, library (2); atlas (1); login, signup (2, with other auth screens inheriting the frame); onboarding welcome, intro, language (3). This gives about 42 when the routes that inherit a shared frame are included. Treat these numbers as planning estimates, not measurements.

## 9. Open questions for the owner

1. **Bhajan on web.** The matrix says Mera Bhajan is "offered only in development/preview builds, so absent from production", but the web sidebar (`MODULE_NAV` in `nav-items.ts`) and Home (`HomeWebScreen.tsx` line 171) show it unconditionally and `bhajan/` routes have no gate. Should web show a read-only Bhajan library, a "use the phone app" panel, or nothing?
2. **Seva release.** Seva stays behind the server flag until you apply the migration and approve release. Build its web screens now or after the release decision?
3. **Seva admin and manage screens on web.** Keep them in the signed-in app, or leave all moderation to the admin console?
4. **Apple sign-in on web.** Needs an Apple Services ID and return URL; offer it or leave Google and email only?
5. **Web Push.** Backend change in `send-push`; approve as a separate project, or leave reminders and push phone-only?
6. **Real account.** A test account is still needed to verify any real-data screen (Parivar, Seva, Passport, Sankalp). Without it Phase C can only be mocked-backend verified.
7. **Browser support target.** Chrome/Edge only, or Safari and Firefox too? This decides the QR scanner fallback and the BarcodeDetector gap.
8. **Artwork scope.** Should every Brij town and temple get its own authentic photograph, or are painted illustrations acceptable for towns where photography is not supplied?
9. **Dev-only routes** (`settings/content*`, `diagnostics`): confirm they stay hidden from web production.
10. **Wave order.** Confirm that onboarding/auth goes first (first impression) rather than the Explore tab.

## Update after Phase B+ round 2

- The Mera Bhajan question is answered in code: production web hides it (navigation, Home, direct routes); development and staging keep it. Phase C only needs the web wrapper if the owner later enables it on web.
- Seva tiles on Home follow the module flag; the Seva screens themselves are unchanged and still need their Phase C layouts once the release decision is made.

## Phase C coverage report (route by route)

Status key: **WEB** = dedicated browser layout; **WRAP** = native screen inside a centred web frame (layout not redesigned); **NARROW** = native phone layout in the readable column; **HIDDEN** = not offered on the web. All of it is verified only with a faked Supabase backend, in Chrome, on one machine. Real account, live data, audio, GPS, Safari and Firefox are NOT RUN.

| Area | Route | Status | Notes |
|---|---|---|---|
| Gate | `/welcome`, `/language`, `/intro`, `/start` | WEB | split layout from 900 px (art left, step right); phone layout below |
| Gate | `/login`, `/login-email`, `/signup`, `/verify`, `/reset-password` | WEB | same split frame; `AuthFrame` hides its banner in the split; auth logic untouched |
| Primary | `/home`, `/yatra`, `/shravan` | WEB | approved in Phase B+ |
| Explore | `/explore`, `/brij-towns`, `/town`, `/temple`, `/nearby`, `/event/[id]` | WEB | map panel (`WebMapPanel`), sticky side panels; temples have no coordinates, no temple photos exist |
| Profile | `/profile` | WEB | identity card plus stats, quick links, preferences |
| Settings | `/settings`, `/settings/theme`, `/language`, `/audio-language`, `/profile`, `/notifications`, `/about`, `/location-tracking`, `/app-icon` | WEB | shared `SettingsWebFrame` (section list left); notifications, location tracking and app icon show honest "not in the browser" states |
| Settings | `/settings/atlas`, `/settings/content*`, `/settings/diagnostics` | NARROW | atlas is a closed module (wrapper not done, see below); the others are developer-only |
| Inbox | `/notifications` | WEB | list plus reading pane; no push on web |
| Shravan | `/shravan/[id]`, `/player`, `/history`, `/downloads`, `/location` | WEB | editorial reading page, history timeline, honest downloads state; one now-playing surface (`shravan/_layout.web.tsx` drops `MiniPlayerBar`) |
| Bhakti | `/bhakti`, `/bhakti/[id]`, `/bhakti/player` | WRAP | closed module: centred frame only |
| Yatra | `/journey/history`, `/journey/[id]`, `/journey/review`, `/journey/manual` | WEB | master-detail history with map, map-first detail, form pages |
| Passport | `/passport`, `/collection`, `/place`, `/history`, `/scan` | WEB | stamp wall, collection with side panel, scan with manual-code fallback |
| Sankalp | `/sankalp`, `/sankalp/new`, `/sankalp/[id]` | WEB | dashboard, template picker, counter view; reminders honestly unavailable |
| Parivar | `/parivar`, `/community/[id]` | WEB | hub with tabs and side column |
| Seva | `/seva`, `/seva/ngos`, `/ngo`, `/donations`, `/media`, `/requests` | WEB | behind the server flag; role checks unchanged |
| Seva | `/seva/register`, `/manage`, `/admin` | WRAP | native forms and moderation cards in a centred frame |
| Bhajan | `/bhajan`, `/library`, `/[id]`, `/record` | NARROW | hidden on production web (redirect to `/home`); development and staging keep the phone layout, wrapper not done |
| Other | `/splash`, `+not-found` | unchanged | bare / default |

Counts (hand-counted, plus or minus 2): 73 screen routes; about 54 WEB, 6 WRAP (3 Bhakti, 3 Seva), 9 NARROW (atlas, 3 content, diagnostics, 4 Bhajan), 2 unchanged (splash, not-found).

### Phase C implementation notes
- Layout registry: `WIDE_PREFIXES` and `NARROW_EXCEPTIONS` in `src/web/shell/nav-items.ts`. A route is wide only if its prefix is listed and it is not an exception.
- Per-module browser strings: `src/web/copy/<module>.ts` (keys `web.<module>.*`, four languages), applied by `applyModuleCopy` from `applyWebCopy`; native resources are untouched.
- New primitives in `src/web/ui`: `WebTabs`, `WebStat`, `WebEmpty`, `WebListDetail`, `WebFormPage`, `WebTable`, `WebMapPanel`, `WebChoice`, `WebPageHead`, plus `gate-context.ts` and `shell/GateLayout.web.tsx`.
- Web screens live in `features/*/…Web*.tsx` and are imported by `*.web.tsx` route files. Native files only gained `export` keywords, except the small `useGateSplit` branches in `AuthParts.tsx` and `(onboarding)/welcome.tsx` (no effect outside the web split).
- Duplicated logic to keep in step with native: account deletion (settings index), profile edit and notifications load/save, review/manual journey save, journey delete, new sankalp submit, QR save, temple "I visited" save.
- **Expo Router bundles `*.web.tsx` into native builds.** Its native context regex matches `.web` files, so every browser screen was being compiled into the Android and iOS bundles (dead code; Android grew from 4920 to 5024 modules). `metro.config.js` now resolves `*.web` route files under `src/app` to an empty module on native. Android 4920 modules, iOS 4922, no web screens in either bundle.

### Completion round (supersedes the earlier "wrapper only / narrow" notes above)

**Status of the routes that were open at the end of the first Phase C pass**

| Route(s) | Web presentation now | Notes |
|---|---|---|
| `/settings/atlas` | Map-first split workspace (filters, results/detail panel, map) from tablet width; phone width keeps the native screen (`AtlasWebScreen.tsx`) | Gate `atlasEnabled()` unchanged. Atlas data hooks/services untouched. |
| `/bhakti` | Library with filter panel and sticky "Now playing" panel (`BhaktiWebLibrary.tsx`) | Same queries and cards as native. |
| `/bhakti/[id]`, `/bhakti/player` | Native screens in a reader-width frame | Wrapper only: toolbar and mini-player are positioned inside the screen. |
| `/bhajan` index, library | Desktop pages (`BhajanWebScreens.tsx`), **dev and staging only** | Production web still redirects to Home (`bhajan/_layout.web.tsx`, covered by `route-compat.test.ts`). |
| `/bhajan/record`, `/bhajan/[id]` | Native screens in a 780 px column (dev/staging) | Need microphone and on-device engine. |
| `/settings/content`, `content-list`, `content-edit` | Card grid, `WebTable` list; edit form is the native screen in a column | `previewFeaturesEnabled()` redirect kept. English only, as native. |
| `/settings/diagnostics` | Two tables plus audio test (`DiagnosticsWebScreen.tsx`) | "Not in production" redirect kept. |
| `/seva/register`, `/seva/manage`, `/seva/admin` | Native screens in a centred frame | Intentionally not redesigned: single large components with role/moderation logic. `/seva/admin` still shows raw organisation ids and patch keys (native `AdminScreen`); reasons have labels. |

`NARROW_EXCEPTIONS` in `src/web/shell/nav-items.ts` is now empty; `/bhajan` was added to the wide prefixes. All 73 routes are accounted for in the table above and in the earlier coverage table.

**Atlas crash (cause established):** the `/settings/atlas` blank page was `Cannot read properties of undefined (reading 'find')` at `AtlasScreen.tsx` (`meta?.regions.find`). The verification harness answered the `atlas_meta` RPC with `[]`; `useAtlasMeta` accepts any truthy response. With a real-contract `atlas_meta` object (fixture) the page loads with no errors. It is therefore a test-harness limitation, not a browser incompatibility. Robustness gap left as is (closed module): the native `AtlasScreen` would still blank on a malformed meta response. The web wrapper shows a retryable error instead.

**Duplicated business logic (now one implementation).** Each behaviour has a pure `*-actions.ts` (injected owner/db/clock/uuid, unit-tested under node:test) and a thin `*-service.ts`; native and web screens call them:
account deletion (`settings/delete-account-*`), profile edit (`profile/profile-edit-*`), notifications inbox (`notifications/inbox-*`), journey save/delete (`yatra/journey-*`), sankalp goal form (`sankalp/goal-form.ts`), QR save (`passport/qr.ts` `registerScan` + `scan-service.ts`), temple visit (`passport/visit-*`). 27 new tests. Native changes were mechanical call swaps. Left separate on purpose: avatar pick/remove UX, navigation targets after save/delete, camera/detector code.

**Fixes from the populated-state audit:** Parivar highlighted for `/event/*`; sankalp jap card fits its card; avatar placeholder shows initials/icon; passport tiles equal size; Yatra distance fits its ring; journey history shows all three stats on phones; plurals; locale-aware dates (`src/web/format.ts`, Seva donations/requests); contact buttons wrap; mobile page titles wrap to two lines and the browser tab title follows the route; shared "phone" wording is rewritten for the browser in all four languages (`src/web/copy/device-wording.ts`, web build only).

**The "51 px Yatra overflow" at 1440:** investigated in the DOM; the document is exactly 1440 px wide with no scrollable container. The only nodes past the right edge are decorative SVG shapes inside the clipped hero. Not a layout defect; no change made.

**Verification in this round (one run each, not repeated):** `tsc --noEmit` clean; `npm test` 523 pass / 0 fail (includes `src/web/route-compat.test.ts`); web export 2624 modules, Android 4932, iOS 4934, all succeeded; native Hermes bundles contain none of the web screens (Atlas/Bhakti/Bhajan/Content/Diagnostics web screens, GateLayout, SettingsWebFrame, WebAvatar, maplibre-gl). ESLint: see DEVELOPMENT_PROGRESS.

**Verified with MOCKED backend only** (fixtures in the QA scratch harness, not in the repo): empty and populated states of journeys, Seva, Parivar, notifications, passport, sankalp, profile, story history at 1440 and 390 px, before the final UI fixes. The final UI fixes themselves were NOT re-screenshotted.

**NOT RUN:** the final fixes in a browser; six-width re-sweep; real Supabase account and data; real audio, GPS, map tiles; Safari/Firefox; real phones; native device regression; Bhakti tables under fixtures; Atlas map/list modes beyond the landing view.
