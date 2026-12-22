# My Seva — NGO directory and direct-contact platform

_Status: implemented at code level; **not** rendered on a device, **not** applied to any Supabase project. 2026-12-11._

My Seva only connects people with organisations. There is no payment, donation link, bank/UPI field, contribution record, volunteer form, history or messaging, in the schema or in the app.

## What exists

| Area | Where |
| --- | --- |
| Database (tables, RLS, RPCs, buckets, category seed) | `supabase/proposed/20261214000000_seva_directory.sql` (**proposed, not applied**) |
| Database validation (50 checks on a real Postgres engine) | `supabase/tests/seva_directory_validation.mjs` |
| Discovery: home, search, filters, near me, Brij, pagination | `features/seva/SevaScreens.tsx` (`SevaHub`, `OrgListScreen`), `seva-ui.tsx`, `seva-api.ts` |
| Organisation profile + direct contact (call, WhatsApp, email, website, directions), report wrong info, claim | `OrgProfileScreen` |
| Register organisation, claim a listing, my applications | `features/seva/SevaManageScreens.tsx` (`RegisterScreen`) |
| Manage organisation (representative) | `ManageScreen` |
| Admin review (registrations, claims, contact changes, reports, suspend) | `AdminScreen` (visible only to rows in `seva_admins`; every action re-checked in the database) |
| Pure logic + tests | `features/seva/seva-logic.ts`, `seva-logic.test.ts` |
| Routes | `app/seva/{index,ngos,ngo,register,manage,admin}.tsx` |
| Importer | `tools/seva_import/` (README there), data in `data/seva-ngo/` |
| Strings (en, hi, gu, hinglish) | `i18n/resources/*.ts`, namespace `seva` |

Removed: the old campaign / "my interest" screens and `seva-view*` (out of scope). The generic Content-manager `ngo`/`campaign` types were left untouched.

### Behaviour rules implemented
- Status: **Publicly Listed** (imported, never auto-verified), **Verification Pending**, **Verified** (only by admin approval). Rejected / suspended / merged rows are hidden from the public by RLS.
- Contact buttons exist only when a valid link can be built from real data; empty sections are not rendered; requirements show only if confirmed within 180 days; "how you can help" shows only what the organisation (or source) states.
- Edits by a representative: description, requirements, address, hours, categories, services, activities, help options, logo, photos apply at once. Name, type, phone, WhatsApp, email, website and registration identity go to `seva_org_changes` for admin approval. `status`, coordinates and ownership can never be edited by a representative.
- Registration documents: private bucket `seva-docs`; uploader can only write into their own folder and cannot read back; only `seva_admins` can read (reviewer opens a 10-minute signed link).
- Location: one-shot foreground position only when the person taps "near me"; nothing is stored or tracked.

## Data collected (generated 2026-12-11, `data/seva-ngo/out/stats.json`)

All **1,883** organisations are **Publicly Listed (imported)**; **0 registered, 0 verified**.

| Measure | Count |
| --- | --- |
| Organisations (after filtering and de-duplication; 8 duplicates dropped) | 1,883 |
| With official website | 1,505 |
| With official phone | 26 |
| With WhatsApp | 1 |
| With email | 36 |
| Contactable by phone, email or website | 1,511 |
| With written address / full address (address + city + PIN) | 21 / 12 |
| With confirmed coordinates | 272 |
| With district (from coordinates) | 272 |
| With a source reference | 1,883 |
| With a meaningful description | 0 |
| With photographs | 0 |
| With confirmed Seva requirements | 0 |
| With registration number / Darpan ID | 0 / 0 |
| In the Brij region (≤ 60 km of Mathura) | 5 |

By state (only organisations with coordinates can be placed): Delhi 109, Maharashtra 23, Karnataka 22, Kerala 16, Tamil Nadu 16, Uttar Pradesh 12, West Bengal 12, Haryana 10, Gujarat 8, Telangana 8, Andhra Pradesh 7, Rajasthan 7, Himachal Pradesh 3, Jharkhand 3, Madhya Pradesh 3, Assam 2, Goa 2, Uttarakhand 2, and one each in Bihar, Ladakh, Manipur, Meghalaya, Mizoram, Odisha, Punjab. Organisations without coordinates (1,611) have no state/district and are found by name or city search. By district, category and type: see `stats.json`.

