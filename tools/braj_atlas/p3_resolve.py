"""Phase 3: apply two narrow, documented rules to the 166 needs_human duplicate pairs. Nothing is merged in the data; each decision is a
PROPOSAL with its rule and evidence so a reviewer can accept it in bulk. Pairs not covered by a rule stay in the queue."""
import csv, re, collections
from .common import OUT
from .p3_build import W
DESCR = {"catholic", "ancient", "old", "new", "shri", "sri", "ji", "ka", "ki", "temple", "mandir", "church", "prachin", "the"}

def run():
    q = list(csv.DictReader(open(OUT / "internal/duplicate_review_queue.csv", encoding="utf-8-sig")))
    out = []
    # an unnamed feature must be the ONLY unnamed feature near that named record, otherwise it is ambiguous
    near_unnamed = collections.Counter(); 
    for x in q:
        if not x["a_name"]: near_unnamed[x["b"]] += 1
        if not x["b_name"]: near_unnamed[x["a"]] += 1
    for x in q:
        d = float(x["distance_m"]); basis = x["basis"]; dec, rule, why = "still_needs_human", "", ""
        unnamed_a, unnamed_b = not x["a_name"], not x["b_name"]
        if (unnamed_a ^ unnamed_b) and basis.startswith("unnamed feature next to named record"):
            named = x["b"] if unnamed_a else x["a"]
            if d <= 15 and near_unnamed[named] == 1 and x["a_cat"] == x["b_cat"]:
                dec, rule, why = "propose_link", "R1 unnamed-near-named", f"unnamed {x['a_cat']} feature {d:.1f} m from the named one, same category, only unnamed feature within the review radius"
        m = re.match(r"one name has extra token\(s\) \[(.*)\]", basis)
        if m and dec == "still_needs_human":
            toks = {t.strip(" '") for t in m.group(1).split(",")}
            if toks and toks <= DESCR and d <= 30:
                dec, rule, why = "propose_link", "R2 descriptor-only difference", f"names differ only by descriptive word(s) {sorted(toks)}; {d:.1f} m apart"
        out.append({**x, "phase3_decision": dec, "phase3_rule": rule, "phase3_evidence": why})
    W("duplicate_review_phase3.csv", out)
    return out

if __name__ == "__main__":
    o = run(); print(collections.Counter(x["phase3_decision"] for x in o), collections.Counter(x["phase3_rule"] for x in o))
    for x in o:
        if x["phase3_decision"] == "propose_link": print(x["a_name"] or "(unnamed)", "|", x["b_name"] or "(unnamed)", x["distance_m"], x["phase3_rule"])
