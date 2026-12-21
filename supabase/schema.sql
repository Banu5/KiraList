-- KiraList: accounts and sync.
-- Paste this whole file into the Supabase SQL Editor and press Run. It is safe to run again.
--
-- How it works
--   A notebook has two seats. The app calls them 'banis' (first page) and 'hex' (second page);
--   those are only seat keys, the names people see come from their profiles.
--   Every task, event, project, goal and so on is one row in kira.items.
--   A row is visible to both people when it is shared, otherwise only to its owner.
--   The tables live in a schema the web API cannot reach. The app can only call the kl_ functions
--   below, and each of those checks who is asking.

create schema if not exists kira;
revoke all on schema kira from public, anon, authenticated;

create table if not exists kira.notebooks (
  id uuid primary key default gen_random_uuid(),
  rev bigint not null default 0,            -- goes up by one with every write, so clients can ask "what is new since"
  invite text unique,                       -- null while both seats are taken
  created_at timestamptz not null default now()
);

create table if not exists kira.members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  notebook_id uuid not null references kira.notebooks (id) on delete cascade,
  seat text not null check (seat in ('banis', 'hex')),
  profile jsonb not null default '{}',
  rev bigint not null default 0,
  joined_at timestamptz not null default now(),
  unique (notebook_id, seat)
);

create table if not exists kira.items (
  notebook_id uuid not null references kira.notebooks (id) on delete cascade,
  id text not null check (length(id) between 1 and 64),
  kind text not null check (kind in ('task', 'event', 'project', 'goal', 'focus', 'activity', 'notice', 'achievement')),
  owner uuid not null,
  shared boolean not null default false,
  was_shared boolean not null default false, -- the partner may still hold a copy that has to be taken back
  data jsonb not null default '{}',
  deleted boolean not null default false,
  rev bigint not null,
  updated_at timestamptz not null default now(),
  primary key (notebook_id, id)
);
create index if not exists items_by_rev on kira.items (notebook_id, rev);

-- A second lock on the door: even if the schema were exposed by mistake, no rows would come out.
alter table kira.notebooks enable row level security;
alter table kira.members enable row level security;
alter table kira.items enable row level security;
revoke all on all tables in schema kira from public, anon, authenticated;

/* ---------- helpers, not reachable from the app ---------- */

create or replace function kira.me() returns uuid
language plpgsql stable set search_path = '' as $$
declare v uuid := auth.uid();
begin
  if v is null then raise exception 'signed_out' using errcode = '42501'; end if;
  return v;
end $$;

create or replace function kira.new_code() returns text
language sql volatile set search_path = '' as $$
  select upper(substr(x, 1, 4) || '-' || substr(x, 5, 4) || '-' || substr(x, 9, 4))
  from (select replace(gen_random_uuid()::text, '-', '') as x) t
$$;

-- Taking the next number also locks the notebook, so writes are numbered in the order they become visible.
create or replace function kira.bump(p_notebook uuid) returns bigint
language sql volatile set search_path = '' as $$
  update kira.notebooks set rev = rev + 1 where id = p_notebook returning rev
$$;

