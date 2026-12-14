# Braj Atlas: physical device testing handover

## How the data reaches the phone (server-side, Supabase)
Supabase project `dptvnpbwbmyjwydqevyh` (same for dev, staging and production) holds only the **49 famous places** of Braj, each bound to a town (Vrindavan 13, Mathura 10, Nandgaon 6, Kaman 6, Govardhan 5, Radha Kund 3, Barsana 2, Chhata 2, Kosi Kalan 1, Deeg 1) with 206 supporting claims and 1 route. Ranked by how widely a place is documented. The other 1,256 public-tier records and the 2,053 restricted ones are archived in `C:\Users\HP\Downloads\BrijApp\braj-atlas-restricted-archive` (`07_not_used_in_app` for the former, `01`-`06` for the latter) and are not in Supabase.

The app calls read-only functions (`atlas_meta`, `atlas_list` with `p_town`, `atlas_detail`, `atlas_map`, `atlas_routes`) that return one page, one place or the visible map area. Town page: 6 places, "Show more places" adds 6. Explore: town chips, 8 places at a time. Cards show the Commons photograph when there is one, otherwise the painted temple illustration (also while loading or if the photo fails).

## Prerequisites
* Android phone with USB debugging and **internet on the phone** (Supabase, base map, photographs). No PC service, no same-Wi-Fi requirement.
* `apps/mobile/.env` already holds `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for the shared project. The atlas uses these and nothing else.

## Commands
The atlas is available in every build (dev, staging, production). PowerShell, from `apps/mobile`:
```
$env:EXPO_PUBLIC_APP_ENV = 'dev'
npx expo run:android                  # first time (native MapLibre module)
npx expo start --dev-client --clear   # afterwards; --clear whenever an EXPO_PUBLIC_ value changes
```
To refresh the Supabase data after regenerating the database export: see `DB_HANDOVER.md` ("Supabase upload").

## Navigation
Profile tab → **Explore → Braj Atlas**. Every town page lists only that town's famous places. Also the **Explore tab**: a "Sacred places of Braj" section with kind chips and counts, the first 8 places, **Show more places**, **See all in Braj Atlas**; typing in the Explore search shows matching atlas places after a short pause. Inside the app: `/settings/atlas?id=BRJ-01629` opens Banke Bihari.

## Expected behaviour
* **Directory** (no search): kind tiles with counts of the **public tier**: temples 366, villages 148, vans/groves 97, kunds & sarovars 93, monuments 70, ashrams 8, samadhis 8, ghats 5, seva 1, baithak 1 (plus 508 visitor facilities that are searchable). Leela sthals, sacred hills, pilgrimage stops and every documented-without-coordinates place are restricted tier for now and are not in the app. Chip rows for kind, state (Uttar Pradesh, Rajasthan) and district.
* **Search**: English, Hindi or Gujarati; spelling variants and old names find the same entry once (try `Govardhan`, `गोवर्धन`, `ગોવર્ધન`, `बांके बिहारी`). Typing `kund` or `घाट` offers a category jump chip.
* **Map** (Map chip): about 1,303 pins with no filter; clusters show counts and zoom in when tapped; category icons from about zoom 10, English place names from 13, a coloured circle under each icon; the route button draws the Govardhan parikrama line; "Search this area" / location button fills "Nearby". Labels are Latin only, also in Hindi/Gujarati mode. The map refreshes (spinner, small request) when you pan or zoom.
* **Detail**: category and verification pills; "Also known as"; location with a precision sentence; sections only when data exists (about, spiritual, history, official timings, mentions, scripture, nearby, sources). Banke Bihari shows darshan lines with site and date. Claims from sources that do not allow redistribution appear with their source but without text. Hindi/Gujarati text shows the machine-translation notice.
* **Photographs**: only 8 places have photos (e.g. Banke Bihari). Expect "Loading photograph…", then the image with credit and "open source page". In airplane mode the photo area shows a notice and "Try again"; the page stays usable.
* **Must not appear**: any pin for BRJ-01804 or BRJ-01799 (public entries, no pin, "not shown on the map"); DOC-0383 or any restricted record; any metadata-only photograph.

## Checklist
1. Atlas row present under Profile; opens without a crash.
2. Counts on tiles match the numbers above; "All" shows 1,305 and lists load page by page.
3. Searches above return the expected place; Hindi and Gujarati keyboards work.
4. Filters: kind, state, district combine; clearing returns to the directory.
5. Map loads; cluster tap zooms; icons visible at zoom ≥ 10; labels at ≥ 13; route toggle works; panning refreshes pins without freezing.
6. "Search this area" lists nearby places with distances; the location button asks for permission.
7. Detail for: Banke Bihari (timings, photo), BRJ-01804 (no pin), a village from the "Villages & towns" tile, a kund.
8. Photo failure: airplane mode before opening Banke Bihari; then Try again after turning it on.
9. Dark mode, largest system font, rotate: no cut-off text or overlapping buttons.
10. Scroll a long list (e.g. "All" or Facilities): smooth; a spinner at the end, then the next 20 rows; no freeze. Explore: first page quickly, "Show more places" adds 8. Airplane mode mid-scroll: an inline "could not load / Try again", the rest keeps working.
11. Hindi and Gujarati app language: strings readable (Devanagari/Gujarati conjuncts).
12. Production build (`EXPO_PUBLIC_APP_ENV=production`): the Atlas row is present and works. Open Govardhan: only Govardhan places; Mathura: only Mathura places.

## Known limitations
* Latin map labels only: the Gujarati glyph range is not served by the map provider, Devanagari shaping is unverified.
* The base map needs internet (OpenFreeMap has no uptime guarantee; lists still work if it fails). Icons are unverified on device; if one is missing, the coloured circle still marks the place. Only one route geometry exists.
* Within equal search scores the order of results may differ slightly from the earlier local reference service (totals are identical).

## Collecting logs
* Metro console in the terminal running `expo start` (copy red-box text).
* `adb logcat -d -s ReactNativeJS:V ReactNative:V MapLibre:V AndroidRuntime:E > atlas-log.txt` right after the failure.
* Screenshot, with the screen, the place or search text, language, theme, and whether airplane mode was on. For map problems also the approximate zoom and the filter selected.
* Data problem check without the phone: `curl -X POST "<EXPO_PUBLIC_SUPABASE_URL>/rest/v1/rpc/atlas_list" -H "apikey: <publishable key>" -H "Content-Type: application/json" -d "{\"p_limit\":3}"` should answer with 3 items.
