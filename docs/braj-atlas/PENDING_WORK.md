# Braj Atlas: pending work (deferred, not cancelled)

Last updated: 2026-12-10. Nothing here has been done unless stated. Each item records status, existing implementation, files, outstanding work, blockers, dependencies and exact next steps.

## 1. Audio (deferred by the owner)

| Item | Status | Existing implementation | Outstanding | Next step |
|---|---|---|---|---|
| Braj Shravan audio generation | **Not started; 0 audio assets exist** | Narration scripts live in `data/braj-atlas/research/profiles/profiles_all.jsonl` (`narration`, `narration_kind`, `narration_tts` with citations stripped). Pilot scripts are in `docs/braj-atlas/pilot/`. | Generate audio after language review | Owner approval, then run TTS over `narration_tts`, store under a new asset path |
| Pronunciation and recording quality review | Not started | none | Hindi/Gujarati Braj name pronunciation list | Build the list from `names.source_spellings` and the glossary |
| Additional narration scripts | Partly: short (40-80 words) and full (130-230 words) scripts exist for places with enough evidence | `p3_profile_packs.py`, `WRITING_SPEC.md` | More scripts only where claims support them | Continue only after new claims arrive |
| Audio playback testing | Not run | Manual-playback UI note in `AtlasScreen.tsx` | Needs a device | Device phase |
| GPS-triggered audio and geographic trigger validation | **Disabled by policy** (`audio_gps_trigger: disabled`) | Logged in `corrections/changes.jsonl` (`audio_trigger_policy`); bundle flag in `export_app_bundle.py` | Trigger radii must never be derived from settlement-level or traditional-forest points | Needs surveyed spot coordinates (field verification) first |

Preserve all existing scripts. Do not generate audio until the owner authorises it.

## 2. Device testing

| Item | Status | Notes |
|---|---|---|
| Android emulator | **Not used since the shared-emulator incident** | emulator-5554 is shared with other sessions. Never reboot it, uninstall or clear data. Ask first. |
| Physical Android device | Not available | Needed for the MapLibre label issue |
| Physical iOS device | Not available | |
| MapLibre label root cause | **Unknown.** Labels are absent on the SwiftShader emulator. Options in code: `androidView="texture"`, glyph/font source reachability, GPU variant | Test on a real phone with labels first; then try `androidView="texture"` and a locally bundled glyph set |
| Full app interaction test | Not run | Run the checklist after a device is available |

Do not claim any rendering is device-verified.

## 3. Human review (not done; nothing is marked reviewed)

- Hindi and Gujarati language review: all HI/GU text is machine translation or transliteration ("awaiting language review"). Names are `translit_review: true`. Glossary `research/glossary/braj_glossary.json` is editorial.
- Sanskrit expert review: all scripture records carry "AI interpretation - awaiting Sanskrit expert review". Devanagari in the Bhagavata records is a mechanical conversion of GRETIL IAST and is unproofread.
- Gaudiya tradition review, Pushtimarg tradition review: tradition statements come from the Gaudiya parikrama guide and Growse only; no Pushtimarg source has been processed.
- Local Braj historian review and field verification: no coordinates are field-verified; settlement-level points are not spot locations.
- Direct temple trust confirmation: darshan timings and contact details are **only** to be taken from temple authorities. None is recorded from historical literature.

## 4. Production release (blocked until the owner approves)

- Final licensing review (see `docs/braj-atlas/source_licensing_report.md` and `research/batch/PRIMARY_SOURCE_RIGHTS.md`). The GRETIL Bhagavata text is CC BY-NC-SA 4.0 and Sanskrit Wikisource Garga text is CC BY-SA 4.0, so excerpts need a share-alike and non-commercial clearance before any commercial release.
- Production Supabase migration: **not executed**. Local migrations only.
- Production data publication, deployment, App Store and Play Store release: not started.
- Production guard: `apps/mobile/metro.config.js` replaces `atlas-internal.generated.json` with an empty module unless `EXPO_PUBLIC_APP_ENV` is `dev` or `staging`. Re-verify with `expo export` before every release.

## 5. External data dependencies (requests are in `docs/braj-atlas/DATA_REQUESTS.md`)

| Dependency | Needed for | Status |
|---|---|---|
| UPBTVP (Braj Teerth Vikas Parishad) data reuse permission | Using the development plan data beyond internal research | Request ready; unanswered |
| UPBTVP padav sthal inventory | The government map shows 12 icons vs 36 stated; 34 are unnamed in every source | Request ready |
| Braj Foundation surveys | Original heritage surveys | Request ready |
| INTACH GIS datasets | Heritage geometry | Request ready |
| LGD village exports | Needs human interaction (CAPTCHA); not bypassed | Waiting |
| Temple trusts | Darshan timings, contacts | Request ready; per-trust |
| Parikrama organisers | Route geometry and camps | Request ready |
| Gaudiya and Pushtimarg scholars | Tradition review | Request ready |
| Sanskrit experts | Scripture records | Request ready |
| Wisdomlib / other web copies of Bhagavata | Blocked by Cloudflare (HTTP 403); not bypassed | Not needed now |
| Dutt Bhagavata (public domain) Skandha 10 ch. 7 onward | Only ch. 1-6 acquired | Search internet archive scans; Sanskrit text now covers all of Skandha 10 via GRETIL |

