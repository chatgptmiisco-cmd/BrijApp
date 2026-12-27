# Brij Web Artwork Manifest

Status: SPECIFICATION ONLY. Prepared 2026-12-27 from the actual code and assets in this repository. No imagery has been downloaded, generated, upscaled or placeholdered. The owner supplies every file listed here.

Scope: the signed-in Brij web application (single Expo codebase). Web screens implemented today: Home, Yatra, Shravan (Phase B+). All other modules are listed because Phase C will redesign them. Dimensions are the **2x retina master** unless a row says otherwise; also deliver the 1x export (half size).

## 0. Findings and discrepancies (read first)

| # | Finding | Evidence | Consequence |
|---|---|---|---|
| 1 | **Story count is 50 in the content data, but only 4 in the app code.** `data/brij-stories/stories.json` holds 50 stories (all `draft`, none reviewed). `apps/mobile/src/features/shravan/stories.ts` (`SAMPLE_STORIES`, used by the seed and offline fallback) holds only 4: `sample-giriraj`, `sample-mansi-ganga`, `sample-radha-kund`, `sample-parikrama`. The remote table is `brij_stories` (migration 20261218000000). | Files named | Section 6 lists all 50 ids from `stories.json`. **Those ids have no `sample-` prefix; the live ids in Supabase must be confirmed with a read-only query of `brij_stories` before filenames are frozen.** Supabase was not queried. |
| 2 | Only 3 of the 50 stories have a picture today, each ~180x171 px. A 4th slot (`story.parikrama`) exists with no file. | `apps/mobile/src/theme/artwork.generated.ts` | 47 stories show the vector fallback in `StoryPicture` (ShravanWebScreen.tsx line 43). Keys for the other 46 do not exist: `storyArtworkKey()` only accepts keys listed in `ARTWORK_KEYS`. Adding them is a developer task after delivery. |
| 3 | Every Home/Yatra/Town picture is a **procedural vector** (`TownArt`, derived from the town name). **No town photographs exist in the repo.** | `apps/mobile/src/core/presence/place-art.ts` header | Section 5 is net-new work, not a replacement. Region slots `region.vrindavan/govardhan/mathura/barsana/nandgaon` exist but are all `null`. |
| 4 | Existing raster art is tiny: banners 186-720 px wide, tiles 306-430 px, stories ~180 px, place photos 416 px. Only `radha-krishna-hero.webp` (1500x900) and the miniature JPG (1971x1971) approach web-hero size, and only at 1x. | Measured with PIL | Sections 2-7 supply replacements. Do not upscale these. |
| 5 | The Radha-Krishna miniature (and the 1500x900 hero cut from it) is owner-supplied with **unknown licence**. | `docs/CONTENT_ASSET_REGISTER.md` | Replacing the Home hero with licensed/commissioned work is Essential before a public build. |
| 6 | `docs/CONTENT_ASSET_REGISTER.md` has **no entries** for anything under `assets/illustrations/` (banners, tiles, places, stamps, stories). Provenance of the two `photo-*` place files is unrecorded. | Register read | Every new asset needs a rights-register row (Section 1.6). |
| 7 | `docs/design/asset-manifest.json` (v2) defines the **mobile** slots at 3x phone sizes. This document covers **web** and does not replace it. | `docs/design/asset-manifest.json` | No conflict; `npm run artwork:sync` reads the JSON, not this file. |
| 8 | Story `uddhava-sandesh` has `region: Govardhan` but its text is set at Nandgaon (Uddhav Kyari), per `docs/BRIJ_STORIES_VERIFICATION.md`. Story regions `Talvan`, `Akrur Ghat`, `Sanket`, `Bhandirvan`, `Braj` are not in `BRIJ_TOWNS`. | stories.json vs braj-towns.ts | The illustration depicts Nandgaon; no extra town photographs are needed for those regions. |
| 9 | Festival art: none exists (`docs/FESTIVAL_THEMES.md`: colours only). There are **10** festival themes. The 22 files in `assets/app-icons/thumbs` are native app-icon previews and are out of scope. | `packages/design-tokens/src/palettes.ts` | Section 7 lists 10 hero + 10 motif assets. |
| 10 | Town count is **44** (Uttar Pradesh 25, Rajasthan 11, Haryana 8). Picture cards today: Home = Mathura (featured, 470 px) + Vrindavan, Govardhan, Barsana, Nandgaon; Yatra = Govardhan, Vrindavan, Barsana, Nandgaon; the next 14 towns (`BRIJ_TOWNS.slice(5,19)`) are text pills on Home. | HomeWebScreen.tsx lines 97-99; YatraWebScreen.tsx line 35 | Priorities in Section 5 follow this exposure. |

## 1. Global specifications

### 1.1 Formats, sizes, colour

| Item | Specification |
|---|---|
| Delivery formats | Master: lossless PNG or 16-bit TIFF (archive). Web: **AVIF** (primary, quality ~55-60) + **WebP** (quality 80-85) + **JPEG** fallback (progressive, quality 82, photographs only). Transparent assets (cut-outs, motifs, stamps): AVIF + WebP with alpha + PNG fallback. The app currently bundles `.webp`; WebP is the minimum. |
| Colour profile | **sRGB IEC61966-2.1**, embedded, 8-bit. Convert Display-P3 sources to sRGB. No CMYK. |
| Resolution | Masters at **2x** the CSS size per section. Never deliver a file enlarged from a smaller source; state native capture/render resolution in the rights record. Minimum: the listed master size at 100% with no upsampling. |
| Max file size (web export) | Hero 2400x1500: **350 KB** WebP / 220 KB AVIF. Town photo 2400x1600: **300 KB** WebP. Story 1600x2000: **260 KB** WebP. Bento cut-out: **120 KB** WebP. Motif / divider: **60 KB**. Stamp: **60 KB**. Initial-load artwork budget on Home (hero + 6 bento + 5 town cards): **<= 1.3 MB**. |
| Text on artwork | **None.** No lettering, watermark, signature or captions in any image (all text is localised in four languages and rendered by the app). Incidental inscriptions in photographs are acceptable. |
| People | Photography: no identifiable faces in the foreground; crowds need a model release or must be unrecognisable. No identifiable children. |
| Crop safety | Every master is composed so the subject survives all crops listed for its component. Safe-zone percentages are of the **master canvas**. |

### 1.2 How the app places art (read from code)

| Component | File | Behaviour that constrains artwork |
|---|---|---|
| `WebHero` | apps/mobile/src/web/ui/WebHero.tsx | Brand-gradient wash; image fills the **right 62%** (tablet 58%) with `cover`; a left-edge **mask fades the first 42% to transparent**; a deep-colour gradient darkens the lower half (0.5 to 1.0 at 0.7 alpha). Headline/body/actions sit in the **left ~62%**, bottom-aligned. Slow Ken-Burns zoom. On phones the image is full width at **30% opacity**. Height 520 px (Yatra 440); content width max 1280. |
| `ModuleCard` | apps/mobile/src/web/ui/ModuleCard.tsx | Gradient tile wash; picture is `contain`, anchored **bottom-right**, box 52% x 78% of the tile (large 60% x 92%). Title/subtitle occupy the **left 56%**. Pictures must be **transparent cut-outs** with mass on the right/bottom. Tile heights 380 (large), 270 (small), 210 (Bhajan). 1.05x zoom on hover. |
| `ImageCard` | apps/mobile/src/web/ui/ImageCard.tsx | Image fills the card (`cover`), 1.06x zoom on hover; a dark veil from 35% to 100% height carries the white title/meta at **bottom-left**. Heights: 280 (Yatra, 4 columns, ~1:1), 223-230 (Home side towns, 2x2), 470 (Home featured town, ~5:4). |
| `Arch` | apps/mobile/src/web/ui/Arch.tsx | Rounded-top window (radius = width/2) with gold ring. Yatra 270 x 340 (~4:5). Shravan 250 x 325 (1:1.3; phone 190 wide). The arch cuts the top corners: keep the subject out of the top-left/right 18%. |
| Shravan listening room | apps/mobile/src/features/shravan/ShravanWebScreen.tsx | Focused story picture is shown in the Arch and also as a **46 px-blurred, 1.5x-zoomed backdrop** at 50% opacity under a dark veil: the colour field must be rich but not busy; avoid large pure-white areas. |
| `StoryTile` | apps/mobile/src/features/shravan/ShravanWebScreen.tsx | Library card thumbnail (64 px art slot, roughly square). The 4:5 master is centre-cropped: keep the subject within the **central 70%**. |

### 1.3 Dark and festival themes

- The app has light, dark and 10 festival themes (Diwali and Maha Shivratri are dark). Heroes sit on a **brand-gradient wash**, so one image serves all themes **if** its left 45% is dark and low-detail. **Do not bake a light parchment backdrop into hero art**; it clashes with the wash in dark themes.
- Cut-outs (bento, stamps, motifs) need clean **alpha edges with no white/cream halo**, checked on `#1F0F12` (dark) and `#FFF7FB` (light).
- `ImageCard` photographs are always veiled dark at the bottom, so they work in every theme; avoid crushed black shadows in the bottom 40%.
- Text-safe regions are checked against white/cream text: median luminance **<= 35%** and low local contrast (no hard edges, no bright sky) so 4.5:1 holds.

### 1.4 Safe handling of deity and devotional imagery

