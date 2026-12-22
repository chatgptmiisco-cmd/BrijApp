"""OpenStreetMap (ODbL) via Overpass -> raw JSON (preserved) -> staging.

Preserves: element type, id, version, timestamp, changeset (where returned by `meta`), tags, geometry
(point or centre of way/relation) and extraction date. Data (c) OpenStreetMap contributors, ODbL 1.0.
Overpass is for this bounded investigation; bulk reproducible ingestion should use a Geofabrik PBF
(see docs/braj-atlas/PIPELINE.md).
"""
from __future__ import annotations
import json, sys, time
from .common import RAW, ROOT, fetch, load_text, log, now
from .schema import record, write_staging
from .scope import tiles, SCOPE_VERSION

ENDPOINT = "https://overpass-api.de/api/interpreter"
NAMED_REGEX = "Parikrama|परिक्रमा|Kund|कुंड|कुण्ड|Sarovar|सरोवर|Ghat|घाट|Van$|वन|Upvan|Baithak|बैठक|Samadhi|समाधि|Gaushala|गौशाला|Dharamshala|धर्मशाला|Ashram|आश्रम|Mandir|मंदिर|Temple"

THEMES = {
 "religious": ['nwr["amenity"="place_of_worship"]', 'nwr["building"~"^(temple|shrine)$"]', 'nwr["historic"~"^(temple|shrine|wayside_shrine)$"]', 'nwr["religion"]["name"]'],
 "water": ['nwr["natural"="water"]["name"]', 'nwr["water"~"^(pond|lake|reservoir|tank|basin)$"]["name"]', 'nwr["man_made"~"^(pier|water_well)$"]', 'nwr["ghat"]', f'nwr["name"~"Kund|कुंड|कुण्ड|Sarovar|सरोवर|Ghat|घाट|Baoli|बावड़ी",i]'],
 "settlements": ['nwr["place"~"^(city|town|village|hamlet|suburb|neighbourhood|locality|isolated_dwelling)$"]'],
 "historic_culture": ['nwr["historic"]["name"]', 'nwr["tourism"~"^(attraction|museum|viewpoint)$"]["name"]', 'nwr["amenity"~"^(community_centre|social_facility)$"]["name"]', f'nwr["name"~"Samadhi|समाधि|Baithak|बैठक|Ashram|आश्रम|Math$|मठ|Kutir|कुटीर|Gaushala|गौशाला|Goshala|Annakshetra|Bhandara",i]'],
 "ecology": ['nwr["natural"="wood"]["name"]', 'nwr["landuse"="forest"]["name"]', 'nwr["leisure"~"^(garden|park|nature_reserve)$"]["name"]', 'nwr["boundary"="protected_area"]', f'nwr["name"~"(^| )(Van|Vana|Upvan|वन|उपवन)($| )|Kokila|कोकिला",i]["natural"!="water"]'],
 "facilities": ['nwr["tourism"~"^(hotel|guest_house|hostel|motel)$"]', 'nwr["amenity"~"^(hospital|clinic|doctors|pharmacy|police|bus_station|toilets|drinking_water|parking|shelter)$"]', 'nwr["healthcare"]', 'nwr["railway"="station"]', 'nwr["public_transport"="station"]', 'nwr["building"="dormitory"]'],
}

def q_tile(theme, bbox):
    s, w, n, e = bbox
    body = "".join(f"  {part}({s},{w},{n},{e});\n" for part in THEMES[theme])
    return f"[out:json][timeout:180];\n(\n{body});\nout center tags meta;"

Q_PARIKRAMA = ('[out:json][timeout:240];\n(\n  relation["route"~"^(foot|hiking|pilgrimage|bicycle|road)$"]["name"~"Parikrama|परिक्रमा|Braj|ब्रज|84",i]({s},{w},{n},{e});\n'
               '  relation["route"]["name"~"Parikrama|परिक्रमा",i]({s},{w},{n},{e});\n  way["name"~"Parikrama|परिक्रमा",i]["highway"]({s},{w},{n},{e});\n);\nout geom tags meta;')