## 6. Data work still open

- Batch 2 profile writing (1,260 targets: 42 settlements, 113 candidates, 1,103 documented places without coordinates, 2 forest points) and merge, in progress; see the progress report.
- Bhagavata Skandha 10 chapters 24-47 and Garga Samhita Khandas 1-2: in progress. Garga Khanda 5 chapter 23 is missing in the Wikisource transcription (a copy of ch. 22); check against the 1892 print.
- Linking scripture records to canonical places (scripture_as_cited, independently located).
- Padav sthals: 36 are stated, 12 icons are drawn on UPBTVP plan p. 187. No coordinates for any named padav.
- Photograph collection: 19 verified assets for 8 places; broader search not done.
- Rajasthan and Haryana coverage: weaker than Uttar Pradesh. Source-based expansion remaining.
- Unmatched names: 1,509 classified; 1,103 documented places without coordinates; 5 unresolved; 5 outside Braj.
- Seva organisations, gaushalas, dharamshalas, bhandaras: only what OSM and the UPBTVP plan contain.
- Routes: no route geometries have been created. Straight lines between stops are not acceptable.

## 7. App work that needs a device or owner decision

- Documented places without coordinates (DOC records) are not yet in the app's search and category lists. They are in `research/kb/documented_places.jsonl`.
- tsc errors under `apps/mobile/src/features/bhajan/` belong to another session and were not touched.

## 8. Update 2026-12-11

