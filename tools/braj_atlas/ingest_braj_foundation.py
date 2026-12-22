"""Braj Foundation public 'Completed Projects' page -> staging (names + stated locality only; NO coordinates are published).
These records are leads for the formal data request, not located places."""
import json, re
from bs4 import BeautifulSoup
from .common import ROOT, load_text, log, MANIFEST
from .schema import record, write_staging

def run():
    m = [json.loads(l) for l in open(MANIFEST, encoding="utf-8")]
    m = [r for r in m if r["path"].endswith("bf_completed.html")][-1]
    b = BeautifulSoup(load_text(m), "lxml")
    for t in b(["script", "style", "nav", "header", "footer"]): t.decompose()
    skip = {"Completed Projects", "Quick Links", "Projects", "Contact us"}
    out = []
    for h in b.find_all(["h2", "h3", "h4", "h5"]):
        t = re.sub(r"\s+", " ", h.get_text(" ", strip=True)).strip()
        if not t or t in skip: continue
        loc = re.search(r"\(([^)]+)\)", t)
        name = re.sub(r"\s*\([^)]*\)", "", t).replace("…", "").strip(" ,")
        out.append(record("braj_foundation_public", re.sub(r"[^a-z0-9]+", "-", t.lower()).strip("-"), name_raw=name, name_en=name,
            category_raw="restoration project (public listing)", settlement=loc[1] if loc else None, state="Uttar Pradesh",
            source_url="https://brajfoundation.org/completed-projects/", retrieved_at=m["retrieved_at"], sha256=m["sha256"],
            license="copyright-reserved-website", evidence={"heading_text": t, "note": "no coordinates published by source"}))
    write_staging("braj_foundation_public", out); log("bf_staged", records=len(out)); return out

if __name__ == "__main__":
    run()
