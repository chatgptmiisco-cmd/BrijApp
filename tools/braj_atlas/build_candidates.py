"""Phase 3: classify -> cluster -> candidate places + review queue + coverage report.

Entity-resolution policy (conservative, per the brief):
  * Two records are AUTO-LINKED only when ALL hold: compatible category group, distance <= 100 m,
    both have comparable names with skeleton similarity >= 0.88, identical discriminator marks (digits/single letters).
  * Proximity alone NEVER links. Name similarity alone NEVER links (same-named temples exist in many villages).
  * Uncertain pairs (<=150 m, compatible, similarity 0.65-0.88; or <=40 m with one side unnamed/non-comparable)
    go to out/duplicate_review_queue.csv for a human.
  * Settlements are a separate layer (geography), not part of unique heritage candidates.
Verification levels reported separately: imported / source_documented / cross_source_corroborated.
field_verified and published are 0 by construction (no field work, no publication step has happened).
"""
from __future__ import annotations
import csv, json, math, sys, collections
from .common import DATA, OUT, now, log
from .classify import classify, GROUP
from .names import similarity, disc_marks, tokens
from .scope import in_bbox, SCOPE_VERSION
from .schema import STAGING

CORR = {}
SOURCES = ["upbtvp_bdp", "osm", "wikidata", "braj_foundation_public"]
AUTO_M, REVIEW_M, UNNAMED_M = 100, 150, 40
OFFICIAL = {"upbtvp_bdp"}      # government document => "source documented"

def haversine(a, b):
    R = 6371008.8
    p1, p2 = math.radians(a[0]), math.radians(b[0])
    dp, dl = p2 - p1, math.radians(b[1] - a[1])
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * R * math.asin(math.sqrt(h))

def load():
    global CORR
    cf = OUT / "coordinate_corrections.json"
    CORR = json.loads(cf.read_text(encoding="utf-8")) if cf.exists() else {}
    recs = []
    for s in SOURCES:
        p = STAGING / f"{s}.jsonl"
        if not p.exists(): continue
        for l in open(p, encoding="utf-8"):
            r = json.loads(l)
            r["uid"] = f'{r["source"]}:{r["source_record_id"]}'
            if r["source"] == "upbtvp_bdp" and r["lat"] is None and r["source_record_id"] in CORR:
                k = CORR[r["source_record_id"]]
                r["evidence"]["original_lat_raw"], r["evidence"]["original_lon_raw"] = k["original"]
                r["evidence"]["correction_method"], r["evidence"]["correction_evidence"] = k["method"], k["evidence"]
                r["lat"], r["lon"] = k["lat"], k["lon"]
                r["coord_source"] = "UPBTVP BDP, CORRECTED (see evidence.correction_method)"
            c = classify(r)
            r.update(category=c["category"], category_method=c["method"], excluded_reason=c["excluded_reason"])
            r["group"] = GROUP[r["category"]]
            r["has_coord"] = r["lat"] is not None and r["lon"] is not None and -90 <= r["lat"] <= 90 and -180 <= r["lon"] <= 180
            recs.append(r)
    return recs

class UF:
    def __init__(s): s.p = {}
    def f(s, x):
        s.p.setdefault(x, x)
        while s.p[x] != x:
            s.p[x] = s.p[s.p[x]]; x = s.p[x]
        return x
    def u(s, a, b): s.p[s.f(a)] = s.f(b)

