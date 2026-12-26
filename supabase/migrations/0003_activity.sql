-- RŌUTE: runs, route ratings and condition reports. Run once in Supabase → SQL Editor, after 0002.
--
-- Runs and ratings are private: only the person who made them can read them, staff included.
-- Condition reports are shared with everyone who is signed in, but never with who reported them:
-- a report says where someone was and when, so other people only get it through route_conditions(),
-- which leaves the reporter out.

create table public.runs (
  owner uuid not null references auth.users on delete cascade default auth.uid(),
  id text not null check (char_length(id) between 1 and 40),
  at timestamptz not null,
  city text not null check (char_length(city) <= 20),
  activity text not null check (activity in ('run', 'ride')),
  trail_id text check (char_length(trail_id) <= 60),
  dest_id text check (char_length(dest_id) <= 60),
  distance_km numeric not null check (distance_km >= 0 and distance_km < 1000),
  minutes numeric not null check (minutes >= 0 and minutes < 100000),
  -- What the phone worked out from its own GPS. Fine for someone's own history; a server-side
  -- check is needed before it counts for a café or unlocks a reward.
  verified boolean not null default false,
  demo boolean not null default false,
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 2000),
  created_at timestamptz not null default now(),
  primary key (owner, id)
);
create index runs_newest on public.runs (owner, at desc);

create table public.route_ratings (
  owner uuid not null references auth.users on delete cascade default auth.uid(),
  id text not null check (char_length(id) between 1 and 40),
  at timestamptz not null,
  trail_id text not null check (char_length(trail_id) <= 60),
  dest_id text check (char_length(dest_id) <= 60),
  stars smallint not null check (stars between 1 and 5),
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 2000),
  created_at timestamptz not null default now(),
  primary key (owner, id)
);
create index route_ratings_newest on public.route_ratings (owner, at desc);

create table public.condition_reports (
  id uuid primary key,
  owner uuid not null references auth.users on delete cascade default auth.uid(),
  at timestamptz not null default now(),
  city text not null check (char_length(city) <= 20),
  trail_id text not null check (char_length(trail_id) <= 60),
  kind text not null check (kind in ('construction', 'closure', 'flooding', 'debris', 'lighting', 'crowded', 'other')),
  note text not null default '' check (char_length(note) <= 140),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  cleared_at timestamptz,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index condition_reports_active on public.condition_reports (expires_at) where cleared_at is null;
create index condition_reports_owner on public.condition_reports (owner, created_at);

create table public.condition_confirms (
  condition_id uuid not null references public.condition_reports on delete cascade,
  owner uuid not null references auth.users on delete cascade default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (condition_id, owner)
);

alter table public.runs enable row level security;
alter table public.route_ratings enable row level security;
alter table public.condition_reports enable row level security;
alter table public.condition_confirms enable row level security;

create policy "People read their own runs" on public.runs
  for select to authenticated using ((select auth.uid()) = owner);
create policy "People save their own runs" on public.runs
  for insert to authenticated with check ((select auth.uid()) = owner);
create policy "People delete their own runs" on public.runs
  for delete to authenticated using ((select auth.uid()) = owner);

create policy "People read their own ratings" on public.route_ratings
  for select to authenticated using ((select auth.uid()) = owner);
create policy "People save their own ratings" on public.route_ratings
  for insert to authenticated with check ((select auth.uid()) = owner);

-- Everyone else's reports come from route_conditions(), without the reporter.
create policy "Reporters and staff read a report" on public.condition_reports
  for select to authenticated using ((select auth.uid()) = owner or (select public.is_staff()));
create policy "People report as themselves" on public.condition_reports
  for insert to authenticated with check ((select auth.uid()) = owner);
create policy "Reporters and staff clear a report" on public.condition_reports
  for update to authenticated
  using ((select auth.uid()) = owner or (select public.is_staff()))
  with check ((select auth.uid()) = owner or (select public.is_staff()));

create policy "People read their own confirmations" on public.condition_confirms
  for select to authenticated using ((select auth.uid()) = owner);
create policy "People confirm someone else's report, once" on public.condition_confirms
  for insert to authenticated with check (
    (select auth.uid()) = owner
    and not exists (select 1 from public.condition_reports r where r.id = condition_id and r.owner = (select auth.uid()))
  );

-- Table rights on top of the policies. Nothing for signed-out visitors, and people never send the
-- owner, the dates the server keeps, or a change to a report other than clearing it.
revoke all on public.runs, public.route_ratings, public.condition_reports, public.condition_confirms from anon, authenticated;
grant select, delete on public.runs to authenticated;
grant insert (id, at, city, activity, trail_id, dest_id, distance_km, minutes, verified, demo, data) on public.runs to authenticated;
grant select on public.route_ratings to authenticated;
grant insert (id, at, trail_id, dest_id, stars, data) on public.route_ratings to authenticated;
grant select on public.condition_reports to authenticated;
grant insert (id, at, city, trail_id, kind, note, lat, lng) on public.condition_reports to authenticated;
grant update (cleared_at) on public.condition_reports to authenticated;
grant select on public.condition_confirms to authenticated;
grant insert (condition_id) on public.condition_confirms to authenticated;

-- Dates and limits are set here, never trusted from the browser. A report sent late (the phone was
-- offline) keeps the time it was made, so it still expires on time. The days per kind match
-- CONDITION_KINDS in src/community.js.
create function public.condition_report_rules() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.cleared_at := coalesce(old.cleared_at, now());
    return new;
  end if;
  if (select count(*) from public.condition_reports where owner = new.owner and created_at > now() - interval '1 day') >= 20 then
    raise exception 'Too many reports today' using errcode = 'P0001';
  end if;
  new.at := least(coalesce(new.at, now()), now());
  new.created_at := now();
  new.expires_at := new.at + make_interval(days => case new.kind
    when 'construction' then 30 when 'closure' then 14 when 'flooding' then 5 when 'debris' then 7
    when 'lighting' then 14 when 'crowded' then 1 else 7 end);
  return new;
end;
$$;
create trigger condition_reports_rules before insert or update on public.condition_reports
  for each row execute function public.condition_report_rules();

-- Every report that still matters, plus all of your own (they count towards your points).
-- Security definer so it can read other people's reports; it returns no reporter.
create function public.route_conditions()
returns table (id uuid, at timestamptz, city text, trail_id text, kind text, note text, lat double precision, lng double precision,
  cleared_at timestamptz, mine boolean, confirms bigint, confirmed boolean)
language sql stable security definer set search_path = ''
as $$
  select r.id, r.at, r.city, r.trail_id, r.kind, r.note, r.lat, r.lng, r.cleared_at,
    r.owner = (select auth.uid()),
    (select count(*) from public.condition_confirms c where c.condition_id = r.id),
    exists (select 1 from public.condition_confirms c where c.condition_id = r.id and c.owner = (select auth.uid()))
  from public.condition_reports r
  where r.owner = (select auth.uid()) or (r.cleared_at is null and r.expires_at > now())
  order by r.at desc
  limit 500;
$$;
revoke execute on function public.route_conditions() from public, anon;
grant execute on function public.route_conditions() to authenticated;
