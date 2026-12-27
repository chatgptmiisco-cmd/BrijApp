# Mera Brij web design system (Phase B)

The browser version of the app has its own presentation layer. It lives in `apps/mobile/src/web/` and in `*.web.tsx` route/screen files, so it is never loaded by the Android or iOS app (see "Isolation"). It reuses the app's stores, hooks, services, translations and theme; only the layout and the web-only components are new.

## Identity

Not a widened phone app and not an admin dashboard. The web shell uses an editorial look: a deep brand-wash sidebar, a serif display face (Lora for Latin, Noto Serif for Devanagari/Gujarati) at large sizes, gold small-caps kickers, image-led cards, and generous spacing. All colours come from the active theme (`useTheme()`), so the 4 base themes, the 10 festival themes and "Festival themes" automatic mode all work.

Imagery: only artwork already in the repo (owner-supplied Radha-Krishna paintings, painted story pictures, in-code painted town scenes, module paintings). There are no photographs of sacred places in the repo apart from two (Banke Bihari, Kusum Sarovar) that the web screens do not show; no stock or generated imagery was added. Town cards use the same painted-style scenes as the phone app and carry no claims about the place.

## Breakpoints (`web/ui/breakpoints.ts`)

| Class | Width | Shell | Grid columns |
|---|---|---|---|
| mobile | < 768 | top bar + bottom navigation + drawer (menu button) | 1 |
| tablet | 768 - 1099 | icon-rail sidebar (84 px), top bar | 2 |
| desktop | 1100 - 1439 | full sidebar (272 px, collapsible to the rail), top bar | 3 |
| wide | >= 1440 | as desktop | 4 |

Content is a centred column up to 1280 px (`WebPage`). Screens not yet redesigned are held to a 780 px readable column instead of stretching (`isWideRoute` in `web/shell/nav-items.ts`).

## Shell (`web/shell/`)

- `WebShell.web.tsx` wraps the router's `Stack` in `app/_layout.tsx`. `WebShell.tsx` is a pass-through used by native builds.
- Hidden on splash, onboarding and sign-in routes.
- Sidebar: 5 tabs, 5 modules (Shravan, Passport, Sankalp, Seva, Bhajan), Notifications, Settings. Items for modules switched off by the server flags are hidden. Active item: tinted fill + gold bar + `aria-current="page"`. Collapse state persists in `localStorage` (`mera-brij.sidebar-collapsed`).
- Top bar: page title (translated), theme menu (all 14 choices, from the real preference store), language menu (hi / en / hinglish / gu), notifications, profile.
- Bottom bar (mobile): the 5 tabs with labels. Drawer: every destination.
- `(tabs)/_layout.web.tsx` replaces the pager and the floating tab bar with a plain `Slot` and reports a tab-bar height of 0.
- Recording / now-playing strip (`ActivityDock`) is a normal row of the shell layout under the page, never an overlay. This fixes the strip covering Pause and Finish on Yatra.
- Keyboard: skip link is the first tab stop; every control has a visible focus ring; menus and the drawer close on Escape; navigation items are real `<a href>` links (`WebLink`), so ctrl/cmd-click opens a new tab.
- Reduced motion: card hover/zoom is CSS transition only and the page animations come from the same `useMotion`/`useEntering` hooks as native (which honour the OS setting).

## Components (`web/ui/`)

| Component | Purpose |
|---|---|
| `WebPage` | scrolling page, centred column, responsive gutters, soft top wash |
| `WebHero` | image-led hero: kicker, serif headline, body, actions, optional glass `aside`; picture fades into the wash via a mask |
| `SectionHead` | kicker + serif title + subtitle + "view all" link |
| `ImageCard` | destination card: full-bleed art node, bottom veil, title/eyebrow/meta, hover lift + zoom |
| `ModuleCard` | tinted module card with painting, icon disc, title, one line |
| `Panel` | raised content surface |
| `Grid` / `Span` | measured equal-width responsive grid (cells keep pixel widths) |
| `WebButton` | `primary`, `gold`, `glass`, `quiet`; hover lift, focus ring, disabled |
| `WebPressable` / `WebLink` | hover/focus state; anchor with router navigation |
| `Popover` | anchored menu with outside-click and Escape |
| `tracking.ts` | letter-spacing only for Latin-script languages (it breaks Devanagari/Gujarati conjuncts) |

Existing shared components are reused where they already work in a browser: `SkeletonLoader`, `FilterChips`, `SearchField`, `ListGroup`, `EmptyState`, forms (`FormInput`), `BottomSheet` (still the phone sheet; a desktop dialog/drawer variant is not built yet). Media player: the story player screens are unchanged (Phase C).

## Redesigned screens

| Screen | File | Notes |
|---|---|---|
| Home | `features/home/HomeWebScreen.tsx` (`app/(tabs)/home.web.tsx`) | hero with the one primary action from real Yatra state, live recording panel, your dashboard + nearby, 6 module cards, towns of Brij |
| Meri Braj Yatra | `features/yatra/YatraWebScreen.tsx` (`app/(tabs)/yatra.web.tsx`) | the phone screen's own `StartPanel` / `ActiveJourney` / `StatsCard` (exported, with an optional `mapHeight`) in a two-column layout; history and manual-journey links; destinations |
| Braj Shravan | `features/shravan/ShravanWebScreen.tsx` (`app/shravan/index.web.tsx`) | hero with play + history, tabs (Stories / Bhakti Sangrah), search, region filters, featured story, continue listening, story grid with load more, location-based Shravan |

Every action of the phone screens remains reachable: start / pause / resume / finish / options, journey name, permission explanations, why-location sheet, guide offer and help, history, manual journey, story play/stop, open player, recent listen, history, location Shravan, Bhakti Sangrah, search and region filters.