def fetch_all(dry_run=False, only=None):
    from .scope import BBOX
    jobs = []
    for theme in THEMES:
        if only and theme not in only: continue
        for i, bb in enumerate(tiles()):
            jobs.append((f"{theme}_t{i}.json", q_tile(theme, bb), theme))
    if not only or "parikrama" in only:
        jobs.append(("parikrama_routes.json", Q_PARIKRAMA.format(**{k[0]: v for k, v in BBOX.items()}), "parikrama"))
    failed = []
    for rnd in (1, 2, 3):
        todo = [j for j in jobs if not (RAW / "osm" / j[0]).exists() or "--refresh" in sys.argv] if rnd == 1 else failed
        failed = []
        for name, q, theme in todo:
            if dry_run:
                log("dry_run_osm_job", name=name); continue
            try:
                rec = fetch(ENDPOINT, "osm", name + ".tmp", method="POST", data={"data": q}, timeout=300, retries=3)
                body = json.loads(load_text(rec))
                if "remark" in body and ("error" in body["remark"].lower() or "timed out" in body["remark"].lower()):
                    raise RuntimeError("overpass partial result: " + body["remark"][:120])   # never keep silently-partial data
                (RAW / "osm" / (name + ".tmp")).replace(RAW / "osm" / name)
            except Exception as e:
                log("osm_job_failed", name=name, round=rnd, error=str(e)[:150]); failed.append((name, q, theme))
                (RAW / "osm" / (name + ".tmp")).unlink(missing_ok=True)
                time.sleep(30)
        if not failed: break
    if failed:
        log("osm_incomplete", missing=[f[0] for f in failed])
    return jobs

def category_of(tags: dict) -> str:
    a, h = tags.get("amenity"), tags.get("historic")
    if tags.get("place"): return "settlement:" + tags["place"]
    if a == "place_of_worship" or tags.get("building") in ("temple", "shrine") or h in ("temple", "shrine", "wayside_shrine"): return "religious"
    if tags.get("natural") == "water" or tags.get("water") or tags.get("ghat") or tags.get("man_made") in ("pier", "water_well"): return "water"
    if tags.get("route") or (tags.get("highway") and "arikrama" in (tags.get("name") or "")): return "route"
    if tags.get("natural") == "wood" or tags.get("landuse") == "forest" or tags.get("leisure") in ("garden", "park", "nature_reserve") or tags.get("boundary") == "protected_area": return "ecology"
    if tags.get("tourism") in ("hotel", "guest_house", "hostel", "motel") or tags.get("building") == "dormitory": return "lodging"
    if a in ("hospital", "clinic", "doctors", "pharmacy") or tags.get("healthcare"): return "health"
    if a in ("police", "bus_station", "toilets", "drinking_water", "parking", "shelter") or tags.get("railway") or tags.get("public_transport"): return "amenity"
    if h: return "historic"
    return "other"

def parse():
    rows = [json.loads(l) for l in open(ROOT / "data/braj-atlas/manifest.jsonl", encoding="utf-8")]
    latest = {}
    for r in rows:
        if r["source"] == "osm":
            latest[r["path"].removesuffix(".tmp")] = r      # last manifest row per tile file
    latest = {p: m for p, m in latest.items() if (ROOT / p).exists()}
    import hashlib
    by_sha = {r["sha256"]: r for r in rows if r["source"] == "osm"}
    for p, m in list(latest.items()):          # provenance must describe the bytes actually on disk
        h = hashlib.sha256((ROOT / p).read_bytes()).hexdigest()
        latest[p] = by_sha.get(h) or {**m, "sha256": h}
    elements = {}
    for path, m in latest.items():
        d = json.loads((ROOT / path).read_text(encoding="utf-8"))
        osm_base = d.get("osm3s", {}).get("timestamp_osm_base")
        for el in d.get("elements", []):
            key = f'{el["type"]}/{el["id"]}'
            tags = el.get("tags", {})
            if key in elements: continue    # same element returned by overlapping themes/tiles
            c = el.get("center") or el
            lat, lon = c.get("lat"), c.get("lon")
            gt = {"node": "Point", "way": "Way(centre)", "relation": "Relation(centre)"}[el["type"]]
            if el.get("geometry") and el["type"] == "way": gt = "LineString"
            elements[key] = record("osm", key, name_raw=tags.get("name") or tags.get("name:en") or tags.get("name:hi"),
                name_en=tags.get("name:en"), name_hi=tags.get("name:hi") or (tags.get("name") if tags.get("name") and any("ऀ" <= ch <= "ॿ" for ch in tags["name"]) else None),
                category_raw=category_of(tags), lat=lat, lon=lon, geometry_type=gt,
                coord_source="OpenStreetMap" + ("" if el["type"] == "node" else " (centre of way/relation)"),
                source_url=f"https://www.openstreetmap.org/{key}", retrieved_at=m["retrieved_at"], sha256=m["sha256"],
                license="ODbL-1.0", tags=tags,
                evidence={"osm_type": el["type"], "osm_id": el["id"], "osm_version": el.get("version"), "osm_timestamp": el.get("timestamp"),
                          "osm_changeset": el.get("changeset"), "osm_base_timestamp": osm_base, "scope": SCOPE_VERSION})
    out = list(elements.values())
    write_staging("osm", out)
    log("osm_staged", records=len(out))
    return out

if __name__ == "__main__":
    if "--parse-only" not in sys.argv:
        fetch_all("--dry-run" in sys.argv)
    if "--dry-run" not in sys.argv:
        parse()
