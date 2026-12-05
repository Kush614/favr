-- Favr core schema: profiles, groups, members, favors, settlements, requests.
-- Access rule: a user reads and writes only rows for groups they belong to.

create schema if not exists private;

-- ---------------------------------------------------------------- tables

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 24),
  avatar_emoji text not null default '🦩',
  created_at timestamptz not null default now()
);

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  invite_code text not null unique check (invite_code ~ '^[A-Z2-9]{6}$'),
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now()
);

create table public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index group_members_user_idx on public.group_members (user_id);

create table public.favors (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  doer_id uuid not null references public.profiles (id),
  receiver_id uuid not null references public.profiles (id),
  description text not null check (char_length(description) between 1 and 200),
  value_favrs integer not null check (value_favrs between 1 and 10000),
  value_reason text,
  value_source_url text,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'declined')),
  card_image_url text,
  created_by uuid not null references public.profiles (id) default auth.uid(),
  created_at timestamptz not null default now(),
  check (doer_id <> receiver_id)
);
create index favors_group_idx on public.favors (group_id, created_at desc);

create table public.settlements (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  from_id uuid not null references public.profiles (id),
  to_id uuid not null references public.profiles (id),
  amount_favrs integer not null check (amount_favrs between 1 and 100000),
  method text not null check (method in ('favor', 'cash', 'agent')),
  note text,
  created_at timestamptz not null default now(),
  check (from_id <> to_id)
);
create index settlements_group_idx on public.settlements (group_id, created_at desc);

create table public.requests (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  requester_id uuid not null references public.profiles (id) default auth.uid(),
  text text not null check (char_length(text) between 1 and 200),
  status text not null default 'open' check (status in ('open', 'claimed', 'done')),
  claimed_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);
create index requests_group_idx on public.requests (group_id, created_at desc);

-- -------------------------------------------------------------- helpers
-- security definer so policies on group_members do not recurse.

create or replace function private.is_member(gid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.group_members m
    where m.group_id = gid and m.user_id = auth.uid()
  );
$$;

create or replace function private.shares_group(other uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.group_members a
    join public.group_members b on a.group_id = b.group_id
    where a.user_id = auth.uid() and b.user_id = other
  );
$$;

create or replace function private.both_members(gid uuid, a uuid, b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select (select count(*) from public.group_members m
          where m.group_id = gid and m.user_id in (a, b)) = 2;
$$;

grant usage on schema private to authenticated;
grant execute on all functions in schema private to authenticated;

-- ------------------------------------------------------------------ RLS

alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.favors enable row level security;
alter table public.settlements enable row level security;
alter table public.requests enable row level security;

-- profiles: see yourself and anyone you share a group with; edit only yourself.
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.shares_group(id));
create policy profiles_insert on public.profiles for insert to authenticated
  with check (id = (select auth.uid()));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- groups: members read. Creating and joining go through the RPCs below.
create policy groups_select on public.groups for select to authenticated
  using (private.is_member(id));

-- group_members: members see the roster of their groups.
create policy members_select on public.group_members for select to authenticated
  using (private.is_member(group_id));

-- favors: members read. Insert only as yourself, between two members.
-- A favor logged by its receiver is confirmed on creation (the receiver is
-- the one who confirms); anything else starts pending. Status changes go
-- through respond_favor().
create policy favors_select on public.favors for select to authenticated
  using (private.is_member(group_id));
create policy favors_insert on public.favors for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and (select auth.uid()) in (doer_id, receiver_id)
    and private.both_members(group_id, doer_id, receiver_id)
    and card_image_url is null
    and (status = 'pending' or (status = 'confirmed' and receiver_id = (select auth.uid())))
  );

-- settlements: members read; either party can record one.
create policy settlements_select on public.settlements for select to authenticated
  using (private.is_member(group_id));
create policy settlements_insert on public.settlements for insert to authenticated
  with check (
    (select auth.uid()) in (from_id, to_id)
    and private.both_members(group_id, from_id, to_id)
  );

-- requests: members read and ask; claiming and finishing go through RPCs.
create policy requests_select on public.requests for select to authenticated
  using (private.is_member(group_id));
create policy requests_insert on public.requests for insert to authenticated
  with check (
    requester_id = (select auth.uid())
    and private.is_member(group_id)
    and status = 'open' and claimed_by is null
  );

-- ----------------------------------------------------------------- RPCs

create or replace function public.create_group(group_name text)
returns public.groups language plpgsql security definer set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text;
  g public.groups;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.groups where invite_code = code);
  end loop;
  insert into public.groups (name, invite_code, created_by)
    values (trim(group_name), code, auth.uid()) returning * into g;
  insert into public.group_members (group_id, user_id) values (g.id, auth.uid());
  return g;
end $$;

create or replace function public.join_group(code text)
returns public.groups language plpgsql security definer set search_path = '' as $$
declare g public.groups;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into g from public.groups where invite_code = upper(trim(code));
  if g.id is null then raise exception 'No group with that code' using errcode = 'P0002'; end if;
  insert into public.group_members (group_id, user_id) values (g.id, auth.uid())
    on conflict do nothing;
  return g;
end $$;

-- Only the receiver of a pending favor can confirm or decline it.
create or replace function public.respond_favor(favor_id uuid, accept boolean)
returns public.favors language plpgsql security definer set search_path = '' as $$
declare f public.favors;
begin
  update public.favors
     set status = case when accept then 'confirmed' else 'declined' end
   where id = favor_id and receiver_id = auth.uid() and status = 'pending'
  returning * into f;
  if f.id is null then raise exception 'Only the receiver can confirm a pending favor'; end if;
  return f;
end $$;

create or replace function public.claim_request(request_id uuid)
returns public.requests language plpgsql security definer set search_path = '' as $$
declare r public.requests;
begin
  update public.requests set status = 'claimed', claimed_by = auth.uid()
   where id = request_id and status = 'open' and requester_id <> auth.uid()
     and private.is_member(group_id)
  returning * into r;
  if r.id is null then raise exception 'That request is no longer open'; end if;
  return r;
end $$;

create or replace function public.complete_request(request_id uuid)
returns public.requests language plpgsql security definer set search_path = '' as $$
declare r public.requests;
begin
  update public.requests set status = 'done'
   where id = request_id and status = 'claimed'
     and auth.uid() in (requester_id, claimed_by)
  returning * into r;
  if r.id is null then raise exception 'Only the asker or helper can finish this'; end if;
  return r;
end $$;

revoke execute on function public.create_group(text), public.join_group(text),
  public.respond_favor(uuid, boolean), public.claim_request(uuid),
  public.complete_request(uuid) from public, anon;
grant execute on function public.create_group(text), public.join_group(text),
  public.respond_favor(uuid, boolean), public.claim_request(uuid),
  public.complete_request(uuid) to authenticated;

-- ------------------------------------------------------------- realtime

alter publication supabase_realtime add table
  public.favors, public.settlements, public.requests, public.group_members;
