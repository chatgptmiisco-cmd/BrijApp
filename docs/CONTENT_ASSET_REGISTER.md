# Content asset register

Every image, font, illustration, audio file and text corpus used by the app is listed here with its
source, owner and usage rights (owner's prompt §23). **Nothing may ship in a public build while its
status is anything other than `Cleared`.** Development and internal staging builds may use
`Owner-supplied — rights unverified` items, clearly treated as placeholders.

| Asset                                                                  | Path                                                                   | Source / author                                                                   | Rights                                               | Status                             | Notes                                                                                                                                                          |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ---------------------------------------------------- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Radha-Krishna miniature painting (Pichwai/miniature style, ~1971×1971) | `apps/mobile/assets/images/braj/hero-radha-krishna-miniature.jpg`      | Supplied by the product owner; original artist, publisher and licence **unknown** | Unverified                                           | Owner-supplied — rights unverified | Intended as a Home/onboarding hero (Phase 02). Owner must confirm source and licence, or replace with a commissioned/licensed work, before any public release. Owner decision 2026-11-27: **used in the Home hero at the owner's direction; the owner accepts responsibility for its rights** (no clearance has been verified by the developer). Set `APPROVED_HERO_ARTWORK` to `null` to revert to the original vector scene. |
| Theme palettes (4 × 5 hex swatches)                                    | `docs/design-references/theme-palettes.png` → `packages/design-tokens` | Supplied by the product owner                                                     | Colour values (not creative works needing a licence) | Cleared for use                    | Transcribed by hand; verify against the image if a swatch looks wrong.                                                                                         |
| Expo template icon / splash / adaptive-icon artwork                    | `apps/mobile/assets/images/{icon,splash-icon,android-icon-*}.png`      | Expo `default@sdk-58` template                                                    | Expo template licence                                | Placeholder — must be replaced     | Phase 02 replaces with original Mera Brij brand assets. Not acceptable for store submission.                                                                   |
| UI reference images (3)                                                | `docs/design-references/ui-ref-*.jpg`                                  | Third-party product imagery                                                       | Not ours                                             | Reference only — never bundled     | See `docs/design-references/README.md`.                                                                                                                        |

## Fonts and icons

| Asset | Source | Licence | Status |
| --- | --- | --- | --- |
| Manrope (400/500/600/700) via `@expo-google-fonts/manrope` (Latin: English and Hinglish) | Google Fonts / Mikhail Sharanda | SIL Open Font License 1.1 (package metadata: MIT AND OFL-1.1) | Cleared |
| Noto Sans Devanagari (400/500/600/700) via `@expo-google-fonts/noto-sans-devanagari` | Google Fonts / Noto project | SIL Open Font License 1.1 | Cleared |
| Noto Sans Gujarati (400/500/600/700) via `@expo-google-fonts/noto-sans-gujarati` (Gujarati) | Google Fonts / Noto project | SIL Open Font License 1.1 (package metadata: MIT AND OFL-1.1) | Cleared |
| UI illustrations: peacock feather, lotus, temple arch, flute, tulsi, Govardhan hills, brand mark (`apps/mobile/src/components/art/svg.ts`) | Created for this project from geometric primitives (no traced or copied artwork) | Original; owner may relicense | Cleared |
| Lucide icons via `lucide-react-native` | Lucide contributors | ISC | Cleared |

The OFL text should ship in an in-app "open-source licences" screen before public release (Phase 15).

## Spiritual content, audio and coordinates

None exists. All stories, transcripts, narrations, place coordinates and trigger radii must be
rights-cleared and human-reviewed before publication (spec §23.3). Development fixtures will be
labelled **synthetic** and must never be presented as authentic Braj data.

## Bhakti Sangrah audio (Phase 1, 2026-12-10)

Nothing is bundled or cleared. Candidates, evidence and rejections are in `data/bhakti-sangrah/audio-inventory.json` and `data/bhakti-sangrah/_archive/docs/BHAKTI_SANGRAH_PHASE1.md` (archived). Status of every item: **Not cleared** (pronunciation review, rights-chain confirmation and device tests pending).
