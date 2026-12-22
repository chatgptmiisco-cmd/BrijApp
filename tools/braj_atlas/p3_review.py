"""Phase 3 review: consolidated coverage (Task 1), sample records (Task 3), completeness (Task 4) and an overlap check of the
'newly documented' list against existing candidates. Reads only existing outputs; writes out/phase3/review/. Nothing is
inferred or generated: a field that has no data in our sources is reported as missing."""
import csv, json, re, difflib, collections
from .common import OUT
from .names import to_latin

R = OUT / "phase3" / "review"

def rd(p): return list(csv.DictReader(open(OUT / p, encoding="utf-8-sig")))

def W(name, rows):
    R.mkdir(parents=True, exist_ok=True)
    with open(R / name, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys())); w.writeheader(); w.writerows(rows)

GEN = r"(shri|sri|shree|sree|temple|mandir|mandira|ji|ka|ki|ke|the|of|kunda|kund|sarovara|sarovar|ghata|ghat|vana|van|ban|bana|ashram|asrama)"
def core(s):
    """Normalised name core used ONLY for de-duplication counts and overlap flags (never to create or merge records)."""
    s = re.sub(r"[^a-z ]", " ", to_latin(s or "").lower())
    c = "".join(t for t in s.split() if not re.fullmatch(GEN, t))
    c = c.replace("sh", "s").replace("w", "v").replace("b", "v").replace("aa", "a").replace("ee", "i").replace("oo", "u")
    return re.sub(r"(.)\1", r"\1", re.sub(r"a$", "", c))

DEVA = re.compile(r"[ऀ-ॿ]"); GUJ = re.compile(r"[઀-૿]"); LAT = re.compile(r"[A-Za-z]")

def load():
    m = rd("internal/braj_master_locations_internal.csv")
    pub = {r["candidate_id"] for r in rd("public/braj_master_locations.csv")}
    enr = {r["candidate_id"]: r for r in rd("phase3/enriched_existing_places.csv")}
    leela = rd("phase3/leela_associations.csv")
    lk = collections.defaultdict(set)
    for l in leela:
        for pid in (l["place_link"] or "").split(";"):
            if pid.startswith("BRJ-"): lk[pid].add(l["association_kind"])
    return m, pub, enr, leela, lk