- Deities, saints and Radha-Krishna scenes are **illustrations only**, in the Braj / Pichwai / miniature tradition. No photographs of consecrated murtis (sanctum photography is prohibited at most Braj temples) or of living priests.
- No satirical, sensual, violent or gory treatment. Demons (Putana, Aghasura, Kamsa, Keshi) are stylised, never graphic. No nudity in `cheer-haran`.
- Deity faces and feet never sit at an extreme crop edge or under the text veil; never place a deity face behind headline text.
- Iconography reviewed by a named scholar or temple authority; record the reviewer. Stories are `draft` in the data: avoid committing to disputed details (`docs/BRIJ_STORIES_VERIFICATION.md`).
- Non-Hindu devotional figures in the corpus (Raskhan) are depicted with the same respect.
- Temple photography: **exteriors, ghats, kunds, lanes, skylines only**. Interiors/darshan only with written temple-trust permission.

### 1.5 Naming scheme

`<class>-<subject-slug>[-<variant>].<ext>`: lowercase, hyphens, ASCII, no spaces. Classes: `hero-` (module hero), `bento-` (Home tile cut-out), `town-<town id>` (town photograph), `place-` (named-place photograph), `story-<story id>` (Shravan story), `yatra-`, `stamp-`, `fest-hero-<theme id>` / `fest-motif-<theme id>`, `deco-`. 1x exports append `@1x` (e.g. `hero-home-radha-krishna.webp`, `hero-home-radha-krishna@1x.webp`).

### 1.6 Rights and licensing record required for EVERY asset

Deliver one CSV row per file (`rights-register.csv`): filename, type (PHOTO or ILLUSTRATION), creator name and legal entity, date created, capture location (photos: place + GPS to 3 decimals), native resolution, licence (work-for-hire / assignment / exclusive licence / CC name+URL), territory and duration, permitted uses (web, app stores, marketing), model-release status, **temple/site permission reference** (photos), drone permit (aerials), scholar/iconography reviewer (deity illustrations), AI-use declaration, clearance date. This feeds `docs/CONTENT_ASSET_REGISTER.md`; **nothing ships while status is not `Cleared`.**

- Stock imagery or random web downloads are not acceptable. Wikimedia Commons/CC content is acceptable only if its licence permits commercial use, attribution is recorded and the file meets the resolution minimum.
- **AI-generated imagery:** if used, declare per file and confirm the tool terms allow commercial use; hand-finish and check for malformed anatomy, text artefacts and iconography errors. Not acceptable for authentic location photography.

### 1.7 Classification and priority used in every table

| Term | Meaning |
|---|---|
| **AUTHENTIC LOCATION PHOTOGRAPHY** | A real photograph of a real place taken on location. Grade allowed; no composites that fabricate a place. Needs photographer agreement and site permission. |
| **CREATIVE DEVOTIONAL ILLUSTRATION** | Painted/digital illustration of devotional content, deities, scriptural stories or symbolic motifs. Commissioned work-for-hire or full assignment; scholar-reviewed. |
| Essential | Blocks a world-class web launch, or replaces an unlicensed/tiny asset on a visible screen. |
| Recommended | Clearly elevates a visible screen. |
| Optional | Polish or low-exposure screens. |

## 2. Hero banners (one per module)

**Shared spec for every row in this table:**

| Property | Value |
|---|---|
| Component | `WebHero` (`apps/mobile/src/web/ui/WebHero.tsx`), `image` prop, `contentPosition` default `right center` |
| Master | **2400 x 1500 px (8:5)**; 1x 1200 x 750. The hero image box at a 1920 px viewport is ~754 x 520 (~1.45:1), so 8:5 crops only slightly top/bottom. |
| Text-safe area | **Left 45% of the canvas, full height: calm, dark, low detail** (the mask fades it). Also the **bottom 22%** free of fine detail (deep-wash gradient and action buttons). Primary subject in the **right 50%, vertical 12-78%**. |
| Alpha | Opaque (the app supplies the fade). Left 45% should be a dark maroon / indigo / deep teal that blends with brand gradients such as `#4A1020`. |
| Phone width | Same file at 30% opacity, full width, `cover`: no separate asset needed. |
| Style | Premium, painterly, rich jewel tones, antique-gold highlights, no text. Photography: golden hour, on location, low noise, cinematic grade, ~35-50% overall luminance. |

| Filename | Subject and visual description | Target screen / component | Existing asset replaced (under apps/mobile/assets/illustrations/ unless stated; current px) | Priority | Type |
|---|---|---|---|---|---|
| `hero-home-radha-krishna.webp` | Radha and Krishna in the Braj miniature / Pichwai tradition under a flowering kadamba with peacocks and a lotus pond; couple on the right, plain deep maroon field with subtle gold filigree on the left. | apps/mobile/src/features/home/HomeWebScreen.tsx (`artwork('homeHero')`, fallback `APPROVED_HERO_ARTWORK`); also mobile Home, onboarding welcome/start, Parivar/Seva/Passport/Explore mobile headers | assets/illustrations/banners/radha-krishna-hero.webp (1500x900); assets/images/braj/hero-radha-krishna-miniature.jpg (1971x1971, licence UNKNOWN) | Essential | CREATIVE DEVOTIONAL ILLUSTRATION |
| `hero-home-yamuna-dawn.webp` | Yamuna riverbank at Mathura/Vrindavan at dawn: ghat steps, a lone boat, temple spires in mist, warm gold sky; text zone on the left is soft dark river/shadow. | apps/mobile/src/features/home/HomeWebScreen.tsx (alternate morning hero via `greetingPeriod`) | none | Recommended | AUTHENTIC LOCATION PHOTOGRAPHY |
| `hero-home-braj-dusk.webp` | Braj evening: cows returning on a dust track (go-dhuli), a temple silhouette and a lit sky; calm dark left side. | apps/mobile/src/features/home/HomeWebScreen.tsx (evening variant) | none | Optional | AUTHENTIC LOCATION PHOTOGRAPHY |
| `hero-yatra-govardhan-parikrama.webp` | Govardhan Parikrama path at sunrise: a line of pilgrims (unidentifiable, from behind or distance) walking beside Giriraj with a kund/pavilion; text zone left is the shaded hillside. | apps/mobile/src/features/yatra/YatraWebScreen.tsx (`WebHero` has no `image` today, only an `Arch` with vector `TownArt`) | none for web; banners/yatra-parikrama.webp (230x200) is mobile-only | Essential | AUTHENTIC LOCATION PHOTOGRAPHY |
| `hero-shravan-listening-room.webp` | Devotional painting of a Braj night: Krishna with flute under a moonlit kadamba, cows and peacocks, a lamp-lit courtyard; quiet mood; subject right, deep indigo-maroon left. | apps/mobile/src/features/shravan/ShravanWebScreen.tsx (hero area above the story library) | banners/shravan.webp (186x200) | Essential | CREATIVE DEVOTIONAL ILLUSTRATION |
| `hero-explore-braj-landscape.webp` | Single wide Braj landscape: Yamuna, a ghat, Giriraj on the horizon, flowering trees at golden hour (not a collage). | apps/mobile/src/features/explore/ExploreScreen.tsx (`exploreHeader`); Phase C Explore web | banners/explore-header.webp (720x636, RGBA); radha-krishna-hero.webp | Essential | AUTHENTIC LOCATION PHOTOGRAPHY |
| `hero-passport-stamp-book.webp` | A pilgrim's passport on a carved wooden table with brass stamps, a mala, marigold petals and a Braj map; rich still life; dark left. | apps/mobile/src/features/passport/PassportScreens.tsx (`passportCover`); Phase C | banners/passport.webp (202x158) | Essential | CREATIVE DEVOTIONAL ILLUSTRATION |
| `hero-parivar-family-aarti.webp` | A family circle offering aarti in a courtyard with lamps and tulsi; hands and silhouettes only; warm gold and maroon. | apps/mobile/src/features/parivar/ParivarScreens.tsx (`parivarHero`); Phase C | banners/parivar.webp (257x158) | Essential | CREATIVE DEVOTIONAL ILLUSTRATION |
| `hero-sankalp-lotus-diya.webp` | A lotus and diya on the Yamuna surface with a mala and tulsi leaf; a vow made in stillness; subject right, calm dark left. | apps/mobile/src/features/sankalp; Phase C | none (tiles/blend/sankalp.webp 306x408 is a tile cut-out only) | Essential | CREATIVE DEVOTIONAL ILLUSTRATION |
| `hero-seva-offering-hands.webp` | Open hands offering a lamp, grain or fodder at a Braj temple lane; dignified; no NGO beneficiaries, no identifiable faces. | apps/mobile/src/features/seva/SevaScreens.tsx (`sevaHero`); Phase C | tiles/seva.webp (212x155) | Essential | CREATIVE DEVOTIONAL ILLUSTRATION |
| `hero-bhajan-flute-and-voice.webp` | Mera Bhajan: a bansuri, tanpura and harmonium before a lamp-lit mandir arch; musical, serene; dark left. Hero artwork only; the native engine is untouched. | apps/mobile/src/features/bhajan; route src/app/bhajan; Phase C | icons/flute.webp (170x96) | Essential | CREATIVE DEVOTIONAL ILLUSTRATION |
| `hero-bhakti-sangrah-pothi.webp` | Bhakti Sangrah: an open handwritten pothi with devotional verses blurred into texture, a peacock feather and a diya. | apps/mobile/src/features/bhakti; route src/app/bhakti; Phase C | none (remote per-track `artworkUri` only) | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| `hero-atlas-braj-aerial.webp` | Braj Atlas: aerial or high-viewpoint photograph of the Braj landscape, Yamuna bend, kunds and hills; drone permit required. | apps/mobile/src/features/atlas; Phase C | none | Recommended | AUTHENTIC LOCATION PHOTOGRAPHY |
| `hero-brij-towns-index.webp` | Brij towns index: wide golden-hour photograph of a Braj lane, ghat or gateway giving a sense of the 44-town region. | apps/mobile/src/app/brij-towns.tsx; src/features/presence/ExploreTowns.tsx | none (vector `TownArt`) | Recommended | AUTHENTIC LOCATION PHOTOGRAPHY |
| `hero-profile-peacock-feather.webp` | A single large peacock feather with a lotus and soft gold filigree. | apps/mobile/src/features/profile/ProfileScreen.tsx; Phase C | icons/peacock-feather.webp (126x103) | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| `hero-nearby-trail-map.webp` | A stylised hand-painted Braj trail map with a glowing pin and footprints; calm dark left. | apps/mobile/src/app/nearby.tsx; src/features/presence/NearbyCard.tsx; Phase C | none | Optional | CREATIVE DEVOTIONAL ILLUSTRATION |
| `hero-community-events-satsang.webp` | A satsang or kirtan gathering in a Braj courtyard seen from behind, lamps and garlands; unidentifiable devotees. | apps/mobile/src/app/community, src/app/event; Phase C | tiles/community.webp (215x155) | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| `hero-onboarding-welcome.webp` | Onboarding/Auth arrival: the Radha-Krishna scene tuned for web landscape. Also deliver `hero-onboarding-welcome-portrait.webp` 1600 x 2000 (4:5), text-safe bottom 45%, for the mobile browser (one row, two exports). | apps/mobile/src/app/(onboarding)/welcome.tsx, start.tsx; src/app/(auth) | banners/onboarding-brij-landscape.webp (341x202); radha-krishna-hero.webp | Essential | CREATIVE DEVOTIONAL ILLUSTRATION |
| `hero-settings-lamp.webp` | Settings/Notifications: a quiet lamp and lotus still life; very soft, low contrast. | apps/mobile/src/features/settings; src/app/notifications.tsx | none | Optional | CREATIVE DEVOTIONAL ILLUSTRATION |

