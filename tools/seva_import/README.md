# My Seva directory importer

Builds the public NGO directory from open, licence-compatible sources. It never invents data: a field is filled only when the source says so.

## Pipeline

1. `node tools/seva_import/fetch_osm.mjs` downloads OpenStreetMap (ODbL) features tagged `office=ngo|charity|foundation`, `amenity=animal_shelter|social_facility|food_bank` in 2°×2° tiles over India (Mathura first). One request at a time; every finished tile is saved to `data/seva-ngo/raw/`, so re-running resumes. It deliberately does not use `overpass-api.de` (it banned this client).
2. `node tools/seva_import/build_dataset.mjs` normalises, assigns state/district offline from geoBoundaries ADM1/ADM2 (ODbL, `data/seva-ngo/boundaries/`), de-duplicates, and writes to `data/seva-ngo/out/`:
   - `seva_orgs.jsonl` – one organisation per line (the interchange format)
   - `seva_orgs_import.sql` – idempotent upsert keyed on `source_key`; refreshes only source-derived fields of rows that are still `imported` + `listed`, never touches status, representatives' edits or claims
   - `stats.json`, `duplicates_dropped.json`
3. Apply `seva_orgs_import.sql` with the service role **only after** the owner has approved and applied `supabase/proposed/20261214000000_seva_directory.sql`.

## Adding another source

Write rows in the same shape as `seva_orgs.jsonl` into `data/seva-ngo/extra/<name>.jsonl` (set `source_key` like `ngodarpan:<id>` and fill `sources` with name, url, licence, retrieved date) and re-run `build_dataset.mjs`; it merges and de-duplicates. Check the source's licence/terms first (NGO Darpan, for example, is behind a captcha and has no open-data licence, so it is not scraped).

## Rules encoded

- Imported rows are always `status = 'listed'` (Publicly Listed); nothing here sets `verified`.
- `help_options` (volunteer / services / goods / donate) and `requirements` are never filled from open map data.
- `last_checked` stays empty until our own team checks a record.
- Commercial-sounding names (Pvt/Ltd, hospital, clinic, nursing home…) and `operator:type=private` features are skipped.
- Records that fall outside India's simplified boundary are skipped.

## Tests

`node --test tools/seva_import/normalize.test.mjs`

## Enrichment pipeline
1. `enrich_sites.mjs` crawls each organisation's own site (robots.txt honoured, per-host rate limit, stops on 401/403/429) into `data/seva-ngo/enrich/web/`.
2. `make_desc_batches.mjs` writes `enrich/desc_input/batch_NN.json` (Brij, then UP, then the rest); writers produce `enrich/descriptions/batch_NN.jsonl` in their own words.
3. `build_dataset.mjs` merges OSM, Wikidata, research, crawl findings, descriptions and Commons images, derives geography offline, and writes `out/`.