create or replace function kira.check_profile(p jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
begin
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'bad_profile'; end if;
  if octet_length(p::text) > 300000 then raise exception 'too_large'; end if;
  return p;
end $$;

-- Used when someone moves to the other seat: only fields that hold a person are touched, never titles or text.
create or replace function kira.swap_seats(j jsonb, p_person boolean default false) returns jsonb
language plpgsql immutable set search_path = '' as $$
begin
  case jsonb_typeof(j)
    when 'string' then
      if p_person and j = '"banis"'::jsonb then return '"hex"'::jsonb; end if;
      if p_person and j = '"hex"'::jsonb then return '"banis"'::jsonb; end if;
      return j;
    when 'array' then
      return coalesce((select jsonb_agg(kira.swap_seats(e, p_person) order by n) from jsonb_array_elements(j) with ordinality as t (e, n)), '[]'::jsonb);
    when 'object' then
      return coalesce((select jsonb_object_agg(k, kira.swap_seats(v, k in ('owner', 'assignees', 'members', 'user', 'to', 'completedBy', 'trackingUser', 'author', 'assignee'))) from jsonb_each(j) as t (k, v)), '{}'::jsonb);
    else
      return j;
  end case;
end $$;

-- Takes one person out of a shared notebook. What was shared stays with the one who remains.
create or replace function kira.vacate(p_user uuid, p_notebook uuid) returns void
language plpgsql volatile set search_path = '' as $$
declare
  v_rev bigint := kira.bump(p_notebook);
  v_other uuid;
begin
  select user_id into v_other from kira.members where notebook_id = p_notebook and user_id <> p_user;
  delete from kira.items where notebook_id = p_notebook and owner = p_user and not shared and not was_shared;
  update kira.items set deleted = true, data = '{}', rev = v_rev, updated_at = now()
    where notebook_id = p_notebook and owner = p_user and not shared;
  update kira.items set owner = v_other where notebook_id = p_notebook and owner = p_user and shared;
  update kira.notebooks set invite = kira.new_code() where id = p_notebook;
end $$;

/* ---------- what the app can call ---------- */

-- Everything new since p_since. Null when this account has no notebook yet.
create or replace function public.kl_pull(p_since bigint default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := kira.me();
  m kira.members;
  n kira.notebooks;
begin
  select * into m from kira.members where user_id = v_me;
  if not found then return null; end if;
  select * into n from kira.notebooks where id = m.notebook_id;
  return jsonb_build_object(
    'notebook', n.id,
    'rev', n.rev,
    'seat', m.seat,
    'invite', n.invite,
    'seats', (select jsonb_agg(seat order by seat) from kira.members where notebook_id = n.id),
    'profiles', coalesce((select jsonb_object_agg(seat, profile) from kira.members where notebook_id = n.id and rev > p_since), '{}'::jsonb),
    'items', coalesce((
      select jsonb_agg(
        case when i.deleted or not (i.shared or i.owner = v_me)
          then jsonb_build_object('id', i.id, 'kind', i.kind, 'rev', i.rev, 'gone', true)
          else jsonb_build_object('id', i.id, 'kind', i.kind, 'rev', i.rev, 'data', i.data) end
        order by i.rev)
      from kira.items i
      where i.notebook_id = n.id and i.rev > p_since
        and (i.shared or i.owner = v_me or i.was_shared)
        and (p_since > 0 or (not i.deleted and (i.shared or i.owner = v_me)))
    ), '[]'::jsonb)
  );
end $$;

-- Writes a batch. Each change carries the version it was based on; if someone else got there first
-- the current row comes back as a conflict, and the app merges the two and tries again.
create or replace function public.kl_push(p_changes jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_me uuid := kira.me();
  m kira.members;
  c jsonb;
  r kira.items;
  v_found boolean;
  v_rev bigint;
  v_owner uuid;
  v_shared boolean;
  v_out jsonb := '[]';
begin
  if jsonb_typeof(p_changes) <> 'array' or jsonb_array_length(p_changes) > 500 then raise exception 'bad_batch'; end if;
  select * into m from kira.members where user_id = v_me;
  if not found then raise exception 'no_notebook'; end if;
  v_rev := kira.bump(m.notebook_id);

  for c in select e from jsonb_array_elements(p_changes) as t (e) loop
    select * into r from kira.items where notebook_id = m.notebook_id and id = c ->> 'id';
    v_found := found;

    if v_found and not (r.shared or r.owner = v_me) then
      v_out := v_out || jsonb_build_object('id', c ->> 'id', 'status', 'denied');
      continue;
    end if;
    if v_found and r.rev <> coalesce((c ->> 'base')::bigint, 0) then
      v_out := v_out || (jsonb_build_object('id', r.id, 'kind', r.kind, 'status', 'conflict', 'rev', r.rev)
        || case when r.deleted then '{"gone": true}'::jsonb else jsonb_build_object('data', r.data) end);
      continue;
    end if;

    if coalesce((c ->> 'gone')::boolean, false) then
      update kira.items set deleted = true, data = '{}', rev = v_rev, updated_at = now()
        where notebook_id = m.notebook_id and id = c ->> 'id';
      v_out := v_out || jsonb_build_object('id', c ->> 'id', 'status', 'ok', 'rev', v_rev);
      continue;
    end if;

    if jsonb_typeof(c -> 'data') is distinct from 'object' then raise exception 'bad_item'; end if;
    if octet_length((c -> 'data')::text) > 2000000 then
      v_out := v_out || jsonb_build_object('id', c ->> 'id', 'status', 'too_large');
      continue;
    end if;

    v_shared := coalesce((c ->> 'shared')::boolean, false);
    select user_id into v_owner from kira.members where notebook_id = m.notebook_id and seat = c ->> 'seat';
    if v_owner is null then
      if (c ->> 'kind') = 'notice' then
        v_out := v_out || jsonb_build_object('id', c ->> 'id', 'status', 'denied');
        continue;
      end if;
      v_owner := v_me;
    end if;
    -- A private row can only be written for yourself, with two exceptions: a notice to your partner,
    -- and handing a task you both could see back to the person who owns it.
    if not v_shared and v_owner <> v_me and (c ->> 'kind') <> 'notice' and not (v_found and r.shared) then
      v_out := v_out || jsonb_build_object('id', c ->> 'id', 'status', 'denied');
      continue;
    end if;

    insert into kira.items (notebook_id, id, kind, owner, shared, was_shared, data, rev)
      values (m.notebook_id, c ->> 'id', c ->> 'kind', v_owner, v_shared, v_shared, c -> 'data', v_rev)
      on conflict (notebook_id, id) do update set
        owner = excluded.owner, shared = excluded.shared, was_shared = kira.items.was_shared or excluded.shared,
        data = excluded.data, deleted = false, rev = excluded.rev, updated_at = now();
    v_out := v_out || jsonb_build_object('id', c ->> 'id', 'status', 'ok', 'rev', v_rev);
  end loop;
  return v_out;
end $$;

create or replace function public.kl_create_notebook(p_profile jsonb) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_me uuid := kira.me(); v_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(v_me::text, 0));
  if exists (select 1 from kira.members where user_id = v_me) then return; end if;
  insert into kira.notebooks (rev, invite) values (1, kira.new_code()) returning id into v_id;
  insert into kira.members (user_id, notebook_id, seat, profile, rev) values (v_me, v_id, 'banis', kira.check_profile(p_profile), 1);
end $$;

-- Takes the free seat. Someone who already writes alone brings their pages along.
create or replace function public.kl_join(p_code text, p_profile jsonb default null) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_me uuid := kira.me();
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^0-9A-Za-z]', '', 'g'));
  n kira.notebooks;
  old kira.members;
  v_seat text;
  v_rev bigint;
begin
  perform pg_advisory_xact_lock(hashtextextended(v_me::text, 0));
  v_code := substr(v_code, 1, 4) || '-' || substr(v_code, 5, 4) || '-' || substr(v_code, 9, 4);
  select * into n from kira.notebooks where invite = v_code for update;
  if not found then raise exception 'invite_not_found'; end if;
  select * into old from kira.members where user_id = v_me;
  if old.notebook_id = n.id then raise exception 'own_invite'; end if;
  if old.user_id is not null and exists (select 1 from kira.members where notebook_id = old.notebook_id and user_id <> v_me) then
    raise exception 'leave_first';
  end if;

  select s into v_seat from unnest(array['banis', 'hex']) as t (s)
    where not exists (select 1 from kira.members where notebook_id = n.id and seat = s) order by s limit 1;
  if v_seat is null then raise exception 'notebook_full'; end if;
  v_rev := kira.bump(n.id);

  if old.user_id is null then
    insert into kira.members (user_id, notebook_id, seat, profile, rev) values (v_me, n.id, v_seat, kira.check_profile(p_profile), v_rev);
  else
    insert into kira.items (notebook_id, id, kind, owner, shared, was_shared, data, rev)
      select n.id, id, kind, v_me, shared, shared, case when v_seat = old.seat then data else kira.swap_seats(data) end, v_rev
      from kira.items where notebook_id = old.notebook_id and not deleted
      on conflict do nothing;
    update kira.members set notebook_id = n.id, seat = v_seat, rev = v_rev, joined_at = now(),
      profile = coalesce(kira.check_profile(coalesce(p_profile, profile)), profile) where user_id = v_me;
    delete from kira.notebooks where id = old.notebook_id;
  end if;
  update kira.notebooks set invite = null where id = n.id;
end $$;

-- Start a notebook of your own again. You take your private pages and a copy of everything shared.
create or replace function public.kl_leave() returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_me uuid := kira.me(); old kira.members; v_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(v_me::text, 0));
  select * into old from kira.members where user_id = v_me;
  if not found then raise exception 'no_notebook'; end if;
  perform 1 from kira.notebooks where id = old.notebook_id for update;
  if not exists (select 1 from kira.members where notebook_id = old.notebook_id and user_id <> v_me) then raise exception 'alone'; end if;
  insert into kira.notebooks (rev, invite) values (1, kira.new_code()) returning id into v_id;
  insert into kira.items (notebook_id, id, kind, owner, shared, was_shared, data, rev)
    select v_id, id, kind, v_me, shared, shared, data, 1 from kira.items
    where notebook_id = old.notebook_id and not deleted and (shared or owner = v_me);
  perform kira.vacate(v_me, old.notebook_id);
  update kira.members set notebook_id = v_id, rev = 1, joined_at = now() where user_id = v_me;