## 3. Home bento grid and Home supporting artwork

Bento tiles render through `ModuleCard` (apps/mobile/src/web/ui/ModuleCard.tsx) inside `apps/mobile/src/features/home/HomeWebScreen.tsx`. All bento files are **transparent-background cut-outs** (WebP/AVIF with alpha), anchored bottom-right, with mass in the **right 65% / bottom 85%** of the canvas. **Text-safe area: left 30% of the canvas empty or a soft fade, plus the top 20% empty** (title and subtitle occupy the left 56% of the tile). Style: antique-gold line-work and jewel colour that read on both the maroon wash and light blush/sand washes; no baked shadow plate.

| Filename | Subject and visual description | Target screen / component | Master px (ratio) | Existing asset replaced (under apps/mobile/assets/illustrations/; current px) | Priority | Type |
|---|---|---|---|---|---|---|
| `bento-yatra-giriraj-path.webp` | Illustrated Giriraj hill with a winding parikrama path, tiny pilgrims, a kund and golden sky; arched composition rising on the right. | Yatra (large, height 380; art box 60% x 92%, ~6:5) | 2400 x 2000 (6:5) | tile.journey: tiles/blend/journey.webp (384x456) | Essential | CREATIVE DEVOTIONAL ILLUSTRATION |
| `bento-shravan-flute-moon.webp` | A bansuri on a lotus under the full moon with listening peacocks and ripples; maroon tile, so use bright gold/cream on transparent. | Shravan (large, maroon tone, height 380; ~6:5) | 2400 x 2000 (6:5) | tile.shravan: tiles/blend/shravan.webp (312x318) | Essential | CREATIVE DEVOTIONAL ILLUSTRATION |
| `bento-passport-stamp.webp` | A passport with a circular brass stamp, a pressed marigold and a mala; one jewel-like object. | Passport (small, height 270; art box 52% x 78%, ~1:1) | 1600 x 1600 (1:1) | tile.passport: tiles/blend/passport.webp (318x480) | Essential | CREATIVE DEVOTIONAL ILLUSTRATION |
| `bento-sankalp-diya-lotus.webp` | A lit diya resting on a lotus with a tulsi sprig. | Sankalp (small, ~1:1) | 1600 x 1600 (1:1) | tile.sankalp: tiles/blend/sankalp.webp (306x408) | Essential | CREATIVE DEVOTIONAL ILLUSTRATION |
| `bento-seva-offering.webp` | Cupped hands offering a lamp over a flower plate. | Seva (small, ~1:1) | 1600 x 1600 (1:1) | tile.seva: tiles/blend/seva.webp (408x300) | Essential | CREATIVE DEVOTIONAL ILLUSTRATION |
| `bento-bhajan-flute-harmonium.webp` | A bansuri with a harmonium and a string of marigolds; horizontal composition fading to transparency on the left. | Mera Bhajan (large, height 210; art box ~420x193, ~2.2:1) | 2400 x 1100 (2.2:1) | icon.flute: icons/flute.webp (170x96), very low resolution | Essential | CREATIVE DEVOTIONAL ILLUSTRATION |
| `bento-parivar-circle.webp` | A circle of lamps joined by a garland (family). | Parivar tile (Phase C; not on Home web today) | 1600 x 1600 (1:1) | tile.parivar: tiles/blend/parivar.webp (430x310) | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| `bento-explore-compass-lotus.webp` | A lotus compass rose over a faint Braj map. | Explore entry tile (Phase C) | 1600 x 1600 (1:1) | none | Optional | CREATIVE DEVOTIONAL ILLUSTRATION |
| `home-practice-lotus.webp` | A soft pink lotus with gold stamens for the "your practice" panel corner; bottom-right anchored, transparent. | apps/mobile/src/features/home/HomePracticeWeb.tsx (`icon.lotus-pink`) | 1200 x 700 (12:7) | icons/lotus-pink.webp (480x276) | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| `deco-lotus-divider.webp` | A fine gold-and-rose lotus ornament centred above the closing statement; transparent. | apps/mobile/src/features/home/HomeWebScreen.tsx closing band (`deco.lotus-divider`) | 1200 x 370 (~3.2:1) | decorative/lotus-divider.webp (255x79) | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| `deco-brij-skyline-band.webp` | A Braj skyline silhouette (temple spires, domes, trees, Giriraj line) as a long transparent band for footers/closing bands. | apps/mobile/src/features/home/HomeWebScreen.tsx closing band and Phase C footers (`deco.brij-silhouette`, `deco.greeting`) | 3200 x 600 (~5.3:1) | decorative/brij-silhouette.webp (536x80); greeting-skyline.webp (975x378) | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| `deco-floral-border.webp` | A marigold and tulsi border strip, seamless horizontally; transparent. | Section dividers and dialog headers (`deco.floral-border`) | 2400 x 520 (~4.6:1) | decorative/floral-border.webp (356x78) | Optional | CREATIVE DEVOTIONAL ILLUSTRATION |

Home town cards (featured Mathura + 4 side towns) use the town photographs of Section 5 and are not repeated here.

## 4. Yatra landscapes and pilgrimage artwork

The Yatra hero (`apps/mobile/src/features/yatra/YatraWebScreen.tsx`) shows a gold `Arch` (270 x 340, ~4:5) at the right of a 440 px hero plus the vector `Circuit` motif behind it. Destination cards (Govardhan, Vrindavan, Barsana, Nandgaon) are `ImageCard`s using the Section 5 `town-*` files (one file serves Home, Yatra, Town and Passport region slots; no duplicates).