def coverage():
    m, pub, enr, leela, lk = load()
    newdoc = rd("phase3/newly_documented_spiritual_places.csv")
    rows = []
    def master_row(label, sel, note=""):
        s = [r for r in m if sel(r)]
        ids = {r["candidate_id"] for r in s}
        rows.append({"category": label, "documented_by_a_source": len(s), "geolocated": sum(1 for r in s if r["lat"]),
                     "spiritually_enriched_phase3": len(ids & (set(enr) | set(lk))),
                     "cross_source_corroborated": sum(1 for r in s if r["verification_level"] == "cross_source_corroborated"),
                     "eligible_for_public_release_subject_to_licence": len(ids & pub),
                     "basis": "1,901 Phase 2 candidates (one record per located place)" + (f"; {note}" if note else "")})
    master_row("Temples (all)", lambda r: r["category"] == "temple")
    master_row("Temples - named", lambda r: r["category"] == "temple" and r["named"] == "True")
    master_row("Unnamed religious structures", lambda r: r["category"] in ("temple", "other_place_of_worship", "shrine") and r["named"] != "True", "temple + other_place_of_worship + shrine with no name")
    master_row("Kunds", lambda r: r["category"] == "kund", "category 'kund' only; ponds/lakes/wells reported separately")
    master_row("Other water bodies (pond/lake, well/baoli)", lambda r: r["category"] in ("pond_lake", "well_baoli"))
    master_row("Ghats", lambda r: r["category"] == "ghat")
    master_row("Ashrams / maths", lambda r: r["category"] == "ashram_math")
    master_row("Samadhis", lambda r: r["category"] == "samadhi")
    master_row("Vaishnav baithaks", lambda r: r["category"] == "baithak")
    master_row("Groves / forest-type records (OSM/UPBTVP)", lambda r: r["category"] == "forest_grove", "NOT the 12 traditional vans; see below")
    # Phase 3 source-documented names that are not candidates (by context)
    for ctx, label in (("temple", "Temples"), ("kund", "Kunds"), ("ghat", "Ghats"), ("van", "Vans/upavans and other '-vana' names"), ("place", "Other named places (villages, hills, tirthas)")):
        s = [r for r in newdoc if r["context"] == ctx]
        rows.append({"category": f"{label} - Phase 3 names not matched to a candidate", "documented_by_a_source": len(s),
                     "geolocated": sum(1 for r in s if r["lat"]), "spiritually_enriched_phase3": len(s),
                     "cross_source_corroborated": sum(1 for r in s if len(r["sources"].split("+")) >= 2),
                     "eligible_for_public_release_subject_to_licence": 0,
                     "basis": "newly_documented_spiritual_places.csv; geolocated = settlement-level point only; corroborated = named in 2+ of our sequence/index sources; public = 0 (names come from copyright sources; facts only, review pending)"})
    f = rd("phase3/traditional_forests_inventory.csv")
    rows.append({"category": "Traditional forests (12 vans)", "documented_by_a_source": len(f), "geolocated": sum(1 for r in f if r["representative_point_lat"]),
                 "spiritually_enriched_phase3": sum(1 for r in f if r["significance_claims"]), "cross_source_corroborated": sum(1 for r in f if int(r["n_traditions_listing"] or 0) >= 2),
                 "eligible_for_public_release_subject_to_licence": 0, "basis": "geolocated = representative SETTLEMENT point, not the forest; extent not established"})
    u = rd("phase3/upvans_inventory.csv")
    names = collections.Counter(core(r["name_ascii"]) for r in u)
    rows.append({"category": "Upvans (list entries)", "documented_by_a_source": len(u), "geolocated": sum(1 for r in u if r["lat"]),
                 "spiritually_enriched_phase3": 0, "cross_source_corroborated": sum(1 for r in u if names[core(r["name_ascii"])] >= 2),
                 "eligible_for_public_release_subject_to_licence": 0, "basis": f"23 Braja Vastu Varnana + 12 Varaha (Vraja Bhakti Vilasa) entries; {len(names)} distinct names; no significance text stored"})
    p = rd("phase3/padav_sthal_inventory.csv")
    rows.append({"category": "Padav sthals (named)", "documented_by_a_source": sum(1 for r in p if not r["padav_name"].startswith("(aggregate)")), "geolocated": 0,
                 "spiritually_enriched_phase3": 0, "cross_source_corroborated": 0, "eligible_for_public_release_subject_to_licence": 0,
                 "basis": "2 government-named (DAI deck p15) + 3 trust groupings (unverified); aggregates 36 (28 UP) and 8 are counts only"})
    for kind, label in (("krishna_leela", "Krishna leela sthals"), ("radha_rani_leela", "Radha Rani leela sthals")):
        s = [l for l in leela if l["association_kind"] == kind]
        places = {l["place_name"] for l in s}
        linked = {l["place_name"] for l in s if any(x.startswith("BRJ-") for x in l["place_link"].split(";"))}
        stmt = {l["place_name"] for l in s if l["evidence_class"] == "source_statement"}
        multi = collections.Counter(l["place_name"] for l in s)
        rows.append({"category": label, "documented_by_a_source": len(places), "geolocated": len(linked), "spiritually_enriched_phase3": len(places),
                     "cross_source_corroborated": sum(1 for n in places if multi[n] >= 2), "eligible_for_public_release_subject_to_licence": 0,
                     "basis": f"{len(s)} association rows; {len(stmt)} places with a source statement, the rest name-implied or unverified claims; geolocated = linked to a located candidate"})
    v = rd("internal/village_inventory.csv")
    rows.append({"category": "Villages and towns (Census 2011, Braj districts)", "documented_by_a_source": sum(1 for r in v if r["in_documented_braj_district"] == "True"),
                 "geolocated": sum(1 for r in v if r["in_documented_braj_district"] == "True" and r["borrowed_lat"]),
                 "spiritually_enriched_phase3": sum(1 for r in v if r["braj_name_association"]), "cross_source_corroborated": 0,
                 "eligible_for_public_release_subject_to_licence": 0,
                 "basis": f"{len(v)} rows in all listed districts; geolocated = coordinate borrowed from a same-name OSM place; Census terms unconfirmed"})
    s = rd("phase3/pilgrimage_sequences.csv")
    rows.append({"category": "Traditional pilgrimage stops (4 Gupta sequences)", "documented_by_a_source": len(s),
                 "geolocated": sum(1 for r in s if r["lat"]), "spiritually_enriched_phase3": len(s),
                 "cross_source_corroborated": 0, "eligible_for_public_release_subject_to_licence": 0,
                 "basis": f"{len({core(r['name_ascii']) for r in s})} distinct names; geolocated = matched to a candidate or settlement point"})
    W("coverage_by_category.csv", rows)
    # unique-place union: one key per located record id, else one key per normalised name
    keys = {r["candidate_id"] for r in m}
    def add(rows, name_col, id_col="matched_id"):
        for r in rows:
            keys.add(r.get(id_col) or ("name:" + core(r[name_col])))
    add(newdoc, "name_ascii"); add(u, "name_ascii"); add(s, "name_ascii")
    for r in f: keys.add("name:" + core(r["name_en"]))
    for l in leela:
        ids = [x for x in l["place_link"].split(";") if x.startswith("BRJ-")]
        keys.update(ids or ["name:" + core(l["place_name"])])
    for r in p:
        if not r["padav_name"].startswith("(aggregate)"): keys.add("name:" + core(r["padav_name"]))
    return rows, len(keys)