## Isolation from native

- Web-only files: `src/web/**`, `*.web.tsx`. Metro resolves `.web.tsx` only for the web platform.
- Shared files changed for reuse only by adding `export` and an optional `mapHeight` prop (`HomeScreen.tsx`, `YatraScreen.tsx`, `ShravanScreens.tsx`) and adding a `web.*` block of strings to the four language files.
- Expo Router's native route context still lists the `.web.tsx` route files and what they import (about 18 extra modules in the Hermes bundle), but they are never evaluated on a phone. Verified: Android and iOS `expo export` build; `maplibre-gl` and the shell's storage key do not appear in the native bundles.
- `lucide-react-native` is aliased on web to a generated subset (`src/web/lucide-subset.ts`, created by `scripts/prepare-web.mjs`, git-ignored). Native still uses the full package.

## Adding a web screen

1. Create `features/<module>/<Name>WebScreen.tsx` composing `WebPage`, `WebHero`, `SectionHead`, `Grid` and the module's existing hooks/components.
2. Add a route file `app/.../<route>.web.tsx` that re-exports it (keep the native `<route>.tsx` untouched).
3. Add the path to `isWideRoute` in `web/shell/nav-items.ts`.
4. New strings go in all four language files (`web:` block; `scripts` in the repo history used a generator, edit by hand and keep CRLF).


## Phase B+ additions (premium refinement)

New primitives in `web/ui/`:
- `Arch.tsx` — temple-arch frame with a gold ring; the recurring brand motif used on Yatra (town art) and Shravan (story painting).
- `Reveal.tsx` — staggered rise-in entrance (CSS keyframes keyed by `data-mb`).
- `WebDialog.tsx` — web-native modal: centred card on screens >= 768 px, bottom sheet on phones, optional side panel; scrim, close button, Escape, `role="dialog"` + `aria-modal` + label.
- `global-css.ts` — injected once by `WebShell`: keyframes (kenburns, eq, rise, pop, slide, fade, dash, glow, float) and a `prefers-reduced-motion` block that switches all of them off.
- `src/components/BottomSheet.web.tsx` — every existing `BottomSheet` call site renders through `WebDialog` on web (same props; native file untouched).
- `WebShell.web.tsx` — profile button is now a popover (Profile / Notifications / Settings).
- `WebHero` gained `extra` and `art` props, a slow zoom on the image and staged text; `ModuleCard` gained `large`.

Screens (feature files, web-only): `features/home/HomeWebScreen.tsx` + `HomePracticeWeb.tsx` (cinematic hero, practice board, 12-column bento modules, featured town, closing band), `features/yatra/YatraWebScreen.tsx` (arch window, large map beside the start panel, active-recording layout), `features/shravan/ShravanWebScreen.tsx` (listening room: previous / play-stop / next, elapsed clock, equaliser only while playing, "Spoken in" dialog, two-column library).

Shravan playback limits: the playback store is speech read-aloud with play and stop only, so the web player offers play/stop, previous/next story and an elapsed clock. There is deliberately no scrubber, pause or speed control. Audio code was not changed.

Artwork limits: story paintings (~180 px) and place photos (416 px) are too small for large web treatment, so they are framed small (Arch) over a blurred backdrop rather than enlarged. Required replacements: `docs/WEB_ARTWORK_MANIFEST.md`.

## Phase B+ round 2

- Shell: light sidebar (card surface, hairline edge, soft active pill) instead of a saturated panel; `NavLink tone="light"`; the drawer on phones keeps the brand wash.
- `web/web-copy.ts`: browser wording for strings the shared screens phrase for a phone; applied in `init.web.ts` only.
- `NavItem.previewOnly` + `app/bhajan/_layout.web.tsx`: modules that need native capabilities are hidden and route-guarded on production web.
- Yatra: `ActiveJourney` accepts `workspace` (controls column beside the map, CSS grid) and `controlsFirst` (phone-size browsers); both are optional and unused by the native layout.
- Shravan: `Halo`, `StoryCard`, `UpNext`; high-resolution story art (when delivered) fills the card, otherwise the small painting is framed over a blurred wash and is never enlarged.
- Artwork registry: `src/web/artwork.ts` (`webArt`, `webArtAny`, `townPhoto`, `storyIllustration`, `HERO_NAMES`), `src/web/ui/TownPicture.tsx`, generated `artwork.generated.ts`. Drop files named as in `docs/WEB_ARTWORK_MANIFEST.md` into `apps/mobile/assets/web/<folder>/` and run `npm run artwork:sync-web`.

## Phase C additions

- Gate frame: `GateLayout.web.tsx` splits the first-run and sign-in routes from 900 px (brand art left, screen right); `gate-context.ts` tells shared screens (`AuthFrame`, welcome) to drop their banner or hero inside the split.
- Primitives: `WebTabs` (underlined tablist, arrow keys), `WebStat`, `WebEmpty` (icon, one sentence, one action; also the "not available in the browser" state), `WebListDetail` (master-detail, single pane on phones), `WebFormPage` (title, form panel, optional aside), `WebTable`, `WebMapPanel` (points, fit, select), `WebChoice` (keyboard radio and toggle pills), `WebPageHead` (kicker, title, lead, actions).
- Layout rule of thumb: working screens use `WebPageHead` plus panels; module landing pages use `WebHero`; lists with a selection use master-detail with a sticky side panel; phones collapse to one column and bottom navigation. Never use `flexBasis` larger than a phone width without `maxWidth: '100%'`, and never put a large `flexBasis` on a child of a column container (it becomes a height).
- Registry: `WIDE_PREFIXES` / `NARROW_EXCEPTIONS` in `nav-items.ts`. Browser strings: `src/web/copy/<module>.ts` (four languages each).
