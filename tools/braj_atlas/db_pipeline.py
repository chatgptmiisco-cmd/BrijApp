"""One-command reproducible data -> database pipeline (local only):
corrections -> claim matching -> discovery -> gazetteers -> basic profiles -> merge profiles -> geolocation -> progress/reconciliation docs
-> idempotent DB import -> DB integrity tests -> exports generated from the DB -> app bundle generated from the DB -> bundle contract tests.
Run:  cd tools && PYTHONPATH=. BRAJ_TEST_DB_PASSWORD=... python -P -m braj_atlas.db_pipeline [--skip-data] [--skip-tests]"""
import sys, json
from . import (p3_corrections, p3_batch_match, p3_discovery_apply, p3_gazetteer_apply, p3_profiles_basic, p3_profiles_merge, p3_geolocate,
               p3_progress, p3_reconcile, db_import, db_integrity, db_export, db_app_bundle, db_app_check, db_app_reconcile, db_restricted_archive)

def main(argv):
    out = {}
    if "--skip-data" not in argv:
        p3_corrections.run(); out["match"] = p3_batch_match.run().get("claims"); out["discovery"] = p3_discovery_apply.run().get("documented_places_created")
        out["gazetteer"] = p3_gazetteer_apply.run(); out["basic"] = p3_profiles_basic.run(); out["merge"] = p3_profiles_merge.run(); out["geo"] = p3_geolocate.run()
        try: p3_progress.run(); p3_reconcile.run()
        except Exception as e: out["progress_error"] = repr(e)
    if "--skip-tests" in argv: out["import"] = db_import.run()
    else: out["integrity"] = {k: v for k, v in db_integrity.run().items() if k in ("passed", "failed")}
    out["exports"] = db_export.run()
    out["app_bundle"] = {k: v for k, v in db_app_bundle.run().items() if k in ("entries", "bytes")}
    out["app_bundle_check"] = "all passed" if db_app_check.run() == 0 else "FAILED (see exports/app_bundle_check.json)"
    out["restricted_archive"] = db_restricted_archive.run()
    out["app_reconciliation"] = "all passed" if db_app_reconcile.run() == 0 else "FAILED (see exports/app_reconciliation.json)"
    print(json.dumps(out, indent=1, default=str)); return out

if __name__ == "__main__": main(sys.argv[1:])
