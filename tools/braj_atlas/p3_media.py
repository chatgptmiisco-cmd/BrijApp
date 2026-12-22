"""Approved media assets (internal). Only photos that a reviewer confirmed DEPICT the place and whose Commons file page states an
open licence (CC0 / PD / CC BY / CC BY-SA) are included; each carries source URL, author, licence, attribution text, share-alike
and modification notes, and the CANONICAL place id (reviewed duplicates resolve to their primary). Image files are not
downloaded or bundled; the app shows the credit and links to the file page. Wikidata P18 images that were not reviewed are not
assets."""
import csv
from .common import OUT, ROOT

REVIEW = ROOT / "data/braj-atlas/research/batch/media_review/media_review.csv"
DEST = OUT / "internal/media_assets.csv"

def run():
    groups = {r["candidate_id"]: (r["dup_of"] or r["candidate_id"]) for r in csv.DictReader(open(OUT / "internal/braj_master_locations_corrected.csv", encoding="utf-8"))}
    rows = []
    for r in csv.DictReader(open(REVIEW, encoding="utf-8-sig")):
        if not r["approved_for_internal_asset"].lower().startswith("yes"): continue
        rows.append({"asset_id": f"IMG-{len(rows) + 1:04d}", "canonical_place_id": groups.get(r["candidate_id"], r["candidate_id"]), "source_record_id": r["candidate_id"],
                     "kind": "photograph (real, Wikimedia Commons)", "file": r["file"], "source_url": r["file_page"], "original_url": r["original_url"],
                     "author": r["author"], "licence": r["licence"], "licence_url": r["licence_url"], "attribution_text": r["required_attribution_text"],
                     "share_alike": r["share_alike"], "modification": r["modification_note"], "people_flag": r["people_or_watermark_flag"],
                     "depicts_check": r["depicts_intended_place"], "review_evidence": r["evidence"][:300], "status": "approved for internal use; public use needs owner sign-off"})
    with open(DEST, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
    import collections
    return {"approved_assets": len(rows), "places": len({r["canonical_place_id"] for r in rows}), "by_licence": dict(collections.Counter(r["licence"] for r in rows))}

if __name__ == "__main__":
    print(run())
