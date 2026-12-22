"""Build profile-writing packs from matched claims: one entry per canonical target (candidate, VAN point, or settlement), with the
claims that support it and the MAXIMUM profile level the evidence allows. Writers may write less, never more.

Levels: basic < spiritual/historical < detailed < audio. Settlement-level attachments (a leela spot inside a village) go to the
village's pack and are flagged 'spot not located'."""
import csv, json, collections
from .common import OUT, ROOT

B = ROOT / "data/braj-atlas/research/batch"
SPIR = {"tradition", "scripture_as_cited", "local_practice"}
HIST = {"historical_record", "archaeological"}

def level(cl):
    k = collections.Counter(c["claim_class"] for c in cl)
    sp, hi = sum(k[x] for x in SPIR), sum(k[x] for x in HIST)
    srcs = {c["src"] for c in cl}
    if len(cl) >= 8 and sp >= 3: return "audio"
    if len(cl) >= 6 and sp and hi: return "detailed"
    if sp and hi: return "spiritual+historical"
    if sp: return "spiritual"
    if hi: return "historical"
    return "basic"

def run(batch_size=45, incremental=False, new_only=False):
    claims = [json.loads(l) for l in open(B / "claims_matched.jsonl", encoding="utf-8")]
    m = {r["candidate_id"]: r for r in csv.DictReader(open(OUT / "internal/braj_master_locations_corrected.csv", encoding="utf-8"))}
    basic = {}
    bp = ROOT / "data/braj-atlas/research/profiles/basic_profiles.jsonl"
    if bp.exists():
        for l in open(bp, encoding="utf-8"):
            o = json.loads(l); basic[o["target_id"]] = o
    sett = {}
    for l in open(ROOT / "data/braj-atlas/staging/osm_pbf.jsonl", encoding="utf-8"):
        r = json.loads(l)
        if (r.get("category_raw") or "").startswith("settlement"): sett["osm_pbf:" + r["source_record_id"]] = r
    by = collections.defaultdict(list); spot = collections.defaultdict(list)
    for c in claims:
        if c.get("claim_class") == "sequence": continue
        slim = {k: c.get(k) for k in ("claim_id", "src", "loc", "claim_class", "place_printed", "settlement", "text", "quote", "entities", "conflict_note")}
        t = c["match"]["target"]
        if t: by[t].append(slim)
        elif c["match"].get("settlement_attach"): spot[c["match"]["settlement_attach"]].append({**slim, "spot_not_located": True})
    packs = []
    CAP = 60
    for t in set(by) | set(spot):
        direct, spots = by.get(t, []), spot.get(t, [])
        other_spots = []
        if len(direct) + len(spots) > CAP:
            # keep all direct claims (up to CAP), then a class-diverse sample of spot claims; list the remaining spot names
            room = max(0, CAP - len(direct)); pri = {"tradition": 0, "local_practice": 1, "scripture_as_cited": 2, "historical_record": 3, "archaeological": 4}
            spots_sorted = sorted(spots, key=lambda c: (pri.get(c["claim_class"], 9), c["claim_id"]))
            seen, keep = set(), []
            for c in spots_sorted:
                if len(keep) >= room: break
                if c["place_printed"] in seen: continue
                seen.add(c["place_printed"]); keep.append(c)
            other_spots = sorted({c["place_printed"] for c in spots} - {c["place_printed"] for c in keep})
            cl = direct[:CAP] + keep
        else:
            cl = direct + spots
        if t.startswith("BRJ"):
            r = m[t]; info = {"target_type": "candidate", "name": r["name"], "name_hi": r["name_hi"], "category": r["category"],
                              "area": ", ".join(x for x in (r["settlement_stated_by_source"], r["district_derived"], r["state_derived"]) if x),
                              "point": f"{r['lat']},{r['lon']}", "point_precision": "point of the place as recorded by its source"}
        elif t.startswith("VAN"):
            info = {"target_type": "traditional_forest_point", "name": t[4:], "category": "traditional_forest", "area": "", "point_precision": "settlement-level representative point; the forest extent is NOT established"}
        else:
            s = sett.get(t, {}); info = {"target_type": "settlement", "name": s.get("name_raw", t), "name_hi": (s.get("tags") or {}).get("name:hi", ""), "category": s.get("category_raw", "settlement"),
                                         "area": "", "point": f"{s.get('lat')},{s.get('lon')}", "point_precision": "settlement (village/town) point; spots within it are NOT located"}
        packs.append({"target_id": t, **info, "existing_basic_en": basic.get(t, {}).get("basic", {}).get("en", ""),
                      "max_level": level(cl), "n_claims": len(cl), "sources": sorted({c["src"] for c in cl}), "claims": cl,
                      "other_documented_spots_in_settlement": other_spots[:150]})
    # documented places without coordinates (discovery queue) get packs too
    kb = ROOT / "data/braj-atlas/research/kb/documented_places.jsonl"
    if kb.exists():
        allc = {}
        for l in open(B / "claims_matched.jsonl", encoding="utf-8"):
            c = json.loads(l); allc[c["claim_id"]] = c
        for l in open(kb, encoding="utf-8"):
            d = json.loads(l)
            if d["classification"] in ("unresolved",) and not d["claims"]: continue
            cl = [{k: allc[x].get(k) for k in ("claim_id", "src", "loc", "claim_class", "place_printed", "settlement", "text", "quote", "entities", "conflict_note")} for x in d["claims"] if x in allc]
            if not cl: continue
            packs.append({"target_id": d["doc_id"], "target_type": "documented_place_no_coordinates", "name": d["modern_name"] or d["name_as_printed"], "name_hi": d["hindi_name"],
                          "category": d["classification"], "area": d["settlement_context"], "point_precision": "NO coordinates: documented by the sources only; never imply the listener is at this place",
                          "existing_basic_en": "", "max_level": level(cl), "n_claims": len(cl), "sources": sorted({c["src"] for c in cl}), "claims": cl, "other_documented_spots_in_settlement": []})
    if incremental:  # keep only targets without a current confirmed profile, needing rewrite, or with >=3 new claims
        ex = {}
        pa = ROOT / "data/braj-atlas/research/profiles/profiles_all.jsonl"
        if pa.exists():
            for l in open(pa, encoding="utf-8"):
                q = json.loads(l); ex[q["target_id"]] = q
        pilot = {"BRJ-00522", "BRJ-01629", "BRJ-00639", "BRJ-00623", "BRJ-01660", "BRJ-00609", "BRJ-01303", "BRJ-00915", "BRJ-00239", "BRJ-00614"}
        keep = []
        for pk in packs:
            q = ex.get(pk["target_id"])
            if pk["target_id"] in pilot: continue
            if q is None or q["location_status"] == "needs_rewrite_claims_moved":
                keep.append(pk); continue
            if not new_only and q["location_status"] == "confirmed_match" and len({c["claim_id"] for c in pk["claims"]} - set(q.get("claims_used") or [])) >= 3:
                pk["enrichment_of_existing_profile"] = True; keep.append(pk)
        packs = keep
    packs.sort(key=lambda p: (-p["n_claims"], p["target_id"]))
    out = B / "packs"; out.mkdir(exist_ok=True)
    for f in out.glob("pack_*.json"): f.unlink()
    groups, cur, w = [], [], 0
    for pk in packs:  # balance by claim weight (~300 claims or 45 places per pack)
        if cur and (w + pk["n_claims"] > 300 or len(cur) >= batch_size): groups.append(cur); cur, w = [], 0
        cur.append(pk); w += pk["n_claims"]
    if cur: groups.append(cur)
    for i, g in enumerate(groups, 1):
        (out / f"pack_{i:02d}.json").write_text(json.dumps(g, ensure_ascii=False, indent=0), encoding="utf-8")
    return {"targets": len(packs), "packs": len(groups), "pack_sizes": [(len(g), sum(x["n_claims"] for x in g)) for g in groups], "levels": dict(collections.Counter(p["max_level"] for p in packs)),
            "by_type": dict(collections.Counter(p["target_type"] for p in packs))}

if __name__ == "__main__":
    print(run())