| Filename | Subject and visual description | Target screen / component | Master px (ratio) | Existing asset replaced (current px) | Priority | Type |
|---|---|---|---|---|---|---|
| `yatra-arch-govardhan-parikrama.webp` | Vertical photograph of the Govardhan Parikrama path with Giriraj rising behind a kund pavilion, sunrise light; subject centred; the top 18% corners are sky only (the arch crops them). | apps/mobile/src/features/yatra/YatraWebScreen.tsx `<Arch width=270 height=340>` (replaces vector `TownArt` of Govardhan) | 1080 x 1350 (4:5) | vector `TownArt` (no raster) | Essential | AUTHENTIC LOCATION PHOTOGRAPHY |
| `yatra-arch-vrindavan-keshi-ghat.webp` | Vertical photograph of Keshi Ghat or a Vrindavan temple lane at dawn, for a future rotating destination in the Arch. | apps/mobile/src/features/yatra/YatraWebScreen.tsx Arch (alternate) | 1080 x 1350 (4:5) | none | Optional | AUTHENTIC LOCATION PHOTOGRAPHY |
| `yatra-intro-pilgrim-path.webp` | Illustration for the "not recording" state: a pilgrim with a staff at the start of a golden path toward Giriraj; soft-edged for a panel. | apps/mobile/src/features/yatra/YatraWebScreen.tsx intro state (`ui.yatraIntroTitle`) | 2000 x 1500 (4:3) | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| `yatra-recording-night-path.webp` | A calm night parikrama: lamps along the path, hill silhouette and crescent moon, for the active-recording panel; dark, low detail so large white numerals read. Text-safe: left 50% and bottom 25%. | apps/mobile/src/features/yatra/YatraWebScreen.tsx active journey hero/panel | 2400 x 1500 (8:5) | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| `yatra-completed-garland.webp` | A completion illustration: a flower garland (mala) and open lotus over a footprint trail, for after a journey is saved. | apps/mobile/src/features/yatra/YatraWebScreen.tsx post-journey summary | 1600 x 1200 (4:3) | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| `yatra-route-govardhan-featured.webp` | Transparent stylised parikrama route (Giriraj ring road with Mansi Ganga, Daan Ghati, Kusum Sarovar, Radha Kund) as a feature card. | apps/mobile/src/features/yatra (`featuredRoute` slot) | 2400 x 2400 (1:1) | banners/featured-route-govardhan.webp (528x548, RGBA) | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| `yatra-circuit-gold-ring.webp` | Fine gold dotted circuit ring motif, transparent, behind the Arch (replaces the vector `Circuit` only if the owner prefers painted art). | apps/mobile/src/features/yatra/YatraWebScreen.tsx `Circuit` | 1760 x 1760 (1:1) | vector (no raster) | Optional | CREATIVE DEVOTIONAL ILLUSTRATION |
| `yatra-history-empty.webp` | Illustration for an empty Yatra history list: footprints in sand beside a diya. | apps/mobile/src/features/yatra/YatraWebScreen.tsx history tile; src/app/journey/history | 1200 x 900 (4:3) | none | Optional | CREATIVE DEVOTIONAL ILLUSTRATION |
| `yatra-manual-entry.webp` | Illustration for manual distance entry: a hand writing a vow in a notebook beside a mala. | apps/mobile/src/app/journey/manual | 1200 x 900 (4:3) | none | Optional | CREATIVE DEVOTIONAL ILLUSTRATION |

Text-safe for `yatra-arch-*`: none (no text over the Arch).

### 4.1 Named-place photographs and Passport stamps (pilgrimage stops)

Used by Passport place cards, Town/Place detail and Yatra (`placeArtworkKey`, `stampArtworkKey` in `apps/mobile/src/theme/artwork-keys.ts`). Photographs: master **2400 x 1600 (3:2)**, subject centred, bottom 38% free of key detail (ImageCard veil). Stamps: master **1600 x 1600 (1:1) transparent**, circular brass/ink seal with a place motif; no text.

| Filename | Subject and visual description | Existing asset replaced (under apps/mobile/assets/illustrations/; current px) | Priority | Type |
|---|---|---|---|---|
| `place-banke-bihari-exterior.webp` | Banke Bihari Temple facade and lane approach, daylight; EXTERIOR ONLY. | places/photo-banke-bihari.webp (416x296) | Essential | AUTHENTIC LOCATION PHOTOGRAPHY |
| `place-kusum-sarovar.webp` | Kusum Sarovar stepped tank with chhatris at sunrise. | places/photo-kusum-sarovar.webp (416x312) | Essential | AUTHENTIC LOCATION PHOTOGRAPHY |
| `place-mansi-ganga.webp` | Mansi Ganga lake and ghats at Govardhan at dusk with lamps. | none (only story art, 181x171) | Essential | AUTHENTIC LOCATION PHOTOGRAPHY |
| `place-daan-ghati.webp` | Daan Ghati Temple and the hill pass at Govardhan. | none | Recommended | AUTHENTIC LOCATION PHOTOGRAPHY |
| `place-krishna-janmabhoomi-exterior.webp` | Shri Krishna Janmabhoomi approach and gateway, EXTERIOR; security/permit restrictions apply. | none | Recommended | AUTHENTIC LOCATION PHOTOGRAPHY |
| `place-radha-kund.webp` | Radha Kund steps and water at golden hour. | none (only story art, 178x171) | Recommended | AUTHENTIC LOCATION PHOTOGRAPHY |
| `place-vishram-ghat.webp` | Vishram Ghat on the Yamuna, Mathura, evening aarti from a distance. | none | Recommended | AUTHENTIC LOCATION PHOTOGRAPHY |
| `place-prem-mandir-exterior.webp` | Prem Mandir white-marble exterior at dusk. | none | Optional | AUTHENTIC LOCATION PHOTOGRAPHY |
| `stamp-banke-bihari.webp` | Seal motif: temple arch and a peacock feather. | stamps/banke-bihari.webp (132x133) | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| `stamp-daan-ghati.webp` | Seal motif: a curd pot on a hill pass. | stamps/daan-ghati.webp (131x133) | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| `stamp-krishna-janmabhoomi.webp` | Seal motif: a lotus in a prison arch. | stamps/krishna-janmabhoomi.webp (131x133) | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| `stamp-mansi-ganga.webp` | Seal motif: a lake with stepped ghat and crescent. | stamps/mansi-ganga.webp (132x133) | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| `stamp-default.webp` | Generic Braj seal motif for places without their own stamp (slot `stamp.default` has no file). | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |

## 5. Braj town imagery (all 44 towns in `BRIJ_TOWNS`)

**Shared spec for every town row:** AUTHENTIC LOCATION PHOTOGRAPHY, master **2400 x 1600 px (3:2)**, 1x 1200 x 800. Components: `ImageCard` (apps/mobile/src/web/ui/ImageCard.tsx) on Yatra (4-up, ~1:1 crop), Home side cards (2x2) and Home featured card (~5:4, 470 px tall) in `apps/mobile/src/features/home/HomeWebScreen.tsx`; Town detail (`src/features/presence/TownScreens.tsx`, `town-ui.tsx`); Passport region cards via `region.<id>` slots. **Existing asset replaced for all rows: the procedural vector `TownArt` (no raster; `region.*` slots are `null`).**

- **Text-safe area:** bottom 40% and left 55% (bottom-left title block plus up to 3 temple chips on the Home featured card) calm, with no bright sky or sharp edges. Subject in the **upper-right 60% / central 70% width**.
- Crop safety: the central 66% x 80% rectangle must contain the whole identifiable landmark so a 1:1 centre crop still reads.
- Style: golden-hour or soft overcast, no HDR halos, neutral-warm grade, no foreground people, no dominant vehicles/signage/power lines; sunrise/sunset light, no midday glare.
- Rights per town: photographer agreement, **written permission from the temple trust or local/ASI authority where required**, drone permit for aerials, no sanctum interiors.
- Priority: **Essential** = shown as a picture card on Home/Yatra today (5 towns). **Recommended** = has a listed temple or a recognised centre. **Optional** = no listed temple or location data (a shared regional fallback photograph is acceptable).

