"""Investigate malformed coordinates in the UPBTVP Braj Development Plan table.

Finding: the rendered PDF shows the same strings as the extraction, so the defect originates in the document.
Pattern: in the affected rows minutes/seconds exceed 59 (e.g. 27°58'65.36"N 77°70'02.49"E) - which fits a
decimal-degree value (27.5865 36 / 77.7002 49) mis-formatted as D°MM'SS.ss.   H1 = D + MM/100 + SS.ss/10000.
H1 is only a HYPOTHESIS. A record gets a corrected coordinate ONLY if independent evidence agrees:
   (A) an OSM/Wikidata record with a comparable name (skeleton similarity >= 0.88) lies within 200 m of the H1 point;
Evidence (B) 'consistent with plan neighbours' (H1 point within 1.5 km of the plan's own valid Vrindavan rows) is
recorded but is NOT sufficient. Originals are never altered. Output: out/coordinate_corrections.json + coordinate_issues rows.
"""
import json, re, math, collections
from .common import ROOT, OUT, log
from .schema import STAGING
from .names import similarity
from .build_candidates import haversine

RX = re.compile(r"(\d+)\D+(\d+)\D+([\d.]+)\D*([NSEW])")

def h1(s):
    m = RX.search(s or "")
    if not m: return None
    d, mi, se = int(m[1]), m[2], m[3]
    v = d + int(mi) / 100 + float(se) / 10000
    return v if m[4] in "NE" else -v

def load(src):
    return [json.loads(l) for l in open(STAGING / f"{src}.jsonl", encoding="utf-8")]

def run():
    bdp = load("upbtvp_bdp"); osm = load("osm"); wd = load("wikidata")
    ref = [r for r in osm + wd if r["lat"] is not None and r["name_raw"]]
    grid = collections.defaultdict(list)
    for r in ref: grid[(round(r["lat"] / 0.01), round(r["lon"] / 0.01))].append(r)
    valid = [r for r in bdp if r["lat"] is not None]
    vg = collections.defaultdict(list)
    for r in valid: vg[(round(r["lat"] / 0.02), round(r["lon"] / 0.02))].append(r)
    issues, corr = [], {}
    for r in bdp:
        if r["lat"] is not None: continue
        ev = r["evidence"]; la, lo = ev.get("lat_raw"), ev.get("lon_raw")
        row = {"source_record_id": r["source_record_id"], "name": r["name_raw"], "settlement": r["settlement"], "pdf_page": ev.get("pdf_page"),
               "lat_raw": la, "lon_raw": lo, "defect": None, "h1_lat": None, "h1_lon": None, "name_matches_within_200m": "", "nearest_plan_valid_row_m": None,
               "status": None, "method": None}
        m_lat, m_lon = RX.search(la or ""), RX.search(lo or "")
        if not m_lat: row["defect"] = "latitude missing/garbled in source ('%s')" % la
        elif int(m_lat[2]) >= 60 or float(m_lat[3]) >= 60 or (m_lon and (int(m_lon[2]) >= 60 or float(m_lon[3]) >= 60)): row["defect"] = "minutes/seconds >= 60 (document formatting error)"
        else: row["defect"] = "other"
        la1, lo1 = h1(la), h1(lo)
        if row["defect"].startswith("minutes") and la1 and lo1:
            row["h1_lat"], row["h1_lon"] = round(la1, 6), round(lo1, 6)
            gi, gj = round(la1 / 0.01), round(lo1 / 0.01)
            hits = []
            for di in (-1, 0, 1):
                for dj in (-1, 0, 1):
                    for o in grid.get((gi + di, gj + dj), ()):
                        d = haversine((la1, lo1), (o["lat"], o["lon"]))
                        if d <= 200:
                            s = similarity(r["name_raw"], o["name_raw"])
                            if s is not None and s >= 0.88: hits.append((round(d), o["uid"] if "uid" in o else f'{o["source"]}:{o["source_record_id"]}', round(s, 2)))
            best = None
            for di in (-1, 0, 1):
                for dj in (-1, 0, 1):
                    for o in vg.get((round(la1 / 0.02) + di, round(lo1 / 0.02) + dj), ()):
                        d = haversine((la1, lo1), (o["lat"], o["lon"])); best = d if best is None or d < best else best
            row["nearest_plan_valid_row_m"] = None if best is None else round(best)
            row["name_matches_within_200m"] = "; ".join(f"{h[1]} d={h[0]}m sim={h[2]}" for h in sorted(hits)[:3])
            if hits:
                row.update(status="corrected_corroborated", method="H1 decimal-degree reinterpretation + independent name match (OSM/Wikidata) within 200 m")
                corr[r["source_record_id"]] = {"lat": row["h1_lat"], "lon": row["h1_lon"], "method": row["method"], "evidence": row["name_matches_within_200m"], "original": [la, lo]}
            else:
                row.update(status="hypothesis_unconfirmed", method="H1 consistent with plan neighbours" if (best is not None and best < 1500) else "H1 not consistent")
        else:
            # lost latitude: look for a UNIQUE comparable name inside the same settlement area using the longitude we do have
            row["status"] = "unresolved_needs_source"
            if lo1 and r["settlement"] == "Barsana":
                lon = h1(lo.replace("'", "'")) if False else None
        issues.append(row)
    (OUT / "coordinate_corrections.json").write_text(json.dumps(corr, indent=1, ensure_ascii=False), encoding="utf-8")
    (OUT / "coordinate_issue_rows.json").write_text(json.dumps(issues, indent=1, ensure_ascii=False), encoding="utf-8")
    log("bdp_recovery", defects=len(issues), corrected=len(corr), unconfirmed=sum(1 for i in issues if i["status"] == "hypothesis_unconfirmed"))
    return issues, corr

if __name__ == "__main__":
    run()
