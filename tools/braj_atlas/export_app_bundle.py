"""SUPERSEDED by db_app_bundle.py (schema 2, generated from the database). Kept for history only; run() now refuses to write so the schema-2 bundle is never overwritten.
Wrote the INTERNAL Braj Atlas bundle consumed by apps/mobile (dev/staging builds only). The file is git-ignored and never part of a
production build: the app reads it only when EXPO_PUBLIC_APP_ENV is not 'production'. Restricted (permission-pending) records are
included here ONLY so the internal demo can show how licence tiers are handled; each carries tier='restricted'."""
import csv, json
from .common import OUT, ROOT, now

DEST = ROOT / "apps/mobile/src/features/atlas/atlas-internal.generated.json"
ATTR = {"osm": "© OpenStreetMap contributors (ODbL 1.0)", "osm_pbf": "© OpenStreetMap contributors (ODbL 1.0)", "wikidata": "Wikidata (CC0 1.0)",
        "upbtvp_bdp": "UP Braj Teerth Vikas Parishad, Braj Development Plan - INTERNAL (reuse permission pending)", "traditional_docs": "Traditional-source documents - INTERNAL (mixed terms)",
        "braj_foundation_public": "The Braj Foundation website - INTERNAL (copyright reserved)"}

def _refuse():
    raise RuntimeError('export_app_bundle is superseded: run db_app_bundle (tools/braj_atlas/db_app_bundle.py) instead')

def rd(p): return list(csv.DictReader(open(p, encoding="utf-8-sig")))

