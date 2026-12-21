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

alter table public.player_profiles enable row level security;
alter table public.game_rooms enable row level security;
alter table public.match_history enable row level security;

drop policy if exists "profiles_all_anon" on public.player_profiles;
create policy "profiles_all_anon" on public.player_profiles
  for all using (true) with check (true);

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
