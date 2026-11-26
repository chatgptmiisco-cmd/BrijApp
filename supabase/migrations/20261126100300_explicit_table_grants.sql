-- Phase 04 / migration 4: explicit, minimal table privileges.
-- Found by access_tests.sql: this project does not auto-grant new public tables to API roles, and
-- RLS only filters rows for roles that already hold the privilege. Grants are listed explicitly so
-- the schema does not depend on project-level default privileges. Policies still decide which ROWS.
-- audit_logs intentionally gets no grant: clients never touch it.

-- Public, published-only catalogue and flags (policies restrict rows).
grant select on public.cities, public.routes, public.route_versions, public.feature_flags
  to anon, authenticated;

-- Owner-scoped tables.
grant select on public.profiles to authenticated;                 -- update(display_name, locale, city_id) granted earlier
grant select on public.privacy_preferences to authenticated;
grant update (community_visibility) on public.privacy_preferences to authenticated;

grant select, insert on public.consent_events to authenticated;   -- append-only
grant select, insert, update on public.yatra_sessions to authenticated;
grant select, insert on public.yatra_segments to authenticated;
grant select, insert on public.yatra_points to authenticated;
grant select on public.sync_batches to authenticated;             -- written only by upload_yatra_batch
grant select, insert, update, delete on public.sankalp_definitions to authenticated;
grant select, insert on public.sankalp_events to authenticated;