def run():
    _refuse()
    cands = rd(OUT / "internal/braj_master_locations_internal.csv")
    public_ids = {r["candidate_id"] for r in rd(OUT / "public/braj_master_locations.csv")}
    enr = {r["candidate_id"]: r for r in rd(OUT / "phase3/enriched_existing_places.csv")}
    leela = rd(OUT / "phase3/leela_associations.csv")
    forests = rd(OUT / "phase3/traditional_forests_inventory.csv")
    seq_src = {"S01": "Vallabhacarya's yatra, V.S. 1550", "S03": "Vitthalanatha's second yatra (day-wise)", "S04": "outer 84 Kos circuit", "S05": "inner Gaudiya/Vallabha circuit"}
    WD, IMG = {}, {}
    wdp, imp = OUT / "phase3/wikidata_enrichment.csv", OUT / "phase3/wikidata_commons_images.csv"
    if wdp.exists():
        for r in rd(wdp):
            if r["candidate_id"] in WD: continue
            inc = r["inception"][1:5] if r["inception"].startswith("+") else ""
            WD[r["candidate_id"]] = {k: v for k, v in {"q": r["qid"], "hi": r["label_hi"], "gu": r["label_gu"], "desc": r["description_en"] if r["description_en"] not in ("building in India", "history") else "",
                                    "descHi": r["description_hi"], "deity": r["dedicated_to"], "heritage": r["heritage_designation"], "inception": inc}.items() if v}
    if imp.exists():
        for r in rd(imp):
            if r["licence"] and r["candidate_id"] not in IMG:
                IMG[r["candidate_id"]] = {"file": r["file"], "licence": r["licence"], "author": r["author"][:80], "page": r["file_page"]}
    MEDIA = {}
    mp = OUT / "internal/media_assets.csv"
    if mp.exists():
        for r in rd(mp):
            MEDIA.setdefault(r["canonical_place_id"], []).append({"file": r["file"].removeprefix("File:"), "licence": r["licence"], "credit": r["attribution_text"], "url": r["source_url"]})
    from . import p3_corrections
    OV = p3_corrections.apply() if p3_corrections.LOG.exists() else {}
    names = {c["candidate_id"]: c["name"] or c["name_hi"] or c["candidate_id"] for c in cands}
    suppressed = []
    L = {}
    for l in leela:
        for pid in (l["place_link"] or "").split(";"):
            if pid.startswith("BRJ-"): L.setdefault(pid, []).append({"k": l["association_kind"], "e": l["event_or_theme"], "s": l["source"], "c": l["evidence_class"]})
    places = []
    for c in cands:
        srcs = c["sources"].split("+") if "+" in c["sources"] else c["sources"].split(",")
        srcs = [s.strip() for s in srcs if s.strip()]
        sp = []
        e = enr.get(c["candidate_id"])
        if e:
            for role in e["roles"].split(" | "):
                if role == "pilgrimage_stop":
                    items = sorted({seq_src.get(x[:3], x) for x in e["sequence_positions"].split()})
                    sp.append({"l": "Named as a stop in documented yatra itineraries", "d": "; ".join(items), "s": "Gupta, Braj 84 Kos Parikrama (name match; not field-verified)", "c": "source_statement"})
                elif role.startswith("gaudiya_index_place:"):
                    sp.append({"l": "Listed in the Gaudiya parikrama guide, chapter: " + role.split(":", 1)[1], "d": "", "s": "Narayana Maharaja, Sri Vraja-mandala Parikrama (index; internal)", "c": "source_statement"})
        for x in L.get(c["candidate_id"], []):
            sp.append({"l": ("Radha Rani leela association" if x["k"] == "radha_rani_leela" else "Krishna leela association"), "d": x["e"], "s": x["s"], "c": x["c"]})
        places.append({"id": c["candidate_id"], "n": {"raw": c["name"] or None, "hi": c["name_hi"] or None, "en": c["name_en"] or None}, "cat": c["category"], "lat": float(c["lat"]), "lon": float(c["lon"]),
                       "st": c["state_derived"] or None, "di": c["district_derived"] or None, "set": c["settlement_stated_by_source"] or None, "cs": c["coord_status"], "vl": c["verification_level"],
                       "src": srcs, "tier": "public_candidate" if c["candidate_id"] in public_ids else "restricted", "named": c["named"] == "True", "sp": sp})
        o = OV.get(c["candidate_id"], {})
        for x in o.get("leela", []):
            places[-1]["sp"].append({"l": ("Radha Rani leela association" if x["kind"] == "radha_rani_leela" else "Krishna leela association") + " (link reviewed)",
                                     "d": x["event"], "s": x["source"], "c": x["evidence_class"]})
        if o.get("dup_of"): places[-1]["dupOf"] = o["dup_of"]
        if o.get("also_recorded_as"): places[-1]["aka"] = [f"{i}: {names[i]}" for i in o["also_recorded_as"]]
        if o.get("note"): places[-1]["note"] = o["note"]
        if o.get("nearby_component"): places[-1]["note"] = "Nearby (69 m): " + ", ".join(names.get(i, i) for i in o["nearby_component"][:-1]) + " - proximity only, not confirmed as the same spot."
        if MEDIA.get(c["candidate_id"]): places[-1]["media"] = MEDIA[c["candidate_id"]]
        if o.get("suppress"):
            suppressed.append(places.pop()); continue
        wd = WD.get(c["candidate_id"])
        if wd:
            if c["candidate_id"] in IMG: wd["img"] = IMG[c["candidate_id"]]
            places[-1]["wd"] = wd
            if "wikidata" not in srcs: places[-1]["src"] = srcs + ["wikidata"]
    for f in forests:
        if f["representative_point_lat"] == "": continue
        sp = [{"l": "Traditional forest (van) - NOT a boundary", "d": f"Listed in {f['n_traditions_listing']} of 5 compared traditions: {f['listed_in']}. Point = settlement named by the source ({f['modern_association_per_source']}).", "s": "Gupta 2018; Gaudiya guide index; thebraj.org (claims unverified)", "c": "source_statement"},
              {"l": "Significance (third-party claim, unverified)", "d": f["significance_claims"], "s": f["significance_source"], "c": "third_party_claim_unverified"}]
        places.append({"id": "VAN-" + f["van_key"], "n": {"raw": f["name_en"], "hi": f["name_hi_editorial"], "en": f["name_en"]}, "cat": "traditional_forest", "lat": float(f["representative_point_lat"]), "lon": float(f["representative_point_lon"]),
                       "st": None, "di": None, "set": None, "cs": "representative_point_settlement_level", "vl": "source_documented", "src": ["osm_pbf", "gupta_paper", "gaudiya_guide"], "tier": "restricted", "named": True, "sp": sp,
                       "alt": f["variant_spellings_in_sources"].split(" | ")})
    # --- profiles: evidence profiles (batch writers; confirmed locations only) and template basic profiles
    RP = ROOT / "data/braj-atlas/research/profiles"
    PF, BP = {}, {}
    if (RP / "profiles_all.jsonl").exists():
        for l in open(RP / "profiles_all.jsonl", encoding="utf-8"):
            p = json.loads(l)
            if p["location_status"] != "confirmed_match": continue
            PF[p["target_id"]] = {"lvl": p["level_written"], **{k: p[k] for k in ("short", "spiritual", "historical") if p.get(k)},
                                  **({"narr": p["narration_tts"]} if p.get("narration_tts") else {}), "names": p.get("names") or {},
                                  "n": len(p.get("claims_used") or []), "review": "machine translation (HI/GU) and tradition statements awaiting review"}
    if (RP / "basic_profiles.jsonl").exists():
        for l in open(RP / "basic_profiles.jsonl", encoding="utf-8"):
            b = json.loads(l); BP[b["target_id"]] = b
    # official visitor information (temple/trust sites only, with retrieval date); mapped only where the canonical identity is reviewed
    VIS = {}
    vp = ROOT / "data/braj-atlas/research/visitor/official_visitor_info_v2.json"
    if vp.exists():
        def flat(t, pre=""):
            if isinstance(t, dict):
                return [x for k, v in t.items() for x in flat(v, f"{pre}{k}: " if isinstance(v, str) else f"{pre}{k} / ")]
            return [pre + str(t)]
        VIS_IDS = {x["temple"]: x["candidate_id"] for x in json.load(open(ROOT / "data/braj-atlas/research/kb/identity_resolutions.json", encoding="utf-8"))["resolutions"]}   # reviewed identity resolutions
        for r in json.load(open(vp, encoding="utf-8"))["records"]:
            cid = r.get("candidate_id") or VIS_IDS.get(r["temple"])
            if not cid or not r.get("timings"): continue
            VIS[cid] = {k: v for k, v in {"site": r.get("official_site_url"), "on": r.get("retrieved_date"), "st": r.get("verification_status"), "t": [x.rstrip(" /:") for x in flat(r["timings"])],
                                          "ph": r.get("contact_phone"), "em": r.get("contact_email"), "nt": r.get("notes") or ""}.items() if v}
    byid = {p["id"]: p for p in places}
    for t, v in VIS.items():
        if t in byid: byid[t]["vis"] = v
    for t, pf in PF.items():
        if t in byid: byid[t]["pf"] = pf
    for t, b in BP.items():
        if t in byid:
            byid[t]["bp"] = b["basic"]
            if not byid[t]["n"]["hi"] and b["names"].get("hi"): byid[t]["hiT"] = b["names"]["hi"] + (" (transliteration - review)" if b["names"].get("hi_basis", "").startswith("machine") else "")
    # confirmed villages/towns with an evidence profile become their own (settlement-level) map points
    sett = {}
    for l in open(ROOT / "data/braj-atlas/staging/osm_pbf.jsonl", encoding="utf-8"):
        r = json.loads(l)
        if (r.get("category_raw") or "").startswith("settlement"): sett["osm_pbf:" + r["source_record_id"]] = r
    for t, pf in PF.items():
        if t.startswith("osm_pbf:") and t in sett:
            s = sett[t]; nm = pf["names"]
            places.append({"id": t, "n": {"raw": s["name_raw"], "hi": (s.get("tags") or {}).get("name:hi") or None, "en": nm.get("en") or s["name_raw"]}, "cat": "settlement",
                           "lat": s["lat"], "lon": s["lon"], "st": None, "di": None, "set": None, "cs": "settlement_point_osm", "vl": "source_documented",
                           "src": ["osm_pbf", "growse_1883", "gaudiya_guide"], "tier": "restricted", "named": True, "sp": [], "pf": pf,
                           **({"hiT": nm["hi"] + " (transliteration - review)"} if nm.get("hi") and not (s.get("tags") or {}).get("name:hi") else {})})
    # documented places WITHOUT coordinates: listed and searchable, never on the map, never given invented coordinates
    DOCCAT = {"temple": "temple", "kund_sarovar": "kund", "leela_sthal": "leela_sthal", "ghat": "ghat", "forest_grove": "forest_grove", "sacred_hill": "sacred_hill",
              "samadhi": "samadhi", "ashram_bhajan_kutir": "ashram_math", "pilgrimage_stop": "pilgrimage_stop", "historical_settlement_name": "historical_name", "heritage_site": "heritage_structure", "other_documented": "other_heritage"}
    dp = ROOT / "data/braj-atlas/research/kb/documented_places.jsonl"
    n_doc = 0
    GEO = {}
    gp = ROOT / "data/braj-atlas/research/kb/documented_places_geo.jsonl"
    if gp.exists():
        for l in open(gp, encoding="utf-8"):
            g = json.loads(l); GEO[g["doc_id"]] = g
    PREC = {"exact_feature_name_match": "Exact feature coordinates (identity by name only; not field-verified)", "approximate_near_anchor": "Approximate: the source places it near a named site",
            "village_level": "Village-level association only: the place's own position is unknown", "regional": "District-level association only", "unknown": "Location unknown"}
    if dp.exists():
        for l in open(dp, encoding="utf-8"):
            d = json.loads(l)
            cat = DOCCAT.get(d["classification"])
            if not cat: continue   # 'unresolved' identities stay in the knowledge base only
            hi = d.get("hindi_name") or None
            doc = {"id": d["doc_id"], "n": {"raw": d["name_as_printed"], "hi": None, "en": d.get("modern_name") or d["name_as_printed"]}, "cat": cat, "lat": None, "lon": None,
                   "st": d.get("state"), "di": d.get("district"), "set": (d.get("settlement_context") or None), "cs": "none_documented_without_coordinates", "vl": "source_documented",
                   "src": [{"GROWSE": "growse_1883", "VMP": "gaudiya_guide"}.get(x, x.lower()) for x in d["sources"]],
                   "tier": "restricted", "named": True, "sp": [], "unloc": True, "note": d.get("location_status")}
            if hi: doc["hiT"] = hi + " (transliteration - review)"
            g = GEO.get(d["doc_id"])
            if g:
                doc["gp"] = g["precision"]; doc["gt"] = PREC[g["precision"]]
                if g["precision"] == "exact_feature_name_match": doc["lat"], doc["lon"], doc["cs"] = float(g["lat"]), float(g["lon"]), "name_matched_feature"
                if g["anchor_or_feature"]: doc["ga"] = g["anchor_or_feature"].split(" (", 1)[-1].rstrip(")").split(";")[0]
                if g["settlement_point"]: doc["gs"] = d["settlement_context"]
            if d["doc_id"] in PF: doc["pf"] = PF[d["doc_id"]]
            places.append(doc); n_doc += 1
    ATTR.update({"gaz_bharatpur_1905": "H. B. Drake-Brockman, Eastern Rajputana States Residency gazetteer, 1905 (public domain; OCR by Internet Archive)", "gaz_mathura_1911": "D. L. Drake-Brockman, Muttra: A Gazetteer, 1911 (public domain)", "gaz_gurgaon_1884": "Gurgaon District Gazetteer 1883-84 (public domain)", "gaz_ulwur_1878": "Powlett, Gazetteer of Ulwur, 1878 (public domain)", "growse_1883": "F. S. Growse, Mathura: A District Memoir, 3rd ed. 1883 (public domain)", "gaudiya_guide": "Sri Vraja-mandala Parikrama (Gaudiya Vedanta Publications) - facts only, INTERNAL"})
    out = {"schema": 1, "generated_at": now(), "scope": "provisional_bbox_v0", "note": "INTERNAL atlas bundle - dev/staging only. Not reviewed, not field-verified. Nothing here is published.",
           "attribution": ATTR, "documented_without_coordinates": 270 + len(suppressed), "documented_places_listed_without_coordinates": n_doc, "audio_gps_trigger": "disabled (manual playback only)", "places": places}
    DEST.parent.mkdir(parents=True, exist_ok=True)
    DEST.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return len(places), DEST.stat().st_size, sum(1 for p in places if p["sp"])

if __name__ == "__main__":
    print(run())