end $$;

create or replace function public.kl_save_profile(p_profile jsonb) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_me uuid := kira.me(); v_id uuid; v_rev bigint;
begin
  select notebook_id into v_id from kira.members where user_id = v_me;
  if not found then raise exception 'no_notebook'; end if;
  v_rev := kira.bump(v_id);
  update kira.members set profile = kira.check_profile(p_profile), rev = v_rev where user_id = v_me;
end $$;

-- A fresh code. The old one stops working at once.
create or replace function public.kl_new_invite() returns text
language plpgsql volatile security definer set search_path = '' as $$
declare v_me uuid := kira.me(); v_id uuid; v_code text;
begin
  select notebook_id into v_id from kira.members where user_id = v_me;
  if not found then raise exception 'no_notebook'; end if;
  perform 1 from kira.notebooks where id = v_id for update;
  if (select count(*) from kira.members where notebook_id = v_id) > 1 then raise exception 'notebook_full'; end if;
  v_code := kira.new_code();
  update kira.notebooks set invite = v_code where id = v_id;
  return v_code;
end $$;

-- Removes the account and everything private in it. Shared pages stay with the partner.
create or replace function public.kl_delete_account() returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_me uuid := kira.me(); v_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(v_me::text, 0));
  select notebook_id into v_id from kira.members where user_id = v_me;
  if v_id is not null then
    perform 1 from kira.notebooks where id = v_id for update;
    if exists (select 1 from kira.members where notebook_id = v_id and user_id <> v_me) then
      perform kira.vacate(v_me, v_id);
      delete from kira.members where user_id = v_me;
    else
      delete from kira.notebooks where id = v_id;
    end if;
  end if;
  delete from auth.users where id = v_me;
end $$;

/* ---------- only signed-in people may call these, and nobody may call the helpers ---------- */

revoke all on all functions in schema kira from public, anon, authenticated;
do $$
declare f text;
begin
  foreach f in array array[
    'public.kl_pull(bigint)', 'public.kl_push(jsonb)', 'public.kl_create_notebook(jsonb)', 'public.kl_join(text, jsonb)',
    'public.kl_leave()', 'public.kl_save_profile(jsonb)', 'public.kl_new_invite()', 'public.kl_delete_account()'
  ] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