def build():
    OUT.mkdir(parents=True, exist_ok=True)
    recs = load()
    active = [r for r in recs if r["has_coord"] and not r["excluded_reason"] and r["group"] not in ("settlement", "route", "other")]
    grid = collections.defaultdict(list)
    for r in active:
        grid[(round(r["lat"] / 0.002), round(r["lon"] / 0.002))].append(r)
    uf, review, links = UF(), [], []
    autos, by_uid = [], {r["uid"]: r for r in active}
    members = {}
    seen = set()
    for r in active:
        gi, gj = round(r["lat"] / 0.002), round(r["lon"] / 0.002)
        for di in (-1, 0, 1):
            for dj in (-1, 0, 1):
                for o in grid.get((gi + di, gj + dj), ()):
                    if o["uid"] <= r["uid"] or (r["uid"], o["uid"]) in seen: continue
                    seen.add((r["uid"], o["uid"]))
                    if r["group"] != o["group"]: continue
                    d = haversine((r["lat"], r["lon"]), (o["lat"], o["lon"]))
                    if d > REVIEW_M: continue
                    sim = similarity(r["name_raw"], o["name_raw"])
                    same_marks = disc_marks(r["name_raw"]) == disc_marks(o["name_raw"])
                    row = {"a": r["uid"], "b": o["uid"], "a_name": r["name_raw"], "b_name": o["name_raw"], "a_cat": r["category"], "b_cat": o["category"],
                           "distance_m": round(d, 1), "name_similarity": None if sim is None else round(sim, 3)}
                    if sim is not None and sim >= 0.88 and d <= AUTO_M and same_marks and                        (r["source"] != o["source"] or (r["source"] == "osm" and d <= 30)):
                        autos.append((d, r["uid"], o["uid"], row))
                    elif sim is not None and 0.65 <= sim < 0.88 and d <= REVIEW_M and same_marks:
                        review.append({**row, "reason": "similar name, close"})
                    elif sim is None and d <= UNNAMED_M and r["source"] != o["source"]:
                        review.append({**row, "reason": "close, one side has no comparable name"})
                    elif sim is not None and sim >= 0.88 and not same_marks and d <= REVIEW_M:
                        review.append({**row, "reason": "same name but different discriminator (e.g. numbered/lettered) - likely distinct"})
    # Apply auto-links nearest-first with a hard constraint: at most one record per source in a candidate
    # (OSM may hold two: a node plus its outline). Anything violating it goes to human review instead.
    for d, ua, ub, row in sorted(autos, key=lambda x: (x[0], x[1], x[2])):
        ra, rb = uf.f(ua), uf.f(ub)
        if ra == rb: links.append({**row, "decision": "auto_link"}); continue
        ma = members.setdefault(ra, collections.Counter({by_uid[ua]["source"]: 1}))
        mb = members.setdefault(rb, collections.Counter({by_uid[ub]["source"]: 1}))
        merged = ma + mb
        if any(n > (2 if src == "osm" else 1) for src, n in merged.items()):
            review.append({**row, "reason": "would merge two records of the same source into one place - kept separate pending human review"})
            continue
        uf.u(ua, ub); members[uf.f(ua)] = merged; links.append({**row, "decision": "auto_link"})
    clusters = collections.defaultdict(list)
    for r in active: clusters[uf.f(r["uid"])].append(r)
    cands = []
    for i, (k, ms) in enumerate(sorted(clusters.items(), key=lambda kv: min(m["uid"] for m in kv[1])), 1):
        srcs = sorted({m["source"] for m in ms})
        pri = sorted(ms, key=lambda m: (0 if m["source"] == "upbtvp_bdp" else 1 if m["source"] == "osm" else 2))
        best = pri[0]
        named = next((m for m in pri if m["name_raw"]), None)
        level = "cross_source_corroborated" if len(srcs) >= 2 else ("source_documented" if srcs[0] in OFFICIAL else "imported")
        cands.append({"candidate_key": "|".join(sorted(m["uid"] for m in ms)), "category": best["category"], "group": best["group"],
            "name": named["name_raw"] if named else None,
            "name_hi": next((m["name_hi"] for m in ms if m["name_hi"]), None), "name_en": next((m["name_en"] for m in ms if m["name_en"]), None),
            "lat": best["lat"], "lon": best["lon"], "coord_from": best["source"], "sources": srcs, "n_source_records": len(ms),
            "settlement": next((m["settlement"] for m in ms if m["settlement"]), None), "tehsil_or_district": next((m["district"] for m in ms if m["district"]), None),
            "state": next((m["state"] for m in ms if m["state"]), None),
            "verification_level": level, "provisional_scope": SCOPE_VERSION, "in_provisional_bbox": in_bbox(best["lat"], best["lon"]),
            "members": [{"uid": m["uid"], "source_url": m["source_url"]} for m in ms]})
    attach_admin(cands, recs)
    global LEADS
    LEADS = [r for r in recs if not r["has_coord"] and not r["excluded_reason"] and r["group"] not in ("settlement", "route", "other")]
    return recs, cands, review, links

LEADS = []

def attach_admin(cands, recs, max_m=1500):
    """state/district are DERIVED (OSM boundary areas via Overpass), never source-stated unless the source said so."""
    from .common import OUT as _O
    f = _O / "osm_admin_derived.json"
    mp = json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}
    mapped = [r for r in recs if r["source"] == "osm" and r["has_coord"] and r["source_record_id"] in mp]
    g = collections.defaultdict(list)
    for r in mapped: g[(round(r["lat"] / 0.02), round(r["lon"] / 0.02))].append(r)
    for c in cands:
        c["state_derived"] = c["district_derived"] = c["admin_method"] = None
        hit = next((m for m in c["members"] if m["uid"].startswith("osm:") and m["uid"][4:] in mp), None)
        if hit:
            v = mp[hit["uid"][4:]]; c.update(state_derived=v.get("state"), district_derived=v.get("district"), admin_method="osm_boundary_area(member)")
            continue
        gi, gj = round(c["lat"] / 0.02), round(c["lon"] / 0.02); best = (max_m + 1, None)
        for di in (-1, 0, 1):
            for dj in (-1, 0, 1):
                for r in g.get((gi + di, gj + dj), ()):
                    d = haversine((c["lat"], c["lon"]), (r["lat"], r["lon"]))
                    if d < best[0]: best = (d, r)
        if best[1]:
            v = mp[best[1]["source_record_id"]]
            c.update(state_derived=v.get("state"), district_derived=v.get("district"), admin_method=f"nearest_osm_element_{int(best[0])}m")

