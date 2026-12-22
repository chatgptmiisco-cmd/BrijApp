"""Reviewed corrections to the INTERNAL dataset, applied as a reversible layer.

The master file (out/internal/braj_master_locations_internal.csv) is never edited. Every change is one row in
out/internal/corrections/changes.jsonl (id, date, type, targets, action, evidence, decided_by, revert). `apply()` returns the
corrected view used by the app export, and writes out/internal/braj_master_locations_corrected.csv. To revert a change, set its
"status" to "reverted" (the row stays in the log as history)."""
import csv, json
from .common import OUT

LOG = OUT / "internal/corrections/changes.jsonl"
REVIEW = OUT / "phase3/review"
DATE = "2026-12-10"
DECIDER = "AI evidence review (Claude), pending owner/human confirmation"

def rd(p): return list(csv.DictReader(open(p, encoding="utf-8-sig")))

def build_log():
    ch = []
    def add(t, targets, action, evidence, **kw):
        ch.append({"id": f"C{len(ch) + 1:04d}", "date": DATE, "type": t, "targets": targets, "action": action, "evidence": evidence,
                   "decided_by": DECIDER, "status": "applied", "revert": "set status to 'reverted'", **kw})
    for r in rd(REVIEW / "same_place_link_proposals.csv"):
        if r["decision"] == "same_place_link":
            add("same_place_link", [r["a"], r["b"]], "link as one canonical place; both source records kept", r["reviewer_note"], confidence=r["confidence"])
        elif r["decision"] == "reject_distinct":
            add("distinct_places", [r["a"], r["b"]], "do not link", r["reviewer_note"])
        else:
            add("unresolved", [r["a"], r["b"]], "no change; human decision needed", r["reviewer_note"], status="open")
    for r in rd(REVIEW / "leela_link_proposals.csv"):
        if r["decision"] == "accept":
            add("leela_link", r["accepted_candidate_ids"].split(";"), f"attach leela association '{r['place_name']}' ({r['association_kind']})", r["reviewer_note"],
                leela={"place_name": r["place_name"], "kind": r["association_kind"], "event": r["event_or_theme"], "evidence_class": r["evidence_class"], "source": r["source"]})
        elif r["decision"] == "reject":
            add("leela_link_rejected", [x for x in r["proposed_candidate_ids"].split(";")], f"do not attach '{r['place_name']}'", r["reviewer_note"])
        else:
            add("unresolved", r["proposed_candidate_ids"].split(";"), f"leela '{r['place_name']}': human decision needed", r["reviewer_note"], status="open")
    for ids, ev in ((["BRJ-00522", "BRJ-01855", "BRJ-01372", "BRJ-01858"], "pilot review: one Janmabhoomi complex; records 15-88 m apart (OSM, Wikidata x2, UPBTVP)"),
                    (["BRJ-00623", "BRJ-00102"], "pilot review: Shri Radha Rani / Ladli Ji temple, Barsana; 33 m"),
                    (["BRJ-00915", "BRJ-01627", "BRJ-01666"], "pilot review: Nidhivan grove; 51-173 m within the walled grove"),
                    (["BRJ-00239", "BRJ-01665"], "pilot review: Bhandirvat / Radha Krishna Vivah Sthali, Bhandirvan; 60 m")):
        add("same_place_link", ids, "link as one canonical place; source records kept", ev, confidence="high")
    add("suppress_coordinate", ["BRJ-01804"], "hide from map; keep record as documented-without-reliable-coordinates",
        "Wikidata Q28172432 'Rangeeli Mahal Barsana' is described as being in Barsana but its point (27.57247, 77.67249) is 15 m from Prem Mandir, Vrindavan (~37 km away); coordinate appears copied")
    add("suppress_coordinate", ["BRJ-01799"], "hide from map pending verification",
        "Wikidata Q16902821 Vrindavan Chandrodaya Mandir point (27.5725, 77.6725; 4 decimals) coincides within 15 m with Prem Mandir; precision too low and location unverified")
    add("unresolved", ["BRJ-01826", "BRJ-01790"], "no change; human decision needed", "Wikidata Q4500897 'Radha Ramana' point is 8 m from the Radha Vallabh temple (BRJ-01790, Q12449473) though Radha Raman (BRJ-00371) is a different Vrindavan temple: probable Wikidata coordinate defect; not merged, not suppressed until checked")
    add("same_place_link", ["BRJ-00582", "BRJ-00580"], "link ISKCON Vrindavan temple nodes as one canonical place; source records kept", "official site names the temple ISKCON Sri Sri Krishna Balaram Mandir; the two OSM nodes are 120 m apart and carry both names", confidence="medium")
    add("same_place_link", ["BRJ-01629", "BRJ-00346"], "link Russian-script OSM name 'Храм Банкебихари' to canonical Banke Bihari", "same temple: 24 m apart, name is a Russian transliteration of Banke Bihari", confidence="high")
    add("distinct_same_name", ["BRJ-01629", "BRJ-00501", "BRJ-00931"], "keep as different temples; show a 'not the Vrindavan temple' note on the two others",
        "BRJ-00501 is 47.6 km and BRJ-00931 23 km from the Vrindavan temple")
    add("relation_proximity_only", ["BRJ-00614", "BRJ-01527"], "Ter Kadamb (temple point) and Ter Kadam Kund are NEARBY (69 m); identity of the leela sthal point is not independently confirmed",
        "pilot previously listed the kund as 'same site'; corrected - proximity is not proof of identity")
    add("geo_entity_split", ["BRJ-01660", "osm_pbf:node/2275304393", "osm:govardhan_parikrama_route"], "Govardhan = three entities: sacred ridge (BRJ-01660, Wikidata hill point, 3-decimal precision), town (OSM place node 2275304393, 27.49735, 77.46119), parikrama route (OSM route geometry, out/osm_govardhan_parikrama_route.geojson); none may be used as 'arrived at the hill'",
        "pilot profile used the hill point only")
    add("audio_trigger_policy", ["*"], "automatic GPS-triggered narration DISABLED for all places; manual playback allowed", "trigger precision and behaviour not yet reviewed (owner instruction 2026-12-10)")
    LOG.parent.mkdir(parents=True, exist_ok=True)
    with open(LOG, "w", encoding="utf-8") as f:
        for c in ch: f.write(json.dumps(c, ensure_ascii=False) + "\n")
    return ch

