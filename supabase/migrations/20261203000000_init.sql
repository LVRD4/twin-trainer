-- Twin Trainer: first schema.
-- Organizations (customer companies) have profiles (trainees, leaders, admins).
-- Machines and their scenarios can be shared (org_id null) or belong to one organization.
-- Every run stores its score, the metrics behind it, and every click as run_events,
-- so the scoring formula can change later and old runs can be re-scored.

create extension if not exists pgcrypto;

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  org_id uuid not null references public.organizations (id),
  display_name text,
  role text not null default 'trainee' check (role in ('trainee', 'leader', 'admin')),
  created_at timestamptz not null default now()
);

create table public.machines (
  id uuid primary key default gen_random_uuid(),
  org_id uuid references public.organizations (id),
  slug text not null unique,
  name text not null,
  created_at timestamptz not null default now()
);

create table public.modules (
  id uuid primary key default gen_random_uuid(),
  machine_id uuid not null references public.machines (id) on delete cascade,
  title text not null,
  sort int not null default 0
);

create table public.scenarios (
  id uuid primary key default gen_random_uuid(),
  org_id uuid references public.organizations (id),
  machine_id uuid not null references public.machines (id) on delete cascade,
  code text not null,
  title text not null,
  status text not null default 'draft' check (status in ('draft', 'published', 'retired')),
  data jsonb not null,
  version int not null default 1,
  updated_at timestamptz not null default now()
);
create unique index scenarios_code_uniq on public.scenarios (machine_id, code, coalesce(org_id, '00000000-0000-0000-0000-000000000000'::uuid));

create table public.runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  org_id uuid not null references public.organizations (id),
  scenario_id uuid references public.scenarios (id) on delete set null,
  scenario_code text not null,
  guided boolean not null default false,
  score int not null check (score between 0 and 100),
  pass boolean not null,
  secs int not null default 0,
  metrics jsonb not null,
  created_at timestamptz not null default now()
);
create index runs_org_idx on public.runs (org_id, created_at desc);
create index runs_user_idx on public.runs (user_id, created_at desc);

create table public.run_events (
  id bigint generated always as identity primary key,
  run_id uuid not null references public.runs (id) on delete cascade,
  t_ms int not null,
  step_id text,
  type text not null,
  payload jsonb not null default '{}'::jsonb
);
create index run_events_run_idx on public.run_events (run_id, t_ms);

-- Helpers. security definer so policies can read the caller's profile without recursion.
create or replace function public.my_org() returns uuid
language sql stable security definer set search_path = public as $$
  select org_id from public.profiles where id = auth.uid()
$$;

create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

-- New sign-ups get a profile. They join the org named in their sign-up metadata (org_slug), else "demo".
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  target uuid;
begin
  select id into target from public.organizations
   where slug = coalesce(new.raw_user_meta_data ->> 'org_slug', 'demo');
  if target is null then
    select id into target from public.organizations where slug = 'demo';
  end if;
  insert into public.profiles (id, org_id, display_name)
  values (new.id, target, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Row level security
alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.machines enable row level security;
alter table public.modules enable row level security;
alter table public.scenarios enable row level security;
alter table public.runs enable row level security;
alter table public.run_events enable row level security;

create policy "see my org" on public.organizations
  for select to authenticated using (id = public.my_org());

create policy "see myself, leaders see their org" on public.profiles
  for select to authenticated
  using (id = auth.uid() or (org_id = public.my_org() and public.my_role() in ('leader', 'admin')));

create policy "rename myself only" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid() and role = public.my_role() and org_id = public.my_org());

create policy "see shared and my org's machines" on public.machines
  for select to authenticated using (org_id is null or org_id = public.my_org());

create policy "see modules of visible machines" on public.modules
  for select to authenticated
  using (exists (select 1 from public.machines m where m.id = machine_id and (m.org_id is null or m.org_id = public.my_org())));

create policy "see published scenarios, leaders see drafts" on public.scenarios
  for select to authenticated
  using ((org_id is null or org_id = public.my_org())
         and (status = 'published' or public.my_role() in ('leader', 'admin')));

create policy "admins write their org's scenarios" on public.scenarios
  for all to authenticated
  using (org_id = public.my_org() and public.my_role() = 'admin')
  with check (org_id = public.my_org() and public.my_role() = 'admin');

create policy "save my own runs" on public.runs
  for insert to authenticated
  with check (user_id = auth.uid() and org_id = public.my_org());

create policy "see my runs, leaders see their org" on public.runs
  for select to authenticated
  using (user_id = auth.uid() or (org_id = public.my_org() and public.my_role() in ('leader', 'admin')));

create policy "save events on my runs" on public.run_events
  for insert to authenticated
  with check (exists (select 1 from public.runs r where r.id = run_id and r.user_id = auth.uid()));

create policy "see events of visible runs" on public.run_events
  for select to authenticated
  using (exists (select 1 from public.runs r where r.id = run_id
                 and (r.user_id = auth.uid() or (r.org_id = public.my_org() and public.my_role() in ('leader', 'admin')))));

-- The demo organization every new sign-up joins until real customers exist.
insert into public.organizations (slug, name) values ('demo', 'Demo Print Co.');
