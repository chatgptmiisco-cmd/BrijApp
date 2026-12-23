-- Remote app-icon configuration (2026-12-24). ADDITIVE ONLY: three new tables, one public read function, five admin functions.
-- Backend for the alternate app icons already bundled in the mobile app (apps/mobile/plugins/app-icons; icon ids are the native names).
-- Nothing here changes an existing table, function, policy or grant. PROPOSED: not applied to any database yet.
--
-- Model
--   app_icon_catalogue : the 22 bundled icons (id, category, translated names, bundled-preview path, availability).
--   app_icon_settings  : ONE row. remote_enabled (master switch, OFF by default), active_icon_id (pinned icon, null = none),
--                        default_icon_id (what the app returns to when nothing is scheduled; null = the built-in brand icon).
--   app_icon_schedules : festival windows (name, icon, starts_at, ends_at as timestamptz; admins edit them in Indian Standard Time).
--                        Two published windows can never overlap (exclusion constraint).
-- Resolution (get_app_icon_config, evaluated on the SERVER clock so a wrong phone clock cannot change it):
--   remote off -> nothing (the app leaves the icon alone) | else live festival window -> its icon | else pinned icon | else default icon.
--   An icon that is not available is skipped (falls to the next rule). Automatic restoration needs no job: when a window ends the
--   next call simply resolves to the pinned/default icon, and the app applies that the next time it opens or returns to the foreground.
-- Security
--   Phones (anon/authenticated) can only SELECT published rows (RLS) and call get_app_icon_config(). No client can write any table.
--   Admins write only through SECURITY DEFINER functions guarded by public._ag(owner|content_manager): the existing admin authorisation.
--   Every write is recorded with public._audit(). Reads for the console need any admin role.

