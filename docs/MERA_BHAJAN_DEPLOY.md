# Mera Bhajan: deployment, secrets, rollback

Status 2026-12-10: the 4 Mera Bhajan migrations were executed against the real production-labelled project
(`dptvnpbwbmyjwydqevyh`) **inside a transaction that cannot commit**: 60 checks passed, 0 failed, and the schema, row
counts and migration list were identical before and after. **Nothing is applied permanently.** Nothing below has been
run except that validation and the Modal smoke app. Do not run any step marked OWNER without the owner's approval.

## 0. What "isolated from existing functionality" means here

The migrations add 8 tables (`bhajans`, `bhajan_recordings`, `bhajan_lyrics`, `bhajan_jobs`, `bhajan_outputs`,
`bhajan_quota_usage`, `bhajan_config`, `bhajan_allowlist`), 9 functions, 1 private bucket + 3 storage policies on
`storage.objects` (policy names start with `bhajans_obj_`, they only match `bucket_id = 'bhajans'`), 3 feature-flag rows
and 2 tables in the `supabase_realtime` publication. They **change** exactly one existing object:
`consent_events_purpose_check` is widened from 4 to 5 purposes (`bhajan_ai` added; the existing four still pass, verified).
Taking that constraint swap takes a brief lock on `consent_events` (empty today). No existing table, policy, function or
flag is altered. `git diff`-style listing: `supabase/migrations/20261208200000*, 20261209100000*, 20261209200000*, 20261210100000*`.

Safe defaults on arrival: `bhajan.mode_a`, `bhajan.mode_b`, `bhajan.public` are all **OFF**; `bhajan_allowlist` is
**empty** (nobody can upload or create a job); the daily limit is 5; the bucket is private; no scheduler exists.

## 1. Finding fixed by the validation

This project's default privileges give `anon`/`authenticated`/`service_role` TRUNCATE, REFERENCES, TRIGGER and MAINTAIN
on every new `public` table. TRUNCATE ignores row-level security. The migrations now `revoke all` first and grant back
only `select` (plus one column-level update). The same default applies to **existing** tables; that is outside this
change, recorded in `docs/KNOWN_LIMITATIONS.md` for the owner to decide.

## 2. Backups: logical backup taken and restore-tested (2026-12-10); managed backup still absent

