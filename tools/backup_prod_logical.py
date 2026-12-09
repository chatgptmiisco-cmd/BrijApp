"""Read-only logical backup of the Supabase project (no Docker/pg_dump needed): catalog snapshot + data as JSON,
with SHA-256 manifest. Every query goes through `supabase db query --remote --read-only`, so it CANNOT change anything.
Output goes OUTSIDE the repository (default C:/Users/HP/mera-braj-backups/<UTC timestamp>/) and is ACL-restricted to the
current Windows user. Backup files contain private user data and must never be committed (see .gitignore).
Usage: python tools/backup_prod_logical.py [output_root]"""
import datetime, hashlib, json, os, pathlib, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT_ROOT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else r"C:/Users/HP/mera-braj-backups")
stamp = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%dT%H%M%SZ")
OUT = OUT_ROOT / stamp
OUT.mkdir(parents=True, exist_ok=True)


def q(sql: str):
    r = subprocess.run("npx supabase db query --remote --read-only " + json.dumps(sql), shell=True, cwd=ROOT, capture_output=True, text=True, encoding="utf-8")
    text = r.stdout
    start = text.index("{")
    obj = json.loads(text[start:text.rindex("}") + 1])
    if "rows" not in obj:
        raise RuntimeError(r.stdout[-500:] + r.stderr[-500:])
    return obj["rows"]


def jq(sql):  # one jsonb value
    return q(sql)[0]["j"]


catalog_queries = {
    "tables": "select jsonb_agg(x) j from (select n.nspname schema, c.relname name, c.relkind kind, c.relrowsecurity rls, c.relforcerowsecurity force_rls, pg_get_userbyid(c.relowner) owner, c.relacl::text acl from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','storage') and c.relkind in ('r','v','m','p','S') order by 1,2) x",
    "columns": "select jsonb_agg(x) j from (select table_schema, table_name, column_name, ordinal_position, data_type, udt_name, is_nullable, column_default, is_generated, generation_expression from information_schema.columns where table_schema in ('public') order by 1,2,4) x",
    "constraints": "select jsonb_agg(x) j from (select conrelid::regclass::text rel, conname, contype, pg_get_constraintdef(oid) def from pg_constraint where connamespace='public'::regnamespace order by 1,2) x",
    "indexes": "select jsonb_agg(x) j from (select schemaname, tablename, indexname, indexdef from pg_indexes where schemaname in ('public') order by 1,2,3) x",
    "triggers": "select jsonb_agg(x) j from (select tgrelid::regclass::text rel, tgname, pg_get_triggerdef(oid) def from pg_trigger where not tgisinternal and tgrelid in (select oid from pg_class where relnamespace in ('public'::regnamespace,'auth'::regnamespace,'storage'::regnamespace)) order by 1,2) x",
    "policies": "select jsonb_agg(x) j from (select schemaname, tablename, policyname, permissive, roles::text, cmd, qual, with_check from pg_policies order by 1,2,3) x",
    "functions": "select jsonb_agg(x) j from (select p.oid::regprocedure::text sig, p.prosecdef secdef, p.proconfig::text config, p.proacl::text acl, pg_get_functiondef(p.oid) def from pg_proc p where p.pronamespace='public'::regnamespace order by 1) x",
    "table_grants": "select jsonb_agg(x) j from (select table_schema, table_name, grantee, privilege_type, is_grantable from information_schema.role_table_grants where table_schema in ('public','storage') order by 1,2,3,4) x",
    "column_grants": "select jsonb_agg(x) j from (select table_schema, table_name, column_name, grantee, privilege_type from information_schema.column_privileges where table_schema='public' and grantee not in ('postgres','supabase_admin') order by 1,2,3,4,5) x",
    "routine_grants": "select jsonb_agg(x) j from (select routine_schema, routine_name, grantee, privilege_type from information_schema.routine_privileges where routine_schema='public' order by 1,2,3,4) x",
    "default_acl": "select jsonb_agg(x) j from (select defaclrole::regrole::text role, defaclnamespace::regnamespace::text schema, defaclobjtype::text objtype, defaclacl::text acl from pg_default_acl order by 1,2,3) x",
    "roles": "select jsonb_agg(x) j from (select rolname, rolsuper, rolcreatedb, rolcreaterole, rolcanlogin, rolbypassrls from pg_roles where rolname !~ '^pg_' order by 1) x",
    "memberships": "select jsonb_agg(x) j from (select r.rolname role, m.rolname member from pg_auth_members a join pg_roles r on r.oid=a.roleid join pg_roles m on m.oid=a.member where r.rolname !~ '^pg_' order by 1,2) x",
    "extensions": "select jsonb_agg(x) j from (select extname, extversion from pg_extension order by 1) x",
    "publications": "select jsonb_agg(x) j from (select pubname, schemaname, tablename from pg_publication_tables order by 1,2,3) x",
    "migrations": "select jsonb_agg(x) j from (select version, name from supabase_migrations.schema_migrations order by 1) x",
    "buckets": "select jsonb_agg(x) j from (select id, name, public, file_size_limit, allowed_mime_types from storage.buckets order by 1) x",
    "storage_objects_meta": "select jsonb_agg(x) j from (select bucket_id, name, owner, created_at, metadata from storage.objects order by 1,2) x",
}
manifest = {"created_utc": stamp, "project": "dptvnpbwbmyjwydqevyh", "read_only": True, "files": {}, "row_counts": {}, "row_hashes": {}}