def overlap_check():
    m, *_ = load()
    idx = collections.defaultdict(list)
    for r in m:
        for n in {r["name"], r["name_hi"], r["name_en"]}:
            if n: idx[core(n)].append(r)
    keys = list(idx); out = []
    for r in rd("phase3/newly_documented_spiritual_places.csv"):
        c = core(r["name_ascii"])
        if len(c) < 4: flag, hit = "too_short_to_test", []
        elif c in idx: flag, hit = "probable_existing_candidate (exact name core)", idx[c]
        else:
            b = difflib.get_close_matches(c, keys, n=1, cutoff=0.88)
            flag, hit = ("possible_existing_candidate (close name core)", idx[b[0]]) if b else ("no_candidate_name_match", [])
        out.append({"name_ascii": r["name_ascii"], "context": r["context"], "phase3_status": r["status"], "overlap_flag": flag,
                    "candidate_ids": ";".join(sorted({h["candidate_id"] for h in hit})), "candidate_names": " | ".join(sorted({h["name"] for h in hit}))[:200],
                    "review": "needs_human" if hit else ""})
    W("newdoc_overlap_check.csv", out)
    return collections.Counter(o["overlap_flag"] for o in out)

SAMPLES = {
    "Shri Krishna Janmabhoomi": ["BRJ-00522", "BRJ-01372", "BRJ-01855", "BRJ-01858"],
    "Banke Bihari Temple": ["BRJ-00501", "BRJ-00931", "BRJ-01629"],
    "Prem Mandir": ["BRJ-00639", "BRJ-00816"],
    "Shri Radha Rani Temple, Barsana": ["BRJ-00623", "BRJ-00102"],
    "Govardhan": ["BRJ-00593", "BRJ-01660"],
    "Radha Kund": ["BRJ-00262", "BRJ-00598", "BRJ-00609"],
    "Shyam Kund": ["BRJ-00611"],
    "Kusum Sarovar": ["BRJ-00635", "BRJ-01303"],
    "Nidhivan": ["BRJ-00915", "BRJ-01627", "BRJ-01666"],
    "Seva Kunj": ["BRJ-00916"],
    "Raman Reti": ["BRJ-01490"],
    "Bhandirvan": ["BRJ-00239", "BRJ-01665"],
    "Ter Kadamba": ["BRJ-00614", "BRJ-01527"],
    "Kokilavan": ["BRJ-00749", "BRJ-01546"],
    "Gahvar Van": ["BRJ-00988"],
    "Mansi Ganga": ["BRJ-00600", "BRJ-01240"],
    "Uddhav Kund": ["BRJ-00606", "BRJ-01534"],
    "Charan Pahari": ["BRJ-00796", "BRJ-00807"],
    "Brahmand Ghat": ["BRJ-01489"],
    "Chaurasi Khamba": ["BRJ-01474", "BRJ-01875", "BRJ-01791"],
}
SAMPLE_TERMS = {"Nidhivan": ["nidhuvana"], "Seva Kunj": ["seva-kunja", "seva kunja", "nikunjavana"], "Bhandirvan": ["bhandiravana", "bhandiravata", "vamsivata"],
                "Ter Kadamba": ["ter-kadamba"], "Kokilavan": ["kokilavana"], "Gahvar Van": ["gahvaravana"], "Mansi Ganga": ["manasi-ganga", "manasi ganga", "manasi gaga"],
                "Uddhav Kund": ["uddhava-kunda", "uddhava-kyari"], "Brahmand Ghat": ["brahmanda-ghata", "brahmanda ghata", "brahmand a ghata"], "Shyam Kund": ["syama kunda", "syama-kunda"],
                "Radha Kund": ["radhakunda", "radha kunda", "radha-kunda"], "Kusum Sarovar": ["kusuma sarovara", "kusuma-sarovara", "kusum sarovar"], "Govardhan": ["govardhan", "giriraja"],
                "Shri Krishna Janmabhoomi": ["janmabhumi", "krisna janma-sthana"], "Banke Bihari Temple": ["banke-bihari"], "Charan Pahari": ["charan pah", "charana pahari"],
                "Raman Reti": ["raman reti", "ramanreti"], "Chaurasi Khamba": ["chaurasi khamb", "caurasi khamb"], "Prem Mandir": ["prem mandir"], "Shri Radha Rani Temple, Barsana": ["radha rani temple", "radharani"]}

