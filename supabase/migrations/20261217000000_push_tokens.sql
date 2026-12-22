-- Push notifications: device tokens (2026-12-17). ADDITIVE ONLY: one new table and two new functions; nothing existing is changed.
-- A person opts in inside the app (after the OS permission); the phone then registers its Expo push token here. Several devices per
-- person are allowed; a token belongs to one person at a time (signing in as someone else on the same phone moves it). Tokens are
-- removed when the person turns notifications off, logs out, or when the push service reports the token as no longer valid.
-- Only the send-push Edge Function (service role) ever reads other people's tokens; clients can see and delete only their own.

create table public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  token text not null unique,
  platform text not null check (platform in ('android', 'ios')),
  app_env text not null check (app_env in ('dev', 'staging', 'production')),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  constraint push_tokens_token_format check (token ~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,200}\]$')
);
create index push_tokens_user_idx on public.push_tokens (user_id);

revoke all on public.push_tokens from anon, authenticated, service_role;  -- default privileges are too generous
alter table public.push_tokens enable row level security;
grant select, delete on public.push_tokens to authenticated;
grant select, delete on public.push_tokens to service_role;               -- the sender removes tokens the push service rejects
create policy push_tokens_select_own on public.push_tokens for select to authenticated
  using (user_id = (select auth.uid()));
create policy push_tokens_delete_own on public.push_tokens for delete to authenticated
  using (user_id = (select auth.uid()));
-- No insert/update policy: registration goes through register_push_token(), which also moves a token between people.

-- Register (or refresh) this phone's token for the signed-in person.
create function public.register_push_token(p_token text, p_platform text, p_app_env text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  insert into public.push_tokens (user_id, token, platform, app_env)
  values ((select auth.uid()), p_token, p_platform, p_app_env)
  on conflict (token) do update
    set user_id = excluded.user_id, platform = excluded.platform, app_env = excluded.app_env, last_seen_at = now();
end;
$$;
revoke all on function public.register_push_token(text, text, text) from public, anon;
grant execute on function public.register_push_token(text, text, text) to authenticated;

-- Remove this phone's token (turning off, logging out). Only the person's own token can be removed.
create function public.revoke_push_token(p_token text)
returns void language sql security definer set search_path = '' as $$
  delete from public.push_tokens where token = p_token and user_id = (select auth.uid());
$$;
revoke all on function public.revoke_push_token(text) from public, anon;
grant execute on function public.revoke_push_token(text) to authenticated;
