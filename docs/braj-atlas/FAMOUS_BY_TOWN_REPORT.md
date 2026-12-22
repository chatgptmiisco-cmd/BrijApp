# Famous places by town: what changed (2026-12-14)

* **Curation** (`apps/mobile/src/features/atlas/curation.ts`, tests in `curation.test.ts`): destination groups only, score >= 5 (+5 listed in the app's own town list, +4 Wikidata, +3 official timings, +3 photograph, +2 non-basic profile, +2 multi-source, +1 scripture), one town per place (nearest town centre), per-town cap 14, duplicates and lower-case raw map tags dropped. Result: 49 places.
* **Supabase**: migration `20261216000000_braj_atlas_famous_by_town` (additive: `town`, `rank`, `img`, `atlas_list(p_town)`, most famous first). `atlas-upload.mjs --migrate --apply` uploads only the curated set and deletes the rest. Verified remote: 49 places, 206 claims, 1 route, 0 restricted.
* **Archive**: `braj-atlas-restricted-archive/07_not_used_in_app/` holds the 1,256 removed public-tier records (full JSON per group, CSV index with the reason, MANIFEST, README on bringing any back).
* **App**: Explore has town chips and cards (photo or temple illustration); each Town page shows only its own places; the atlas is enabled in production builds; "internal / unreviewed" wording removed.
* **Limit**: famous places that exist only in the restricted tier (e.g. Rangji, Gokulnath, Nand Bhavan) cannot appear until their sources are cleared. Gokul, Bharatpur and most villages have 0 places so far.
