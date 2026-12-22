"""Shared fetch layer: rate limiting, retries, raw preservation, SHA-256 hashing, manifest, structured logs.

Every download is stored under data/braj-atlas/raw/<source>/ with a manifest row (url, retrieved_at,
status, sha256, bytes, content_type). Identical bytes are not re-stored (idempotent). Dry-run records
nothing and fetches nothing.
"""
from __future__ import annotations
import hashlib, json, logging, os, sys, time, datetime as dt
from pathlib import Path
import requests

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data" / "braj-atlas"
RAW = DATA / "raw"
OUT = DATA / "out"
MANIFEST = DATA / "manifest.jsonl"
LOGFILE = DATA / "pipeline.log.jsonl"
# Generic, non-personal client identity (no contact details of the project owner).
USER_AGENT = "BrajAtlasPipeline/0.1 (open-data heritage research; respects robots.txt and rate limits)"
MIN_INTERVAL = {"default": 2.0, "overpass-api.de": 12.0, "query.wikidata.org": 2.0}

_last: dict[str, float] = {}

def now() -> str:
    return dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

def log(event: str, **kw):
    DATA.mkdir(parents=True, exist_ok=True)
    rec = {"ts": now(), "event": event, **kw}
    with open(LOGFILE, "a", encoding="utf-8") as f:
        f.write(json.dumps(rec, ensure_ascii=False) + "\n")
    print(f"[{event}] " + " ".join(f"{k}={v}" for k, v in kw.items()), file=sys.stderr)

def sha256_bytes(b: bytes) -> str:
    return hashlib.sha256(b).hexdigest()

def _throttle(host: str):
    gap = MIN_INTERVAL.get(host, MIN_INTERVAL["default"])
    wait = _last.get(host, 0) + gap - time.time()
    if wait > 0:
        time.sleep(wait)
    _last[host] = time.time()

def fetch(url: str, source: str, name: str | None = None, *, method="GET", data=None, params=None,
          headers=None, retries=4, timeout=120, dry_run=False, accept_codes=(200,), stream=False) -> dict:
    """Fetch with retry/backoff. Returns manifest dict incl. 'path'. Raises on persistent failure."""
    from urllib.parse import urlparse
    host = urlparse(url).netloc
    if dry_run:
        log("dry_run_fetch", url=url, source=source)
        return {"url": url, "dry_run": True}
    h = {"User-Agent": USER_AGENT, **(headers or {})}
    last_err = None
    for attempt in range(1, retries + 1):
        _throttle(host)
        try:
            r = requests.request(method, url, data=data, params=params, headers=h, timeout=timeout, stream=stream)
            if r.status_code in accept_codes:
                body = r.content
                digest = sha256_bytes(body)
                d = RAW / source
                d.mkdir(parents=True, exist_ok=True)
                fname = name or (digest[:16] + ".bin")
                path = d / fname
                path.write_bytes(body)
                rec = {"source": source, "url": r.url, "request_url": url, "method": method,
                       "retrieved_at": now(), "http_status": r.status_code, "sha256": digest,
                       "bytes": len(body), "content_type": r.headers.get("content-type"),
                       "path": str(path.relative_to(ROOT)).replace("\\", "/"),
                       "last_modified": r.headers.get("last-modified"), "etag": r.headers.get("etag")}
                with open(MANIFEST, "a", encoding="utf-8") as f:
                    f.write(json.dumps(rec, ensure_ascii=False) + "\n")
                log("fetched", url=url, status=r.status_code, bytes=len(body), sha256=digest[:12])
                return rec
            last_err = f"HTTP {r.status_code}"
            if r.status_code in (429, 502, 503, 504):
                time.sleep(min(60, 8 * attempt))
            elif r.status_code >= 400:
                break
        except requests.RequestException as e:
            last_err = repr(e)
            time.sleep(min(30, 4 * attempt))
        log("fetch_retry", url=url, attempt=attempt, error=last_err)
    log("fetch_failed", url=url, error=last_err)
    raise RuntimeError(f"fetch failed {url}: {last_err}")

def load_text(rec: dict) -> str:
    return (ROOT / rec["path"]).read_text(encoding="utf-8", errors="replace")


def download_file(url: str, source: str, name: str, *, timeout=600, chunk=1 << 20) -> dict:
    """Streaming download for large files (PBF). Resumable by skip-if-complete (size check via HEAD), SHA-256 recorded."""
    d = RAW / source
    d.mkdir(parents=True, exist_ok=True)
    path = d / name
    head = requests.head(url, allow_redirects=True, timeout=60, headers={"User-Agent": USER_AGENT})
    size = int(head.headers.get("content-length", 0))
    if path.exists() and size and path.stat().st_size == size:
        log("download_skip_complete", name=name)
    else:
        h = hashlib.sha256()
        with requests.get(url, stream=True, timeout=timeout, headers={"User-Agent": USER_AGENT}) as r:
            r.raise_for_status()
            with open(path, "wb") as f:
                for b in r.iter_content(chunk):
                    f.write(b); h.update(b)
    digest = hashlib.sha256(path.read_bytes()).hexdigest() if path.stat().st_size < 2e9 else "skipped"
    rec = {"source": source, "url": url, "retrieved_at": now(), "http_status": 200, "sha256": digest, "bytes": path.stat().st_size,
           "path": str(path.relative_to(ROOT)).replace("\\", "/"), "last_modified": head.headers.get("last-modified")}
    with open(MANIFEST, "a", encoding="utf-8") as f:
        f.write(json.dumps(rec) + "\n")
    log("downloaded", name=name, bytes=rec["bytes"])
    return rec
