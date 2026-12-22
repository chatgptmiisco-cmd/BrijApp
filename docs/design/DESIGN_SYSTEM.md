# Design system (state on 2026-11-30)

## Tokens
Colours, spacing and radii live in `packages/design-tokens` and are read through the theme (`useTheme().colors`); screens use semantic roles only. Five themes remain: Vrindavan, Shyam, Radha Rani, Govardhan, system. No theme value was changed in this round (see the palette comparison in UI_REFERENCE_ANALYSIS.md).

## Typography
- Sans (body, buttons, figures, navigation): Manrope for English and Hinglish, Noto Sans Devanagari for Hindi, Noto Sans Gujarati for Gujarati, four weights each.
- Serif display (editorial headings only): Cormorant Garamond SemiBold for English and Hinglish, Noto Serif Devanagari SemiBold for Hindi, Noto Serif Gujarati SemiBold for Gujarati. All SIL OFL 1.1. One weight per script keeps the extra download near 1 MB.
- Use: `<AppText display variant="title">`. Applied to screen titles (`AppHeader`, large titles), section headers, the Home wordmark and hero greeting, and the new time-of-day greeting. Not used for buttons, GPS figures, counters or the tab bar.
- Cormorant's small x-height is compensated by a 1.14 size factor for Latin; Hindi and Gujarati use factor 1.
- Text scaling is unchanged: the single `effectiveTextScale` is applied once (phone setting or in-app preference, whichever is larger).

## Components in use
Existing: AppHeader, SectionHeader, ImmersiveCard, ActionTile, ListGroup/ListRow, StatusPill, BottomSheet, SegmentedControl, ProgressBar, SkeletonLoader, EmptyState, ActivityDock (journey strip and audio mini player), CustomTabBar.
Added in the previous round: SearchField, FilterChips, ArtThumb, MediaRow (`components/discovery.tsx`). `ArtThumb` now takes an optional real image, supplied from the artwork registry, and falls back to the vector illustration.

## Artwork
Slots and loader: `theme/artwork-keys.ts` (names, region mapping, tested) and `theme/artwork.ts` (the only file that names image files). Only the owner-supplied Radha-Krishna hero exists. Rich artwork must be generated or licensed; see ASSET_MANIFEST.md and ASSET_GENERATION_PROMPTS.md.

## Motion
Existing Reanimated helpers (`useMotion`, `useEntering`) with reduced-motion respected. No new animation work in this round.

## Scope decisions where the reference conflicts with the product specification
Favourites, playlists, shuffle/repeat, sleep timer, playback speed, seek and recorded durations (not supported by read-aloud stories); locked sequential regions (no sequence rule); member counts, campaign progress and completed-seva items (fabricated data); heart icons on places (out of scope); a My Seva tile inside Parivar (duplicate module). The five-tab bar stays as approved (Home, Explore, Yatra, Parivar, Profile).
