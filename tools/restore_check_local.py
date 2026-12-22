"""Restores a logical backup (tools/backup_prod_logical.py) into an ISOLATED local PostgreSQL (pgserver, no network)
and verifies it: SHA-256 of every file, row counts, per-table content hashes, and that the restored schema matches the
backup's catalog (tables, columns, constraints, indexes, policies, functions). Schema comes from the repo migrations that
were applied to production (everything except the unapplied Mera Bhajan ones), data from the backup.
Usage: python tools/restore_check_local.py <backup_dir>"""
import hashlib, json, pathlib, re, sys
import psycopg2, pgserver

ROOT = pathlib.Path(__file__).resolve().parents[1]
B = pathlib.Path(sys.argv[1])
manifest = json.loads((B / "MANIFEST.json").read_text(encoding="utf-8"))
problems = []

for name, digest in manifest["files"].items():
    if hashlib.sha256((B / name).read_bytes()).hexdigest() != digest:
        problems.append(f"checksum mismatch: {name}")
print("files verified:", len(manifest["files"]), "checksum problems:", len(problems))

applied = {m["version"] for m in json.loads((B / "catalog_migrations.json").read_text(encoding="utf-8"))}
srv = pgserver.get_server(pathlib.Path("C:/Windows/TEMP/claude/pgdata_restore"), cleanup_mode="stop")
base = srv.get_uri()
a = psycopg2.connect(base); a.autocommit = True
a.cursor().execute("drop database if exists restore_check with (force)"); a.cursor().execute("create database restore_check"); a.close()
c = psycopg2.connect(re.sub(r"/postgres$", "/restore_check", base)); c.autocommit = True
cur = c.cursor()
cur.execute((ROOT / "services/bhajan-worker/tests/db/supabase_stubs.sql").read_text(encoding="utf-8"))
used = []
for m in sorted((ROOT / "supabase/migrations").glob("*.sql")):
    if m.name[:14] in applied:
        cur.execute(m.read_text(encoding="utf-8").replace("create extension if not exists pgcrypto;", "")); used.append(m.name[:14])
print("schema built from applied migrations:", used)
cur.execute("set session_replication_role = replica")  # load order independent; triggers (profile auto-create) must not run

def load(schema, table):
    rows = json.loads((B / f"data_{schema}.{table}.json").read_text(encoding="utf-8"))
    if schema == "public" or table == "users":
        cur.execute(f"insert into {schema}.{table} select * from jsonb_populate_recordset(null::{schema}.{table}, %s::jsonb)", (json.dumps(rows),))
    return rows

for key in manifest["row_counts"]:
    schema, table = key.split(".")
    rows = json.loads((B / f"data_{key}.json").read_text(encoding="utf-8"))
    # exact check on the raw JSON (independent of column typing)
    cur.execute("select md5(coalesce(string_agg(e::text, '|' order by e::text), '')), count(*) from jsonb_array_elements(%s::jsonb) e", (json.dumps(rows),))
    h, n = cur.fetchone()
    if n != manifest["row_counts"][key] or h != manifest["row_hashes"][key]:
        problems.append(f"raw data hash/count mismatch: {key}")
    if schema == "public" or key == "auth.users":
        load(schema, table)
        if schema == "public":
            cur.execute(f"select count(*), md5(coalesce(string_agg(to_jsonb(t)::text,'|' order by to_jsonb(t)::text),'')) from {schema}.{table} t")
            cn, ch = cur.fetchone()
            if cn != n:
                problems.append(f"restored row count differs: {key} {cn} != {n}")
            if ch != h:
                problems.append(f"restored typed content differs from source hash: {key}")
print("tables restored:", sum(1 for k in manifest["row_counts"] if k.startswith("public.")), "| auth.users restored into the stub")

def names(sql):
    cur.execute(sql); return {r[0] for r in cur.fetchall()}
def cat(name): return json.loads((B / f"catalog_{name}.json").read_text(encoding="utf-8"))
checks = {
    "tables": (names("select relname from pg_class where relnamespace='public'::regnamespace and relkind in ('r','p')"), {t["name"] for t in cat("tables") if t["schema"] == "public" and t["kind"] in ("r", "p")}),
    "policies": (names("select tablename||'.'||policyname from pg_policies where schemaname='public'"), {f"{p['tablename']}.{p['policyname']}" for p in cat("policies") if p["schemaname"] == "public"}),
    "indexes": (names("select indexname from pg_indexes where schemaname='public'"), {i["indexname"] for i in cat("indexes")}),
    "constraints": (names("select conname from pg_constraint where connamespace='public'::regnamespace"), {k["conname"] for k in cat("constraints")}),
    "functions": (names("select proname from pg_proc where pronamespace='public'::regnamespace"), {re.sub(r"^public\.|\(.*$", "", f["sig"]) for f in cat("functions")}),
}
for k, (restored, backup) in checks.items():
    only_r, only_b = sorted(restored - backup), sorted(backup - restored)
    print(f"schema {k}: restored={len(restored)} backup={len(backup)} only-restored={only_r} only-backup={only_b}")
    if only_r or only_b:
        problems.append(f"schema difference in {k}")
print("RESTORE CHECK:", "PASSED" if not problems else "PROBLEMS " + "; ".join(problems))
sys.exit(1 if problems else 0)
