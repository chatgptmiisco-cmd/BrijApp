# Mera Braj admin console

`apps/admin`: React 19 + TypeScript + Vite 8 + Tailwind 4, motion (animations), Recharts, TanStack Query, React Router, Supabase JS.

## What it tracks
| Page | Shows |
| --- | --- |
| Overview | live-now, installs, 7-day use, accounts, yatra sessions and km, studio jobs and spend, push devices, atlas places; 30-day trends; platform / version / consent / language / job-status charts. Refreshes every minute. |
| Installs | every heartbeat install (random id, platform, build, version, status, last/first seen), filters, load-more paging |
| Bhajan Studio | generation jobs: status, mode, provider, cost, retries, problem category |
| Content | Brij stories review queue, famous places by town, bhakti count |
| Feature flags | all flags; owners can switch one with a required reason (written to the audit trail) |
| Audit trail | append-only privileged actions (actor shown as a short fingerprint) |

No names, emails, phone numbers, locations, recordings, push tokens or user ids are returned by any function.

## Security model
The browser holds only the publishable key. All data comes from `security definer` functions (`admin_overview`, `admin_installs`, `admin_bhajan_jobs`, `admin_stories`, `admin_flags`, `admin_set_flag`, `admin_audit`) that refuse unless the signed-in user has a row in `public.admin_users` (`owner` or `viewer`). Only owners can change a flag. Sections whose table is missing answer `null` and the page says "not set up".

## Set-up (once)
1. Apply `supabase/proposed/20261220000000_admin_console.sql` (it was dry-run against the project inside a rolled-back transaction: it compiles and returns real aggregates). It is additive.
2. Create your account (Supabase dashboard -> Authentication -> Users -> Add user, email + password, Auto Confirm). Sign-in is email and password only (no MFA, by owner decision): use a long, unique password.
3. In the SQL editor: `insert into public.admin_users (user_id, role) select id, 'owner' from auth.users where email = '<your email>';`
4. `apps/admin/.env.local` needs `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (see `.env.example`; already filled for this machine).

## Run
```
npm run dev:admin        # http://127.0.0.1:5174
npm run build:admin      # type-check + production build into apps/admin/dist
npm test --workspace @mera-braj/admin
```
Deploy `dist/` to any static host; do not expose it without Supabase auth (it already requires sign-in and an admin row).

## Not verified
Not opened in a browser, no real admin account exercised, charts and layout unreviewed visually; the dry run confirmed the SQL and the aggregates only. No hosting chosen.
