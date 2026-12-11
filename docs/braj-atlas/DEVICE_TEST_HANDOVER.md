# Braj Atlas: physical device testing handover

## Prerequisites
* Android phone with USB debugging, on the same Wi-Fi as the PC (or connected by USB). Node and Android SDK as for the existing app. Internet on the phone (base map, photographs).
* The atlas data file must exist: `apps/mobile/src/features/atlas/atlas-internal.generated.json` (git-ignored). If it is missing, regenerate it (PostgreSQL in WSL running):
  1. Terminal A (keep open): `wsl -u root -- bash -c "service postgresql start; sleep 100000"`
  2. Terminal B: `cd tools` then `set PYTHONPATH=.` and `set BRAJ_TEST_DB_PASSWORD=<local db password>` then `python -P -m braj_atlas.db_pipeline --skip-data` (add no flag to also rebuild from the research files). Expected end of output: `"integrity": passed 61`, `"app_bundle_check": "all passed"`, `"app_reconciliation": "all passed"`.

## Environment configuration
The atlas is on only when `EXPO_PUBLIC_APP_ENV` is `dev` (or unset) or `staging`. Supabase variables are optional for `dev`. Do not use `production`: it deliberately hides the atlas.

PowerShell, from `apps/mobile`:
```
$env:EXPO_PUBLIC_APP_ENV = 'dev'
npx expo run:android        # builds and installs the development client (first time, native MapLibre module)
npx expo start --dev-client --clear   # afterwards; --clear is needed when you switch the env value
```
Metro caches separately for builds with and without the atlas; if the Atlas row is missing, restart with `--clear` and confirm the variable is `dev`.

## Navigation
Profile tab → **Internal tools → Braj Atlas**. Also: Explore tab → type a place name (atlas matches appear under the search box; tapping one opens its detail). Deep link inside the app: `/settings/atlas?id=BRJ-01629` (Banke Bihari).

## Expected behaviour
* **Directory** (no search): 13 kind tiles with counts (temples 793, monuments 592, kunds & sarovars 345, vans 196, ghats 169, villages 148, leela sthals 118, samadhis 54, ashrams 47, hills 42, pilgrimage stops 25, seva 4, baithaks 3), chip rows for kind and for state (Uttar Pradesh, Rajasthan, Haryana) then district.
* **Search**: English, Hindi or Gujarati; spelling variants and old names find the same entry once (try `Govardhan`, `गोवर्धन`, `ગોવર્ધન`, `Barsana`, `बांके बिहारी`, `Kudaravana`). Typing `kund` or `घाट` offers a category jump chip. Unmapped results show "Not on the map".
* **Map** (Map chip): about 2,023 pins when no filter is set; clusters show counts and zoom in when tapped; from about zoom 10 category icons appear, from 13 English place names; a coloured circle sits under each icon. The route button draws the Govardhan parikrama line. "Search this area" / location button fills "Nearby" under the map. Labels are Latin only, also in Hindi/Gujarati mode.
* **Detail** (tap a row or pin): category and verification pills; "Also known as"; location with a precision sentence (unconfirmed or village-level places say they are not on the map); sections only when data exists (about, spiritual, history, official timings, mentions, scripture, nearby, sources). Banke Bihari shows darshan lines with site and date; Hindi/Gujarati text shows the machine-translation notice.
* **Photographs**: only 8 places have photos (e.g. Banke Bihari BRJ-01629). Expect a "Loading photograph…" placeholder, then the image with credit and "open source page". With airplane mode the photo area shows a notice and "Try again"; the page stays usable.
* **Must not appear**: any pin for BRJ-01804, BRJ-01799, DOC-0383; any metadata-only photograph; any pin for villages-only documented places.

## Checklist
1. Atlas row present under Profile; opens without crash.
2. Counts on tiles match the numbers above.
3. Searches above return the expected place; Gujarati and Hindi keyboards work.
4. Filters: kind, state, district combine; clearing returns to the directory.
5. Map loads; cluster tap zooms; icons visible at zoom ≥ 10; labels at ≥ 13; route toggle works.
6. Pan then "Search this area" lists nearby places with distances; location button asks for permission.
7. Detail for: Banke Bihari (timings, photo), a documented place without a pin (Govind Kund, Chhatikara `DOC-0383`: "not shown on the map"), any entry in the "Villages & towns" tile, a kund.
8. Photo failure: airplane mode before opening Banke Bihari detail; then Try again after turning it on.
9. Dark mode, largest system font, rotate: no cut-off text or overlapping buttons.
10. Scroll the long result list (e.g. tile "Temples"): smooth, loads more at the end.
11. Hindi and Gujarati app language: strings readable (Devanagari/Gujarati conjuncts).
12. Production check on device if desired: install a production build; the Atlas row must be absent.

## Known MapLibre limitations
Latin labels only (Gujarati glyph range is not served by the provider; Devanagari shaping unverified); base map needs internet (OpenFreeMap has no uptime guarantee; the list still works if it fails); icons are unverified on device (if one is missing, the coloured circle still marks the place); only one route geometry.

## Collecting logs
* Metro console in the terminal running `expo start` (copy red-box text, include the line "Atlas").
* `adb logcat -d -s ReactNativeJS:V ReactNative:V MapLibre:V AndroidRuntime:E > atlas-log.txt` right after the failure.
* Screenshot (power + volume down), note the screen, the place id shown in the Metro log or the name searched, language, theme and whether airplane mode was on.
* For map problems also note zoom level (approx.), filter selected and whether the base map had loaded.