| Filename | Town (state) | Temples listed | Has centre coords | Subject and visual description | Priority | Type |
|---|---|---|---|---|---|---|
| `town-mathura.webp` | Mathura (Uttar Pradesh) | 5 | yes | Vishram Ghat arches on the Yamuna at golden hour (alt: Dwarkadhish Temple exterior courtyard). Featured on Home (470 px card). | Essential | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-vrindavan.webp` | Vrindavan (Uttar Pradesh) | 12 | yes | Keshi Ghat on the Yamuna at dawn with temple spires (alt: a Banke Bihari lane at first light, exterior only). | Essential | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-govardhan.webp` | Govardhan (Uttar Pradesh) | 5 | yes | Giriraj (Govardhan) hill with the Mansi Ganga ghat in the foreground at sunrise. | Essential | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-barsana.webp` | Barsana (Uttar Pradesh) | 4 | yes | Shriji (Ladli Ji) Temple on Bhanugarh hill with the long stairway, morning light. | Essential | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-nandgaon.webp` | Nandgaon (Uttar Pradesh) | 2 | yes | Nand Bhavan temple on the hill above the village with the stairway and village roofs. | Essential | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-gokul.webp` | Gokul (Uttar Pradesh) | 4 | yes | Gokulnath Temple exterior and the Yamuna ghat (Thakurani Ghat) at dusk. | Recommended | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-mahavan.webp` | Mahavan (Uttar Pradesh) | 1 | no | Chaurasi Khamba (84-pillar hall) exterior and courtyard. | Recommended | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-baldeo.webp` | Baldeo (Dauji) (Uttar Pradesh) | 1 | yes | Dauji (Baldeo) Temple exterior with its fortified gateway. | Recommended | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-radha-kund.webp` | Radha Kund (Uttar Pradesh) | 2 | yes | Radha Kund stepped water edge and surrounding ashram wall, soft light. | Recommended | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-kosi-kalan.webp` | Kosi Kalan (Uttar Pradesh) | 0 | yes | Kosi Kalan: a recognisable local landmark (temple, ghat, kund or gateway) or rural Braj landscape. No named temple is listed, so the owner chooses the most representative sight; may share one regional fallback with neighbouring unlisted towns. | Recommended | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-chhata.webp` | Chhata (Uttar Pradesh) | 0 | yes | Chhata: a recognisable local landmark (temple, ghat, kund or gateway) or rural Braj landscape. No named temple is listed, so the owner chooses the most representative sight; may share one regional fallback with neighbouring unlisted towns. | Recommended | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-shergarh.webp` | Shergarh (Uttar Pradesh) | 0 | no | Shergarh: a recognisable local landmark (temple, ghat, kund or gateway) or rural Braj landscape. No named temple is listed, so the owner chooses the most representative sight; may share one regional fallback with neighbouring unlisted towns. | Optional | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-raya.webp` | Raya (Uttar Pradesh) | 0 | no | Raya: a recognisable local landmark (temple, ghat, kund or gateway) or rural Braj landscape. No named temple is listed, so the owner chooses the most representative sight; may share one regional fallback with neighbouring unlisted towns. | Optional | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-mant.webp` | Mant (Uttar Pradesh) | 1 | no | Bhandirvan banyan grove path in soft light. | Recommended | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-bajna.webp` | Bajna (Uttar Pradesh) | 0 | no | Bajna: a recognisable local landmark (temple, ghat, kund or gateway) or rural Braj landscape. No named temple is listed, so the owner chooses the most representative sight; may share one regional fallback with neighbouring unlisted towns. | Optional | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-sonkh.webp` | Sonkh (Uttar Pradesh) | 0 | no | Sonkh: a recognisable local landmark (temple, ghat, kund or gateway) or rural Braj landscape. No named temple is listed, so the owner chooses the most representative sight; may share one regional fallback with neighbouring unlisted towns. | Optional | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-farah.webp` | Farah (Uttar Pradesh) | 0 | no | Farah: a recognisable local landmark (temple, ghat, kund or gateway) or rural Braj landscape. No named temple is listed, so the owner chooses the most representative sight; may share one regional fallback with neighbouring unlisted towns. | Optional | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-chaumuhan.webp` | Chaumuhan (Uttar Pradesh) | 0 | no | Chaumuhan: a recognisable local landmark (temple, ghat, kund or gateway) or rural Braj landscape. No named temple is listed, so the owner chooses the most representative sight; may share one regional fallback with neighbouring unlisted towns. | Optional | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-aring.webp` | Aring (Uttar Pradesh) | 0 | no | Aring: a recognisable local landmark (temple, ghat, kund or gateway) or rural Braj landscape. No named temple is listed, so the owner chooses the most representative sight; may share one regional fallback with neighbouring unlisted towns. | Optional | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-jatipura.webp` | Jatipura (Uttar Pradesh) | 1 | no | Mukharvind Temple, Jatipura, on the Giriraj parikrama (exterior). | Recommended | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-raval.webp` | Raval (Uttar Pradesh) | 1 | no | Radha Rani Temple at Raval (birthplace of Radha), exterior, morning. | Recommended | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-chhatikara.webp` | Chhatikara (Uttar Pradesh) | 1 | no | Garud Govind Temple, Chhatikara, exterior. | Recommended | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-jaint.webp` | Jaint (Uttar Pradesh) | 0 | no | Jaint: a recognisable local landmark (temple, ghat, kund or gateway) or rural Braj landscape. No named temple is listed, so the owner chooses the most representative sight; may share one regional fallback with neighbouring unlisted towns. | Optional | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-kotvan.webp` | Kotvan (Uttar Pradesh) | 0 | no | Kotvan: a recognisable local landmark (temple, ghat, kund or gateway) or rural Braj landscape. No named temple is listed, so the owner chooses the most representative sight; may share one regional fallback with neighbouring unlisted towns. | Optional | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-paigaon.webp` | Paigaon (Uttar Pradesh) | 0 | no | Paigaon: a recognisable local landmark (temple, ghat, kund or gateway) or rural Braj landscape. No named temple is listed, so the owner chooses the most representative sight; may share one regional fallback with neighbouring unlisted towns. | Optional | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-bharatpur.webp` | Bharatpur (Rajasthan) | 2 | yes | Ganga Maharani or Laxman Temple, Bharatpur, exterior. | Recommended | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-deeg.webp` | Deeg (Rajasthan) | 0 | yes | Deeg Palace water gardens or Gopal Bhavan across the water. | Recommended | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-kaman.webp` | Kaman (Kamyavan) (Rajasthan) | 2 | yes | Vimal Kund with its stepped ghats and temples at Kaman (Kamyavan). | Recommended | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-nagar.webp` | Nagar (Rajasthan) | 0 | no | Nagar: a recognisable local landmark (temple, ghat, kund or gateway) or rural Braj landscape. No named temple is listed, so the owner chooses the most representative sight; may share one regional fallback with neighbouring unlisted towns. | Optional | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-jurhera.webp` | Jurhera (Rajasthan) | 0 | no | Jurhera: a recognisable local landmark (temple, ghat, kund or gateway) or rural Braj landscape. No named temple is listed, so the owner chooses the most representative sight; may share one regional fallback with neighbouring unlisted towns. | Optional | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-khoh.webp` | Khoh (Rajasthan) | 0 | no | Khoh: a recognisable local landmark (temple, ghat, kund or gateway) or rural Braj landscape. No named temple is listed, so the owner chooses the most representative sight; may share one regional fallback with neighbouring unlisted towns. | Optional | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-pasopa.webp` | Pasopa (Rajasthan) | 0 | no | Pasopa: a recognisable local landmark (temple, ghat, kund or gateway) or rural Braj landscape. No named temple is listed, so the owner chooses the most representative sight; may share one regional fallback with neighbouring unlisted towns. | Optional | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-adi-badri.webp` | Adi Badri (Rajasthan) | 1 | no | Adi Badri hills and temple on the Rajasthan side of the Braj parikrama. | Recommended | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-bahaj.webp` | Bahaj (Rajasthan) | 0 | no | Bahaj: a recognisable local landmark (temple, ghat, kund or gateway) or rural Braj landscape. No named temple is listed, so the owner chooses the most representative sight; may share one regional fallback with neighbouring unlisted towns. | Optional | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-poonchhari.webp` | Poonchhari (Rajasthan) | 1 | no | Poonchhari ka Lautha at the tail of Govardhan hill, rocky landscape. | Recommended | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-paramdara.webp` | Paramdara (Rajasthan) | 0 | no | Paramdara: a recognisable local landmark (temple, ghat, kund or gateway) or rural Braj landscape. No named temple is listed, so the owner chooses the most representative sight; may share one regional fallback with neighbouring unlisted towns. | Optional | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-hodal.webp` | Hodal (Haryana) | 0 | yes | Hodal: a recognisable local landmark (temple, ghat, kund or gateway) or rural Braj landscape. No named temple is listed, so the owner chooses the most representative sight; may share one regional fallback with neighbouring unlisted towns. | Recommended | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-punahana.webp` | Punahana (Haryana) | 0 | no | Punahana: a recognisable local landmark (temple, ghat, kund or gateway) or rural Braj landscape. No named temple is listed, so the owner chooses the most representative sight; may share one regional fallback with neighbouring unlisted towns. | Optional | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-hasanpur.webp` | Hasanpur (Haryana) | 0 | no | Hasanpur: a recognisable local landmark (temple, ghat, kund or gateway) or rural Braj landscape. No named temple is listed, so the owner chooses the most representative sight; may share one regional fallback with neighbouring unlisted towns. | Optional | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-banchari.webp` | Banchari (Haryana) | 0 | no | Banchari: a recognisable local landmark (temple, ghat, kund or gateway) or rural Braj landscape. No named temple is listed, so the owner chooses the most representative sight; may share one regional fallback with neighbouring unlisted towns. | Optional | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-bichhor.webp` | Bichhor (Haryana) | 0 | no | Bichhor: a recognisable local landmark (temple, ghat, kund or gateway) or rural Braj landscape. No named temple is listed, so the owner chooses the most representative sight; may share one regional fallback with neighbouring unlisted towns. | Optional | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-singar.webp` | Singar (Haryana) | 0 | no | Singar: a recognisable local landmark (temple, ghat, kund or gateway) or rural Braj landscape. No named temple is listed, so the owner chooses the most representative sight; may share one regional fallback with neighbouring unlisted towns. | Optional | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-khambi.webp` | Khambi (Haryana) | 0 | no | Khambi: a recognisable local landmark (temple, ghat, kund or gateway) or rural Braj landscape. No named temple is listed, so the owner chooses the most representative sight; may share one regional fallback with neighbouring unlisted towns. | Optional | AUTHENTIC LOCATION PHOTOGRAPHY |
| `town-palwal.webp` | Palwal (Haryana) | 0 | yes | Palwal: a recognisable local landmark (temple, ghat, kund or gateway) or rural Braj landscape. No named temple is listed, so the owner chooses the most representative sight; may share one regional fallback with neighbouring unlisted towns. | Recommended | AUTHENTIC LOCATION PHOTOGRAPHY |

Town counts by state: Uttar Pradesh 25, Rajasthan 11, Haryana 8 (total 44). `region.*` artwork slots (`region.vrindavan`, `.govardhan`, `.mathura`, `.barsana`, `.nandgaon`) reuse the `town-*` files; nothing extra is needed. Optional later request: `hero-town-detail-<id>.webp` (2400 x 1000, 12:5) for the five Essential towns; not counted.

## 6. Shravan story illustrations (50)

List source: `data/brij-stories/stories.json` (**50 stories**, all `draft`). Titles are the English titles; region is the story `region` field. **Current image file:** only 3 stories have one (see "Replaces"); the other 47 have none (vector fallback shown).