- **Geolocation of documented places** (`tools/braj_atlas/p3_geolocate.py`, output `research/kb/documented_places_geo.jsonl`): village-level, approximate (near a named anchor), 1 name-matched feature, district-level and unknown tiers. 300+ places still have no resolvable settlement. Next: read the unprocessed gazetteers (Aligarh, Agra, Etah, Bulandshahr, Atkinson 1884), then census/pargana lists for old spellings; field or temple-trust confirmation for any exact point.
- **Official visitor info**: timings for 5 temples recorded in `research/visitor/official_visitor_info_v2.json`; only 3 are linked to canonical places in the app (Janmasthan, Prem Mandir, Banke Bihari). Rangji, ISKCON, Radha Vallabh and Radha Raman need a reviewed canonical identity (several same-name rows exist). Banke Bihari, ISKCON and Janmasthan timings need a re-check (self-declared official, JavaScript-rendered or possibly stale).
- **Padav sthals**: no public page names the 36 government padavs. UPBTVP lists 44 route stops on its 84 Kos page (route points, not designated padavs). Needs the owner request in DATA_REQUESTS.md.
- **Gazetteers**: 157 claims, 79 new documented places loaded; 24 "maybe" rows and 38 "already known" rows are not yet merged into existing profiles.
- **MapLibre**: place-name labels (Latin, Devanagari and Gujarati; Noto Sans Regular, available from the style's glyph server) were added at zoom 12 and above. Root cause of the base-map labels missing on the emulator is still unknown; glyph availability is ruled out by code/network check. Needs a physical phone.
- **Narration**: no new scripts were written in this round (owner instruction); existing scripts are preserved.

## 9. Update 2026-12-11 (final data + database round)

Full results: `FINAL_DATA_DB_REPORT.md`; database contracts: `DB_CONTRACTS.md`; tests: `DB_INTEGRITY_REPORT.md`. Deferred items in sections 1-4 are unchanged (audio, device testing, human review, production migration/release): nothing in them was done.

New open work:
- **Production database**: the two proposed migrations are tested locally only. Applying to Supabase needs the owner's explicit approval; run `db_pipeline` against a staging project first.
- **App integration of the new data** (DOC places 1,381, 119 photos, precision labels, claims, inventories) is deferred by instruction; the earlier app bundle export is stale relative to the database.
- **Review queues**: `kb/gazetteer_maybe_review.csv` (270), 43 multi-target "known" gazetteer rows, `duplicate_review_queue.csv` (166), 4-5 open identity decisions, 165 unresolved settlement contexts, 117+9 scripture identifications.
- **Unread sources**: Atkinson Aligarh 1879, Bulandshahr 1875, Cunningham Vol. I, Whiteway 1879, Growse Illustrations 1873, Curzon handbooks, Vaishnavan Varta, 84 Baithakji (needs OCR + rights check), Mathura 1911 Brindaban entry (keyword-filtered only), fairs appendices (OCR illegible).
- **Photos**: 100 new photos approved on Commons metadata only; a human should check identity and people (pixel review). Places without safe photos are listed in the report.
- **Profiles**: 209 new profiles are mostly `basic` (one claim each). Further writing waits for more claims.
- **Pushtimarg track**: only Braj baithaks read; need Pushtimarg scholar review. Padav names still unavailable.

## 10. Close of the data and database phase (2026-12-11)

The data collection and local database phase is **closed**; outstanding research continues as the backlog `DATA_BACKLOG.md` (not cancelled). Handover: `DB_HANDOVER.md`, `DB_QUERIES.md`, `BUNDLE_VS_DATABASE.md`, `FINAL_DATA_DB_REPORT.md`, `HANDOVER_REPORT.md`.

Unfinished, in order of the next phase:
1. **App integration** (not started): regenerate the bundle from the database (the current bundle lists 24 duplicate places, lacks 259 documented places, 100 photos, 209 profiles, resolved identities and the new precision labels); render documented places, precision, photo attribution, official timings; keep the production guard and re-check with `expo export`.
2. **Production database**: apply the two proposed migrations only after owner approval and a staging dry run; nothing is applied to Supabase.
3. **Data backlog** (see `DATA_BACKLOG.md`): open identity decisions (5), 166 proximity pairs, 270 gazetteer "maybe" rows, 43 multi-target rows, 375 documented places without geography, 165 unresolved settlement contexts, 126 scripture identifications, unread source portions, inaccessible datasets (UPBTVP, Braj Foundation, INTACH, LGD, temple trusts, parikrama organisers), padav sthal names, routes other than Govardhan.
4. **Photos**: pixel-level identity/people review of the 100 metadata-only photos; owner sign-off before public use.
5. **Human review**: Hindi/Gujarati language, Sanskrit expert, Gaudiya/Pushtimarg tradition, local historians, temple trust confirmation of timings, field verification (0 coordinates verified), licensing sign-off.
6. **Deferred (owner instruction)**: audio generation, narration, GPS-triggered audio, device and emulator testing, release.

## 11. App integration and UI rendering (2026-12-11) — done at code level, NOT device-verified

Done: the app now consumes a **schema-2 bundle generated from the database** (`db_app_bundle.py`, tests `db_app_check.py`, both run by `db_pipeline`); new TypeScript model/search/detail/map UI in `apps/mobile/src/features/atlas/`. Report: `INTEGRATION_REPORT.md`.

Needs a device or the owner (nothing below has been seen on a screen):
1. **Render check of every atlas screen** (directory tiles, region chips, result list, detail sheet, photo layout, Devanagari/Gujarati readability, dark mode, large text) on a physical device or the owner's emulator. No screenshots were taken.
2. **MapLibre rendering**: clustering with visible counts, category icons (`assets/atlas-icons/*.png`, symbol layer with a circle fallback beneath), cluster expansion, route line, Latin labels. Code and style were checked, rendering was not. If an icon fails to load the coloured circle under it still marks the place.
3. **Map label issue (investigated at code/config level only).** The style `liberty` takes glyphs from `https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf` with fonts `Noto Sans Regular/Bold/Italic`; the atlas layers use exactly those names (so a font-name mismatch is ruled out). The Latin and Devanagari ranges are served (HTTP 200); the **Gujarati range 2688-2943 returns 404**, so Gujarati map labels cannot draw with this provider. Devanagari conjunct shaping in MapLibre Native is unverified. Therefore map labels are **Latin names only** (all three languages); Hindi/Gujarati names appear in the list, search and detail. A device check can decide whether Devanagari map labels are acceptable; a self-hosted glyph set would be needed for Gujarati.
4. **Commons photographs** load from `commons.wikimedia.org/wiki/Special:FilePath/...` at run time (network, disk-cached by expo-image). Only the 19 content-checked photos are in the bundle; the 100 metadata-only photos stay in the database (`identity_check = metadata_only`) until a person has looked at them.
5. **Language review**: Hindi/Gujarati profile text and the UI strings in `strings.ts` are machine-written (labelled in the detail screen); scripture readings await Sanskrit expert review.
6. **Not connected on purpose**: nothing in the production build reads the atlas (guard unchanged; verified, see report). Connecting atlas places to the production `SacredPlace` contract / Supabase `places` waits for the owner's release decision (section 4).
7. Deferred as instructed: audio, narration, GPS-triggered audio, device/emulator testing, production Supabase migration, deployment, store release, new data rounds.

## 12. Closure (2026-12-11)
Implementation phase closed at code level (`FINAL_CLOSURE_REPORT.md`). Owner device testing: `DEVICE_TEST_HANDOVER.md`. Pending, unchanged: native **Hindi and Gujarati map labels** (needs a self-hosted glyph set for Gujarati and a device check of Devanagari shaping; labels stay Latin-only until then), device verification of all screens, language and expert reviews, pixel review of the 100 metadata-only photos, production migration/release (owner approval), audio and narration.


## 13. Supabase storage (2026-12-11)
Done: public tier (1,305 entries) stored in the shared Supabase project and read page by page by the app; restricted tier (2,053) archived in `C:\Users\HP\Downloads\BrijApp\braj-atlas-restricted-archive`. Pending: owner decision on releasing the atlas to production builds (still dev/staging only); per-source decisions that would move restricted records into the public tier (UPBTVP permission, traditional documents, Braj Foundation); confirmation on publishing paraphrased profile text derived from copyright-reserved facts-only sources; device verification of everything (nothing rendered or tapped yet); native Hindi and Gujarati map labels (self-hosted glyphs).
