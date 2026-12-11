"""Orchestrator. `--dry-run` fetches/writes nothing. Re-runs are idempotent and resumable."""
import sys
from . import ingest_osm, ingest_wikidata, ingest_upbtvp, ingest_braj_foundation, build_candidates
from .common import log

def main():
    dry = "--dry-run" in sys.argv
    log("run_start", dry_run=dry)
    ingest_osm.fetch_all(dry); ingest_wikidata.fetch_all(dry)
    if dry: return
    ingest_upbtvp.run(); ingest_braj_foundation.run(); ingest_osm.parse(); ingest_wikidata.parse()
    recs, cands, review, links = build_candidates.build()
    build_candidates.write_outputs(recs, cands, review, links)
    build_candidates.report(recs, cands, review, links)
    log("run_done", candidates=len(cands))
    if "--phase3" in sys.argv:  # offline: reads raw/phase3 and text/ only, writes out/phase3 and the internal app bundle
        from . import p3_build, p3_relations, p3_trust, p3_resolve, p3_summary, p3_wikidata_enrich, p3_review, p3_review_md
        p3_build.run(); p3_relations.run(); p3_trust.run(); p3_resolve.run(); p3_summary.run()
        p3_wikidata_enrich.run()  # network: Wikidata + Commons APIs (CC0 statements; Commons licence metadata only)
        p3_review.run(); p3_review_md.run()
        log("phase3_done")
    if "--batch" in sys.argv:  # offline: source-first batch outputs (agent extraction/writing is done separately from the spec files)
        from . import p3_corrections, p3_batch_match, p3_profiles_basic, p3_batch_c, p3_media, p3_profile_packs, p3_profiles_merge, p3_progress, p3_discovery_apply, p3_gazetteer_apply, p3_geolocate, p3_reconcile
        p3_corrections.run(); p3_batch_match.run(); p3_discovery_apply.run(); p3_gazetteer_apply.run(); p3_profiles_basic.run(); p3_batch_c.run(); p3_media.run()
        p3_profile_packs.run(); p3_profiles_merge.run(); p3_geolocate.run(); p3_progress.run(); p3_reconcile.run()
        log("batch_done")

if __name__ == "__main__":
    main()