**Shared spec for every story row:** CREATIVE DEVOTIONAL ILLUSTRATION, master **1600 x 2000 px (4:5)**, 1x 800 x 1000. Components: `StoryPicture` inside `<Arch width=250 height=325>` (listening room, `apps/mobile/src/features/shravan/ShravanWebScreen.tsx`), `StoryTile` library thumbnail (~1:1 centre crop), blurred full-bleed room backdrop, and Phase C story detail/player. **Text-safe area:** none (no text over the picture); keep **faces and focal point inside the central 70% width and the 22-72% vertical band** so the arch crop and square thumbnail both keep them; keep the **top 12% corners and bottom 10%** non-essential. **Style:** Braj / Pichwai / Kangra-Mathura miniature tradition, flat jewel-tone palette with antique-gold line-work, deep maroon / indigo / lotus-pink shadows, consistent character design across all 50 (Krishna: dark-blue skin, yellow dhoti, peacock feather, flute; Radha: golden-fair, saffron-rose attire), warm lamp-lit light, no text, no photographic textures, uniform brush and border treatment so the library reads as one collection. Deity rules: Section 1.4.

| # | Filename | Story id | Title (en) | Region | Subject and visual description | Replaces (current px) | Priority | Type |
|---|---|---|---|---|---|---|---|---|
| 1 | `story-krishna-janma.webp` | `krishna-janma` | Krishna's Birth in Mathura | Mathura | Midnight in Kamsa's prison: Vasudeva and Devaki in awe as the newborn four-armed Vishnu form appears, chains falling away, sleeping guards, storm clouds outside. | none | Essential | CREATIVE DEVOTIONAL ILLUSTRATION |
| 2 | `story-yamuna-crossing.webp` | `yamuna-crossing` | Vasudeva Carries Krishna Across the Yamuna | Gokul | Vasudeva wading the swollen Yamuna at night with infant Krishna in a basket on his head; Shesha spreading hoods over them; the river subsiding at Krishna's foot. | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| 3 | `story-putana-moksha.webp` | `putana-moksha` | Putana Receives Liberation | Mahavan | The demoness Putana disguised as a beautiful woman with infant Krishna at her breast; the moment of liberation; composed and reverent, no gore. | none | Essential | CREATIVE DEVOTIONAL ILLUSTRATION |
| 4 | `story-trinavarta.webp` | `trinavarta` | Trinavarta the Whirlwind | Gokul | A whirlwind demon spiralling dust over Gokul as infant Krishna grows heavy in Yashoda's lap; swirling storm in miniature-painting convention. | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| 5 | `story-brahmand-ghat.webp` | `brahmand-ghat` | The Whole Universe in Krishna's Mouth | Mahavan | Little Krishna with clay-smeared mouth; Yashoda gazing into his open mouth and seeing the whole cosmos (stars, rivers, mountains); ghat steps behind. | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| 6 | `story-damodar-leela.webp` | `damodar-leela` | Mother Yashoda Binds Damodar | Gokul | Mother Yashoda tying Krishna to a wooden mortar with a rope two fingers too short; overturned butter pot; tender and playful. | none | Essential | CREATIVE DEVOTIONAL ILLUSTRATION |
| 7 | `story-nalakuvara-manigriva.webp` | `nalakuvara-manigriva` | The Twin Arjuna Trees | Gokul | Krishna dragging the mortar between two towering Arjuna trees; the trees falling and two radiant celestial beings bowing in release. | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| 8 | `story-vrindavan-move.webp` | `vrindavan-move` | The Villagers Leave Gokul for Vrindavan | Vrindavan | Bullock carts of the Gokul villagers with cows and families moving along a forest road toward green Vrindavan at dawn; Nanda Baba leading. | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| 9 | `story-aghasura.webp` | `aghasura` | Aghasura, the Serpent Demon | Vrindavan | Cowherd boys and calves entering the vast cave-mouth of the serpent demon Aghasura; Krishna smiling in the lead; stylised, not frightening. | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| 10 | `story-brahma-moha.webp` | `brahma-moha` | Brahma Tests the Cowherd Boys | Vrindavan | Brahma bowing with four heads before Krishna after hiding the calves and boys; a field of identical cowherd boys and calves. | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| 11 | `story-kaliya-daman.webp` | `kaliya-daman` | Krishna Dances on Kaliya | Vrindavan | Krishna dancing on the hoods of the serpent Kaliya in the Yamuna; the serpent wives with folded hands; lotus river and kadamba tree on the bank. | none | Essential | CREATIVE DEVOTIONAL ILLUSTRATION |
| 12 | `story-talavan-dhenuka.webp` | `talavan-dhenuka` | Dhenukasura in the Palm Forest | Talvan | Balarama and Krishna in a palm forest with ripe fruits; the donkey-demon Dhenuka thrown into a palm tree; gopa boys cheering. | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| 13 | `story-cheer-haran.webp` | `cheer-haran` | Cheer Ghat: The Gopis' Katyayani Vow | Vrindavan | Gopis performing the Katyayani vow on the Yamuna bank at dawn; garments hung on a kadamba tree; Krishna seated above, dignified; NO nudity (river mist and drapery only). | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| 14 | `story-govardhan-dharan.webp` | `govardhan-dharan` | Krishna Lifts Govardhan | Govardhan | Krishna lifting Govardhan hill on his little finger; villagers, cows and cowherds sheltering below; Indra's storm clouds and rain above. | none | Essential | CREATIVE DEVOTIONAL ILLUSTRATION |
| 15 | `story-annakut.webp` | `annakut` | The First Annakut | Govardhan | The first Annakut: a mountain of food offerings at Govardhan, villagers and cows circling Giriraj with lamps. | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| 16 | `story-gopashtami.webp` | `gopashtami` | Gopashtami: Surabhi and Indra's Prayer | Govardhan | Surabhi the divine cow and Indra bowing to Krishna among cows at pasture; gold-lit herd, calves and cowherds at sunrise. | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| 17 | `story-rasa-leela.webp` | `rasa-leela` | The Maha Raas | Vrindavan | The Maha Raas: a circle of gopis with Krishna between each pair, on a moonlit Yamuna bank; classic circular miniature composition. | none | Essential | CREATIVE DEVOTIONAL ILLUSTRATION |
| 18 | `story-keshi-vadh.webp` | `keshi-vadh` | Keshi Ghat: The Horse Demon | Vrindavan | Keshi the horse demon charging at Krishna beside the Yamuna ghat; Krishna calm with an extended arm; river steps and a kadamba tree. | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| 19 | `story-akrur-arrival.webp` | `akrur-arrival` | Akrura Comes to Take Krishna to Mathura | Akrur Ghat | Akrura's chariot arriving at Gokul; Akrura bowing to the footprints and to Krishna and Balarama; Nanda and gopas behind; Akrur Ghat river glimpse. | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| 20 | `story-kansa-vadh.webp` | `kansa-vadh` | Krishna in Mathura: Kubja, the Garland-Maker and Kamsa | Mathura | Krishna in Mathura: Kubja the garland-maker offering fragrance, the royal arena arches and Kamsa on his throne; one composed panel. | none | Essential | CREATIVE DEVOTIONAL ILLUSTRATION |
| 21 | `story-uddhava-sandesh.webp` | `uddhava-sandesh` | Uddhava Visits the Gopis | Govardhan | Uddhava sitting with the grieving gopis at Nandgaon (Uddhav Kyari); bees (bhramar) motif; set at NANDGAON, not Govardhan (see finding 8). | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| 22 | `story-radha-janma.webp` | `radha-janma` | Radha's Appearance at Raval | Raval | Radha's appearance at Raval: a lotus unfolding with the infant Radha, Vrishabhanu and Kirti rejoicing; golden dawn over the Yamuna. | none | Essential | CREATIVE DEVOTIONAL ILLUSTRATION |
| 23 | `story-sanket-meeting.webp` | `sanket-meeting` | Sanket: Where Radha and Krishna Meet | Sanket | Radha and Krishna meeting at Sanket under a twilight sky, the hills of Barsana and Nandgaon on either side; two paths converging. | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| 24 | `story-bhandirvan-vivah.webp` | `bhandirvan-vivah` | Bhandirvan: The Marriage of Radha and Krishna | Bhandirvan | The wedding of Radha and Krishna beneath the Bhandira banyan with Brahma officiating; flower mandap, sacred fire, gold and saffron. | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| 25 | `story-daan-leela.webp` | `daan-leela` | Daan Ghati: The Toll of Curd and Butter | Govardhan | The toll of curd and butter: gopis with pots on their heads stopped on a narrow pass (Daan Ghati) by playful Krishna and the gopas; Giriraj behind. | none | Essential | CREATIVE DEVOTIONAL ILLUSTRATION |
| 26 | `story-maan-mandir.webp` | `maan-mandir` | Maan Mandir: Radha's Gentle Displeasure | Barsana | Radha in gentle sulk (maan) in a hilltop pavilion at Barsana, Krishna approaching with flowers; sakhi in attendance; hill-fort temple silhouette. | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| 27 | `story-lathmar-holi.webp` | `lathmar-holi` | Lathmar Holi of Barsana and Nandgaon | Barsana | Lathmar Holi: women of Barsana striking playfully with staffs, men of Nandgaon shielding with shields; clouds of gulal; joyful, safe, non-violent. | none | Essential | CREATIVE DEVOTIONAL ILLUSTRATION |
| 28 | `story-nidhivan.webp` | `nidhivan` | Nidhivan: The Grove of Night Raas | Vrindavan | Nidhivan grove at night: gnarled intertwined tulsi trees, a hint of raas in moonlight, closed doors of the Rang Mahal; mystery and quiet. | none | Essential | CREATIVE DEVOTIONAL ILLUSTRATION |
| 29 | `story-seva-kunj.webp` | `seva-kunj` | Seva Kunj: Radha and Krishna Rest | Vrindavan | Seva Kunj: Radha and Krishna resting under flowering bowers, sakhis fanning and bringing water; evening light, peacocks. | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| 30 | `story-gopeshwar-mahadev.webp` | `gopeshwar-mahadev` | Gopeshwar Mahadev: Shiva Comes as a Gopi | Vrindavan | Shiva arriving in Vrindavan dressed as a gopi to join the Raas; a Shivalinga adorned with a nose-ring motif; moonlit. | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| 31 | `story-radha-kund.webp` | `radha-kund` | Radha Kund and Shyam Kund | Radha Kund | The twin sacred pools Radha Kund and Shyam Kund joined by a narrow channel; stepped ghats, lamps, devotees bathing at dusk. | story.radha-kund: assets/illustrations/stories/radha-kund.webp (178x171) | Essential | CREATIVE DEVOTIONAL ILLUSTRATION |
| 32 | `story-mansi-ganga.webp` | `mansi-ganga` | Mansi Ganga | Govardhan | The Mansi Ganga lake at Govardhan with stepped ghats and Giriraj behind; Ganga flowing in as Krishna wills; lit with lamps. | story.mansi-ganga: assets/illustrations/stories/mansi-ganga.webp (181x171) | Essential | CREATIVE DEVOTIONAL ILLUSTRATION |
| 33 | `story-kusum-sarovar.webp` | `kusum-sarovar` | Kusum Sarovar | Govardhan | Kusum Sarovar: the red-sandstone stepped bathing tank with pavilions and chhatris, kusum flowers in the foreground, soft sunrise. | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| 34 | `story-vishram-ghat.webp` | `vishram-ghat` | Vishram Ghat on the Yamuna | Mathura | Vishram Ghat on the Yamuna at Mathura: Krishna resting after Kamsa's defeat; ghat arches, boats, evening Yamuna aarti. | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| 35 | `story-giriraj.webp` | `giriraj` | Why Giriraj Shrinks Each Day | Govardhan | Giriraj (Govardhan) hill as a reclining sacred form that shrinks each day; the sage Pulastya, devotees and a gentle sense of scale. | story.giriraj: assets/illustrations/stories/giriraj.webp (180x171) | Essential | CREATIVE DEVOTIONAL ILLUSTRATION |
| 36 | `story-parikrama.webp` | `parikrama` | The Spirit of Govardhan Parikrama | Govardhan | Pilgrims on Govardhan Parikrama: a long line of devotees walking barefoot with the hill beside them; water-givers and resting spots. | slot story.parikrama exists, file missing | Essential | CREATIVE DEVOTIONAL ILLUSTRATION |
| 37 | `story-chaurasi-kos.webp` | `chaurasi-kos` | The Eighty-Four Kos Braj Parikrama | Braj | The 84-kos Braj Parikrama: a map-like miniature of the whole region (Mathura, Vrindavan, Govardhan, Barsana, Nandgaon) with the circuit path and pilgrims. | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| 38 | `story-vajranabh.webp` | `vajranabh` | Vajranabh Restores Braj | Braj | Vajranabh, Krishna's great-grandson, restoring the holy places of Braj with sages guiding him; craftsmen raising temples and kunds. | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| 39 | `story-banke-bihari.webp` | `banke-bihari` | Swami Haridas and Banke Bihari | Vrindavan | Swami Haridas in meditation in Nidhivan; the beloved Banke Bihari form appearing from the forest; tanpura and a hint of dawn raga. | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| 40 | `story-radha-raman.webp` | `radha-raman` | Gopal Bhatta and Radha Raman | Vrindavan | Gopal Bhatta Goswami and the self-manifested Radha Raman deity appearing from a shaligram; a humble kutir and a rising sun. | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| 41 | `story-madan-mohan.webp` | `madan-mohan` | Sanatan Goswami and Madan Mohan | Vrindavan | Sanatan Goswami worshipping Madan Mohan on the Yamuna bank near Dwadash Aditya hill; simple hut, tulsi and flute. | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| 42 | `story-govind-dev.webp` | `govind-dev` | Rupa Goswami and Govind Dev | Vrindavan | Rupa Goswami discovering the Govind Dev deity at Govinda Tila; the grand red-sandstone temple rising in the background. | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| 43 | `story-shrinathji.webp` | `shrinathji` | Shrinathji at Giriraj | Govardhan | Shrinathji with raised left hand at Giriraj as in the Pichwai tradition; lotus-patterned cloth, cows and flowering motifs. | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| 44 | `story-chaitanya-radha-kund.webp` | `chaitanya-radha-kund` | Chaitanya Rediscovers Radha Kund | Radha Kund | Chaitanya Mahaprabhu discovering the two forgotten ponds Radha Kund and Shyam Kund in rice fields; humble villagers pointing the way. | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| 45 | `story-mirabai-vrindavan.webp` | `mirabai-vrindavan` | Mirabai in Vrindavan | Vrindavan | Mirabai singing with an ektara in Vrindavan before a Giridhar Gopal image; a modest ghat setting; devotion without spectacle. | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| 46 | `story-surdas.webp` | `surdas` | Surdas and the Songs of Braj | Govardhan | Surdas, the blind poet-singer, singing with a tambura beside Giriraj; a listening group of villagers. | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| 47 | `story-raskhan.webp` | `raskhan` | Raskhan: A Poet Lost in Braj | Mahavan | Raskhan, the poet captivated by Krishna, writing verse beneath a tree in Braj; peacock feather and flute; Mahavan landscape. | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| 48 | `story-haridas-tansen.webp` | `haridas-tansen` | Tansen Comes to Swami Haridas | Vrindavan | Tansen coming to hear Swami Haridas sing in Vrindavan; a simple hut and lamp-lit raga atmosphere. | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| 49 | `story-hit-harivansh.webp` | `hit-harivansh` | Hit Harivansh and Radha Vallabh | Vrindavan | Hit Harivansh and the Radha Vallabh deity; the Raas Mandal tradition; a lamp-lit temple courtyard. | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| 50 | `story-nandgaon.webp` | `nandgaon` | Nandgaon: The Village of Nand Baba | Nandgaon | Nandgaon on its hill: Nand Bhavan above the village, Pavan Sarovar below, cowherds and cows in the fields; Nand Baba welcoming. | none | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |

