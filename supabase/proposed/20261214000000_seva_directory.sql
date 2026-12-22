-- My Seva: NGO directory + direct-contact profiles, self-registration, listing claims, admin review, reports.
-- PROPOSED, NOT APPLIED. ADDITIVE ONLY (new tables, functions, policies, buckets). Needs owner approval + a staging dry run.
-- The app only connects people with organisations: there is NO payment, donation link, bank detail, contribution, volunteer-application
-- or messaging table here, by design.
--
-- Status vocabulary (seva_orgs.status):
--   listed    = Publicly Listed: imported/public record, NOT verified by us (government/OSM registration never grants the badge)
--   pending   = Verification Pending: a representative applied and an admin is reviewing
--   verified  = Verified by our admins after reviewing documents
--   rejected / suspended = hidden from the public

create extension if not exists pg_trgm with schema extensions;

-- 1. Categories (labels in the app languages; label is display text only)
create table public.seva_categories (
  id text primary key,
  label jsonb not null,
  sort_order int not null default 1000
);

-- 2. Organisations
create table public.seva_orgs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 2 and 200),
  org_type text not null default 'other'
    check (org_type in ('ngo', 'trust', 'foundation', 'society', 'gaushala', 'ashram', 'welfare', 'other')),
  description text check (description is null or length(description) <= 4000),
  description_lang text check (description_lang is null or description_lang in ('en', 'hi', 'gu')),
  mission text check (mission is null or length(mission) <= 2000),
  founded_year int check (founded_year is null or founded_year between 1800 and 2100),
  categories text[] not null default '{}',
  services text[] not null default '{}',
  activities text[] not null default '{}',
  -- Only ever set from evidence (the organisation itself or a cited source). Never assumed.
  help_options text[] not null default '{}' check (help_options <@ array['volunteer', 'services', 'goods', 'donate']::text[]),
  help_note text check (help_note is null or length(help_note) <= 1000),
  requirements text check (requirements is null or length(requirements) <= 2000),
  requirements_confirmed_on date,                       -- historical needs are not "current": shown only when this is recent
  country text not null default 'IN' check (length(country) = 2),
  state text,
  district text,
  city text,
  address text,
  pincode text check (pincode is null or pincode ~ '^[0-9A-Za-z -]{3,10}$'),
  lat double precision check (lat is null or lat between -90 and 90),
  lng double precision check (lng is null or lng between -180 and 180),
  hours text,
  phone text,
  whatsapp text,
  email text,
  website text check (website is null or website ~* '^https?://'),
  social jsonb not null default '{}'::jsonb,
  reg_number text,
  reg_authority text,
  darpan_id text,
  certifications text[] not null default '{}',
  logo_url text check (logo_url is null or logo_url ~* '^https://'),
  logo_credit text,                                      -- author / licence / source of the logo, shown with it
  photos text[] not null default '{}',
  photo_credits jsonb not null default '[]'::jsonb,      -- [{url, credit, licence, licence_url}] attribution kept with each permitted photograph
  geo_basis text check (geo_basis is null or geo_basis in ('coordinates', 'address')), -- how state/district were assigned; never an invented coordinate
  field_sources jsonb not null default '{}'::jsonb,      -- field -> {url, retrieved}: where each enriched value was read
  help_evidence jsonb not null default '{}'::jsonb,      -- help option -> URL of the page that states it
  web_checked date,                                      -- last automated read of the organisation's own pages (NOT a Brij verification)
  status text not null default 'listed' check (status in ('listed', 'pending', 'verified', 'rejected', 'suspended')),
  origin text not null default 'imported' check (origin in ('imported', 'registered')),
  source_key text,                                       -- e.g. osm:node/123 ; unique so re-imports update, never duplicate
  sources jsonb not null default '[]'::jsonb,            -- [{name,url,licence,retrieved}]
  last_checked date,
  merged_into uuid references public.seva_orgs (id),
  dedupe_key text,                                       -- normalised name + city, to surface duplicates to admins
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint seva_lat_lng_pair check ((lat is null) = (lng is null))
);
create unique index seva_orgs_source_key_uq on public.seva_orgs (source_key) where source_key is not null;
create index seva_orgs_state_idx on public.seva_orgs (country, state, district, city);
create index seva_orgs_status_idx on public.seva_orgs (status) where merged_into is null;
create index seva_orgs_categories_gin on public.seva_orgs using gin (categories);
create index seva_orgs_help_gin on public.seva_orgs using gin (help_options);
create index seva_orgs_name_trgm on public.seva_orgs using gin (lower(name) extensions.gin_trgm_ops);
create index seva_orgs_geo_idx on public.seva_orgs (lat, lng) where lat is not null;
create index seva_orgs_created_idx on public.seva_orgs (created_at desc);
create index seva_orgs_dedupe_idx on public.seva_orgs (dedupe_key);
create trigger seva_orgs_updated before update on public.seva_orgs
  for each row execute function public.set_updated_at();