def write_outputs(recs, cands, review, links):
    with open(OUT / "candidates.jsonl", "w", encoding="utf-8", newline="\n") as f:
        for c in cands: f.write(json.dumps(c, ensure_ascii=False, sort_keys=True) + "\n")
    feats = [{"type": "Feature", "geometry": {"type": "Point", "coordinates": [c["lon"], c["lat"]]},
              "properties": {k: c[k] for k in ("name", "category", "verification_level", "sources", "settlement", "n_source_records")}} for c in cands]
    (OUT / "candidates_preview.geojson").write_text(json.dumps({"type": "FeatureCollection", "name": "braj_candidates_" + SCOPE_VERSION,
        "features": feats}, ensure_ascii=False), encoding="utf-8")
    with open(OUT / "candidates.csv", "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f); w.writerow(["category", "name", "name_hi", "lat", "lon", "settlement", "sources", "n_source_records", "verification_level", "members"])
        for c in cands: w.writerow([c["category"], c["name"], c["name_hi"], c["lat"], c["lon"], c["settlement"], "+".join(c["sources"]), c["n_source_records"], c["verification_level"], " ; ".join(m["uid"] for m in c["members"])])
    with open(OUT / "duplicate_review_queue.csv", "w", encoding="utf-8-sig", newline="") as f:
        cols = ["a", "b", "a_name", "b_name", "a_cat", "b_cat", "distance_m", "name_similarity", "reason"]
        w = csv.DictWriter(f, cols, extrasaction="ignore"); w.writeheader(); [w.writerow(r) for r in sorted(review, key=lambda r: r["distance_m"])]
    with open(OUT / "leads_without_coordinates.csv", "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f); w.writerow(["uid", "name", "category", "settlement", "source_url", "why_no_coordinates"])
        for r in LEADS:
            why = "malformed in source" if r["source"] == "upbtvp_bdp" else "source publishes none"
            w.writerow([r["uid"], r["name_raw"], r["category"], r["settlement"], r["source_url"], why])
    with open(OUT / "auto_links.csv", "w", encoding="utf-8-sig", newline="") as f:
        cols = ["a", "b", "a_name", "b_name", "a_cat", "b_cat", "distance_m", "name_similarity", "decision"]
        w = csv.DictWriter(f, cols, extrasaction="ignore"); w.writeheader(); [w.writerow(r) for r in links]

def report(recs, cands, review, links):
    by_src = collections.Counter(r["source"] for r in recs)
    coord = {s: collections.Counter(r["has_coord"] for r in recs if r["source"] == s) for s in by_src}
    excl = collections.Counter((r["source"], (r["excluded_reason"] or "")[:40]) for r in recs if r["excluded_reason"])
    rep = {"generated_at": now(), "scope": SCOPE_VERSION,
        "raw_records_by_source": dict(by_src),
        "records_with_valid_coordinates": {s: c[True] for s, c in coord.items()}, "records_missing_coordinates": {s: c[False] for s, c in coord.items()},
        "excluded_as_out_of_scope": {f"{s}: {k}": v for (s, k), v in excl.most_common()},
        "settlement_layer_records": {s: sum(1 for r in recs if r["source"] == s and r["group"] == "settlement" and not r["excluded_reason"]) for s in by_src},
        "unique_candidate_places_with_coordinates": len(cands),
        "leads_without_coordinates": {"total": len(LEADS), "by_source": dict(collections.Counter(r["source"] for r in LEADS))},
        "candidates_by_category": dict(collections.Counter(c["category"] for c in cands).most_common()),
        "candidates_by_group": dict(collections.Counter(c["group"] for c in cands).most_common()),
        "candidates_by_verification_level": dict(collections.Counter(c["verification_level"] for c in cands)),
        "candidates_by_source_combination": dict(collections.Counter("+".join(c["sources"]) for c in cands).most_common()),
        "candidates_by_settlement_(source-stated only)": dict(collections.Counter(c["settlement"] or "(not stated by any source)" for c in cands).most_common(40)),
        "candidates_by_state_(derived)": dict(collections.Counter(c.get("state_derived") or "(unassigned)" for c in cands).most_common()),
        "candidates_by_district_(derived)": dict(collections.Counter(f'{c.get("state_derived") or "?"} / {c.get("district_derived") or "(unassigned)"}' for c in cands).most_common()),
        "settlement_layer_by_district_(osm,derived)": {},
        "candidates_inside_provisional_bbox": sum(c["in_provisional_bbox"] for c in cands),
        "auto_links": len(links), "duplicate_review_queue": len(review),
        "field_verified": 0, "published": 0}
    (OUT / "report.json").write_text(json.dumps(rep, ensure_ascii=False, indent=1), encoding="utf-8")
    return rep

if __name__ == "__main__":
    recs, cands, review, links = build(); write_outputs(recs, cands, review, links)
    print(json.dumps(report(recs, cands, review, links), ensure_ascii=False, indent=1))
