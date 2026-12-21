create extension if not exists "pgcrypto";

create table if not exists public.player_profiles (
  id text primary key,
  username text not null unique,
  selected_team_ids jsonb not null default '[]'::jsonb,
  selected_deck_card_ids jsonb not null default '[]'::jsonb,
  victories integer not null default 0,
  defeats integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.player_profiles
  add column if not exists role text not null default 'player';

alter table public.player_profiles
  add column if not exists banned boolean not null default false;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'player_profiles_role_check'
      and conrelid = 'public.player_profiles'::regclass
  ) then
    alter table public.player_profiles
      add constraint player_profiles_role_check check (role in ('player', 'admin'));
  end if;
end $$;

create table if not exists public.game_rooms (
  id text primary key,
  name text not null,
  mode text not null check (mode in ('1v1', '2v2', '5v5')),
  password_hash text not null,
  owner_username text not null,
  players jsonb not null default '[]'::jsonb,
  status text not null default 'waiting' check (status in ('waiting', 'playing', 'finished')),
  match_state jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.game_rooms
  add column if not exists status text not null default 'waiting',
  add column if not exists match_state jsonb not null default '{}'::jsonb;

create table if not exists public.match_history (
  id text primary key,
  profile_id text not null references public.player_profiles(id) on delete cascade,
  room_id text references public.game_rooms(id) on delete set null,
  room_name text not null,
  mode text not null check (mode in ('1v1', '2v2', '5v5')),
  winner text not null check (winner in ('player', 'enemy')),
  played_at timestamptz not null default now()
);

create table if not exists public.invite_codes (
  code text primary key,
  created_by text not null,
  allowed_email text,
  max_uses integer not null default 1 check (max_uses > 0),
  uses_count integer not null default 0 check (uses_count >= 0),
  active boolean not null default true,
  used_by jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.invite_codes
  add column if not exists allowed_email text;

create index if not exists invite_codes_allowed_email_idx
  on public.invite_codes (lower(allowed_email));

create table if not exists public.invite_requests (
  id text primary key,
  requester_name text not null,
  requester_email text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  issued_code text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create unique index if not exists invite_requests_pending_email_idx
  on public.invite_requests (lower(requester_email))
  where status = 'pending';

alter table public.player_profiles enable row level security;
alter table public.game_rooms enable row level security;
alter table public.match_history enable row level security;
alter table public.invite_codes enable row level security;
alter table public.invite_requests enable row level security;

drop policy if exists "profiles_all_anon" on public.player_profiles;

drop policy if exists "profiles_select_own" on public.player_profiles;
create policy "profiles_select_own" on public.player_profiles
  for select using (auth.uid()::text = id);

drop policy if exists "profiles_insert_own" on public.player_profiles;
create policy "profiles_insert_own" on public.player_profiles
  for insert with check (auth.uid()::text = id);

drop policy if exists "profiles_update_own" on public.player_profiles;
create policy "profiles_update_own" on public.player_profiles
  for update using (auth.uid()::text = id)
  with check (auth.uid()::text = id);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.player_profiles
    where id = auth.uid()::text
      and role = 'admin'
  );
$$;

drop policy if exists "profiles_select_admin" on public.player_profiles;
create policy "profiles_select_admin" on public.player_profiles
  for select using (public.is_admin());

drop policy if exists "profiles_update_admin" on public.player_profiles;
create policy "profiles_update_admin" on public.player_profiles
  for update using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "rooms_select_anon" on public.game_rooms;
create policy "rooms_select_anon" on public.game_rooms
  for select using (true);

drop policy if exists "rooms_insert_anon" on public.game_rooms;
create policy "rooms_insert_anon" on public.game_rooms
  for insert with check (true);

drop policy if exists "rooms_update_anon" on public.game_rooms;
create policy "rooms_update_anon" on public.game_rooms
  for update using (true) with check (true);

drop policy if exists "history_all_anon" on public.match_history;
create policy "history_all_anon" on public.match_history
  for all using (true) with check (true);

drop policy if exists "invites_select_anon" on public.invite_codes;
create policy "invites_select_anon" on public.invite_codes
  for select using (true);

drop policy if exists "invite_requests_select_anon" on public.invite_requests;
create policy "invite_requests_select_anon" on public.invite_requests
  for select using (true);

drop policy if exists "invite_requests_insert_anon" on public.invite_requests;
create policy "invite_requests_insert_anon" on public.invite_requests
  for insert with check (status = 'pending');

drop policy if exists "invite_requests_update_anon" on public.invite_requests;
create policy "invite_requests_update_anon" on public.invite_requests
  for update using (true) with check (true);

create or replace function public.prevent_profile_role_change()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if auth.uid() is not null and new.role is distinct from old.role then
    raise exception 'Papel administrativo só pode ser alterado por SQL administrativo.';
  end if;
  return new;
end;
$$;

drop trigger if exists prevent_profile_role_change on public.player_profiles;
create trigger prevent_profile_role_change
before update of role on public.player_profiles
for each row execute function public.prevent_profile_role_change();

create or replace function public.prevent_profile_banned_change()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if auth.uid() is not null
    and new.banned is distinct from old.banned
    and not public.is_admin() then
    raise exception 'Somente administradores podem alterar o status de banimento.';
  end if;
  return new;
end;
$$;

drop trigger if exists prevent_profile_banned_change on public.player_profiles;
create trigger prevent_profile_banned_change
before update of banned on public.player_profiles
for each row execute function public.prevent_profile_banned_change();

-- Após criar admin@jjkcards.com em Authentication > Users, execute este bloco
-- (ou ajuste o e-mail para a conta administrativa real).
insert into public.player_profiles (
  id,
  username,
  role,
  selected_team_ids,
  selected_deck_card_ids,
  victories,
  defeats
)
select
  u.id::text,
  coalesce(nullif(trim(u.raw_user_meta_data->>'username'), ''), 'Administrador'),
  'admin',
  '[]'::jsonb,
  '[]'::jsonb,
  0,
  0
from auth.users u
where lower(u.email) = 'admin@jjkcards.com'
on conflict (id) do update set role = 'admin';

create or replace function public.create_game_room_rpc(
  p_id text,
  p_name text,
  p_mode text,
  p_password text,
  p_owner_username text
)
returns table (
  id text,
  name text,
  mode text,
  owner_username text,
  players jsonb,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.game_rooms (id, name, mode, password_hash, owner_username, players)
  values (
    p_id,
    trim(p_name),
    p_mode,
    crypt(trim(p_password), gen_salt('bf')),
    p_owner_username,
    jsonb_build_array(p_owner_username)
  )
  returning
    game_rooms.id,
    game_rooms.name,
    game_rooms.mode,
    game_rooms.owner_username,
    game_rooms.players,
    game_rooms.created_at;
end;
$$;

create or replace function public.join_game_room_rpc(
  p_room_id text,
  p_password text,
  p_username text
)
returns table (
  ok boolean,
  error_message text,
  id text,
  name text,
  mode text,
  owner_username text,
  players jsonb,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.game_rooms%rowtype;
  v_players jsonb;
begin
  select * into v_room from public.game_rooms where game_rooms.id = p_room_id;
  if not found then
    return query select false, 'Sala não encontrada.', null::text, null::text, null::text, null::text, null::jsonb, null::timestamptz;
    return;
  end if;

  if v_room.password_hash is distinct from crypt(trim(p_password), v_room.password_hash) then
    return query select false, 'Senha incorreta para esta sala.', null::text, null::text, null::text, null::text, null::jsonb, null::timestamptz;
    return;
  end if;

  if not (v_room.players ? p_username) then
    v_players := v_room.players || to_jsonb(p_username);
    update public.game_rooms set players = v_players where game_rooms.id = p_room_id;
  else
    v_players := v_room.players;
  end if;

  return query
    select true, null::text, v_room.id, v_room.name, v_room.mode, v_room.owner_username, v_players, v_room.created_at;
end;
$$;

create or replace function public.create_invite_code_rpc(
  p_code text,
  p_created_by text,
  p_max_uses integer default 1,
  p_allowed_email text default null
)
returns table (
  code text,
  created_by text,
  allowed_email text,
  max_uses integer,
  uses_count integer,
  active boolean,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean text := upper(trim(p_code));
  v_email text := nullif(lower(trim(coalesce(p_allowed_email, ''))), '');
begin
  insert into public.invite_codes (code, created_by, allowed_email, max_uses)
  values (v_clean, p_created_by, v_email, greatest(1, coalesce(p_max_uses, 1)))
  returning
    invite_codes.code,
    invite_codes.created_by,
    invite_codes.allowed_email,
    invite_codes.max_uses,
    invite_codes.uses_count,
    invite_codes.active,
    invite_codes.created_at;
end;
$$;

create or replace function public.redeem_invite_code_rpc(
  p_code text,
  p_username text,
  p_email text default null
)
returns table (
  ok boolean,
  error_message text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean text := upper(trim(p_code));
  v_email text := lower(trim(coalesce(p_email, '')));
  v_inv public.invite_codes%rowtype;
begin
  select * into v_inv
  from public.invite_codes
  where invite_codes.code = v_clean
  for update;

  if not found or not v_inv.active then
    return query select false, 'Código de convite inválido ou revogado.';
    return;
  end if;

  if v_inv.allowed_email is not null and btrim(v_inv.allowed_email) <> '' then
    if v_email = '' or lower(btrim(v_inv.allowed_email)) <> v_email then
      return query select false, 'Este código está vinculado a outro e-mail autorizado.';
      return;
    end if;
  end if;

  if v_inv.uses_count >= v_inv.max_uses then
    return query select false, 'Este código de convite já atingiu o limite de usos.';
    return;
  end if;

  update public.invite_codes
  set
    uses_count = v_inv.uses_count + 1,
    used_by = v_inv.used_by || to_jsonb(p_username),
    active = (v_inv.uses_count + 1) < v_inv.max_uses
  where invite_codes.code = v_clean;

  return query select true, null::text;
end;
$$;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'game_rooms'
  ) then
    alter publication supabase_realtime add table public.game_rooms;
  end if;
end $$;