def load_log():
    return [json.loads(l) for l in open(LOG, encoding="utf-8")] if LOG.exists() else []

def apply():
    """Return {candidate_id: overlay} for applied changes and write the corrected CSV."""
    ch = [c for c in load_log() if c["status"] == "applied"]
    m = rd(OUT / "internal/braj_master_locations_internal.csv")
    by = {r["candidate_id"]: r for r in m}
    # union-find over same_place_link
    parent = {i: i for i in by}
    def f(x):
        while parent[x] != x: parent[x] = parent[parent[x]]; x = parent[x]
        return x
    for c in ch:
        if c["type"] == "same_place_link":
            a, *rest = [t for t in c["targets"] if t in by]
            for b in rest: parent[f(b)] = f(a)
    groups = {}
    for i in by: groups.setdefault(f(i), []).append(i)
    pref = {"osm": 3, "wikidata": 2, "upbtvp_bdp": 1}
    def score(i):  # primary = most sources, then public tier first, then OSM
        r = by[i]; s = r["sources"].split("+")
        return (len(s), max(pref.get(x, 0) for x in s), -int(i[4:]))
    ov = {i: {} for i in by}
    for root, ids in groups.items():
        if len(ids) > 1:
            prim = max(ids, key=score)
            for i in ids:
                ov[i]["group"] = prim
                if i != prim: ov[i]["dup_of"] = prim
            ov[prim]["also_recorded_as"] = [i for i in ids if i != prim]
    for c in ch:
        t = c["type"]
        if t == "suppress_coordinate":
            for i in c["targets"]: ov[i]["suppress"] = c["evidence"]
        elif t == "distinct_same_name":
            main, *others = c["targets"]
            for o in others: ov[o]["note"] = f"Different temple from the Vrindavan {by[main]['name']} ({main})."
        elif t == "leela_link":
            for i in c["targets"]:
                if i in ov: ov[i].setdefault("leela", []).append({**c["leela"], "change": c["id"]})
        elif t == "relation_proximity_only":
            for i in c["targets"]: ov[i]["nearby_component"] = [x for x in c["targets"] if x != i] + ["proximity only, identity not confirmed"]
    out = []
    for r in m:
        o = ov[r["candidate_id"]]
        out.append({**r, "canonical_group": o.get("group", r["candidate_id"]), "dup_of": o.get("dup_of", ""),
                    "suppressed_coordinate": "yes" if o.get("suppress") else "", "correction_note": o.get("note", ""),
                    "reviewed_leela_links": len(o.get("leela", []))})
    with open(OUT / "internal/braj_master_locations_corrected.csv", "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=list(out[0].keys())); w.writeheader(); w.writerows(out)
    return ov

def run():
    ch = build_log(); ov = apply()
    import collections
    return {"changes": len(ch), "by_type": dict(collections.Counter(c["type"] for c in ch)),
            "groups_with_duplicates": sum(1 for v in ov.values() if v.get("also_recorded_as")),
            "records_marked_dup": sum(1 for v in ov.values() if v.get("dup_of")), "suppressed": sum(1 for v in ov.values() if v.get("suppress"))}

if __name__ == "__main__":
    print(run())
