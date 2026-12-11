"""Appends brand-new compositions found during collection (result files' `newComposition`) to catalogue.json, so that build_import.py inserts them.
Idempotent: skips ids already in the catalogue. Texts themselves are imported by build_content.py. Nothing is published."""
import json, glob, os
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
p = os.path.join(D, "catalogue.json"); c = json.load(open(p, encoding="utf-8")); have = {e["id"] for e in c["entries"]}; nxt = max(e.get("sortPriority") or 0 for e in c["entries"]) + 1; added = []
for f in sorted(glob.glob(os.path.join(D, "texts-batch", "result-r3-G[12].json"))):
    for it in json.load(open(f, encoding="utf-8")).get("items", []):
        n = it.get("newComposition")
        if not n or n["id"] in have: continue
        t = n["title"]
        c["entries"].append(dict(id=n["id"], title=dict(en=t.get("en"), hi=t.get("hi"), gu=t.get("gu"), hinglish=t.get("hinglish")), deity=n["deity"], category=n["category"], traditionalSource=n.get("traditionalSource") or it.get("traditionalSource"),
            sourceStatus="attributed" if n.get("author") else "to_verify", jaapSingleClipNeeded=False, occasion=[], text={}, translationReview={}, status="draft", audioStatus="none", audioVariants=[], sortPriority=nxt, productionTarget20=False))
        have.add(n["id"]); added.append(n["id"]); nxt += 1
json.dump(c, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1); print("added", added)
