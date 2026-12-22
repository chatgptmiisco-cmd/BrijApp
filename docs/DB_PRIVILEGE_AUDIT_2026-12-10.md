# Existing database privilege audit (read-only), 2026-12-10

Scope: production project `dptvnpbwbmyjwydqevyh`, read-only catalog queries only. Nothing was exploited and nothing was
changed. This is **separate from Mera Bhajan**; no remediation is applied or bundled with its migrations.

## Findings
1. **Over-broad default table privileges.** All 14 `public` tables grant `anon`, `authenticated` and `service_role`
   **TRUNCATE, REFERENCES, TRIGGER** (and MAINTAIN on PG17 per the default ACL `Dxtm`). Source: the default ACL for tables
   created by `postgres` in `public` (`anon=Dxtm/postgres`, `authenticated=Dxtm/postgres`, `service_role=Dxtm/postgres`). The
   earlier migration `20261126100300_explicit_table_grants` removed a/r/w/d but left these four.
2. **Intended data privileges are correct.** Effective SELECT/INSERT/UPDATE/DELETE for `anon`: SELECT only on public catalogue
   tables (`cities`, `routes`, `route_versions`, `feature_flags`); none on private tables. `authenticated`: owner-scoped
   read/insert/update on the user's tables (+ DELETE on `sankalp_definitions`). All 14 tables have RLS enabled.
3. **Default ACLs also grant EXECUTE on new functions to `anon`/`authenticated`/`service_role`** (`X`). Current functions are
   fine: trigger functions cannot be called directly; `has_consent` is intended; `upload_yatra_batch` is SECURITY DEFINER and
   executable by `authenticated` only (not anon); `handle_new_user` is not executable by API roles.
4. `storage` tables carry the standard Supabase grants (anon/authenticated DML), protected by RLS with no anon policy.

## Is it usable by an untrusted role?
- `anon`, `authenticated` and `service_role` are NOLOGIN. They are reachable only through PostgREST (role switch from
  `authenticator`). PostgREST has **no TRUNCATE endpoint**, no `pg_graphql`, `pg_net`, `pg_cron` or `http` extension is
  installed, and no exposed function runs dynamic SQL. So the privileges are **not usable through the Data API today**.
- They become usable only if an attacker gets arbitrary SQL execution as one of those roles (SQL injection in a future
  SECURITY INVOKER function, a mis-exposed function, or an admin/tooling path that runs as the role). Then TRUNCATE would wipe a
  table regardless of RLS, TRIGGER could attach a trigger to a table, REFERENCES could create a foreign key probing a table.
- Severity: **low today, high in depth** (a latent hazard, defence in depth). No evidence of misuse (read-only audit).

## Recommended remediation (NOT applied; needs separate approval)
```sql
begin;
revoke truncate, references, trigger, maintain on all tables in schema public from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke truncate, references, trigger, maintain on tables from anon, authenticated, service_role;
commit;
```
Optionally also stop new functions defaulting to API-role EXECUTE:
`alter default privileges for role postgres in schema public revoke execute on functions from anon, authenticated;` (every
future function then needs an explicit grant; the Mera Bhajan migrations already grant explicitly).

## Possible dependencies to check first
The app and Edge Functions use REST upserts/inserts and RPCs; none uses TRUNCATE, FKs created at runtime, or runtime triggers.
`supabase db reset`/local tooling runs as `postgres`, unaffected. Platform-created tables owned by `supabase_admin` have their own
default ACL (`arwdDxtm`) and are outside this change. Validate with the existing `supabase/tests/access_tests.sql` (rolled back)
before and after, in a rollback-only transaction first.