create table public.app_icon_catalogue (
  id           text primary key check (id ~ '^[a-z][a-z0-9_]{1,40}$' and id <> 'default'),
  category     text not null check (category in ('signature', 'festival')),
  name         text not null check (char_length(btrim(name)) between 1 and 60),
  names        jsonb not null default '{}'::jsonb check (jsonb_typeof(names) = 'object'),   -- translations: hi, hinglish, gu
  preview_ref  text not null check (char_length(preview_ref) between 1 and 200),             -- bundled asset path, not a download
  is_available boolean not null default true,
  sort_order   smallint not null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create trigger app_icon_catalogue_updated before update on public.app_icon_catalogue
  for each row execute function public.set_updated_at();

create table public.app_icon_settings (
  singleton       boolean primary key default true check (singleton),                         -- exactly one row
  remote_enabled  boolean not null default false,
  active_icon_id  text references public.app_icon_catalogue (id) on update cascade,
  default_icon_id text references public.app_icon_catalogue (id) on update cascade,
  updated_at      timestamptz not null default now(),
  updated_by      uuid
);
create trigger app_icon_settings_updated before update on public.app_icon_settings
  for each row execute function public.set_updated_at();
insert into public.app_icon_settings (singleton) values (true);

create table public.app_icon_schedules (
  id            uuid primary key default gen_random_uuid(),
  festival_name text not null check (char_length(btrim(festival_name)) between 2 and 80),
  icon_id       text not null references public.app_icon_catalogue (id) on update cascade,
  starts_at     timestamptz not null,
  ends_at       timestamptz not null,
  is_published  boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  updated_by    uuid,
  constraint app_icon_schedules_order check (ends_at > starts_at),
  constraint app_icon_schedules_length check (ends_at - starts_at <= interval '45 days'),
  -- Conflicting schedules are impossible, not merely discouraged: two published windows may not share any instant.
  -- Back-to-back windows are fine (the range is [start, end)). Drafts (is_published = false) are ignored.
  constraint app_icon_schedules_no_overlap exclude using gist (tstzrange(starts_at, ends_at, '[)') with &&) where (is_published)
);
create index app_icon_schedules_window_idx on public.app_icon_schedules (starts_at, ends_at);
create trigger app_icon_schedules_updated before update on public.app_icon_schedules
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- access: phones read published rows only, nobody writes directly
revoke all on public.app_icon_catalogue, public.app_icon_settings, public.app_icon_schedules from anon, authenticated, service_role;  -- default privileges are too generous
alter table public.app_icon_catalogue enable row level security;
alter table public.app_icon_settings enable row level security;
alter table public.app_icon_schedules enable row level security;
create policy app_icon_catalogue_public_read on public.app_icon_catalogue for select to anon, authenticated using (is_available);
create policy app_icon_settings_public_read on public.app_icon_settings for select to anon, authenticated using (true);
create policy app_icon_schedules_public_read on public.app_icon_schedules for select to anon, authenticated using (is_published);
grant select on public.app_icon_catalogue to anon, authenticated;
grant select (singleton, remote_enabled, active_icon_id, default_icon_id, updated_at) on public.app_icon_settings to anon, authenticated;  -- not updated_by
grant select (id, festival_name, icon_id, starts_at, ends_at, is_published, updated_at) on public.app_icon_schedules to anon, authenticated;
grant select on public.app_icon_catalogue, public.app_icon_settings, public.app_icon_schedules to service_role;

-- ---------------------------------------------------------------- seed: the 22 bundled icons (ids = native icon names)
insert into public.app_icon_catalogue (id, category, name, names, preview_ref, sort_order) values
  ('divine_bansuri', 'signature', 'Divine Bansuri', '{"hi": "दिव्य बाँसुरी", "hinglish": "Divya Bansuri", "gu": "દિવ્ય વાંસળી"}'::jsonb, 'assets/app-icons/thumbs/divine_bansuri.webp', 1),
  ('celestial_krishna', 'signature', 'Celestial Krishna', '{"hi": "स्वर्गिक कृष्ण", "hinglish": "Swargik Krishna", "gu": "સ્વર્ગીય કૃષ્ણ"}'::jsonb, 'assets/app-icons/thumbs/celestial_krishna.webp', 2),
  ('eternal_radha_krishna', 'signature', 'Eternal Radha Krishna', '{"hi": "शाश्वत राधा-कृष्ण", "hinglish": "Shashwat Radha Krishna", "gu": "શાશ્વત રાધા-કૃષ્ણ"}'::jsonb, 'assets/app-icons/thumbs/eternal_radha_krishna.webp', 3),
  ('sacred_lotus_morpankh', 'signature', 'Sacred Lotus Morpankh', '{"hi": "पावन कमल मोरपंख", "hinglish": "Pavitra Kamal Morpankh", "gu": "પવિત્ર કમળ મોરપંખ"}'::jsonb, 'assets/app-icons/thumbs/sacred_lotus_morpankh.webp', 4),
  ('divine_morpankh', 'signature', 'Divine Morpankh', '{"hi": "दिव्य मोरपंख", "hinglish": "Divya Morpankh", "gu": "દિવ્ય મોરપંખ"}'::jsonb, 'assets/app-icons/thumbs/divine_morpankh.webp', 5),
  ('krishna_under_the_moon', 'signature', 'Krishna Under the Moon', '{"hi": "चाँदनी में कृष्ण", "hinglish": "Chandni Mein Krishna", "gu": "ચાંદનીમાં કૃષ્ણ"}'::jsonb, 'assets/app-icons/thumbs/krishna_under_the_moon.webp', 6),
  ('shri_radha', 'signature', 'Shri Radha', '{"hi": "श्री राधा", "hinglish": "Shri Radha", "gu": "શ્રી રાધા"}'::jsonb, 'assets/app-icons/thumbs/shri_radha.webp', 7),
  ('celestial_bansuri', 'signature', 'Celestial Bansuri', '{"hi": "स्वर्गिक बाँसुरी", "hinglish": "Swargik Bansuri", "gu": "સ્વર્ગીય વાંસળી"}'::jsonb, 'assets/app-icons/thumbs/celestial_bansuri.webp', 8),
  ('radha_krishna', 'signature', 'Radha Krishna', '{"hi": "राधा-कृष्ण", "hinglish": "Radha Krishna", "gu": "રાધા-કૃષ્ણ"}'::jsonb, 'assets/app-icons/thumbs/radha_krishna.webp', 9),
  ('mystical_vrindavan', 'signature', 'Mystical Vrindavan', '{"hi": "रहस्यमयी वृंदावन", "hinglish": "Rahasyamayi Vrindavan", "gu": "રહસ્યમયી વૃંદાવન"}'::jsonb, 'assets/app-icons/thumbs/mystical_vrindavan.webp', 10),
  ('holi', 'festival', 'Holi', '{"hi": "होली", "hinglish": "Holi", "gu": "હોળી"}'::jsonb, 'assets/app-icons/thumbs/holi.webp', 11),
  ('janmashtami', 'festival', 'Janmashtami', '{"hi": "जन्माष्टमी", "hinglish": "Janmashtami", "gu": "જન્માષ્ટમી"}'::jsonb, 'assets/app-icons/thumbs/janmashtami.webp', 12),
  ('radhashtami', 'festival', 'Radhashtami', '{"hi": "राधाष्टमी", "hinglish": "Radhashtami", "gu": "રાધાષ્ટમી"}'::jsonb, 'assets/app-icons/thumbs/radhashtami.webp', 13),
  ('diwali', 'festival', 'Diwali', '{"hi": "दीवाली", "hinglish": "Diwali", "gu": "દિવાળી"}'::jsonb, 'assets/app-icons/thumbs/diwali.webp', 14),
  ('govardhan_puja', 'festival', 'Govardhan Puja', '{"hi": "गोवर्धन पूजा", "hinglish": "Govardhan Puja", "gu": "ગોવર્ધન પૂજા"}'::jsonb, 'assets/app-icons/thumbs/govardhan_puja.webp', 15),
  ('guru_purnima', 'festival', 'Guru Purnima', '{"hi": "गुरु पूर्णिमा", "hinglish": "Guru Purnima", "gu": "ગુરુ પૂર્ણિમા"}'::jsonb, 'assets/app-icons/thumbs/guru_purnima.webp', 16),
  ('sharad_purnima', 'festival', 'Sharad Purnima', '{"hi": "शरद पूर्णिमा", "hinglish": "Sharad Purnima", "gu": "શરદ પૂર્ણિમા"}'::jsonb, 'assets/app-icons/thumbs/sharad_purnima.webp', 17),
  ('basant_panchami', 'festival', 'Basant Panchami', '{"hi": "बसंत पंचमी", "hinglish": "Basant Panchami", "gu": "વસંત પંચમી"}'::jsonb, 'assets/app-icons/thumbs/basant_panchami.webp', 18),
  ('kartik_deepdaan', 'festival', 'Kartik Deepdaan', '{"hi": "कार्तिक दीपदान", "hinglish": "Kartik Deepdaan", "gu": "કાર્તિક દીપદાન"}'::jsonb, 'assets/app-icons/thumbs/kartik_deepdaan.webp', 19),
  ('phoolon_ki_holi', 'festival', 'Phoolon Ki Holi', '{"hi": "फूलों की होली", "hinglish": "Phoolon Ki Holi", "gu": "ફૂલોની હોળી"}'::jsonb, 'assets/app-icons/thumbs/phoolon_ki_holi.webp', 20),
  ('jhulan_utsav', 'festival', 'Jhulan Utsav', '{"hi": "झूलन उत्सव", "hinglish": "Jhulan Utsav", "gu": "ઝૂલન ઉત્સવ"}'::jsonb, 'assets/app-icons/thumbs/jhulan_utsav.webp', 21),
  ('gopashtami', 'festival', 'Gopashtami', '{"hi": "गोपाष्टमी", "hinglish": "Gopashtami", "gu": "ગોપાષ્ટમી"}'::jsonb, 'assets/app-icons/thumbs/gopashtami.webp', 22);

-- ---------------------------------------------------------------- phones: one call, resolved on the server clock
create or replace function public.get_app_icon_config() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  s public.app_icon_settings;
  win public.app_icon_schedules;
  icon text; src text := 'default'; festival text; win_end timestamptz; nxt timestamptz;
  stamp timestamptz; t timestamptz := now();
begin
  select * into s from public.app_icon_settings where singleton;
  select greatest(s.updated_at, coalesce((select max(updated_at) from public.app_icon_schedules), s.updated_at),
                  coalesce((select max(updated_at) from public.app_icon_catalogue), s.updated_at)) into stamp;
  if s.remote_enabled is not true then
    return jsonb_build_object('enabled', false, 'icon', null, 'source', 'off', 'defaultIcon', null, 'restIcon', null, 'festival', null,
                              'activeUntil', null, 'nextChangeAt', null, 'updatedAt', stamp, 'serverTime', t);
  end if;

  select w.* into win from public.app_icon_schedules w join public.app_icon_catalogue c on c.id = w.icon_id
   where w.is_published and c.is_available and w.starts_at <= t and t < w.ends_at order by w.starts_at limit 1;
  if found then
    icon := win.icon_id; src := 'schedule'; festival := win.festival_name; win_end := win.ends_at;
  elsif s.active_icon_id is not null and exists (select 1 from public.app_icon_catalogue where id = s.active_icon_id and is_available) then
    icon := s.active_icon_id; src := 'pinned';
  elsif s.default_icon_id is not null and exists (select 1 from public.app_icon_catalogue where id = s.default_icon_id and is_available) then
    icon := s.default_icon_id;
  end if;

  -- When the answer will next change by itself (a hint; the app does not poll on it).
  select min(x) into nxt from (
    select win_end as x
    union all select min(w.starts_at) from public.app_icon_schedules w where w.is_published and w.starts_at > t) q;

  -- restIcon: what applies once the current window ends (pinned, else default, else null = built-in icon). It lets a phone that is
  -- offline when the window ends still restore on time from its saved copy of this answer.
  return jsonb_build_object('enabled', true, 'icon', icon, 'source', src,
    'defaultIcon', case when exists (select 1 from public.app_icon_catalogue where id = s.default_icon_id and is_available) then s.default_icon_id end,
    'restIcon', case when exists (select 1 from public.app_icon_catalogue where id = s.active_icon_id and is_available) then s.active_icon_id
                     when exists (select 1 from public.app_icon_catalogue where id = s.default_icon_id and is_available) then s.default_icon_id end,
    'festival', festival, 'activeUntil', win_end, 'nextChangeAt', nxt, 'updatedAt', stamp, 'serverTime', t);
end $$;
revoke all on function public.get_app_icon_config() from public;
grant execute on function public.get_app_icon_config() to anon, authenticated;

-- ---------------------------------------------------------------- admin (existing admin_users / _ag / _audit)
create or replace function public.admin_app_icons() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public._ag();
  return jsonb_build_object(
    'serverTime', now(),
    'settings', (select jsonb_build_object('remoteEnabled', remote_enabled, 'activeIcon', active_icon_id, 'defaultIcon', default_icon_id, 'updatedAt', updated_at)
                   from public.app_icon_settings where singleton),
    'catalogue', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'category', category, 'name', name, 'names', names,
                   'previewRef', preview_ref, 'available', is_available) order by sort_order) from public.app_icon_catalogue), '[]'::jsonb),
    'schedules', coalesce((select jsonb_agg(jsonb_build_object('id', w.id, 'festival', w.festival_name, 'icon', w.icon_id, 'published', w.is_published,
                   'startsAt', w.starts_at, 'endsAt', w.ends_at,
                   'startsIst', to_char(w.starts_at at time zone 'Asia/Kolkata', 'YYYY-MM-DD HH24:MI'),
                   'endsIst', to_char(w.ends_at at time zone 'Asia/Kolkata', 'YYYY-MM-DD HH24:MI'),
                   'status', case when not w.is_published then 'draft' when now() < w.starts_at then 'upcoming' when now() < w.ends_at then 'live' else 'ended' end)
                   order by w.starts_at) from public.app_icon_schedules w), '[]'::jsonb));
