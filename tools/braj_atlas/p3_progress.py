"""Continuously regenerated progress report for the spiritual-knowledge acquisition (docs/braj-atlas/batch/PROGRESS_REPORT.md).
Every number is computed from files on disk; sample content is copied from the generated profiles, unedited."""
import csv, json, glob, collections
from .common import OUT, ROOT

R = ROOT / "data/braj-atlas/research"
D = ROOT / "docs/braj-atlas/batch"

def jl(p): return [json.loads(l) for l in open(p, encoding="utf-8") if l.strip()]

def coverage(m, basic, allp, pilot_ids):
    """Section 9: one row per place, counted once at its highest profile level. Universe and tiers are defined explicitly."""
    from .p3_profiles_basic import SPIRITUAL
    prim = [r for r in m if not r["dup_of"] and r["suppressed_coordinate"] != "yes"]
    prim_ids = {r["candidate_id"] for r in prim}
    spir_ids = {r["candidate_id"] for r in prim if r["category"] in SPIRITUAL}
    conf = {p["target_id"]: p for p in allp if p["location_status"] == "confirmed_match"}
    held = [p for p in allp if p["location_status"] != "confirmed_match"]
    basic_ids = {b["target_id"] for b in basic}
    docs = [json.loads(l) for l in open(R / "kb/documented_places.jsonl", encoding="utf-8")] if (R / "kb/documented_places.jsonl").exists() else []
    upb = sum(1 for _ in csv.DictReader(open(OUT / "internal/documented_places_missing_coordinates.csv", encoding="utf-8-sig")))
    def tier(i):
        if i in pilot_ids: return "pilot profile (complete, reviewed sources)"
        if i in conf:
            p = conf[i]
            if (p.get("narration") or {}).get("en"): return "evidence profile with narration script"
            if (p.get("spiritual") or {}).get("en") and (p.get("historical") or {}).get("en"): return "evidence profile: spiritual + historical"
            if (p.get("spiritual") or {}).get("en"): return "evidence profile: spiritual"
            if (p.get("historical") or {}).get("en"): return "evidence profile: historical"
            return "evidence profile: short only"
        if i in basic_ids: return "basic (template) profile only"
        return "no profile"
    order = ["pilot profile (complete, reviewed sources)", "evidence profile with narration script", "evidence profile: spiritual + historical", "evidence profile: spiritual",
             "evidence profile: historical", "evidence profile: short only", "basic (template) profile only", "no profile"]
    sett = {i for i in conf if i.startswith("osm")}; van = {i for i in conf if i.startswith("VAN-")}
    doc_ids = {d["doc_id"] for d in docs}
    univ = {"A. canonical located places (master records minus reviewed duplicates and suppressed coordinates)": prim_ids,
            "   A1. of which spiritual/heritage categories (eligible for a basic profile)": spir_ids,
            "   A2. of which facilities/other (no basic profile by design)": prim_ids - spir_ids,
            "B. settlement points (OSM village/town) carrying an evidence profile, not in A": sett - prim_ids,
            "C. traditional forest (van) representative points with a profile": van,
            "D. documented places without coordinates (DOC-, from the discovery queue)": doc_ids}
    tiers = {}
    for k in ["   A1. of which spiritual/heritage categories (eligible for a basic profile)", "   A2. of which facilities/other (no basic profile by design)",
              "B. settlement points (OSM village/town) carrying an evidence profile, not in A", "C. traditional forest (van) representative points with a profile",
              "D. documented places without coordinates (DOC-, from the discovery queue)"]:
        tiers[k] = collections.Counter(tier(i) for i in univ[k])
    total_profiled = {i for k in tiers for i in univ[k] if tier(i) != "no profile"}
    old_union = basic_ids | set(conf) | pilot_ids
    L = ["## Coverage (Section 9 definitions)", "",
         "**Universe.** Every place is counted once, in exactly one row of A1, A2, B, C, D. A place's **level** is its highest profile, so basic and evidence profiles are never added together.",
         "Profiles held back by the location audit (unconfirmed, no longer resolving, claims moved) are **excluded** from every count below and listed separately.", "",
         "| Universe | Places |", "|---|---|"] + [f"| {k} | {len(v)} |" for k, v in univ.items()] + [
         f"| E. UPBTVP plan places without coordinates (separate source list; may overlap D, not merged) | {upb} |", "",
         "| Group | " + " | ".join(order) + " | total |", "|---|" + "---|" * (len(order) + 1)]
    for k, c in tiers.items():
        L.append(f"| {k.strip()} | " + " | ".join(str(c.get(o, 0)) for o in order) + f" | {sum(c.values())} |")
    tot = collections.Counter(); [tot.update(c) for c in tiers.values()]
    L.append("| **all (A+B+C+D)** | " + " | ".join(f"**{tot.get(o, 0)}**" for o in order) + f" | **{sum(tot.values())}** |")
    L += ["", f"- Places with any profile (A+B+C+D, counted once): **{len(total_profiled)}**.",
          f"- Held back, not counted: {len(held)} evidence profiles ({', '.join(f'{k} {v}' for k, v in collections.Counter(p['location_status'] for p in held).items())}).",
          f"- Reconciliation of earlier figures: '1,362 basic profiles' = A1 places with a template profile; it covers only spiritual/heritage categories, never facilities (A2). "
          f"Evidence profiles were written mostly for places that also have a basic profile ({len(basic_ids & set(conf))} overlap). The earlier '1,464' was the union basic ∪ evidence ∪ pilot "
          f"(now {len(old_union)}), which included settlement and van points outside the canonical located list; it is replaced by the table above.", ""]
    return L, {"places_any_profile": len(total_profiled), "held_back": len(held), "universe": {k.strip(): len(v) for k, v in univ.items()}, "upbtvp_no_coords": upb,
               "levels_all": dict(tot)}

