# Braj Atlas pipeline — how to run

Code: `tools/braj_atlas/` · Data: `data/braj-atlas/` (raw/, staging/, out/, manifest.jsonl, pipeline.log.jsonl)
Python 3.12; extra libs: `requests beautifulsoup4 lxml pdfplumber shapely indic-transliteration`. Run with `python -P` from `mera-braj/`.

```
python -P -m tools.braj_atlas.run_all --dry-run        # list what would be fetched; writes nothing
python -P -m tools.braj_atlas.run_all                  # fetch (resumable) + stage + candidates + report
python -P -m tools.braj_atlas.build_candidates         # re-run only normalise/cluster/report from staging
```
* Every download is preserved untouched under `raw/<source>/` and listed in `manifest.jsonl` (URL, retrieved_at, HTTP status, SHA-256, bytes).
* Rate limits per host (Overpass 12 s, others 2 s); retry with back-off; a tile that is already on disk is skipped (resumable); Overpass responses with a `remark` are rejected (possible partial result).
* Staging files are fully rewritten from raw each run → idempotent. No database or Supabase connection exists in this pipeline; production is untouched.
* Not yet implemented (needed for the full spec): LGD importer (blocked, see DATA_REQUESTS), PBF/osmium bulk path, shapefile/KML readers, OCR for scanned PDFs (no tesseract installed), diff/change tracking between runs, loading into the `atlas` schema (`supabase/proposed/`).

## Phase 3 (spiritual heritage, offline)

```
python -P -m tools.braj_atlas.run_all --phase3         # Phases 1-2 as above, then the Phase 3 steps below
```
Phase 3 reads only files already under `raw/phase3/` and `text/`, and fetches nothing. Its steps run in this order:

| Module | Writes |
|---|---|
| `p3_build` | `out/phase3/` sources register, sequences, Gaudiya itinerary and index, van, forest and upvan inventories |
| `p3_relations` | leela associations, place relationships, enriched existing places, newly documented places, Rajasthan/Haryana places, coordinate recovery |
| `p3_trust` | trust registry coordinate check |
| `p3_resolve` | duplicate review |
| `p3_summary` | `phase3_summary.json` |
| `export_app_bundle` | `apps/mobile/src/features/atlas/atlas-internal.generated.json` (git-ignored; loaded only by dev and staging builds) |

Support modules: `p3_parse` (Gupta paper), `p3_gaudiya_index` (BVMLU book), `p3_match` (matching rules). The Hindi plan tools are `krutidev.py`, `hindi_plan_extract.py`, `hindi_plan_coords.py` and `hindi_plan_ocr.py` (unrun: CPU OCR too slow). Tests: `tools/braj_atlas/tests/test_phase3.py`, `test_krutidev.py`.
