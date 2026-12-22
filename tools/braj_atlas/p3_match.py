"""Phase 3: match stops of documented pilgrimage sequences to (a) existing master candidates, (b) OSM settlement points (PBF place=* nodes).
Never merges on name alone silently: every row records method + confidence; ambiguous names stay ambiguous unless sequence adjacency
(a documented, weaker heuristic) picks the single settlement within ADJ_KM of an already-resolved neighbouring stop."""
import csv, json, re, math, collections
from .common import OUT, DATA
from .names import skeleton, tokens, token_compare, STRUCTURE
from .p3_parse import sequences, van_lists
from .scope import in_bbox

ADJ_KM = 25.0

def skv(n):
    """skeleton with b/v merged (Mahaban/Mahavan, Bijauli/Vijauli)"""
    return skeleton(n).replace("b", "v")

def hav(a, b):
    R = 6371.0088; p1, p2 = math.radians(a[0]), math.radians(b[0]); dp = p2 - p1; dl = math.radians(b[1] - a[1])
    x = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * R * math.asin(math.sqrt(x))

def load_pool():
    cands = list(csv.DictReader(open(OUT / "internal/braj_master_locations_internal.csv", encoding="utf-8-sig")))
    for c in cands: c["lat"], c["lon"] = float(c["lat"]), float(c["lon"])
    sett = []
    for l in open(DATA / "staging/osm_pbf.jsonl", encoding="utf-8"):
        r = json.loads(l)
        if (r.get("category_raw") or "").startswith("settlement:") and r["name_raw"]:
            sett.append(r)
    try:
        from .build_master import Locator
        loc = Locator()
        for r in sett: r["state_d"], r["district_d"] = (lambda x: (x[0], x[1]))(loc(r["lat"], r["lon"]))
    except Exception as e:
        for r in sett: r["state_d"] = r["district_d"] = None
    return cands, sett

def kind_of(name):
    n = name.lower()
    if re.search(r"(kund|kunda|sarovar|sarovara|tal$|taal|pokhar|kup|kupa)\b", n): return "kund"
    if re.search(r"ghat|ghata", n): return "ghat"
    if re.search(r"(vana|van|ban)$|vana\b|vata$|vat$", n): return "van"
    return "place"

def _struct_only(tk): return all(t in STRUCTURE for t in tk)

KIND_CATS = {"kund": {"kund", "pond_lake", "well_baoli"}, "ghat": {"ghat"}, "van": {"forest_grove", "garden_park"}}

def _plain(s):
    from .names import to_latin
    return re.sub(r"[^a-z]", "", to_latin(s))

def _ratio(a, b):
    import difflib
    return difflib.SequenceMatcher(None, _plain(a), _plain(b)).ratio()

def match_stop(st, cands, sett, cidx, sidx):
    """-> list of (class, record, method). Strict rules (Phase-3 review of a first, looser pass that matched 'Giriraja' to a temple
    and 'Mathura' to a railway junction):
      kund/ghat/van stop  -> candidates of a compatible category only (a grove is not matched to a temple of the same name)
      van stop            -> its printed qualifier (e.g. 'Maholi') may match a settlement: that is the *modern associated village*, not the grove
      other (place) stop  -> OSM settlement of the same name only (skeleton equal AND letter-level similarity >= 0.85)"""
    kind = kind_of(st["name_ascii"]); out = []
    qual = st.get("qualifier_ascii")
    qual_ok = qual and not re.search(r"north|south|east|west|via|final stop|^\d|may be|spot", qual, re.I)
    names = [x.strip() for x in st["name_ascii"].split("/") if x.strip()]
    if kind in KIND_CATS:
        for nm in names:
            for c in cands:
                if c["category"] not in KIND_CATS[kind] or not c["name"]: continue
                m, oa, ob = token_compare(nm, c["name"])
                if m and not oa and (not ob or _struct_only(ob)) and skeleton(nm) == skeleton(c["name"]) or (skeleton(nm) and skeleton(nm) == skeleton(c["name"])):
                    out.append(("candidate", c, "name_equal_same_category:" + nm))
        if kind == "van" and qual_ok:
            for r in sidx.get(skv(qual), []):
                if _ratio(qual, r["name_raw"]) >= 0.85: out.append(("settlement", r, "van_qualifier_is_modern_village:" + qual))
    else:
        for nm in names + ([qual] if qual_ok else []):
            for r in sidx.get(skv(nm), []):
                if _ratio(nm, r["name_raw"]) >= 0.85: out.append(("settlement", r, "skeleton_equal+similar:" + nm))
    seen, res = set(), []
    for k, r, m in out:
        key = (k, r.get("candidate_id") or r.get("source_record_id"))
        if key not in seen: seen.add(key); res.append((k, r, m))
    return res

