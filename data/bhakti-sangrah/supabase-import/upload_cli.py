"""Uploads files from an upload plan JSON via the Supabase CLI (uses the developer's own `supabase login`; no key in files). Usage: python upload_cli.py <plan.json> <bucket>
Skips nothing silently: prints failures. Re-uploading identical content to the same content-hashed path is a no-op overwrite."""
import json, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
D = "data/bhakti-sangrah"
plan = [f for f in json.load(open(sys.argv[1], encoding="utf-8"))["files"] if f["bucket"] == sys.argv[2]]
def up(f):
    r = subprocess.run(["npx", "supabase", "storage", "cp", "--experimental", "--remote", "--yes", "--content-type", f["mime"], D + "/" + f["file"], "ss:///" + f["bucket"] + "/" + f["path"]], capture_output=True, text=True, shell=True)
    return f["path"], r.returncode, (r.stdout + r.stderr)[-200:]
with ThreadPoolExecutor(4) as ex: res = list(ex.map(up, plan))
print("ok", sum(1 for x in res if x[1] == 0), "of", len(res))
for x in res:
    if x[1]: print(x)