end $$;

create or replace function public.admin_app_icon_settings_set(p_enabled boolean, p_active_icon text, p_default_icon text, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public._ag(array['owner', 'content_manager']);
  if p_reason is null or length(btrim(p_reason)) < 3 then raise exception 'a reason is required' using errcode = '22023'; end if;
  if p_enabled is null then raise exception 'enabled must be true or false' using errcode = '22023'; end if;
  if p_active_icon is not null and not exists (select 1 from public.app_icon_catalogue where id = p_active_icon and is_available) then
    raise exception 'active icon is unknown or not available' using errcode = '22023'; end if;
  if p_default_icon is not null and not exists (select 1 from public.app_icon_catalogue where id = p_default_icon and is_available) then
    raise exception 'default icon is unknown or not available' using errcode = '22023'; end if;
  update public.app_icon_settings
     set remote_enabled = p_enabled, active_icon_id = p_active_icon, default_icon_id = p_default_icon, updated_by = (select auth.uid())
   where singleton;
  perform public._audit('app_icon.settings', 'app_icon_settings', 'singleton', p_reason,
    jsonb_build_object('enabled', p_enabled, 'active', p_active_icon, 'default', p_default_icon));
  return public.get_app_icon_config();
end $$;

create or replace function public.admin_app_icon_set_available(p_id text, p_available boolean, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public._ag(array['owner', 'content_manager']);
  if p_reason is null or length(btrim(p_reason)) < 3 then raise exception 'a reason is required' using errcode = '22023'; end if;
  update public.app_icon_catalogue set is_available = p_available where id = p_id;
  if not found then raise exception 'unknown icon' using errcode = '22023'; end if;
  perform public._audit('app_icon.availability', 'app_icon_catalogue', p_id, p_reason, jsonb_build_object('available', p_available));
end $$;

-- Create (p_id null) or edit a festival window. Dates are Indian Standard Time wall-clock values ("2027-03-22 00:00" is midnight IST);
-- they are stored as timestamptz. Re-saving with new dates is how dates are edited.
create or replace function public.admin_app_icon_schedule_save(
  p_id uuid, p_festival text, p_icon text, p_starts_ist timestamp, p_ends_ist timestamp, p_published boolean, p_reason text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare a timestamptz; b timestamptz; clash public.app_icon_schedules; rid uuid;
begin
  perform public._ag(array['owner', 'content_manager']);
  if p_reason is null or length(btrim(p_reason)) < 3 then raise exception 'a reason is required' using errcode = '22023'; end if;
  if p_starts_ist is null or p_ends_ist is null then raise exception 'start and end are required' using errcode = '22023'; end if;
  a := p_starts_ist at time zone 'Asia/Kolkata';
  b := p_ends_ist at time zone 'Asia/Kolkata';
  if b <= a then raise exception 'the end must be after the start' using errcode = '22023'; end if;
  if not exists (select 1 from public.app_icon_catalogue where id = p_icon and is_available) then
    raise exception 'icon is unknown or not available' using errcode = '22023'; end if;
  if coalesce(p_published, true) then
    select * into clash from public.app_icon_schedules w
     where w.is_published and w.id is distinct from p_id and tstzrange(w.starts_at, w.ends_at, '[)') && tstzrange(a, b, '[)') limit 1;
    if found then
      raise exception 'overlaps "%" (% to % IST)', clash.festival_name,
        to_char(clash.starts_at at time zone 'Asia/Kolkata', 'YYYY-MM-DD HH24:MI'), to_char(clash.ends_at at time zone 'Asia/Kolkata', 'YYYY-MM-DD HH24:MI')
        using errcode = '23P01';
    end if;
  end if;
  if p_id is null then
    insert into public.app_icon_schedules (festival_name, icon_id, starts_at, ends_at, is_published, updated_by)
    values (btrim(p_festival), p_icon, a, b, coalesce(p_published, true), (select auth.uid())) returning id into rid;
  else
    update public.app_icon_schedules
       set festival_name = btrim(p_festival), icon_id = p_icon, starts_at = a, ends_at = b, is_published = coalesce(p_published, true), updated_by = (select auth.uid())
     where id = p_id returning id into rid;
    if rid is null then raise exception 'unknown schedule' using errcode = '22023'; end if;
  end if;
  perform public._audit(case when p_id is null then 'app_icon.schedule.create' else 'app_icon.schedule.update' end, 'app_icon_schedules', rid::text, p_reason,
    jsonb_build_object('festival', btrim(p_festival), 'icon', p_icon, 'startsAt', a, 'endsAt', b, 'published', coalesce(p_published, true)));
  return jsonb_build_object('id', rid, 'startsAt', a, 'endsAt', b);
end $$;

create or replace function public.admin_app_icon_schedule_delete(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare w public.app_icon_schedules;
begin
  perform public._ag(array['owner', 'content_manager']);
  if p_reason is null or length(btrim(p_reason)) < 3 then raise exception 'a reason is required' using errcode = '22023'; end if;
  delete from public.app_icon_schedules where id = p_id returning * into w;
  if not found then raise exception 'unknown schedule' using errcode = '22023'; end if;
  perform public._audit('app_icon.schedule.delete', 'app_icon_schedules', p_id::text, p_reason, jsonb_build_object('festival', w.festival_name, 'icon', w.icon_id));
end $$;

revoke all on function public.admin_app_icons(), public.admin_app_icon_settings_set(boolean, text, text, text),
  public.admin_app_icon_set_available(text, boolean, text),
  public.admin_app_icon_schedule_save(uuid, text, text, timestamp, timestamp, boolean, text),
  public.admin_app_icon_schedule_delete(uuid, text) from public;
grant execute on function public.admin_app_icons(), public.admin_app_icon_settings_set(boolean, text, text, text),
  public.admin_app_icon_set_available(text, boolean, text),
  public.admin_app_icon_schedule_save(uuid, text, text, timestamp, timestamp, boolean, text),
  public.admin_app_icon_schedule_delete(uuid, text) to authenticated;