def run():
    cands, sett = load_pool()
    cidx, sidx = collections.defaultdict(list), collections.defaultdict(list)
    for c in cands:
        if c["name"]: cidx[skeleton(c["name"])].append(c)
        for nm in (c.get("name_hi"), c.get("name_en")):
            if nm: cidx[skeleton(nm)].append(c)
    for r in sett: sidx[skv(r["name_raw"])].append(r)
    rows = []
    for sq in sequences():
        resolved = []   # (lat, lon) of resolved neighbours, to anchor adjacency
        sub = []
        for i, st in enumerate(sq["stops"], 1):
            parts = [st]
            if re.search(r"kund.*[- ]+.*kund", st["name_ascii"], re.I):   # compound of two kunds
                a, b = re.split(r"\s*-\s*", st["name_ascii"], 1)
                parts = [{**st, "name_ascii": a.strip()}, {**st, "name_ascii": b.strip()}]
            for p in parts:
                sub.append((i, st, p, match_stop(p, cands, sett, cidx, sidx)))
        anchors = []
        for i, st, p, ms in sub:
            cs = [m for m in ms if m[0] == "candidate"]; ss = [m for m in ms if m[0] == "settlement"]
            if len(cs) == 1: anchors.append((i, (cs[0][1]["lat"], cs[0][1]["lon"])))
            elif not cs and len(ss) == 1: anchors.append((i, (ss[0][1]["lat"], ss[0][1]["lon"])))
        for i, st, p, ms in sub:
            cs = [m for m in ms if m[0] == "candidate"]; ss = [m for m in ms if m[0] == "settlement"]
            row = {"seq_id": sq["seq_id"], "ordinal": i, "day": st.get("day", ""), "name_printed": st["name_printed"], "qualifier_printed": st.get("qualifier_printed") or "", "name_ascii": p["name_ascii"], "kind_guess": kind_of(p["name_ascii"]),
                   "match_class": "none", "match_status": "unmatched_no_coordinates", "matched_id": "", "matched_name": "", "lat": "", "lon": "", "state_derived": "", "district_derived": "", "method": "", "n_alternatives": len(cs) + len(ss), "notes": ""}
            pick, why = None, ""
            if len(cs) == 1: pick, why = cs[0], "unique candidate by name"
            elif len(cs) > 1:
                # several candidates share the name (e.g. several 'Radha Kund' records): do not choose
                row.update(match_status="ambiguous_candidates", match_class="candidate", n_alternatives=len(cs), notes="; ".join(sorted({m[1]["candidate_id"] for m in cs}))[:200])
            elif len(ss) == 1: pick, why = ss[0], "unique OSM settlement by name"
            elif len(ss) > 1:
                nb = [a for j, a in anchors if abs(j - i) <= 3 and j != i] or []
                near = [m for m in ss if nb and min(hav((m[1]["lat"], m[1]["lon"]), a) for a in nb) <= ADJ_KM]
                if len(near) == 1: pick, why = near[0], f"adjacency (<= {ADJ_KM:.0f} km from a resolved stop within 3 positions); {len(ss)} same-name settlements existed"
                else: row.update(match_status="ambiguous_settlements", match_class="settlement", notes=f"{len(ss)} same-name OSM settlements; adjacency did not isolate one")
            if pick:
                k, r, m = pick
                if k == "candidate":
                    row.update(match_class="candidate", match_status="matched_existing_candidate" if why.startswith("unique") else "matched_adjacency", matched_id=r["candidate_id"], matched_name=r["name"], lat=r["lat"], lon=r["lon"], state_derived=r["state_derived"], district_derived=r["district_derived"], method=m + "; " + why)
                else:
                    row.update(match_class="settlement", match_status="matched_osm_settlement" if why.startswith("unique") else "matched_adjacency", matched_id="osm_pbf:" + r["source_record_id"], matched_name=r["name_raw"], lat=r["lat"], lon=r["lon"], state_derived=r.get("state_d") or "", district_derived=r.get("district_d") or "", method=m + "; " + why)
            if row["matched_name"]:
                ps = {_plain(row["name_ascii"]), _plain(row["qualifier_printed"] or "")}
                import difflib
                best = max(difflib.SequenceMatcher(None, _plain(row["matched_name"]), x).ratio() for x in ps if x)
                row["name_match_quality"] = "exact" if _plain(row["matched_name"]) in ps else f"variant(r={best:.2f})"
                mp = _plain(row["matched_name"])
                if row["name_match_quality"] != "exact" and any(x and (mp.startswith(x) or x.startswith(mp)) and abs(len(mp) - len(x)) == 1 and (max(mp, x, key=len)[-1] != "a") for x in ps):
                    # e.g. 'Mangarh' vs OSM 'Mangarhi' (a different village): a one-letter prefix variant (other than a trailing Sanskrit 'a') is not accepted as the same place
                    row.update(notes=f"rejected on review: one-letter prefix variant of OSM '{row['matched_name']}'", match_status="rejected_prefix_variant", matched_id="", matched_name="", lat="", lon="", state_derived="", district_derived="", method="", name_match_quality="")
            else: row["name_match_quality"] = ""
            rows.append(row)
    return rows, cands, sett

if __name__ == "__main__":
    rows, cands, sett = run()
    print(len(rows), collections.Counter(r["match_status"] for r in rows))
    print(collections.Counter((r["seq_id"], r["match_status"]) for r in rows))
    for r in rows[:25]: print(r["seq_id"][:3], r["ordinal"], r["name_ascii"], "|", r["match_status"], r["matched_name"], r["district_derived"], r["state_derived"])