By category (an organisation may have several; the category comes from the source tags or the organisation's name, `other` when nothing is evident): other 1,454, education 127, rural 85, healthcare 65, child 61, women 51, environment 38, disability 21, religious 16, animal welfare 10, gau seva 8, homeless 7, elderly 7, food 6. Types: NGO 986, foundation 389, society 249, trust 212, welfare 28, ashram 9, gaushala 2.

**Honest assessment:** this is a start, not coverage. The Brij region and Uttar Pradesh are almost empty because the OpenStreetMap download is incomplete (see below) and open sources hold little about local gaushalas/ashrams. Phone/WhatsApp/email, descriptions and requirements essentially do not exist in open data; they will come from organisations registering or being researched individually.

### Sources
- **Wikidata** (SPARQL, CC0): Indian non-profit organisations, filtered to exclude universities, schools, clubs, unions, dioceses, commissions, etc. Wikidata's one-line descriptions are deliberately not used.
- **OpenStreetMap** (Overpass, ODbL, © OpenStreetMap contributors): `office=ngo|charity|foundation`, `amenity=animal_shelter|social_facility|food_bank`. **Only 4 of 240 India tiles were downloaded** in this session: the public Overpass servers were slow and `overpass-api.de` had banned this client's IP (not used; no workaround attempted). `node tools/seva_import/fetch_osm.mjs` resumes where it stopped (Brij neighbourhood first). A background run may still be adding tiles; re-run `build_dataset.mjs` afterwards.
- **geoBoundaries** India ADM1/ADM2 (ODbL): used offline only to assign state and district from coordinates (simplified boundaries; border points may be misassigned).
- **Not used:** NGO Darpan (captcha / no open-data licence), data.gov.in (no general NGO directory found), organisation websites (no per-site permission checked).

## Testing performed
- `npm test` (apps/mobile): 355 / 355 pass (includes 11 My Seva logic tests and the four-language i18n key/script test).
- `tsc --noEmit`: clean. `expo lint`: clean.
- `node --test tools/seva_import/normalize.test.mjs`: 6 / 6 (caught a real regex bug in the commercial-name filter).
- Database: 50 / 50 on PGlite (in-memory Postgres) with RLS: public sees only listed/pending/verified; no direct writes to organisations; approval/claim/merge/suspend are admin-only; strangers cannot edit, read applications, reports or documents; document paths limited to own folder; material edits wait for approval; no payment/contribution/volunteer tables; generated import SQL loads (1,883 rows), is idempotent and imports only `listed` rows with no assumed help options. PGlite is not Supabase: storage and auth are stubs.

## Pending owner tasks (nothing below has been done)
1. **Approve and apply** `supabase/proposed/20261214000000_seva_directory.sql` to a staging project first, then production. Add admins by inserting into `seva_admins` with the service role.
2. **Import the data**: apply `data/seva-ngo/out/seva_orgs_import.sql` with the service role (after the migration). Re-run fetch + build to grow it first.
3. **Release gate**: My Seva is still behind the module flag (`previewFeaturesEnabled`); switch it on for production when 1–2 are done.
4. **Device / emulator testing and visual verification** of every screen in all themes and in English, Hindi, Gujarati, Hinglish, with large text. No screen has been rendered; visual correctness is unclaimed.
5. Test on a device: camera-roll and document pickers (these need a build that contains `expo-image-picker` / `expo-document-picker`), location permission flow, call / WhatsApp / email / maps hand-offs, signed-in uploads to Storage, signed document links in Admin.
6. Review the Hindi, Gujarati and Hinglish strings with a native speaker (written by the assistant).
7. Legal/policy wording for the "Verified" badge and privacy text for submitted documents.
8. Data: finish the OSM download; research Brij/UP gaushalas, ashrams and NGOs individually (official sites, with permission); check NGO Darpan terms for a permitted export; add `data/seva-ngo/extra/*.jsonl` sources.
9. Not built (needs a decision): admin UI for choosing which record a duplicate merges into (the `seva_admin_merge` function exists, no screen), directory facets for category counts, free-text address search, and a "correct directory record" editor for admins (admins can currently approve changes, suspend and merge; direct field correction is via the service role).

## Data enrichment report (2026-12-11)

Nothing here is platform-verified: every row is `listed`, `last_checked` is null, and `web_checked` records the automated read of the organisation's own site. Nothing was applied to production Supabase; the migration and `out/seva_orgs_import.sql` are still proposed.

| Measure | Before (1,883 rows) | After (1,670 rows) |
| --- | --- | --- |
| Meaningful descriptions (own wording) | 18 | 735 |
| Phone / WhatsApp / Email | 26 / – / 36 | 575 / 77 / 767 |
| Website | ~1,500 | 1,401 |
| Complete address (street level) / any address | 31 / – | 49 / 143 |
| State / district assigned | 568 / 539 | 1,251 / 515 |
| Confirmed coordinates | 323 | 321 |
| Registration number | 0 | 156 |
| Permitted logos or photos (Commons, licence kept) | 109 | 58 |
| Volunteering confirmed from the org's own site | – | 358 |
| Contribution options confirmed from the org's own site | – | 725 |
| Current requirements (dated) | 0 | 0 |
| Rows with field-level sources | 0 | 908 |
| "Useful profile" (description + location + a contact) | ~18 | 174 (162 direct phone/email/WhatsApp, 12 website only) |

- Brij-area rows (Mathura district, plus a few nearby Agra, Palwal, Aligarh, Jaipur and Delhi matches the region filter picks up): 22 rows, 16 with descriptions, 16 useful profiles. Uttar Pradesh: 69 rows, 18 useful profiles. 32 states and union territories appear.
- The row count fell from 1,883 because (a) stricter filters drop universities, clubs, dioceses and commercial names, and (b) the widened Wikidata query with subclass expansion returned HTTP 500 and was replaced by a direct-class query.
- 930 rows are located by address text only (`geo_basis = address`); 321 have confirmed coordinates; 419 have no location beyond a state or none. No coordinates were created.
- Brij coverage is still thin. Only ~22 records were independently confirmed; third-party directories (ngosindia, give.do, National Trust lists) were kept as leads only. Nandgaon, Radhakund, Chhata, Kosi Kalan, Deeg, Kaman and Hodal are not yet researched.
- The OSM tile download is partial (about 23 of 240 tiles; the public Overpass servers time out). OSM and Wikidata/Commons attribution must be confirmed before production use.
- Descriptions were drafted by a model from crawled page text, then checked only by spot sampling; a human pass is still needed.

### Pending (owner or later work)
Apply the migration and import SQL; flip the module flag; device and visual testing; native-speaker review of hi/gu strings; written permission from AWBI, National Trust and the Mathura district office before using their lists; finish the OSM fetch; further Brij and UP research; re-crawl the 29 blocked hosts only if permitted.

### Scope correction: no maps in My Seva
My Seva has no map, GPS or distance features. The "near me" button, distance chips, the radius search and the "Get directions" action were removed from the app. Location search and filters use state, district and city, and the hub's Brij strip lists the Mathura district. Existing coordinates stay in the database; the server's `seva_search` still accepts optional coordinates, which the app no longer sends. Other Brij App modules were not touched. Coordinates are no longer collected, and a "useful profile" needs a description, a state plus a city or district, and one usable contact channel. The OSM tile download is no longer a priority.

### Cleanup (2026-12-11, owner request)
1,502 records were removed from the database and the app: Wikidata records never confirmed as service organisations on their own pages, records whose location was only inferred from place names, and records with no phone, WhatsApp, email or website. 180 records remain, all Publicly Listed, none Verified. The removed records are archived in `C:\Users\HP\Downloads\BrijApp\seva_removed_ngo_data\` (full records, CSV, a pre-removal database snapshot, and 37 newer OpenStreetMap records held back). `data/seva-ngo/excluded_source_keys.json` and the publication gate in `build_dataset.mjs` stop them being re-imported.

## Screens match the approved designs (17, 17b-17e)

The app screens follow the approved My Seva design boards: home (17), organisations list (17b), organisation profile (17c), list your organisation (17d) and photos (17e, `/seva/media`).
Differences that follow the data rather than the board: pictures appear only when the record carries licensed photos with a credit (nothing is invented); there is no Videos tab or play button because the directory stores no videos; the count line shows the number of rows loaded ("13+" until the last page is reached); the register form keeps the type, categories, services and help fields below the board's fields because the review needs them.
This pass was checked with the type checker, lint and unit tests only; it has not been looked at on a device or emulator.