Additional Shravan assets (`hero-shravan-listening-room` is counted in Section 2):

| Filename | Subject | Target | Master px (ratio) | Priority | Type |
|---|---|---|---|---|---|
| `shravan-library-empty.webp` | A resting flute and a closed pothi for the "no stories / no results" state. | apps/mobile/src/features/shravan/ShravanWebScreen.tsx | 1200 x 900 (4:3) | Optional | CREATIVE DEVOTIONAL ILLUSTRATION |
| `shravan-continue-listening-lamp.webp` | A small glowing diya motif behind the "Continue listening" strip; transparent. | apps/mobile/src/features/shravan/ShravanWebScreen.tsx | 1200 x 400 (3:1) | Optional | CREATIVE DEVOTIONAL ILLUSTRATION |

Developer follow-up after delivery (not part of the artwork brief): add 46 `story.<id>` keys to `ARTWORK_KEYS` and `docs/design/asset-manifest.json`, run `npm run artwork:sync`, make `storyArtworkKey()` accept non-`sample-` ids, and confirm live ids from Supabase.

## 7. Festival-specific artwork (10 festival themes)

Themes: `packages/design-tokens/src/palettes.ts` (`FESTIVAL_THEME_IDS`); windows: `packages/design-tokens/src/festivals.ts` (`BUILT_IN_FESTIVAL_WINDOWS`, 2027 dates below). Today festival themes change **colours only**; no festival artwork exists. Two assets per festival:

- `fest-hero-<id>.webp`: festival variant of the Home hero (same rules as Section 2: 2400 x 1500, left 45% calm, right-weighted subject, opaque), shown while the festival theme is active.
- `fest-motif-<id>.webp`: transparent horizontal ornament strip (2400 x 360, ~6.7:1) for the divider/closing band while the festival theme is active; clean alpha, no halo.

The art must **harmonise with that theme's swatches** (`palettes.ts`, `docs/FESTIVAL_THEMES.md`). Diwali and Maha Shivratri are **dark** themes: hero art must be night scenes on deep maroon/indigo; the others are light themes, using the theme's deepest swatch for the left field.