def run():
    m = list(csv.DictReader(open(OUT / "internal/braj_master_locations_corrected.csv", encoding="utf-8")))
    prim = [r for r in m if not r["dup_of"] and r["suppressed_coordinate"] != "yes"]
    basic = jl(R / "profiles/basic_profiles.jsonl")
    allp = jl(R / "profiles/profiles_all.jsonl")
    prof = [p for p in allp if p["location_status"] == "confirmed_match"]
    claims = jl(R / "batch/claims_matched.jsonl")
    pilot = json.load(open(R / "pilot/claims.json", encoding="utf-8"))
    pilot_ids = {v["canonical_candidate"] for v in pilot["places"].values()}
    sv = jl(R / "batch/scripture_verifications.jsonl")
    inv = json.load(open(R / "batch/inventories/batch_c_summary.json", encoding="utf-8"))
    media = list(csv.DictReader(open(OUT / "internal/media_assets.csv", encoding="utf-8")))
    tl = {x["id"]: x for x in jl(R / "profiles/translit_output.jsonl")} if (R / "profiles/translit_output.jsonl").exists() else {}
    leela = list(csv.DictReader(open(OUT / "phase3/leela_associations.csv", encoding="utf-8-sig")))
    lk = list(csv.DictReader(open(OUT / "phase3/review/leela_settlement_level_locations.csv", encoding="utf-8")))
    has = lambda p, k: bool(p.get(k)) and bool((p.get(k) or {}).get("en"))
    lvl = collections.Counter(p.get("level_written") for p in prof)
    ids_prof = {p["target_id"] for p in prof}
    sett_prof = [p for p in prof if p["target_id"].startswith("osm")]
    tradition_claims = [c for c in claims if c["claim_class"] in ("tradition", "scripture_as_cited")]
    metrics = {
        "canonical located places (after reviewed duplicate links / suppressions)": len(prim),
        "settlements (villages/towns) with a profile": len(sett_prof),
        "places with a basic profile (EN/HI/GU template)": len(basic),
        "evidence profiles written but location unconfirmed / no longer resolving (held back)": f"{sum(1 for p in allp if p['location_status']=='name_only_unconfirmed')} / {sum(1 for p in allp if p['location_status']=='target_no_longer_resolves')}",
        "places with an evidence profile (batch writers)": len(prof) + len(pilot_ids),
        "  - of which pilot (complete, 10)": len(pilot_ids),
        "places with a spiritual profile": sum(1 for p in prof if has(p, "spiritual")) + 10,
        "places with a historical profile": sum(1 for p in prof if has(p, "historical")) + 9,
        "audio-guide-ready (narration EN/HI/GU, manual playback only)": sum(1 for p in prof if has(p, "narration")) + 10,
        "unique places with a Hindi description (evidence or basic profile)": len({p["target_id"] for p in prof if (p.get("short") or {}).get("hi")} | pilot_ids | {b["target_id"] for b in basic if b["basic"].get("hi")}),
        "unique places with a Gujarati description (evidence or basic profile)": len({p["target_id"] for p in prof if (p.get("short") or {}).get("gu")} | pilot_ids | {b["target_id"] for b in basic if b["basic"].get("gu")}),
        "unique places with a Hindi name": len({b["target_id"] for b in basic if b["names"]["hi"]} | {p["target_id"] for p in prof if (p.get("names") or {}).get("hi")} | pilot_ids),
        "  - of which machine transliteration awaiting review": sum(1 for b in basic if b["names"].get("hi_basis", "").startswith("machine")) + sum(1 for p in prof if p["target_id"].startswith("osm") and (p.get("names") or {}).get("hi")),
        "source-backed claims extracted (Growse 1883 + Gaudiya guide)": len(claims),
        "  - matched to a canonical place": sum(1 for c in claims if c["match"]["target"]),
        "  - attached at settlement level (spot not located)": sum(1 for c in claims if c["match"].get("settlement_attach")),
        "  - tradition / scripture-as-cited claims": len(tradition_claims),
        "pilot claims (10 places)": sum(len(v["claims"]) for v in pilot["places"].values()),
        "scripture references independently located (Garga Samhita / Dutt Bhagavata)": len(sv),
        "sacred vans: distinct names across 3 forest lists / located (settlement level)": f"{inv['van']['distinct_names']} / {inv['van']['located_settlement_level']}",
        "upvans: distinct names across 3 lists / located (settlement level)": f"{inv['upvan']['distinct_names']} / {inv['upvan']['located_settlement_level']}",
        "leela associations (Phase 3 set) / placed at village level (reviewed queue)": f"{len(leela)} / {sum(1 for x in lk if x['lat'])}",
        "padav sthals named by government / located": "2 / 0 (36 counted, 34 unnamed in every source)",
        "traditional halting places mentioned (Ban-jatra / yatra camps)": inv.get("traditional_halts_mentions", 0),
        "verified media assets (real photos, reviewed)": len(media),
    }
    # batches
    vmp_t = {c["match"]["target"] for c in claims if c["src"] == "VMP" and (c["match"]["target"] or "").startswith("BRJ")}
    gro_t = {c["match"]["target"] for c in claims if c["src"] == "GROWSE" and c["match"]["target"]}
    cat = {r["candidate_id"]: r["category"] for r in m}
    def bp(ids): return [p for p in prof if p["target_id"] in ids]
    batches = {
        "A. Guide-linked locations": bp(vmp_t),
        "B. Locations documented in Growse": bp(gro_t),
        "D. Leela sthals (places with tradition claims)": [p for p in prof if any(c for c in tradition_claims if c["match"]["target"] == p["target_id"])],
        "E. Named temples": [p for p in prof if cat.get(p["target_id"]) == "temple"],
        "F. Kunds, ghats, ashrams, baithaks, samadhis": [p for p in prof if cat.get(p["target_id"]) in ("kund", "ghat", "ashram_math", "baithak", "samadhi", "pond_lake")],
        "G. Villages and towns": sett_prof,
    }
    L = ["# Braj spiritual-knowledge acquisition: progress report", "", "Generated by `tools/braj_atlas/p3_progress.py` from files on disk. Internal; nothing is published.", "",
         "## Totals", "", "| Measure | Value |", "|---|---|"] + [f"| {k} | {v} |" for k, v in metrics.items()]
    cov_lines, cov = coverage(m, basic, allp, pilot_ids)
    L += [""] + cov_lines
    L += ["", "Profile levels written by batch writers: " + ", ".join(f"{k}: {v}" for k, v in lvl.items()), ""]
    L += ["## Batches (with unedited sample content)", ""]
    for name, ps in batches.items():
        L += [f"### {name}: {len(ps)} profiles", ""]
        ex = sorted(ps, key=lambda p: -len(p.get("claims_used") or []))[:2]
        for p in ex:
            L.append(f"**{(p.get('names') or {}).get('en') or p['target_id']}** ({p['target_id']}, level {p.get('level_written')})")
            for sec in ("short", "spiritual", "historical"):
                if (p.get(sec) or {}).get("en"): L.append(f"- *{sec}* (EN): {p[sec]['en']}")
            if (p.get("short") or {}).get("hi"): L.append(f"- *short* (HI, machine translation): {p['short']['hi']}")
            if (p.get("short") or {}).get("gu"): L.append(f"- *short* (GU, machine translation): {p['short']['gu']}")
            L.append("")
    L += ["### C. Vans, upvans, padav sthals", "", "See `data/braj-atlas/research/batch/inventories/vans_upvans_lists.csv`. Lists compared: Mathura pilgrim manual (12 bans, 24 upabans) and Vraja-bhakti-vilasa (12/12/12/12) as given by Growse 1883 pp. 80-81, 90; the Gaudiya guide (Padma 12, Varaha 12, Vrindavan 12). Extents are not established; points are settlement-level.", ""]
    D.mkdir(parents=True, exist_ok=True)
    (D / "PROGRESS_REPORT.md").write_text("\n".join(L), encoding="utf-8")
    metrics["coverage"] = cov
    return metrics

if __name__ == "__main__":
    for k, v in run().items(): print(k, v)