-- 3. Admins (service-role managed; there is no policy letting anyone add themselves)
create table public.seva_admins (user_id uuid primary key references auth.users (id) on delete cascade);

-- 4. Approved representatives of an organisation
create table public.seva_org_managers (
  org_id uuid not null references public.seva_orgs (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index seva_org_managers_user_idx on public.seva_org_managers (user_id);

-- 5. Registration / claim applications (private to the applicant and admins)
create table public.seva_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('register', 'claim')),
  org_id uuid references public.seva_orgs (id),          -- the listing being claimed
  payload jsonb not null default '{}'::jsonb,            -- proposed profile fields
  documents text[] not null default '{}',               -- paths in the PRIVATE bucket seva-docs
  applicant_note text check (applicant_note is null or length(applicant_note) <= 1000),
  status text not null default 'submitted' check (status in ('submitted', 'approved', 'rejected')),
  reviewer_note text,
  reviewed_by uuid references auth.users (id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint seva_claim_needs_org check ((kind = 'claim') = (org_id is not null))
);
create unique index seva_applications_one_open on public.seva_applications (user_id, coalesce(org_id, '00000000-0000-0000-0000-000000000000'::uuid))
  where status = 'submitted';
create index seva_applications_status_idx on public.seva_applications (status, created_at);

-- 6. Material edits by representatives (identity / official contact) wait for admin approval
create table public.seva_org_changes (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.seva_orgs (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  patch jsonb not null,
  status text not null default 'submitted' check (status in ('submitted', 'approved', 'rejected')),
  reviewed_by uuid references auth.users (id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index seva_org_changes_status_idx on public.seva_org_changes (status, created_at);

-- 7. Reports of incorrect information
create table public.seva_reports (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.seva_orgs (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  reason text not null check (reason in ('wrong_contact', 'wrong_location', 'not_genuine', 'closed', 'duplicate', 'other')),
  note text check (note is null or length(note) <= 1000),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  created_at timestamptz not null default now()
);
create unique index seva_reports_one_open on public.seva_reports (org_id, user_id, reason) where status = 'open';
create index seva_reports_status_idx on public.seva_reports (status, created_at);

-- 8. Helpers
create function public.is_seva_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.seva_admins a where a.user_id = (select auth.uid()));
$$;
create function public.is_seva_manager(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.seva_org_managers m where m.org_id = p_org and m.user_id = (select auth.uid()));
$$;
revoke all on function public.is_seva_admin(), public.is_seva_manager(uuid) from public;
grant execute on function public.is_seva_admin(), public.is_seva_manager(uuid) to authenticated;

-- 9. Row-level security. Writes to seva_orgs happen ONLY through the security-definer functions below (or the service-role importer).
alter table public.seva_categories enable row level security;
alter table public.seva_orgs enable row level security;
alter table public.seva_admins enable row level security;
alter table public.seva_org_managers enable row level security;
alter table public.seva_applications enable row level security;
alter table public.seva_org_changes enable row level security;
alter table public.seva_reports enable row level security;

create policy seva_categories_read on public.seva_categories for select to anon, authenticated using (true);
create policy seva_orgs_read on public.seva_orgs for select to anon, authenticated
  using (merged_into is null and status in ('listed', 'pending', 'verified'));
create policy seva_orgs_manager_read on public.seva_orgs for select to authenticated using (public.is_seva_manager(id) or public.is_seva_admin());
create policy seva_admins_self on public.seva_admins for select to authenticated using (user_id = (select auth.uid()));
create policy seva_managers_read on public.seva_org_managers for select to authenticated
  using (user_id = (select auth.uid()) or public.is_seva_admin());
create policy seva_applications_own_read on public.seva_applications for select to authenticated
  using (user_id = (select auth.uid()) or public.is_seva_admin());
create policy seva_applications_own_insert on public.seva_applications for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'submitted' and reviewed_by is null);
create policy seva_changes_read on public.seva_org_changes for select to authenticated
  using (user_id = (select auth.uid()) or public.is_seva_admin());
create policy seva_reports_own_read on public.seva_reports for select to authenticated
  using (user_id = (select auth.uid()) or public.is_seva_admin());
create policy seva_reports_own_insert on public.seva_reports for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'open');

grant select on public.seva_categories, public.seva_orgs to anon, authenticated;
grant select on public.seva_admins, public.seva_org_managers, public.seva_org_changes to authenticated;
grant select, insert on public.seva_applications, public.seva_reports to authenticated;

-- 10. Search (public). Filters, text search, nearby, pagination. Returns only what a card needs.
create function public.seva_search(
  p_q text default null, p_country text default null, p_state text default null, p_district text default null, p_city text default null,
  p_category text default null, p_help text default null, p_status text default null,
  p_lat double precision default null, p_lng double precision default null, p_radius_km double precision default null,
  p_sort text default 'name', p_limit int default 20, p_offset int default 0
) returns table (
  id uuid, name text, org_type text, description text, categories text[], help_options text[], state text, district text, city text,
  lat double precision, lng double precision, logo_url text, status text, created_at timestamptz, distance_km double precision
)
language sql stable set search_path = public, extensions as $$
  with base as (
    select o.id, o.name, o.org_type, o.description, o.categories, o.help_options, o.state, o.district, o.city, o.lat, o.lng, o.logo_url,
           o.status, o.created_at,
           case when p_lat is not null and p_lng is not null and o.lat is not null then
             6371 * 2 * asin(sqrt(least(1, power(sin(radians(o.lat - p_lat) / 2), 2) +
               cos(radians(p_lat)) * cos(radians(o.lat)) * power(sin(radians(o.lng - p_lng) / 2), 2)))) end as distance_km
    from public.seva_orgs o
    where o.merged_into is null and o.status in ('listed', 'pending', 'verified')
      and (p_country is null or o.country = p_country)
      and (p_state is null or o.state = p_state)
      and (p_district is null or o.district = p_district)
      and (p_city is null or o.city = p_city)
      and (p_category is null or o.categories @> array[p_category])
      and (p_help is null or o.help_options @> array[p_help])
      and (p_status is null or o.status = p_status)
      and (p_q is null or length(trim(p_q)) = 0 or lower(o.name) like '%' || lower(trim(p_q)) || '%'
           or lower(coalesce(o.city, '')) like '%' || lower(trim(p_q)) || '%'
           or lower(coalesce(o.district, '')) like '%' || lower(trim(p_q)) || '%'
           or lower(coalesce(o.pincode, '')) = lower(trim(p_q)))
  )
  select * from base
  where p_radius_km is null or (distance_km is not null and distance_km <= p_radius_km)
  order by
    case when p_sort = 'nearest' then distance_km end asc nulls last,
    case when p_sort = 'recent' then created_at end desc,
    case when status = 'verified' then 0 else 1 end,
    lower(name), id
  limit least(greatest(p_limit, 1), 50) offset greatest(p_offset, 0);
$$;
grant execute on function public.seva_search(text, text, text, text, text, text, text, text, double precision, double precision, double precision, text, int, int) to anon, authenticated;

-- Facet list for the location filter: one level at a time (state -> district -> city), with counts.
create function public.seva_facets(p_level text, p_country text default 'IN', p_state text default null, p_district text default null)
returns table (name text, n bigint)
language sql stable set search_path = public as $$
  select v as name, count(*) as n from (
    select case p_level when 'country' then o.country when 'state' then o.state when 'district' then o.district when 'city' then o.city end as v
    from public.seva_orgs o
    where o.merged_into is null and o.status in ('listed', 'pending', 'verified')
      and (p_level = 'country' or o.country = p_country)
      and (p_level in ('country', 'state') or o.state = p_state)
      and (p_level in ('country', 'state', 'district') or o.district = p_district)
  ) s where v is not null and v <> '' group by v order by count(*) desc, v limit 200;
$$;
grant execute on function public.seva_facets(text, text, text, text) to anon, authenticated;

-- 11. Representatives: apply / claim / edit
create function public.seva_submit_application(p_kind text, p_org uuid, p_payload jsonb, p_documents text[], p_note text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_uid uuid := (select auth.uid()); d text;
begin
  if v_uid is null then raise exception 'sign in required' using errcode = '28000'; end if;
  if p_kind not in ('register', 'claim') then raise exception 'bad kind'; end if;
  if p_kind = 'claim' and not exists (select 1 from public.seva_orgs where id = p_org and merged_into is null and status in ('listed', 'pending', 'verified')) then
    raise exception 'organisation not found';
  end if;
  -- documents must live in the caller's own folder of the private bucket
  foreach d in array coalesce(p_documents, '{}') loop
    if split_part(d, '/', 1) <> v_uid::text then raise exception 'document path not allowed'; end if;
  end loop;
  if p_kind = 'register' and (coalesce(p_payload ->> 'name', '') = '') then raise exception 'name required'; end if;
  insert into public.seva_applications (user_id, kind, org_id, payload, documents, applicant_note)
  values (v_uid, p_kind, case when p_kind = 'claim' then p_org end, coalesce(p_payload, '{}'), coalesce(p_documents, '{}'), p_note)
  returning id into v_id;
  return v_id;
end $$;

-- Fields a representative may change at once vs fields that need renewed admin approval.
create function public.seva_update_org(p_org uuid, p_patch jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  k text; v_material jsonb := '{}'::jsonb; v_free jsonb := '{}'::jsonb;
  free_text text[] := array['description', 'mission', 'help_note', 'requirements', 'address', 'city', 'district', 'state', 'pincode', 'hours', 'logo_url'];
  free_arr text[] := array['categories', 'services', 'activities', 'help_options', 'photos'];
  material text[] := array['name', 'org_type', 'phone', 'whatsapp', 'email', 'website', 'reg_number', 'reg_authority', 'darpan_id'];
begin
  if v_uid is null or not public.is_seva_manager(p_org) then raise exception 'not allowed' using errcode = '42501'; end if;
  for k in select jsonb_object_keys(p_patch) loop
    if k = any (material) then v_material := v_material || jsonb_build_object(k, p_patch -> k);
    elsif k = any (free_text) or k = any (free_arr) then v_free := v_free || jsonb_build_object(k, p_patch -> k);
    else raise exception 'field % cannot be edited here', k;
    end if;
  end loop;
  if v_free <> '{}'::jsonb then
    update public.seva_orgs set
      description = case when v_free ? 'description' then nullif(v_free ->> 'description', '') else description end,
      mission = case when v_free ? 'mission' then nullif(v_free ->> 'mission', '') else mission end,
      help_note = case when v_free ? 'help_note' then nullif(v_free ->> 'help_note', '') else help_note end,
      requirements = case when v_free ? 'requirements' then nullif(v_free ->> 'requirements', '') else requirements end,
      requirements_confirmed_on = case when v_free ? 'requirements' then current_date else requirements_confirmed_on end,
      address = case when v_free ? 'address' then nullif(v_free ->> 'address', '') else address end,
      city = case when v_free ? 'city' then nullif(v_free ->> 'city', '') else city end,
      district = case when v_free ? 'district' then nullif(v_free ->> 'district', '') else district end,
      state = case when v_free ? 'state' then nullif(v_free ->> 'state', '') else state end,
      pincode = case when v_free ? 'pincode' then nullif(v_free ->> 'pincode', '') else pincode end,
      hours = case when v_free ? 'hours' then nullif(v_free ->> 'hours', '') else hours end,
      logo_url = case when v_free ? 'logo_url' then nullif(v_free ->> 'logo_url', '') else logo_url end,
      categories = case when v_free ? 'categories' then array(select jsonb_array_elements_text(v_free -> 'categories')) else categories end,
      services = case when v_free ? 'services' then array(select jsonb_array_elements_text(v_free -> 'services')) else services end,
      activities = case when v_free ? 'activities' then array(select jsonb_array_elements_text(v_free -> 'activities')) else activities end,
      help_options = case when v_free ? 'help_options' then array(select jsonb_array_elements_text(v_free -> 'help_options')) else help_options end,
      photos = case when v_free ? 'photos' then array(select jsonb_array_elements_text(v_free -> 'photos')) else photos end,
      last_checked = current_date
    where id = p_org;
  end if;
  if v_material <> '{}'::jsonb then
    insert into public.seva_org_changes (org_id, user_id, patch) values (p_org, v_uid, v_material);
    return case when v_free <> '{}'::jsonb then 'saved_and_review' else 'review' end;
  end if;
  return 'saved';
end $$;

create function public.seva_report_org(p_org uuid, p_reason text, p_note text) returns void
language sql security definer set search_path = '' as $$
  insert into public.seva_reports (org_id, user_id, reason, note) values (p_org, (select auth.uid()), p_reason, p_note)
  on conflict do nothing;
$$;

-- 12. Admin actions (all check is_seva_admin inside)
create function public.seva_admin_guard() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_seva_admin() then raise exception 'admin only' using errcode = '42501'; end if;
end $$;

create function public.seva_admin_review_application(p_id uuid, p_approve boolean, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.seva_applications; v_org uuid;
begin
  perform public.seva_admin_guard();
  select * into a from public.seva_applications where id = p_id and status = 'submitted' for update;
  if not found then raise exception 'application not open'; end if;
  if p_approve then
    if a.kind = 'claim' then
      v_org := a.org_id;
      update public.seva_orgs set status = 'verified', last_checked = current_date where id = v_org;
    else
      insert into public.seva_orgs (name, org_type, description, categories, services, activities, help_options, requirements, requirements_confirmed_on,
        country, state, district, city, address, pincode, lat, lng, phone, whatsapp, email, website, reg_number, reg_authority, logo_url, photos,
        status, origin, sources, last_checked)
      values (a.payload ->> 'name', coalesce(a.payload ->> 'org_type', 'other'), nullif(a.payload ->> 'description', ''),
        coalesce(array(select jsonb_array_elements_text(a.payload -> 'categories')), '{}'),
        coalesce(array(select jsonb_array_elements_text(a.payload -> 'services')), '{}'),
        coalesce(array(select jsonb_array_elements_text(a.payload -> 'activities')), '{}'),
        coalesce(array(select jsonb_array_elements_text(a.payload -> 'help_options')), '{}'),
        nullif(a.payload ->> 'requirements', ''), case when coalesce(a.payload ->> 'requirements', '') <> '' then current_date end,
        coalesce(nullif(a.payload ->> 'country', ''), 'IN'), nullif(a.payload ->> 'state', ''), nullif(a.payload ->> 'district', ''),
        nullif(a.payload ->> 'city', ''), nullif(a.payload ->> 'address', ''), nullif(a.payload ->> 'pincode', ''),
        nullif(a.payload ->> 'lat', '')::double precision, nullif(a.payload ->> 'lng', '')::double precision,
        nullif(a.payload ->> 'phone', ''), nullif(a.payload ->> 'whatsapp', ''), nullif(a.payload ->> 'email', ''), nullif(a.payload ->> 'website', ''),
        nullif(a.payload ->> 'reg_number', ''), nullif(a.payload ->> 'reg_authority', ''), nullif(a.payload ->> 'logo_url', ''),
        coalesce(array(select jsonb_array_elements_text(a.payload -> 'photos')), '{}'),
        'verified', 'registered', jsonb_build_array(jsonb_build_object('name', 'Submitted by organisation representative, reviewed by Brij admins')), current_date)
      returning id into v_org;
    end if;
    insert into public.seva_org_managers (org_id, user_id) values (v_org, a.user_id) on conflict do nothing;
  end if;
  update public.seva_applications set status = case when p_approve then 'approved' else 'rejected' end, reviewer_note = p_note,
    reviewed_by = (select auth.uid()), reviewed_at = now() where id = p_id;
end $$;

create function public.seva_admin_review_change(p_id uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.seva_org_changes;
begin
  perform public.seva_admin_guard();
  select * into c from public.seva_org_changes where id = p_id and status = 'submitted' for update;
  if not found then raise exception 'change not open'; end if;
  if p_approve then
    update public.seva_orgs set
      name = coalesce(c.patch ->> 'name', name), org_type = coalesce(c.patch ->> 'org_type', org_type),
      phone = case when c.patch ? 'phone' then nullif(c.patch ->> 'phone', '') else phone end,
      whatsapp = case when c.patch ? 'whatsapp' then nullif(c.patch ->> 'whatsapp', '') else whatsapp end,
      email = case when c.patch ? 'email' then nullif(c.patch ->> 'email', '') else email end,
      website = case when c.patch ? 'website' then nullif(c.patch ->> 'website', '') else website end,
      reg_number = case when c.patch ? 'reg_number' then nullif(c.patch ->> 'reg_number', '') else reg_number end,
      reg_authority = case when c.patch ? 'reg_authority' then nullif(c.patch ->> 'reg_authority', '') else reg_authority end,
      darpan_id = case when c.patch ? 'darpan_id' then nullif(c.patch ->> 'darpan_id', '') else darpan_id end,
      last_checked = current_date
    where id = c.org_id;
  end if;
  update public.seva_org_changes set status = case when p_approve then 'approved' else 'rejected' end,
    reviewed_by = (select auth.uid()), reviewed_at = now() where id = p_id;
end $$;

create function public.seva_admin_set_status(p_org uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.seva_admin_guard();
  if p_status not in ('listed', 'pending', 'verified', 'rejected', 'suspended') then raise exception 'bad status'; end if;
  update public.seva_orgs set status = p_status where id = p_org;
end $$;

create function public.seva_admin_merge(p_duplicate uuid, p_into uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.seva_admin_guard();
  if p_duplicate = p_into then raise exception 'same record'; end if;
  update public.seva_orgs set merged_into = p_into where id = p_duplicate;
end $$;

create function public.seva_admin_resolve_report(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.seva_admin_guard();
  if p_status not in ('resolved', 'dismissed') then raise exception 'bad status'; end if;
  update public.seva_reports set status = p_status where id = p_id;
end $$;

-- Document access for reviewers: short-lived signed URLs are created by the app with the admin's own session (storage policy below).
revoke all on function
  public.seva_submit_application(text, uuid, jsonb, text[], text), public.seva_update_org(uuid, jsonb), public.seva_report_org(uuid, text, text),
  public.seva_admin_guard(), public.seva_admin_review_application(uuid, boolean, text), public.seva_admin_review_change(uuid, boolean),
  public.seva_admin_set_status(uuid, text), public.seva_admin_merge(uuid, uuid), public.seva_admin_resolve_report(uuid, text) from public;
grant execute on function
  public.seva_submit_application(text, uuid, jsonb, text[], text), public.seva_update_org(uuid, jsonb), public.seva_report_org(uuid, text, text),
  public.seva_admin_review_application(uuid, boolean, text), public.seva_admin_review_change(uuid, boolean),
  public.seva_admin_set_status(uuid, text), public.seva_admin_merge(uuid, uuid), public.seva_admin_resolve_report(uuid, text) to authenticated;

-- 13. Storage. seva-docs is PRIVATE: an applicant may add files only inside their own folder; only admins may read them.
--     seva-media is public (logos / photographs the organisation chose to publish); uploads only in the uploader's own folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('seva-docs', 'seva-docs', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png']),
  ('seva-media', 'seva-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
create policy seva_docs_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'seva-docs' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy seva_docs_admin_read on storage.objects for select to authenticated
  using (bucket_id = 'seva-docs' and public.is_seva_admin());
create policy seva_media_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'seva-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- 14. Seed categories (labels in English / Hindi / Gujarati / Hinglish).
insert into public.seva_categories (id, label, sort_order) values
  ('gau_seva', '{"en":"Gau Seva","hi":"गौ सेवा","gu":"ગૌ સેવા","hinglish":"Gau Seva"}', 10),
  ('animal_welfare', '{"en":"Animal Welfare","hi":"पशु कल्याण","gu":"પ્રાણી કલ્યાણ","hinglish":"Pashu Kalyan"}', 20),
  ('education', '{"en":"Education","hi":"शिक्षा","gu":"શિક્ષણ","hinglish":"Shiksha"}', 30),
  ('healthcare', '{"en":"Healthcare","hi":"स्वास्थ्य सेवा","gu":"આરોગ્ય સેવા","hinglish":"Swasthya Seva"}', 40),
  ('food', '{"en":"Food Distribution","hi":"अन्न वितरण","gu":"અન્ન વિતરણ","hinglish":"Anna Vitaran"}', 50),
  ('elderly', '{"en":"Elderly Care","hi":"वृद्ध सेवा","gu":"વૃદ્ધ સેવા","hinglish":"Vriddh Seva"}', 60),
  ('child', '{"en":"Child Welfare","hi":"बाल कल्याण","gu":"બાળ કલ્યાણ","hinglish":"Bal Kalyan"}', 70),
  ('disability', '{"en":"Disability Support","hi":"दिव्यांग सहायता","gu":"દિવ્યાંગ સહાય","hinglish":"Divyang Sahayata"}', 80),
  ('environment', '{"en":"Environment","hi":"पर्यावरण","gu":"પર્યાવરણ","hinglish":"Paryavaran"}', 90),
  ('women', '{"en":"Women Empowerment","hi":"महिला सशक्तिकरण","gu":"મહિલા સશક્તિકરણ","hinglish":"Mahila Sashaktikaran"}', 100),
  ('religious', '{"en":"Religious Seva","hi":"धार्मिक सेवा","gu":"ધાર્મિક સેવા","hinglish":"Dharmik Seva"}', 110),
  ('rural', '{"en":"Rural Development","hi":"ग्रामीण विकास","gu":"ગ્રામીણ વિકાસ","hinglish":"Gramin Vikas"}', 120),
  ('disaster', '{"en":"Disaster Relief","hi":"आपदा राहत","gu":"આપત્તિ રાહત","hinglish":"Aapda Rahat"}', 130),
  ('homeless', '{"en":"Homeless Support","hi":"बेघर सहायता","gu":"બેઘર સહાય","hinglish":"Beghar Sahayata"}', 140),
  ('water', '{"en":"Water Conservation","hi":"जल संरक्षण","gu":"જળ સંરક્ષણ","hinglish":"Jal Sanrakshan"}', 150),
  ('culture', '{"en":"Culture and Heritage","hi":"संस्कृति और धरोहर","gu":"સંસ્કૃતિ અને વારસો","hinglish":"Sanskriti aur Dharohar"}', 160),
  ('other', '{"en":"Other Social Services","hi":"अन्य सामाजिक सेवाएँ","gu":"અન્ય સામાજિક સેવાઓ","hinglish":"Anya Samajik Sevayein"}', 900)
on conflict (id) do nothing;