| Filename | Festival theme | Window (2027) | Mode | Subject and visual description | Priority | Type |
|---|---|---|---|---|---|---|
| `fest-hero-diwali.webp` | Diwali | 2027-10-25 to 2027-11-02 | dark | Rows of lit diyas on Braj ghat steps reflecting in the Yamuna at night; fireworks glow; gold on night maroon. | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| `fest-motif-diwali.webp` | Diwali | 2027-10-25 to 2027-11-02 | dark | Transparent ornament strip: Rangoli of lotus and diya, ring of diyas. | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| `fest-hero-holi.webp` | Holi | 2027-03-17 to 2027-03-24 | light | Phoolon ki Holi / gulal clouds in magenta and saffron over a Braj courtyard, Krishna-Radha motifs at distance; joyful. | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| `fest-motif-holi.webp` | Holi | 2027-03-17 to 2027-03-24 | light | Transparent ornament strip: Splash of gulal petals and pichkari motif. | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| `fest-hero-rakshaBandhan.webp` | Raksha Bandhan | 2027-08-15 to 2027-08-18 | light | A rakhi thread, thali with diya and sweets on soft blush and gold; sibling hands, no faces. | Optional | CREATIVE DEVOTIONAL ILLUSTRATION |
| `fest-motif-rakshaBandhan.webp` | Raksha Bandhan | 2027-08-15 to 2027-08-18 | light | Transparent ornament strip: Rakhi thread and flower garland. | Optional | CREATIVE DEVOTIONAL ILLUSTRATION |
| `fest-hero-janmashtami.webp` | Janmashtami | 2027-08-22 to 2027-08-26 | light | Midnight birth celebration: a decorated cradle (jhula) with baby Krishna silhouette, dahi-handi, peacock feathers; blue-night gold. | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| `fest-motif-janmashtami.webp` | Janmashtami | 2027-08-22 to 2027-08-26 | light | Transparent ornament strip: Peacock feather and cradle ornament. | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| `fest-hero-navratri.webp` | Navratri | 2027-09-29 to 2027-10-08 | light | Garba circle with lamp-lit kalash; vivid red and gold; devotees as silhouettes. | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| `fest-motif-navratri.webp` | Navratri | 2027-09-29 to 2027-10-08 | light | Transparent ornament strip: Garba dancer ring and kalash. | Recommended | CREATIVE DEVOTIONAL ILLUSTRATION |
| `fest-hero-dussehra.webp` | Dussehra | 2027-10-09 to 2027-10-10 | light | Victory of dharma: the Ram-Ravana effigy silhouette at dusk on a Braj ground; no violence. | Optional | CREATIVE DEVOTIONAL ILLUSTRATION |
| `fest-motif-dussehra.webp` | Dussehra | 2027-10-09 to 2027-10-10 | light | Transparent ornament strip: Bow-and-arrow with marigold border. | Optional | CREATIVE DEVOTIONAL ILLUSTRATION |
| `fest-hero-ganeshChaturthi.webp` | Ganesh Chaturthi | 2027-09-03 to 2027-09-14 | light | A decorated Ganesh idol (illustrated) in a festival pandal with modak, hibiscus and durva; warm red and gold. | Optional | CREATIVE DEVOTIONAL ILLUSTRATION |
| `fest-motif-ganeshChaturthi.webp` | Ganesh Chaturthi | 2027-09-03 to 2027-09-14 | light | Transparent ornament strip: Modak, hibiscus and durva ornament. | Optional | CREATIVE DEVOTIONAL ILLUSTRATION |
| `fest-hero-makarSankranti.webp` | Makar Sankranti | 2027-01-13 to 2027-01-16 | light | Kites over the Yamuna ghats, sesame sweets and sunrise; blue and saffron sky. | Optional | CREATIVE DEVOTIONAL ILLUSTRATION |
| `fest-motif-makarSankranti.webp` | Makar Sankranti | 2027-01-13 to 2027-01-16 | light | Transparent ornament strip: Kites and sun motif. | Optional | CREATIVE DEVOTIONAL ILLUSTRATION |
| `fest-hero-mahaShivratri.webp` | Maha Shivratri | 2027-03-04 to 2027-03-07 | dark | Night vigil: a Shivalinga with bilva leaves, crescent moon and snake ornament at a Gopeshwar Mahadev shrine; dark indigo and silver-gold. | Optional | CREATIVE DEVOTIONAL ILLUSTRATION |
| `fest-motif-mahaShivratri.webp` | Maha Shivratri | 2027-03-04 to 2027-03-07 | dark | Transparent ornament strip: Trishul, bilva leaf and crescent moon. | Optional | CREATIVE DEVOTIONAL ILLUSTRATION |
| `fest-hero-ramNavami.webp` | Ram Navami | 2027-04-13 to 2027-04-16 | light | A decorative scene with a bow, a saffron flag and a temple spire at dawn; serene yellow-gold. | Optional | CREATIVE DEVOTIONAL ILLUSTRATION |
| `fest-motif-ramNavami.webp` | Ram Navami | 2027-04-13 to 2027-04-16 | light | Transparent ornament strip: Dhanush, saffron flag and lotus. | Optional | CREATIVE DEVOTIONAL ILLUSTRATION |

Target components: `apps/mobile/src/features/home/HomeWebScreen.tsx` hero (`WebHero image`) and closing band, with `apps/mobile/src/web/ui/WebHero.tsx` theme gradient. Existing assets replaced: none. Selection logic (`activeFestival()` in festivals.ts picking the file) is a developer follow-up. The `assets/app-icons/thumbs` festival previews are native-only and unchanged.

## 8. Summary

### 8.1 Counts by priority and type

| Type | Essential | Recommended | Optional | Total |
|---|---|---|---|---|
| AUTHENTIC LOCATION PHOTOGRAPHY | 11 | 24 | 25 | 60 |
| CREATIVE DEVOTIONAL ILLUSTRATION | 29 | 59 | 21 | 109 |
| **Total** | **40** | **83** | **46** | **169** |

### 8.2 Counts by section

| Section | Essential | Recommended | Optional | Total |
|---|---|---|---|---|
| 2 Hero banners | 10 | 6 | 3 | 19 |
| 3 Home bento and supporting | 6 | 4 | 2 | 12 |
| 4 Yatra | 1 | 4 | 4 | 9 |
| 4.1 Places and stamps | 3 | 9 | 1 | 13 |
| 5 Towns | 5 | 17 | 22 | 44 |
| 6 Shravan stories | 15 | 35 | 2 | 52 |
| 7 Festivals | 0 | 8 | 12 | 20 |

One row = one deliverable file (plus its 1x export and format variants); `hero-onboarding-welcome` additionally has one portrait export, not counted separately.

### 8.3 Suggested first drop

All **Essential** rows (40): 10 heroes, 6 Home bento cut-outs, 1 Yatra arch photograph, 3 place photographs, 5 town photographs, 15 anchor story illustrations. The remaining stories, towns and all festival art follow in later drops.

## 9. Delivery checklist and folder structure

```
assets/web/
  heroes/      hero-*.avif|webp|jpg (+ @1x)
  bento/       bento-*.avif|webp|png (alpha)
  deco/        deco-*.webp, home-practice-*.webp (alpha)
  yatra/       yatra-*.avif|webp|jpg
  places/      place-*.avif|webp|jpg, stamp-*.webp (alpha)
  towns/       town-<id>.avif|webp|jpg (44 files)
  stories/     story-<id>.avif|webp (50 files)
  festivals/   fest-hero-<id>.*, fest-motif-<id>.webp (alpha)
  masters/     lossless PNG/TIFF (archive only, not bundled)
  rights-register.csv   one row per file (Section 1.6)
  README-delivery.md    credits, tool declaration, contact
```

Per-file checklist: (1) correct filename and folder; (2) exact master pixel size, sRGB, no upscaling; (3) text-safe area verified calm; (4) alpha edges clean on dark and light; (5) no burned-in text/watermark; (6) rights row complete and `Cleared`; (7) deity/iconography review recorded; (8) site permission and drone permit recorded for photographs; (9) AVIF + WebP (+ JPEG for photos) within the size budget; (10) 1x export provided.

Do **not** wire any file into the app until the owner has approved a set visually. Do not use existing low-resolution art as a permanent solution and do not add placeholder artwork. Until files arrive, screens keep the existing vector fallbacks (`TownArt`, `StoryPicture`), which are the correct no-image state.

## 10. How delivered files are picked up (already wired)

Put files in `apps/mobile/assets/web/<folder>/` (heroes, bento, towns, stories, yatra, places, deco) with the exact filenames above (webp, png or jpg), then run `npm run artwork:sync-web` (the web build step runs it too). The first drop of 21 priority files maps like this:

| Priority group | Filenames the screens look for | Where it appears |
|---|---|---|
| 3 module heroes | `hero-home-radha-krishna` (or `hero-home-yamuna-dawn`, `hero-home-braj-dusk`), `hero-yatra-govardhan-parikrama`, `hero-shravan-listening-room` | Home hero; Yatra header (right side); Shravan room background |
| 6 Home illustrations | `bento-yatra-giriraj-path`, `bento-shravan-flute-moon`, `bento-passport-stamp`, `bento-sankalp-diya-lotus`, `bento-seva-offering`, `bento-bhajan-flute-harmonium` | Home feature grid (Bhajan only in non-production builds) |
| 8 town photographs | `town-<town id, lower-case, hyphenated>`, e.g. `town-mathura`, `town-vrindavan`, `town-govardhan`, `town-barsana`, `town-nandgaon`, `town-gokul`, `town-mahavan`, `town-radha-kund` | Home featured and side town cards; Yatra destination cards |
| 4 visible story illustrations | `story-giriraj`, `story-mansi-ganga`, `story-radha-kund`, `story-parikrama` (the app's `sample-` ids map to these) | Shravan room, Up next, library cards (full-bleed when delivered) |

Optional: `yatra-arch-govardhan-parikrama` replaces the vector scene in the Yatra header arch. Names with no file keep the current art. The registry is for the web build only; the native app does not read it.
