"""Phase 2 master builder.
 * every staged record gets exactly ONE disposition (reconciles to the raw count) plus non-exclusive flags;
 * duplicate decisions are rule-based with evidence; auto-links respect cannot-link constraints (no transitive chaining);
 * public-ready output contains only OSM/Wikidata-derived facts; anything touching UPBTVP/NIC/Braj Foundation/ISKCON stays internal.
"""
from __future__ import annotations
import csv, json, collections
from . import build_candidates as bc
from .common import OUT, now, log
from .names import token_compare, similarity, disc_marks, STRUCTURE
from .scope import in_bbox, SCOPE_VERSION
from .classify import GROUP
from .derive_admin_local import polys
from shapely.geometry import Point
from shapely.strtree import STRtree
from shapely.prepared import prep
import re

SRC = ["upbtvp_bdp", "osm_pbf", "osm", "wikidata", "braj_foundation_public", "traditional_docs"]
PUBLIC_SOURCES = {"osm_pbf", "osm", "wikidata"}          # ODbL / CC0
AUTO_M, REVIEW_M, UNNAMED_M = 100, 150, 40
LICENCE_TIER = {"osm_pbf": "public_with_conditions (ODbL share-alike + attribution)", "osm": "public_with_conditions (ODbL share-alike + attribution)",
                "wikidata": "public (CC0)", "upbtvp_bdp": "restricted_permission_pending", "traditional_docs": "restricted_permission_pending",
                "braj_foundation_public": "restricted (copyright reserved; facts only)", "census2011": "permission_pending (confirm Census terms)"}

class Locator:
    def __init__(self):
        d, st = polys(); self.items = list(d.items()); self.tree = STRtree([g for _, (_, g) in self.items]); self.p = [prep(g) for _, (_, g) in self.items]
        t = json.loads((OUT / "district_state_table.json").read_text(encoding="utf-8")); self.d2s = t
    def __call__(self, lat, lon):
        pt = Point(lon, lat)
        for ix in self.tree.query(pt):
            if self.p[ix].contains(pt):
                nm = self.items[ix][1][0]; return self.d2s.get(nm), nm
        return None, None

def anon(r): return r.get("name_raw")

def decide(r, o, d):
    """-> (decision, basis) ; decision in auto_link | reject_distinct | needs_human | None(ignore)"""
    cross = r["source"] != o["source"]
    both_named = bool(r["name_raw"]) and bool(o["name_raw"])
    ma, na = disc_marks(r["name_raw"]), disc_marks(o["name_raw"])
    if both_named:
        matched, oa, ob = token_compare(r["name_raw"], o["name_raw"])
        if matched is not None and not matched and (oa or ob):
            return ("reject_distinct", f"no shared distinctive token ({oa} vs {ob})") if d <= REVIEW_M else (None, None)
        if oa and ob: return "reject_distinct", f"conflicting distinctive tokens {oa} vs {ob}"
        if oa or ob:
            extra = set(oa or ob)
            if extra <= STRUCTURE: return "reject_distinct", f"different object type: extra token(s) {sorted(extra)}"
            return "needs_human", f"one name has extra token(s) {sorted(extra)}"
        # names equal under token comparison
        if ma != na:
            if ma and na: return "reject_distinct", f"different discriminators {sorted(ma)} vs {sorted(na)}"
            one = ma or na
            if cross and d <= 40 and all(re.fullmatch(r"\d{4,}", t) for t in one): return "auto_link", f"same name; extra token is an identifier code {sorted(one)}; {d:.0f} m"
            return "needs_human", f"discriminator on one side only {sorted(one)}"
        if cross and d <= AUTO_M: return "auto_link", f"all distinctive tokens match; {d:.0f} m; different sources"
        if not cross and r["source"].startswith("osm") and d <= 30: return "auto_link", "OSM node/outline of one object (<=30 m)"
        if not cross: return "reject_distinct", "same source lists them as separate records"
        return "needs_human", f"names equal but {d:.0f} m apart"
    # at least one side unnamed
    if cross and d <= UNNAMED_M and (r["name_raw"] or o["name_raw"]): return "needs_human", "unnamed feature next to named record (proximity only)"
    return None, None