The project has no managed backup (`backups: []`, PITR off) and Docker/`pg_dump` are not available on this machine, so a
**read-only logical backup** is produced by `tools/backup_prod_logical.py` (every query runs through
`supabase db query --remote --read-only`; it cannot change anything). It writes outside the repository
(`C:\Users\HP\mera-braj-backups\<UTC time>\`, ACL-restricted to the Windows user; `.gitignore` also blocks backup folders).
Taken: `20261209T100317Z`, 34 files (schema catalog, policies, functions, grants, roles, memberships, extensions, publications,
migration history, buckets, storage object metadata, every public table's rows, `auth.users`, `auth.identities`), with SHA-256
of each file, row counts and a per-table content hash in `MANIFEST.json`.
Row counts: 7 feature flags, 3 sankalp definitions, 9 sankalp events, 3 yatra sessions, 1 profile, 1 privacy-preferences row,
1 auth user + 1 identity; the rest empty (0 consent events, 0 storage objects).

Restore test (`python tools/restore_check_local.py <backup_dir>`): rebuilds the schema in an isolated local PostgreSQL from the
migrations that production has applied, loads the backup, then checks every file checksum, row counts, per-table content hashes
and that tables (14), policies (24), indexes (26), constraints (89) and functions (8) match the backup's catalog. Result:
**PASSED, 0 problems**.

Limits, stated plainly: (1) Storage file BYTES are not in it; there were no objects when it was taken, so nothing needs a separate
backup today (re-check `storage.objects` right before the push). (2) Passwords hashes are in `auth.users`, but sessions/refresh
tokens, the JWT secret and API keys are not; a restore into a fresh project means users sign in again and new keys are issued.
(3) It restores into plain PostgreSQL for verification; restoring into Supabase means re-creating the project/schema from the
migrations and re-inserting the data (`jsonb_populate_recordset` as the restore script does), with `auth.users` loaded through the
dashboard/admin API or SQL as the platform allows. (4) It is a point-in-time copy: re-run it right before the permanent push.
Guard the folder like the data it is; copy it to an encrypted drive. Supabase's managed backups would need a paid plan
(not requested).

## 3. Rollback and recovery

Every Mera Bhajan object is new, so rollback is a drop. `supabase/rollback/mera_bhajan_down.sql` (run with
`supabase db query --remote -f`, OWNER approval, ideally after emptying the `bhajans` bucket from the dashboard because
`storage.protect_delete` blocks direct SQL deletes of stored files):
1. restore the old consent constraint (4 purposes; first delete any `bhajan_ai` consent rows, if present);
2. remove the two tables from the realtime publication, drop the policies `bhajans_obj_*`, the bucket row (empty),
   the functions and the tables (CASCADE), and the 3 flag rows;
3. `delete from supabase_migrations.schema_migrations where version in (...)` so the history matches.
Recovery order for a bad rollout without dropping anything: set `bhajan.mode_a`, `bhajan.mode_b`, `bhajan.public`
to false (instant kill switch, the Edge Function checks them on every request) and empty `bhajan_allowlist`.
Jobs in flight finish or are swept; nothing new starts.

## 4. Secrets: exact commands (PowerShell). No value is ever typed into chat, committed, or put in the app

Where each value comes from:
| Value | Source |
|---|---|
| `SUPABASE_URL` | public project URL `https://dptvnpbwbmyjwydqevyh.supabase.co` (not secret) |
| `SUPABASE_SERVICE_ROLE_KEY` (worker) | **Supabase**: Dashboard > Project Settings > API Keys > *Secret keys* > create a new key named `mera-bhajan-worker` (`sb_secret_...`). Revocable on its own. |
| `WORKER_SECRET` = `MODAL_WORKER_SECRET` | **randomly generated** by you below (same value on both sides) |
| `BHAJAN_SWEEP_SECRET` | **randomly generated** by you below |
| Mode A trigger URL | printed by `modal deploy` (actual: `https://chatgpt-miisco--mera-bhajan-mode-a-trigger.us-east.modal.run`) |
| Mode B trigger URL | printed by the Mode B deploy later (leave unset until then) |

```powershell
# 1. Generate the two random secrets into variables (nothing is printed or saved)
$rng = [Security.Cryptography.RandomNumberGenerator]::Create(); $b = New-Object byte[] 32
$rng.GetBytes($b); $WORKER = ($b | ForEach-Object { $_.ToString('x2') }) -join ''
$rng.GetBytes($b); $SWEEP  = ($b | ForEach-Object { $_.ToString('x2') }) -join ''

# 2. Paste the Supabase secret key at the hidden prompt (not echoed, not in history)
$sec = Read-Host 'Supabase secret key (sb_secret_...)' -AsSecureString
$KEY = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
$URL = 'https://dptvnpbwbmyjwydqevyh.supabase.co'

# 3. Modal secrets (server-side compute only)
modal secret create mera-bhajan-supabase SUPABASE_URL=$URL SUPABASE_SERVICE_ROLE_KEY=$KEY
modal secret create mera-bhajan-trigger  WORKER_SECRET=$WORKER

# 4. Supabase Edge Function secrets (the project must be linked: npx supabase link)
npx supabase secrets set MODAL_WORKER_SECRET=$WORKER BHAJAN_SWEEP_SECRET=$SWEEP

# 5. After `modal deploy deploy/modal_mode_a.py` prints the URL:
npx supabase secrets set MODAL_TRIGGER_URL_OWN_VOICE=<printed mode-a url>
#    Mode B only later:   npx supabase secrets set MODAL_TRIGGER_URL_AI_VOICE=<printed mode-b url>

# 6. Clear the variables
Remove-Variable KEY, sec, WORKER, SWEEP
```
Keep `$WORKER` and `$SWEEP` only if you need them again (the sweep schedule needs `$SWEEP` once); otherwise they can be re-set.
Supabase reserves names starting `SUPABASE_` for its own use, which is why the Edge Functions need no key from you: the platform
injects `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` into them automatically.

Compatibility with the worker: the worker (`bhajan_worker/supabase_backend.py`) sends a new-style `sb_secret_` key in the `apikey`
header only (it is not a JWT) and a legacy JWT service key as apikey + Bearer; both styles are covered by a test. If the
Supabase Storage endpoint should reject the `sb_secret_` key on the first real run, fall back to the legacy `service_role` JWT
for the Modal secret only (same variable name) and tell me; nothing else changes.

Why a full-power key at all: Supabase has no narrower credential for "read private recordings, write the output file, call
the worker functions". Containment instead: (1) only in the Modal secret `mera-bhajan-supabase`, injected into the two worker
functions and nowhere else (not the trigger, not the Edge Function code, not the app: `grep service_role apps/mobile` is empty and
the app's env validator rejects privileged keys); (2) the worker only calls the 5 `bhajan_worker_*` functions, one select on
recordings/lyrics, and Storage reads/writes; (3) it logs only job ids, stage names and error categories (exception TYPE, never
message, URL, header or body); (4) revocable on its own: create a new key, `modal secret create ... --force`, redeploy,
delete the old key in the dashboard. The trigger endpoint holds no database access and only starts a job by id after a
constant-time check of `x-worker-secret`.

Sweep schedule (no pg_cron/pg_net needed): `services/bhajan-worker/deploy/modal_sweep.py` is a Modal scheduled function that
calls the Edge Function `bhajan-sweep` every 5 minutes with the shared secret (Modal secret `mera-bhajan-sweep` holds only
`SWEEP_URL` and `SWEEP_SECRET`, no database credential). Validated once without a schedule (`modal run deploy/modal_sweep.py`:
HTTP 200, `due 0, dispatched 0`). It is NOT scheduled yet: start it with `modal deploy deploy/modal_sweep.py` after the first real
job passes; stop it with `modal app stop mera-bhajan-sweep`. Cost: about $0.001 a day at list price.

Deploy after the secrets exist:
```powershell
cd services\bhajan-worker
$env:PYTHONIOENCODING='utf-8'; $env:PYTHONUTF8='1'
modal deploy deploy/modal_mode_a.py
cd ..\..
npx supabase functions deploy bhajan-generate                 # JWT verification stays ON
npx supabase functions deploy bhajan-sweep --no-verify-jwt    # authenticated by x-sweep-secret instead
```

## 5. Production deployment checklist (in this order; stop at each OWNER item)

1. OWNER: confirm a backup (section 2).
2. OWNER: approve `supabase db push` of the 4 migrations. The exact diff is those 4 files (see section 0).
   Re-run `supabase/tests/bhajan_rollback_validation.sql` immediately before (it still rolls back; expects 60 PASS).
3. Add the test user: `insert into public.bhajan_allowlist (user_id, note) values ('<uuid>', 'owner test');` (SQL editor).
4. Create the Modal secrets and deploy Mode A (section 4 A, B).
5. Set the Edge Function secrets and deploy the two functions (C, D).
6. Turn on only `bhajan.mode_a`: `update public.feature_flags set enabled = true where key = 'bhajan.mode_a';`
7. Real end-to-end Mode A job from the Expo app with an authorised recording; check the job row, the output row, the MP3
   in the private bucket, and playback via a signed URL (expiry <= 1 h).
8. Only then: schedule the sweep; later Mode B; `bhajan.public` stays OFF until the owner decides.
9. Spending: Modal has no payment method on file (free credit only); set a workspace spend limit in the Modal dashboard
   before any paid use. Daily per-user limit: `update public.bhajan_config set int_value = <n> where key = 'daily_generations';`

## 6. Local debugging

`SUPABASE_URL` and the key in your own shell, then
`python -m bhajan_worker.cli run-job <job_id> --mode own_voice`. The key stays in your shell, never in the app.
