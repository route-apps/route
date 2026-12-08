-- RŌUTE: accounts. Run once in Supabase → SQL Editor (paste the whole file, then Run).
--
-- Every sign-up gets a row in public.profiles, made by a trigger from what the sign-up form sends.
-- People can read and edit their own name, city and details. They can never change their own role,
-- so nobody can make themselves staff or a business from the browser.
--
-- To make someone RŌUTE staff (opens the review console), run this here after they've signed up:
--   update public.profiles set role = 'admin'
--   where id = (select id from auth.users where email = 'their@email.com');

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  role text not null default 'user' check (role in ('user', 'coach', 'business', 'admin')),
  name text not null default '' check (char_length(name) <= 60),
  city text check (char_length(city) <= 20),
  coach_id text unique,
  details jsonb not null default '{}'::jsonb check (pg_column_size(details) <= 16000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- True when the signed-in person is RŌUTE staff. Security definer so it can read profiles
-- without going through the policies below (which would loop).
create function public.is_staff() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin');
$$;
revoke execute on function public.is_staff() from public, anon;
grant execute on function public.is_staff() to authenticated;

create policy "People read their own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "Staff read every profile" on public.profiles
  for select to authenticated using ((select public.is_staff()));
create policy "People update their own profile" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Table rights on top of the policies: signed-out visitors get nothing; signed-in people may read,
-- and may change only these three columns. Rows are created by the trigger, never from the browser.
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (name, city, details) on public.profiles to authenticated;

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Make the profile when someone signs up. Only "user" or "coach" can come from the form;
-- coaches still need verifying before paid classes, which is a separate step.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  r text := case when m ->> 'role' = 'coach' then 'coach' else 'user' end;
  d jsonb := case when jsonb_typeof(m -> 'details') = 'object' and pg_column_size(m -> 'details') <= 16000 then m -> 'details' else '{}'::jsonb end;
begin
  insert into public.profiles (id, role, name, city, coach_id, details)
  values (
    new.id,
    r,
    left(coalesce(m ->> 'name', ''), 60),
    left(m ->> 'city', 20),
    case when r = 'coach' then
      coalesce(nullif(left(trim(both '-' from regexp_replace(lower(split_part(new.email, '@', 1)), '[^a-z0-9]+', '-', 'g')), 24), ''), 'coach')
      || '-' || left(replace(new.id::text, '-', ''), 5)
    end,
    d
  );
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
