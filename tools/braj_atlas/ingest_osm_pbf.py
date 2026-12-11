"""OSM bulk extraction (Geofabrik PBF -> osmium -> GeoJSON-seq) -> staging 'osm_pbf', plus an Overpass-vs-PBF completeness cross-check.
The PBF is a reproducible snapshot (file name carries its date); it is the PRIMARY OSM source. Overpass tiles are retained as a cross-check."""
import json, glob, collections, math
from shapely.geometry import shape
from .common import ROOT, RAW, OUT, MANIFEST, log
from .schema import record, write_staging, STAGING
from .scope import SCOPE_VERSION, tiles
from .ingest_osm import category_of

def run():
    mrows = [json.loads(l) for l in open(MANIFEST, encoding="utf-8")]
    pbf = {r["path"].split("/")[-1].split("-")[0]: r for r in mrows if r["source"] == "geofabrik"}
    seen, out = {}, []
    for f in sorted(glob.glob(str(RAW / "geofabrik" / "*.braj.geojsonseq"))):
        zone = f.replace("\\", "/").split("/")[-1].split(".")[0]
        for line in open(f, encoding="utf-8"):
            line = line.lstrip("\x1e").strip()
            if not line: continue
            ft = json.loads(line); pr = ft["properties"]
            ty, oid = pr.get("@type"), pr.get("@id")
            key = f"{ty}/{oid}"
            if key in seen: continue
            try: g = shape(ft["geometry"])
            except Exception: continue
            if g.is_empty: continue
            c = g if g.geom_type == "Point" else g.representative_point()
            tags = {k: v for k, v in pr.items() if not k.startswith("@") and k != "id"}
            m = pbf.get(zone, {})
            gt = {"Point": "Point", "LineString": "LineString"}.get(g.geom_type, "Area(representative point)")
            seen[key] = record("osm_pbf", key, name_raw=tags.get("name") or tags.get("name:en") or tags.get("name:hi"), name_en=tags.get("name:en"),
                name_hi=tags.get("name:hi") or (tags["name"] if tags.get("name") and any("ऀ" <= ch <= "ॿ" for ch in tags["name"]) else None),
                category_raw=category_of(tags), lat=round(c.y, 7), lon=round(c.x, 7), geometry_type=gt,
                coord_source="OpenStreetMap" + ("" if g.geom_type == "Point" else " (representative point of geometry)"),
                source_url=f"https://www.openstreetmap.org/{key}", retrieved_at=m.get("retrieved_at"), sha256=m.get("sha256"), license="ODbL-1.0", tags=tags,
                evidence={"osm_type": ty, "osm_id": oid, "osm_version": pr.get("@version"), "osm_timestamp": pr.get("@timestamp"), "pbf_zone": zone, "scope": SCOPE_VERSION})
    out = list(seen.values())
    write_staging("osm_pbf", out); log("osm_pbf_staged", records=len(out)); return out

def crosscheck():
    """For each Overpass tile bbox: PBF features centred inside it vs how many Overpass returned."""
    pbf = [json.loads(l) for l in open(STAGING / "osm_pbf.jsonl", encoding="utf-8")]
    ovp = {json.loads(l)["source_record_id"] for l in open(STAGING / "osm.jsonl", encoding="utf-8")}
    rows = []
    # exclude the very broad name-wildcard-only PBF hits from recall (Overpass queried narrower name regexes): count only tag-driven categories
    tagged = [r for r in pbf if r["category_raw"] != "other"]
    for i, (s, w, n, e) in enumerate(tiles()):
        ins = [r for r in tagged if s <= r["lat"] < n and w <= r["lon"] < e]
        hit = sum(1 for r in ins if r["source_record_id"] in ovp)
        rows.append({"cell": i, "bbox": [s, w, n, e], "pbf_features": len(ins), "also_in_overpass": hit, "missing_from_overpass": len(ins) - hit,
                     "recall": round(hit / len(ins), 4) if ins else None})
    missing = [r["source_record_id"] for r in tagged if r["source_record_id"] not in ovp]
    only_ovp = len(ovp - {r["source_record_id"] for r in pbf})
    res = {"pbf_total": len(pbf), "pbf_tag_categorised": len(tagged), "overpass_total": len(ovp), "overpass_ids_absent_from_pbf": only_ovp,
           "pbf_ids_absent_from_overpass": len(missing), "cells": rows}
    (OUT / "osm_overpass_vs_pbf.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    return res

if __name__ == "__main__":
    run(); print(json.dumps({k: v for k, v in crosscheck().items() if k != "cells"}))
