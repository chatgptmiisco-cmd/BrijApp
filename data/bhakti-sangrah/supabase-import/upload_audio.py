"""Uploads the audio listed in upload-plan.json to the PRIVATE bucket 'bhakti-audio-drafts' (never the public bucket). Skips files already present (no duplicate uploads).
Needs the project's service-role key in the environment for this process only: SUPABASE_SERVICE_ROLE_KEY (never put it in the app or a file). SUPABASE_URL defaults to the public URL in apps/mobile/.env.
Dry run by default:   python upload_audio.py            Real upload:   python upload_audio.py --go"""
import json, os, sys, urllib.request, urllib.error, urllib.parse, re
H = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(H, "..")
plan = json.load(open(os.path.join(H, "upload-plan.json"), encoding="utf-8"))["files"]
url = os.environ.get("SUPABASE_URL") or re.search(r"^EXPO_PUBLIC_SUPABASE_URL=(\S+)", open(os.path.join(D, "..", "..", "apps", "mobile", ".env"), encoding="utf-8").read(), re.M)[1]
key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", ""); go = "--go" in sys.argv
print(f"{len(plan)} files, {sum(f['bytes'] for f in plan) / 1e6:.1f} MB -> {url}  ({'UPLOAD' if go else 'dry run'})")
if go and not key: sys.exit("set SUPABASE_SERVICE_ROLE_KEY in this shell first")
done = skipped = 0
for f in plan:
    assert f["bucket"] == "bhakti-audio-drafts"
    if not go: continue
    req = urllib.request.Request(f"{url}/storage/v1/object/{f['bucket']}/{urllib.parse.quote(f['path'])}", data=open(os.path.join(D, f["file"]), "rb").read(), method="POST",
        headers={"Authorization": "Bearer " + key, "apikey": key, "Content-Type": f["mime"], "x-upsert": "false", "User-Agent": "bhakti-import/1.0"})
    try: urllib.request.urlopen(req, timeout=120); done += 1
    except urllib.error.HTTPError as e:
        body = e.read().decode()[:200]
        if e.code in (400, 409) and "exists" in body.lower() or "Duplicate" in body: skipped += 1
        else: sys.exit(f"HTTP {e.code} for {f['path']}: {body}")
print("uploaded", done, "already present", skipped)
