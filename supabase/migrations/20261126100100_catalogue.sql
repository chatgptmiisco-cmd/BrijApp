-- Phase 04 / migration 2: versioned route catalogue. Public read of PUBLISHED rows only.
-- Real routes and geometry come only from a reviewed survey; seed data is clearly synthetic.

create table public.routes (
  id                 uuid primary key default gen_random_uuid(),
  slug               text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
  region             text not null check (length(region) between 1 and 80),
  status             text not null default 'draft' check (status in ('draft', 'in_review', 'published', 'retired')),
  current_version_id uuid,
  is_synthetic       boolean not null default false,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create trigger routes_updated before update on public.routes
  for each row execute function public.set_updated_at();

create table public.route_versions (
  id               uuid primary key default gen_random_uuid(),
  route_id         uuid not null references public.routes (id) on delete cascade,
  version          integer not null check (version >= 1),
  status           text not null default 'draft' check (status in ('draft', 'in_review', 'published', 'retired')),
  name_hi          text not null,
  name_en          text not null,
  length_m_min     integer check (length_m_min is null or length_m_min > 0),
  length_m_max     integer check (length_m_max is null or length_m_max > 0),
  geometry_geojson jsonb,
  source           text,
  reviewed_by      text,
  accessibility_hi text,
  accessibility_en text,
  published_at     timestamptz,
  created_at       timestamptz not null default now(),
  unique (route_id, version),
  unique (id, route_id),
  check (length_m_min is null or length_m_max is null or length_m_min <= length_m_max),
  check (status <> 'published' or published_at is not null)
);

-- Only one current version per route; it must belong to that route and be published.
alter table public.routes
  add constraint routes_current_version_fk
  foreign key (current_version_id, id) references public.route_versions (id, route_id)
  deferrable initially deferred;

create function public.check_current_version_published() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.current_version_id is not null and not exists (
    select 1 from public.route_versions v
     where v.id = new.current_version_id and v.route_id = new.id and v.status = 'published') then
    raise exception 'current_version_id must reference a published version of this route';
  end if;
  return new;
end $$;
create trigger routes_current_version_check
  before insert or update of current_version_id on public.routes
  for each row execute function public.check_current_version_published();

alter table public.routes enable row level security;
alter table public.route_versions enable row level security;
create policy routes_public_read on public.routes
  for select to anon, authenticated using (status = 'published');
create policy route_versions_public_read on public.route_versions
  for select to anon, authenticated using (status = 'published');
-- No write policies: the catalogue changes only through audited service-role import workflows.