def save(name, obj):
    p = OUT / f"{name}.json"
    data = json.dumps(obj if obj is not None else [], ensure_ascii=False, indent=1, sort_keys=True, default=str).encode("utf-8")
    p.write_bytes(data)
    manifest["files"][p.name] = hashlib.sha256(data).hexdigest()


for name, sql in catalog_queries.items():
    save("catalog_" + name, jq(sql))
    print("catalog", name)

tables = [r["name"] for r in q("select c.relname name from pg_class c where c.relnamespace='public'::regnamespace and c.relkind in ('r','p') order by 1")]
data_sources = [("public", t) for t in tables] + [("auth", "users"), ("auth", "identities")]
for schema, t in data_sources:
    rows = jq(f"select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]'::jsonb) j from {schema}.\"{t}\" t")
    h = jq(f"select md5(coalesce(string_agg(to_jsonb(t)::text, '|' order by to_jsonb(t)::text),'')) j from {schema}.\"{t}\" t")
    save(f"data_{schema}.{t}", rows)
    manifest["row_counts"][f"{schema}.{t}"] = len(rows)
    manifest["row_hashes"][f"{schema}.{t}"] = h
    print("data", schema, t, len(rows))

(OUT / "MANIFEST.json").write_text(json.dumps(manifest, indent=1, sort_keys=True), encoding="utf-8")
(OUT / "README.txt").write_text(
    "Logical backup of Supabase project dptvnpbwbmyjwydqevyh (read-only export). PRIVATE USER DATA: keep out of Git.\n"
    "Contents: catalog_*.json (schema, policies, functions, grants, roles), data_*.json (rows incl. auth.users/identities),\n"
    "MANIFEST.json (SHA-256 of every file, row counts, per-table md5). Not included: Storage file bytes (none existed when\n"
    "taken: storage.objects was empty), refresh tokens/sessions, JWT secret, API keys, platform-managed schemas.\n"
    "Restore: tools/restore_check_local.py rebuilds it in an isolated local PostgreSQL and verifies counts and hashes.\n", encoding="utf-8")
user = os.environ.get("USERNAME", "")
if user:  # restrict to the current user only
    subprocess.run(["icacls", str(OUT), "/inheritance:r", "/grant:r", f"{user}:(OI)(CI)F"], capture_output=True)
print("DONE", OUT)
