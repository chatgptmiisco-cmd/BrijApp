# Screen implementation matrix

Date: 2026-11-30. Reference images: `Downloads/New Expected UI Images` (primary source of truth). Artwork: `Downloads/UI Assets` (starter pack, copied into `apps/mobile/assets/illustrations`, specified in `asset-manifest.json`).

Status words: **Implemented** = code written, type check, lint, 243 tests and Android export pass. **Visual: unverified** = no device screenshot has been compared yet (do not read it as matching). **Pending** = not redesigned in this round.

| Screen | Reference | Main differences found in the previous build | Status | Visual validation |
| --- | --- | --- | --- | --- |
| Home | Dashboard-1 / Dashboard-2 | Hard edge between painting and maroon; white pill instead of gold; greeting not on a skyline; progress card plain; tiles had art overlapping text, flat vector pictures; Yatra tile repeated the hero action; Seva a plain list row | **FINAL (owner approved the design page, 2026-11-30)**; includes new tab bar and Lora fonts | Unverified on device |
| Passport stamps | Passport-5/6 | One generic stamp icon for every place | **Partly implemented**: own stamp art for Banke Bihari, Daan Ghati, Janmabhoomi, Mansi Ganga; faded until collected. Layout of the page itself pending | Unverified |
| Shravan rows, featured card | Shravan-3/4 | Vector icons per story | **Artwork slots filled** (Giriraj, Mansi Ganga, Radha Kund). Layout redesign pending | Unverified |
| Explore | Explore-9 | Old banner and plain rows | **Implemented, awaiting owner review of the design page**: painted header, pill search, 5 category squares, featured story card, place cards (stamp art) and story cards. Left out on purpose: routes, distances, favourite hearts, filter button | Unverified |
| Yatra, journeys, Sankalp, Naam Jap, Parivar, Seva, Profile, Settings, Onboarding | various | Not changed this round | Pending | n/a |

## Home: what changed (reference measurement to responsive values)

| Element | Reference | Implementation |
| --- | --- | --- |
| Header | Round maroon feather disc, serif wordmark, two round buttons | 42 dp disc with the feather artwork, serif `title`, Settings button. The bell is left out: the app has no notification inbox |
| Hero | About 0.6 of screen width of text on the left, painting right, no seam | Card `minHeight` 204, painting fills the card (`homeHero`, 1500x900 draws at roughly 5:3), a left-to-right veil in the theme maroon (0.18 / 0.42 / 0.7 stops) removes the boundary |
| Primary action | Gold pill | Gold gradient pill, label `#5A1220` (about 9:1 contrast), 48 dp high; label still follows the real Yatra state (start, continue, resume, recover, save) |
| Greeting | Sun, serif greeting, faint skyline | Local clock only; skyline artwork behind at 55 percent opacity, text limited to 72 percent width |
| Progress card | Ring with count, serif title, progress, lotus | Real Sankalp data only: ring `total/target`, serif title, lotus artwork, chevron. Shows a compact welcome card when there is no sankalp |
| Latest journey | Clock disc, serif name, GPS pill, distance and time | Real journey only: distance and date, source pill (GPS or self-recorded), skyline |
| Tiles | Icon disc top-left, serif title beside it, caption, painting bottom-right melting into the card | `FeatureTile`: painting at its real aspect ratio in the bottom-right with a left and top veil in the tile colour; caption limited to 54 percent width so text never sits on the painting |
| Modules shown | Shravan, Sankalp, Passport, Parivar, Seva | Same. Yatra is the hero action, the centre tab and the Latest journey card, so it is no longer a fourth repeat |
| Seva | Slim row, cow artwork right | Slim 88 dp row with the cow painting veiled in from the right |

## New shared components
- `FadedArt`: any painting that melts into its surface (corner or full height; cut-out mode for transparent art).
- `FeatureTile`: the module tile above. Replaces `ActionTile` on Home (`ActionTile`/`ImmersiveCard` still used by Yatra and Seva until those screens are redone).
- `theme/devotional.ts`: gold action colours.
- `artworkAspect()`: lays out a painting at its real proportions.

## Native rebuild
None needed for this round (JS and assets only). The splash screen and notification colour still use the older maroon and need a rebuild.
