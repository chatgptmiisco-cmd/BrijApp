# Brij Command Centre (admin)

`apps/admin`: React 19 + TypeScript + Vite 8 + Tailwind 4, motion, Recharts, TanStack Query, React Router, Supabase JS. Light and dark themes, reduced-motion aware, keyboard command palette (Ctrl/Cmd+K).

## Pages
Command Centre · Users & Community · Feedback & Moderation · Analytics (Engagement, Retention, Funnels, Tracking coverage) · Yatra & Places · Brij Shravan · Bhakti Sangrah · Naam Jaap · Mera Bhajan · My Seva · Mera Braj Parivar · Yatra Passport · Mera Sankalp · Content Operations · Notifications · System Health · Team & Roles · Feature flags · Audit trail · Settings.

## Visual identity
Four themes, chosen in Settings (live previews) or the palette button in the top bar, remembered per browser: Vrindavan Heritage, Braj Sandhya, Shyam (dark), Kunj. All colours are tokens in `src/styles.css` (`[data-theme=...]`), including chart colours, so a theme changes everything at once. Pictures are local WebP files in `apps/admin/public/art` (14 pictures from the supplied pack, 1600 px and 640 px versions, about 3 MB in all; originals were 2-3 MB PNGs and stay outside the repo). Module-to-picture mapping: `src/lib/themes.ts`. Parallax and reveal animations are off under reduced motion. `?theme=<id>` selects a theme for a session link.

## Roles (enforced by the database, not by the screen)
| Role | Can |
| --- | --- |
| Super Admin (`owner`) | everything, incl. user export, team, retention purge, slow-query view |
| Content Manager | content status changes, notifications, flags, read dashboards |
| Support | users (full details) incl. suspend/reactivate, moderation, read dashboards |
| Analyst | analytics and module dashboards, no personal detail |
| Read-only (`viewer`) | dashboards only |

Every screen reads through `security definer` functions (`set search_path = ''`) that call `admin_role()` / `_ag(roles)`. Writes call `_audit(...)`. The browser has only the publishable key; there is no service-role key in `apps/admin`. Users & Community shows full names, emails and phone numbers (`20261222000000_admin_users_full_details.sql`, owner decision) to Super Admin and Support; the export is Super Admin only. Sankalp titles, exact yatra points, push tokens and recordings are never returned. Listing, opening and exporting people are audited.

## Tracking (new)
`supabase/proposed/20261221000000_admin_command_centre.sql` adds `app_event_catalog` (21 events), `app_events`, `track_events(...)` (validated, batched, deduplicated by client event id, no PII, 7-day backdating limit), `forget_app_events`, retention purge (>= 30 days), funnels and all reporting functions. The mobile app sends events only when **Anonymous usage statistics** is on (`apps/mobile/src/core/analytics`); the device heartbeat stays separate.

**History is not back-filled.** Every analytics page shows “Tracked since <date>” and says “not measurable yet” instead of drawing zero.

### Coverage matrix
| Area | Source | Measurable | Notes |
| --- | --- | --- | --- |
| Accounts, locales, consent | `profiles`, `consent_events` | yes, with history | |
| Installs, platform, version | `app_installs` (heartbeat) | yes, from first heartbeat | |
| Yatras | `yatra_sessions` | yes, with history | exact points never shown |
| Sankalp, Naam Jaap totals | `sankalp_*` | yes, with history | titles never shown |
| Mera Bhajan | `bhajan_jobs`, `bhajans` | yes, with history | monitoring only |
| Stories, Bhakti, Places, Seva | content tables | yes (state), plays via events | |
| Push | `push_tokens`, `admin_notifications` | tokens yes; opens via `notification_open` (not yet instrumented) | |
| DAU/WAU/MAU, sessions, screens, journeys, retention, funnels | `app_events` | from first event | needs a new app build |
| Yatra Passport, Parivar, Naam Jaap listening | on phones only | events only (`passport_stamp`, `parivar_view`, `jaap_session`) | not uploaded by design |
| Feedback/support, crashes | none | **no** | the app collects neither |

Instrumented in the app so far: app_open, screen_view, signup, yatra_start, yatra_complete, place_view, story_play, story_complete, sankalp_create, seva_org_view, seva_contact. In the catalog but not yet sent: onboarding_step, bhakti_play/complete, jaap_session, bhajan_create, sankalp_complete, seva_report, passport_stamp, parivar_view, notification_open.

## Set-up
1. (Done earlier) `20261220000000_admin_console.sql`. 2. Apply `20261221000000_admin_command_centre.sql` (dry-run in a rolled-back transaction: role refusals, ingestion accept/reject/duplicate, funnels, retention, users, content, health, last-owner protection all passed). Additive; one check constraint on `admin_users.role` is widened.
3. Add more admins from Team & Roles (the person needs a Supabase account first).
4. My Seva review buttons call existing `seva_admin_*` functions, which check `seva_admins`: `insert into public.seva_admins (user_id) values ('<your user id>');` (check the column name in your schema).
5. Sending push: deploy `supabase/functions/admin-send-push` (JWT verification on). It needs service-role insert on `audit_logs` and update on `app_installs`; if a grant is missing the send still completes and the audit insert is skipped. Until deployed, Notifications can draft but not send.
6. `apps/admin/.env.local`: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`.

## Served under the website at /admin
`apps/portfolio` builds the admin into `public/admin` (`scripts/sync-admin.mjs`, base `/admin/`, hash-style routes such as `/admin/#/users`, so no server rewrite is needed). `npm run dev` in `apps/portfolio` builds it once if missing, then `http://localhost:3000/admin` opens it; `npm run admin` rebuilds it after admin code changes. `npm run build` rebuilds it and ships it as `out/admin`, which `deploy.ps1` uploads with the site. `public/admin` is generated and git-ignored. The standalone dev server below still works for day-to-day admin work and has live reload.

## Run
```
npm run dev:admin        # http://127.0.0.1:5174   (add ?fixtures=1 for built-in TEST data, dev server only)
npm run build:admin
npm test --workspace @mera-braj/admin
```
`?fixtures=1` only works under `vite dev` and shows a “Test fixtures, not real data” banner; production builds do not contain the fixtures.

## Verification status
tsc clean; screenshots of all four themes, tablet and phone widths are in `C:\Users\HP\Downloads\BrijApp\admin-screenshots` (taken against test fixtures); 8 admin tests and 8 mobile analytics tests pass; production build succeeds (fixtures absent from the bundle); pages screenshotted in headless Edge with fixtures (light, desktop). NOT RUN: dark/mobile sweep of every page, real-session login, applying the migration to the live project, deploying the edge function, on-device event delivery, admin lint (no lint script).

## Known limitations
Places are read-only here (managed by the atlas pipeline). Notifications cannot be scheduled (`pg_cron` is not available); there are no in-app announcements (the app does not read them). No recovery codes or MFA (owner decision). Funnels, retention and activity numbers are empty until a build with tracking ships and users leave statistics on.
