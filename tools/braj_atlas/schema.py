"""Common staging record. One line of JSONL per source record. Unknown stays None (never guessed)."""
from __future__ import annotations
import json
from pathlib import Path
from .common import DATA

STAGING = DATA / "staging"

def write_staging(source: str, records: list[dict], dry_run=False) -> Path | None:
    if dry_run:
        return None
    STAGING.mkdir(parents=True, exist_ok=True)
    p = STAGING / f"{source}.jsonl"
    with open(p, "w", encoding="utf-8", newline="\n") as f:  # full rewrite => idempotent
        for r in sorted(records, key=lambda r: r["source_record_id"]):
            f.write(json.dumps(r, ensure_ascii=False, sort_keys=True) + "\n")
    return p

def record(source, source_record_id, *, name_raw, source_url, retrieved_at, sha256, lat=None, lon=None,
           category_raw=None, name_en=None, name_hi=None, state=None, district=None, tehsil=None,
           settlement=None, coord_source=None, coord_precision_m=None, osm_type=None, geometry_type="Point",
           tags=None, evidence=None, license=None):
    return {"source": source, "source_record_id": source_record_id, "name_raw": name_raw,
            "name_en": name_en, "name_hi": name_hi, "category_raw": category_raw, "lat": lat, "lon": lon,
            "geometry_type": geometry_type, "coord_source": coord_source, "coord_precision_m": coord_precision_m,
            "state": state, "district": district, "tehsil": tehsil, "settlement": settlement,
            "source_url": source_url, "retrieved_at": retrieved_at, "sha256": sha256, "license": license,
            "tags": tags or {}, "evidence": evidence or {}}
