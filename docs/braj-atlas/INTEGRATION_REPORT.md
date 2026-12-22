# Braj Atlas: app integration and UI rendering — execution report (2026-12-11)

Scope: app consumes the database-derived dataset. **Code-level only.** No emulator or device was used; no screen has been seen rendered; nothing was applied to Supabase.

1. **DB records eligible for integration**: 3,258 distinct canonical + documented places (1,877 canonical located, 1,381 documented) plus 148 referenced settlements and 12 forest points = 3,358 bundle entries after exclusions. Not every row is a destination.
2. **Unique destinations in the app**: 2,536 entries in destination groups (temples 793, monuments 592, kunds/sarovars 345, vans/groves 196, ghats 169, villages 148, leela sthals 118, samadhis 54, ashrams 47, hills 42, stops 25, seva 4, baithaks 3). A further 822 entries (516 visitor facilities, 306 historical names) are searchable but not listed as destinations.
3. **Mapped locations**: 2,023 (1,875 canonical located places with a source-published point + 148 OSM settlement points, labelled as village points). Of the destinations, 1,507 are mapped.
4. **Searchable without coordinates**: 1,335 = 1,321 documented places + 12 forest points (7 had only a village-level point, withheld) + 2 suppressed located places (BRJ-01804, BRJ-01799). They appear in search, directories and detail with a plain-language precision note; none is drawn and none is listed as "nearby".
5. **Excluded records and reasons**: 24 reviewed duplicates folded into canonical entries (names kept as aliases); 270 `NOCOORD:` source leads (not destinations); 2,059 settlement reference records with nothing documented; 60 `unresolved` documented records (database only).
6. **Duplicate resolution**: 24/24 folded; BRJ-00580 → BRJ-00582; Rangji, ISKCON, Radha Vallabh, Radha Raman resolve to single entries (tests). Banke Bihari BRJ-01629 keeps its "not the Vrindavan temple" note for the two other temples.
7. **Integrated multilingual profiles**: 1,663 current profiles, each with English, Hindi and Gujarati text; 2,836 cited claims. Hindi/Gujarati labelled machine-written, awaiting review.
8. **Spiritual / historical descriptions**: 308 spiritual, 255 historical; 904 places show deities/saints/leelas/festivals mentioned in cited claims; 759 carry tradition tags. Shown only where present; sources listed beneath.
9. **Scripture references**: 46 links on 14 places (explicit-in-text vs later identification marked; "AI interpretation awaiting Sanskrit expert review"). The other 322 records name places not yet in the atlas.
10. **Photographs**: 19 content-checked photos on 8 places, with author, licence, licence URL, attribution text and Commons page; 100 metadata-only photos withheld (still in the database). Places without photos show no image (no generated art as photo).
11. **Official timings**: 5 temples (Prem Mandir, Rangji, Banke Bihari, Janmasthan, ISKCON), with site and retrieval date and a "confirm locally" note.
12. **Existing features connected**: Braj Atlas screen (directory, search, map, nearby, detail), Explore search (atlas hits), Profile → Atlas entry (unchanged), parikrama route line (1 OSM route, 189 points; other route geometries not available), seva (4 gaushala entries) and facilities as directories. Production features untouched.
13. **UI screens updated/added**: `AtlasScreen.tsx` (rebuilt), `PlaceDetail.tsx` (new), `ExploreAtlasHits.tsx` (new, wired into `ExploreScreen.tsx`), `strings.ts`, `text.ts`, `map-icons.ts`, 15 category icon PNGs; `settings/atlas.tsx` unchanged (accepts `id`, `group`, `q` params).
14. **MapLibre status**: code complete — GeoJSON clustering with counts, category icon symbol layer over a coloured circle fallback, Latin labels, cluster-expansion zoom, category/region filtering feeding the map, nearby list, route layer toggle. **Not device-verified.** Label investigation: see PENDING_WORK §11.3 (Gujarati glyph range returns 404 at the provider; Devanagari shaping unverified).
15. **Search / filter**: English, Hindi and Gujarati via consonant skeleton (Gujarati mapped through its Devanagari twin), alternative/historical names and duplicate names resolve to one record, village/district/state text, category-name jump chips; group, state and district filters with real counts (UP, Rajasthan, Haryana); paginated virtualised list.
16. **DB refresh workflow**: `db_pipeline` → import → 61 integrity tests → exports → `db_app_bundle` → `db_app_check`. Old exporter retired (refuses to run); `run_all` no longer calls it.
17. **Code-level test results**: DB integrity 61/61; bundle contract 21/21; app `node --test` 345/345 (12 in atlas, incl. bundle contract tests: unique ids, no marker without a trustworthy point, BRJ-01804/BRJ-01799 unmapped, DOC-0383 `name_matched_unconfirmed` unmapped, photo identity/attribution, region counts, Banke Bihari search in English and Hindi); `tsc --noEmit` clean (excluding another session's `features/bhajan`); eslint clean on changed files.
18. **Still needs a device**: all visual/layout checks, map rendering and icons, Devanagari/Gujarati readability, photo loading, dark mode, large text, performance on a mid-range phone.
19. **Production protection**: `metro.config.js` guard and `atlasEnabled()` unchanged. `EXPO_PUBLIC_APP_ENV=production expo export --platform android` succeeded; the Hermes bundle contains none of `BRJ-01629`, `DOC-0383`, `osm_pbf:node`, `Banke Bihari Mandir`. Only the small category icon PNGs ship. No Supabase change.
20. **Updated pending work**: `PENDING_WORK.md` §11, `DATA_BACKLOG.md`, `BUNDLE_VS_DATABASE.md`, `DB_HANDOVER.md`.

Authoritative counts: `out/internal/exports/app_bundle_manifest.json` (total 3,358; mapped 2,023; without coordinates 1,335).

## Closure update
Final checks, reconciliation (5,771 database rows = 3,358 included + 2,413 excluded), full-content production/dev bundle scan, photo failure states and repeatable refresh are in `FINAL_CLOSURE_REPORT.md`; owner device steps in `DEVICE_TEST_HANDOVER.md`. Item 14 and 18 stand: nothing is device-verified.


## Supabase update
Data source changed from the bundled file to Supabase (public tier, 1,305 entries; read through select-only RPCs, one page / place / map tile per request). Counts above describe the complete database-derived bundle; the app and Supabase hold the public tier only. See `FINAL_CLOSURE_REPORT.md`, addendum 2.
