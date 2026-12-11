"""UPBTVP Braj Development Plan (Vol. IV) heritage inventory -> staging.

Source: https://www.upbtvp.in/pdf/Braj_Development_plan.pdf (Design Associates Inc. for UPBTVP).
Extracts the 'Listing no / Name of site / Latitude / Longitude / Typology' tables. Coordinates are
the plan's own DMS values converted to decimal degrees; nothing is inferred. The plan is a government
document: reuse terms are not stated, so records are flagged license='unspecified-government-publication'
and must not be republished until permission is confirmed (see docs/braj-atlas/DATA_REQUESTS.md).
"""
from __future__ import annotations
import re, sys
import pdfplumber
from .common import RAW, MANIFEST, ROOT, log
from .schema import record, write_staging
import json

PDF = RAW / "upbtvp" / "pdf" / "Braj_Development_plan.pdf"
DMS = re.compile(r"""(\d+)\D+(\d+)\D+([\d.]+)\D*([NSEW])""")

def dms(s: str):
    m = DMS.search(s or "")
    if not m:
        return None
    d, mi, se, h = int(m[1]), int(m[2]), float(m[3]), m[4]
    if mi >= 60 or se >= 60:   # source typo (e.g. 58'65"): do not 'fix' by guessing
        return None
    v = d + mi / 60 + se / 3600
    return round(-v if h in "SW" else v, 7)

def manifest_row():
    rows = [json.loads(l) for l in open(MANIFEST, encoding="utf-8")]
    return [r for r in rows if r["path"].endswith("Braj_Development_plan.pdf")][-1]

def run(dry_run=False):
    m = manifest_row()
    out, bad, seen = [], [], set()
    with pdfplumber.open(PDF) as pdf:
        for i, pg in enumerate(pdf.pages):
            t = pg.extract_text() or ""
            if "BDP_" not in t:
                continue
            for tb in pg.extract_tables():
                for row in tb:
                    if len(row) < 8 or not row[3] or not row[3].startswith("BDP_"):
                        continue
                    lid = row[3].strip()
                    name = re.sub(r"\s+", " ", (row[4] or "").replace("\n", " ")).strip()
                    lat, lon = dms(row[5]), dms(row[6])
                    ok = lat is not None and lon is not None and 26.0 < lat < 28.5 and 76.5 < lon < 79.0
                    if not ok:
                        bad.append({"id": lid, "page": i + 1, "lat_raw": row[5], "lon_raw": row[6]})
                    if lid in seen:
                        bad.append({"id": lid, "page": i + 1, "issue": "duplicate listing id in source"})
                        continue
                    seen.add(lid)
                    out.append(record(
                        "upbtvp_bdp", lid, name_raw=name, name_en=name, category_raw=(row[7] or "").strip(),
                        lat=lat if ok else None, lon=lon if ok else None, state="Uttar Pradesh",
                        district=(row[1] or "").strip() or None, tehsil=(row[1] or "").strip() or None,
                        settlement=(row[2] or "").strip() or None, coord_source="UPBTVP Braj Development Plan Vol. IV table (DMS, as published)",
                        coord_precision_m=3, source_url="https://www.upbtvp.in/pdf/Braj_Development_plan.pdf",
                        retrieved_at=m["retrieved_at"], sha256=m["sha256"], license="unspecified-government-publication",
                        evidence={"pdf_page": i + 1, "serial_no": (row[0] or "").strip(), "lat_raw": row[5], "lon_raw": row[6]}))
    p = write_staging("upbtvp_bdp", out, dry_run)
    log("upbtvp_bdp_done", records=len(out), invalid_coords=len(bad), file=str(p))
    if bad:
        (ROOT / "data/braj-atlas/out").mkdir(parents=True, exist_ok=True)
        (ROOT / "data/braj-atlas/out/upbtvp_bdp_issues.json").write_text(json.dumps(bad, indent=1), encoding="utf-8")
    return out

if __name__ == "__main__":
    run("--dry-run" in sys.argv)
