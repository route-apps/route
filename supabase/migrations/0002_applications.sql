-- RŌUTE: business applications and approved venues. Run once in Supabase → SQL Editor, after 0001.
--
-- A business applies with its own RŌUTE account. It can see only its own application, and can edit
-- it only when staff asked for more info or declined it. Only staff decide, through
-- decide_application(), which also puts the venue on the map and makes the account a business account.
-- Approved venues are public: everyone's map reads them, signed in or not.

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null unique references auth.users on delete cascade default auth.uid(),
  status text not null default 'pending' check (status in ('pending', 'info', 'approved', 'rejected')),
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 20000),
  note text check (char_length(note) <= 300),
  venue_id text,
  history jsonb not null default '[]'::jsonb,
  submitted_at timestamptz not null default now(),
  decided_at timestamptz,
  updated_at timestamptz not null default now()
);

create table public.venues (
  id text primary key check (char_length(id) <= 60),
  app_id uuid not null unique references public.applications on delete cascade,
  city text not null,
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 20000),
  created_at timestamptz not null default now()
);

alter table public.applications enable row level security;
alter table public.venues enable row level security;

create policy "Applicants read their own application" on public.applications
  for select to authenticated using ((select auth.uid()) = owner);
create policy "Staff read every application" on public.applications
  for select to authenticated using ((select public.is_staff()));
create policy "People apply once, as themselves" on public.applications
  for insert to authenticated with check ((select auth.uid()) = owner and status = 'pending');
create policy "Applicants resubmit after info was asked for or it was declined" on public.applications
  for update to authenticated
  using ((select auth.uid()) = owner and status in ('info', 'rejected'))
  with check ((select auth.uid()) = owner and status = 'pending');

create policy "Everyone sees approved venues" on public.venues for select to anon, authenticated using (true);

-- Table rights on top of the policies. Applicants send only the form; status, notes, the venue and
-- history are set by staff or by the triggers below.
revoke all on public.applications from anon, authenticated;
grant select on public.applications to authenticated;
grant insert (data) on public.applications to authenticated;
grant update (data, status) on public.applications to authenticated;
revoke all on public.venues from anon, authenticated;
grant select on public.venues to anon, authenticated;

-- Keep the history and dates honest: written here, never trusted from the browser.
create function public.application_history() returns trigger
language plpgsql set search_path = ''
as $$
declare
  label text;
begin
  new.updated_at := now();
  if tg_op = 'INSERT' then
    new.status := 'pending';
    new.note := null;
    new.venue_id := null;
    new.decided_at := null;
    new.submitted_at := now();
    new.history := jsonb_build_array(jsonb_build_object('at', now(), 'what', 'Submitted'));
  elsif new.status is distinct from old.status then
    if new.status = 'pending' then
      new.submitted_at := now();
      label := 'Resubmitted';
    else
      new.decided_at := now();
      label := case new.status when 'info' then 'More info needed' when 'approved' then 'Approved' else 'Not approved' end
        || coalesce(': ' || nullif(new.note, ''), '');
    end if;
    new.history := old.history || jsonb_build_array(jsonb_build_object('at', now(), 'what', label));
  end if;
  return new;
end;
$$;
create trigger applications_history before insert or update on public.applications
  for each row execute function public.application_history();

-- Staff decision. Approving publishes the venue (built by the review screen) and makes the
-- applicant a business account; anything else takes the venue off the map again.
create function public.decide_application(p_id uuid, p_status text, p_note text, p_pos jsonb, p_venue jsonb)
returns public.applications
language plpgsql security definer set search_path = ''
as $$
declare
  a public.applications;
  vid text;
begin
  if not public.is_staff() then
    raise exception 'Only RŌUTE staff can decide applications' using errcode = '42501';
  end if;
  if p_status not in ('info', 'approved', 'rejected') then
    raise exception 'Unknown decision %', p_status;
  end if;

  update public.applications
     set status = p_status,
         note = nullif(left(trim(coalesce(p_note, '')), 300), ''),
         data = case when p_pos is null then data else jsonb_set(data, '{pos}', p_pos) end
   where id = p_id
  returning * into a;
  if a.id is null then
    raise exception 'Application not found';
  end if;

  if p_status = 'approved' then
    if p_venue is null or jsonb_typeof(p_venue) <> 'object' or coalesce(p_venue ->> 'id', '') = '' then
      raise exception 'Approving needs the venue details';
    end if;
    vid := coalesce(a.venue_id, left(p_venue ->> 'id', 60));
    insert into public.venues (id, app_id, city, data)
    values (vid, a.id, a.data ->> 'city', p_venue || jsonb_build_object('id', vid, 'appId', a.id))
    on conflict (app_id) do update set city = excluded.city, data = excluded.data;
    update public.applications set venue_id = vid where id = a.id returning * into a;
    update public.profiles set role = 'business', city = a.data ->> 'city' where id = a.owner and role in ('user', 'business');
  else
    delete from public.venues where app_id = a.id;
    update public.profiles set role = 'user' where id = a.owner and role = 'business';
  end if;
  return a;
end;
$$;
revoke execute on function public.decide_application(uuid, text, text, jsonb, jsonb) from public, anon;
grant execute on function public.decide_application(uuid, text, text, jsonb, jsonb) to authenticated;