def samples():
    m, pub, enr, leela, lk = load()
    by = {r["candidate_id"]: r for r in m}
    seq = rd("phase3/pilgrimage_sequences.csv"); gi = rd("phase3/gaudiya_index_places.csv"); nd = rd("phase3/newly_documented_spiritual_places.csv")
    rel = rd("phase3/place_relationships.csv"); ti = rd("internal/traditional_heritage_inventory.csv"); nc = rd("internal/documented_places_missing_coordinates.csv")
    forests = rd("phase3/traditional_forests_inventory.csv")
    def has(txt, terms): t = (txt or "").lower(); return any(x in t for x in terms)
    out = {}
    for place, ids in SAMPLES.items():
        terms = SAMPLE_TERMS.get(place, [place.lower()])
        recs = []
        for i in ids:
            r = dict(by[i])
            r["public_release_tier"] = "public_candidate (subject to licence)" if i in pub else "restricted (permission pending)"
            r["phase3_enrichment"] = enr.get(i) or "none"
            r["phase3_leela_associations"] = [l for l in leela if i in l["place_link"].split(";")] or "none"
            r["phase3_relationships"] = [x for x in rel if x["subject"] == i or x["object"] == i] or "none"
            r["phase3_sequence_stops_matched"] = [{k: x[k] for k in ("seq_id", "ordinal", "day", "name_printed", "match_status", "method")} for x in seq if x["matched_id"] == i] or "none"
            r["phase3_gaudiya_index_matched"] = [{k: x[k] for k in ("printed_ascii", "chapter", "printed_pages", "status")} for x in gi if x["matched_id"] == i] or "none"
            for fld in ("description_spiritual", "description_historical", "deity", "saints", "darshan_timings", "photographs", "name_gu"):
                r[fld] = "NOT IN DATASET"
            refs = sorted({l["event_or_theme"] + " [per " + l["source"][:40] + ", " + l["locator"] + "; attribution not verified by us]"
                           for l in leela if i in l["place_link"].split(";") and re.search(r"Purana|Bhagavat|Samhita|Varnana|Vilasa", l["event_or_theme"] + l["note"])})
            r["religious_references"] = refs or "NOT IN DATASET"
            recs.append(r)
        out[place] = {"candidate_records": recs,
                      "phase3_unlocated_or_unmatched_mentions": {
                          "newly_documented": [x for x in nd if has(x["name_ascii"], terms)],
                          "gaudiya_index_unmatched": [{k: x[k] for k in ("printed_ascii", "chapter", "printed_pages", "status")} for x in gi if has(x["printed_ascii"], terms) and not x["matched_id"]],
                          "sequence_stops_unmatched": [{k: x[k] for k in ("seq_id", "ordinal", "name_printed", "match_status")} for x in seq if has(x["name_ascii"], terms) and x["matched_id"] not in ids],
                          "leela_rows_by_name": [l for l in leela if has(l["place_name"], terms) and not set(l["place_link"].split(";")) & set(ids)],
                          "traditional_heritage_inventory": [x for x in ti if has(x["name"], terms)],
                          "upbtvp_rows_without_coordinates": [{k: x.get(k) for k in list(x)[:8]} for x in nc if has(" ".join(x.values()), terms)],
                          "traditional_forest_row": [x for x in forests if has(x["name_en"] + " " + x["variant_spellings_in_sources"], terms)]}}
    R.mkdir(parents=True, exist_ok=True)
    (R / "sample_records.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    return out

def completeness():
    m, pub, enr, leela, lk = load()
    n = len(m)
    def pc(k): return {"count": k, "of": n, "percent": round(100 * k / n, 1)}
    kr = {i for i, s in lk.items() if "krishna_leela" in s}; ra = {i for i, s in lk.items() if "radha_rani_leela" in s}
    ref = set()
    for l in leela:
        if l["evidence_class"] == "source_statement" and re.search(r"Purana|Bhagavat|Samhita|Varnana|Vilasa", l["event_or_theme"] + l["note"]):
            ref.update(x for x in l["place_link"].split(";") if x.startswith("BRJ-"))
    res = {
        "hindi_name": pc(sum(1 for r in m if r["name_hi"] or DEVA.search(r["name"] or ""))),
        "english_name": pc(sum(1 for r in m if r["name_en"] or LAT.search(r["name"] or ""))),
        "gujarati_name": pc(sum(1 for r in m if GUJ.search((r["name"] or "") + (r["name_hi"] or "")))),
        "spiritual_description": pc(0), "historical_description": pc(0), "associated_deity_field": pc(0),
        "krishna_leela_association": pc(len(kr & {r["candidate_id"] for r in m})),
        "radha_rani_association": pc(len(ra & {r["candidate_id"] for r in m})),
        "associated_saints": pc(0),
        "religious_reference_scripture_attribution": pc(len(ref & {r["candidate_id"] for r in m})),
        "darshan_timings": pc(0), "licensed_photographs": pc(0),
        "sufficient_source_backed_content_for_braj_shravan_narration": pc(0),
        "any_phase3_spiritual_item": pc(len((set(enr) | set(lk)) & {r["candidate_id"] for r in m})),
        "notes": "No description, deity, saint, darshan-timing or photograph field exists in any acquired source extract; these are 0 because the data was not acquired, not because the places lack them. Narration needs reviewed, licensed narrative text; none exists yet.",
    }
    R.mkdir(parents=True, exist_ok=True)
    (R / "completeness.json").write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding="utf-8")
    return res

def run():
    cov, uniq = coverage()
    ov = overlap_check()
    samples()
    comp = completeness()
    s = {"unique_place_keys_union": uniq, "newdoc_overlap": dict(ov)}
    (R / "review_summary.json").write_text(json.dumps(s, indent=1), encoding="utf-8")
    return cov, s, comp

if __name__ == "__main__":
    print(run())
