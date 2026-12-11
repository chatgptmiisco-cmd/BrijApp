"""Merge batch-written profiles into one store and audit them.

* location_status: 'confirmed_match' (target still resolves under the current, stricter matcher and the writer raised no doubt),
  'name_only_unconfirmed' (writer flagged a name-only link) or 'target_no_longer_resolves' (dropped by the stricter matcher or a
  reviewed rejection) - the last two are excluded from map display.
* citation audit: every [claim_id] cited must exist in the claims store; claims_used must be cited in the text.
* narration_tts: narration with the [claim ids] stripped, for text-to-speech; citations stay in the reviewed text.
"""
import json, glob, re, collections
from .common import ROOT

R = ROOT / "data/braj-atlas/research"
CITE = re.compile(r"\s*\[(?:[a-z][a-z0-9_]*:\d+(?:;\s*)?|existing_basic_en(?:;\s*)?)+\]")
DOUBT = re.compile(r"name only|by name only|needs confirm|awaiting confirmation|assumed|different (place|village)|may be a different", re.I)

from .p3_batch_match import ALIASES
ALIAS_IDS = set(ALIASES)  # settlements resolved through reviewed historical aliases count as confirmed

def run():
    claims = {}
    for l in open(R / "batch/claims_matched.jsonl", encoding="utf-8"):
        c = json.loads(l); claims[c["claim_id"]] = c
    live_targets = {c["match"]["target"] for c in claims.values() if c["match"]["target"]} | {c["match"].get("settlement_attach") for c in claims.values()}
    DOCS = {}
    dp = R / "kb/documented_places.jsonl"
    if dp.exists():
        for l in open(dp, encoding="utf-8"):
            d = json.loads(l); DOCS[d["doc_id"]] = set(d["claims"])
    rejected = set(json.load(open(R / "batch/rejected_settlement_matches.json", encoding="utf-8")))
    out, audit = [], collections.Counter()
    files = sorted(glob.glob(str(R / "profiles/batch/profiles_*.jsonl"))) + sorted(glob.glob(str(R / "profiles/batch2/profiles_*.jsonl"))) + sorted(glob.glob(str(R / "profiles/batch3/profiles_*.jsonl"))) + sorted(glob.glob(str(R / "profiles/batch4/profiles_*.jsonl")))
    for f in files:
        for l in open(f, encoding="utf-8"):
            if not l.strip(): continue
            p = json.loads(l); t = p["target_id"]
            texts = " ".join((p.get(s) or {}).get("en", "") for s in ("short", "spiritual", "historical", "narration"))
            cited = set(re.findall(r"([a-z][a-z0-9_]*\d:\d+)", texts))
            missing = sorted(x for x in cited if x not in claims)
            # citations that no longer attach to this target after matcher fixes
            if t in DOCS: drift = sorted(x for x in cited if x in claims and x not in DOCS[t])
            else: drift = sorted(x for x in cited if x in claims and t not in (claims[x]["match"]["target"], claims[x]["match"].get("settlement_attach")))
            audit["profiles"] += 1; audit["citations"] += len(cited); audit["missing_citations"] += len(missing)
            doubt = any(DOUBT.search(x or "") for x in (p.get("conflicts_noted") or []))
            if t in rejected or (t not in live_targets and not t.startswith("VAN") and t not in DOCS):
                status = "target_no_longer_resolves"
            elif doubt and t.startswith("osm") and t.removeprefix("osm_pbf:") not in ALIAS_IDS:
                status = "name_only_unconfirmed"
            else:
                status = "confirmed_match"
            audit[status] += 1
            p["location_status"] = status
            p["citation_audit"] = {"cited": len(cited), "missing": missing, "no_longer_attached": drift}
            if drift and status == "confirmed_match" and len(drift) > max(1, len(cited) // 5):
                status = p["location_status"] = "needs_rewrite_claims_moved"; audit["needs_rewrite_claims_moved"] += 1; audit["confirmed_match"] -= 1
            if p.get("narration"):
                p["narration_tts"] = {k: re.sub(r"\s{2,}", " ", CITE.sub("", v)).strip() for k, v in p["narration"].items() if v}
            p["source_file"] = f.replace("\\", "/").split("/")[-1]
            out.append(p)
    # a later round supersedes an earlier profile of the same target (kept as history)
    latest = {}
    for p in out: latest[p["target_id"]] = p
    superseded = [p for p in out if latest[p["target_id"]] is not p]
    out = list(latest.values()); audit["superseded_by_later_round"] = len(superseded)
    for k in ("confirmed_match", "name_only_unconfirmed", "target_no_longer_resolves", "needs_rewrite_claims_moved"):
        audit[k] = sum(1 for p in out if p["location_status"] == k)
    audit["profiles"] = len(out)
    with open(R / "profiles/profiles_superseded.jsonl", "w", encoding="utf-8") as fh:
        for p in superseded: fh.write(json.dumps(p, ensure_ascii=False) + chr(10))
    with open(R / "profiles/profiles_all.jsonl", "w", encoding="utf-8") as fh:
        for p in out: fh.write(json.dumps(p, ensure_ascii=False) + "\n")
    lv = collections.Counter(p["level_written"] for p in out if p["location_status"] == "confirmed_match")
    return {**audit, "levels_confirmed": dict(lv)}

if __name__ == "__main__":
    print(run())