def build(src=None):
    bc.SOURCES = src or SRC
    recs = bc.load()
    pbf_ids = {r["source_record_id"] for r in recs if r["source"] == "osm_pbf"}
    disp = {}
    for r in recs:
        r["disp"] = None
        if r["source"] == "osm" and r["source_record_id"] in pbf_ids:
            r["disp"] = ("repeated_source_record", "identical OSM element also in the PBF snapshot (Overpass copy kept for cross-check)")
        elif r["excluded_reason"]: r["disp"] = ("unsupported_category", r["excluded_reason"])
        elif r["group"] == "settlement": r["disp"] = ("settlement_layer", "geography layer, not a heritage candidate")
        elif r["group"] in ("route",): r["disp"] = ("route_layer", "OSM route/way kept for parikrama geometry work, not a place")
        elif r["category"] in ("unnamed_water_body", "unnamed_green_area"): r["disp"] = ("unnamed_geographic_feature", "unnamed OSM water/green feature; retained in unnamed layer, not named")
        elif not r["has_coord"]:
            if r["source"] == "upbtvp_bdp": r["disp"] = ("invalid_coordinates", "malformed or missing in the source document")
            else: r["disp"] = ("missing_coordinates", "source publishes no coordinates")
    active = [r for r in recs if r["disp"] is None and r["has_coord"] and r["group"] not in ("other", "route_infrastructure", "other_documented", "unnamed_feature")]
    by_uid = {r["uid"]: r for r in active}
    grid = collections.defaultdict(list)
    for r in active: grid[(round(r["lat"] / 0.002), round(r["lon"] / 0.002))].append(r)
    decisions, seen = [], set()
    for r in active:
        gi, gj = round(r["lat"] / 0.002), round(r["lon"] / 0.002)
        for di in (-1, 0, 1):
            for dj in (-1, 0, 1):
                for o in grid.get((gi + di, gj + dj), ()):
                    if o["uid"] <= r["uid"] or (r["uid"], o["uid"]) in seen: continue
                    seen.add((r["uid"], o["uid"]))
                    if r["group"] != o["group"]: continue
                    d = bc.haversine((r["lat"], r["lon"]), (o["lat"], o["lon"]))
                    if d > REVIEW_M: continue
                    dec, basis = decide(r, o, d)
                    if dec: decisions.append({"a": r["uid"], "b": o["uid"], "a_name": r["name_raw"], "b_name": o["name_raw"], "a_cat": r["category"], "b_cat": o["category"],
                                              "distance_m": round(d, 1), "name_similarity": None if similarity(r["name_raw"], o["name_raw"]) is None else round(similarity(r["name_raw"], o["name_raw"]), 3),
                                              "decision": dec, "basis": basis})
    cannot = collections.defaultdict(set)
    for x in decisions:
        if x["decision"] == "reject_distinct": cannot[x["a"]].add(x["b"]); cannot[x["b"]].add(x["a"])
    uf, members = bc.UF(), {}
    for x in sorted([x for x in decisions if x["decision"] == "auto_link"], key=lambda x: (x["distance_m"], x["a"], x["b"])):
        ra, rb = uf.f(x["a"]), uf.f(x["b"])
        if ra == rb: x["final"] = "linked"; continue
        ma = members.setdefault(ra, {x["a"]}); mb = members.setdefault(rb, {x["b"]})
        merged = ma | mb
        cnt = collections.Counter("osm" if by_uid[u]["source"].startswith("osm") else by_uid[u]["source"] for u in merged)
        if any(n > (2 if s == "osm" else 1) for s, n in cnt.items()):
            x["decision"], x["basis"] = "needs_human", x["basis"] + " | but linking would put two records of one source in one place (transitive chain blocked)"; continue
        if any(v in cannot[u] for u in ma for v in mb):
            x["decision"], x["basis"] = "needs_human", x["basis"] + " | blocked: a member of one side was judged distinct from a member of the other (cannot-link)"; continue
        uf.u(x["a"], x["b"]); members[uf.f(x["a"])] = merged; x["final"] = "linked"
    clusters = collections.defaultdict(list)
    for r in active: clusters[uf.f(r["uid"])].append(r)
    loc = Locator()
    pending = {u for x in decisions if x["decision"] == "needs_human" for u in (x["a"], x["b"])}
    cands = []
    PRI = {"upbtvp_bdp": 0, "osm_pbf": 1, "osm": 1, "wikidata": 2, "braj_foundation_public": 3}
    for k, ms in sorted(clusters.items(), key=lambda kv: min(m["uid"] for m in kv[1])):
        ms = sorted(ms, key=lambda m: (PRI.get(m["source"], 9), m["uid"]))
        srcs = sorted({("osm" if m["source"].startswith("osm") else m["source"]) for m in ms})
        pub = [m for m in ms if m["source"] in PUBLIC_SOURCES]
        best = ms[0]; named = next((m for m in ms if m["name_raw"]), None)
        st, di = loc(best["lat"], best["lon"])
        level = "cross_source_corroborated" if len(srcs) >= 2 else ("source_documented" if srcs[0] == "upbtvp_bdp" else "imported")
        pub_srcs = sorted({("osm" if m["source"].startswith("osm") else m["source"]) for m in pub})
        pb = pub[0] if pub else None; pn = next((m for m in pub if m["name_raw"]), None)
        cands.append({"candidate_id": None, "category": best["category"], "group": best["group"], "name": named["name_raw"] if named else None, "named": bool(named),
            "name_hi": next((m["name_hi"] for m in ms if m["name_hi"]), None), "name_en": next((m["name_en"] for m in ms if m["name_en"]), None),
            "lat": best["lat"], "lon": best["lon"], "coord_from": best["source"], "coord_status": "corrected_from_source_defect" if best.get("coord_source", "").startswith("UPBTVP BDP, CORRECTED") else "as_published_by_source",
            "sources": srcs, "n_source_records": len(ms), "settlement_stated": next((m["settlement"] for m in ms if m["settlement"] and m["source"] != "osm_pbf"), None),
            "state_derived": st, "district_derived": di, "admin_method": "osm_boundary_polygon_pip", "in_provisional_bbox": in_bbox(best["lat"], best["lon"]),
            "verification_level": level, "awaiting_review": any(m["uid"] in pending for m in ms), "licence_tiers": sorted({LICENCE_TIER[m["source"]] for m in ms}),
            "public_ready": bool(pub), "members": [m["uid"] for m in ms], "member_urls": [m["source_url"] for m in ms],
            "public_view": None if not pub else {"name": pn["name_raw"] if pn else None, "lat": pb["lat"], "lon": pb["lon"], "sources": pub_srcs,
                "member_ids": [m["uid"] for m in pub], "verification_level": "cross_source_corroborated" if len(pub_srcs) >= 2 else "imported",
                "category": pb["category"]}})
    for i, c in enumerate(cands, 1): c["candidate_id"] = f"BRJ-{i:05d}"
    key = {}
    for c in cands:
        for u in c["members"]: key[u] = c
    for r in recs:
        if r["disp"]: continue
        c = key.get(r["uid"])
        if c is None:
            r["disp"] = ("retained_unclustered", "has coordinates; group not part of heritage candidates") if r["has_coord"] else ("missing_coordinates", "no coordinates")
            if r["group"] in ("route_infrastructure", "other_documented") and not r["has_coord"]: r["disp"] = ("missing_coordinates", "documented place/route with no coordinates (awaiting geolocation)")
        else:
            r["disp"] = ("retained_as_canonical_candidate" if c["members"][0] == r["uid"] else "linked_to_existing_candidate", c["candidate_id"])
        r["flags"] = []
    for r in recs:
        r.setdefault("flags", [])
        if r["uid"] in pending: r["flags"].append("awaiting_manual_review")
        if r["has_coord"] and not in_bbox(r["lat"], r["lon"]): r["flags"].append("outside_provisional_boundary(kept)")
        if r["source"] == "upbtvp_bdp": r["flags"].append("source_restricted_permission_pending")
        if r["category"] == "temple" and r["source"].startswith("osm") and not r["name_raw"]: r["flags"].append("unnamed_religious_structure")
    return recs, cands, decisions, loc

if __name__ == "__main__":
    r, c, d, _ = build(); print(len(r), len(c), collections.Counter(x["decision"] for x in d))
