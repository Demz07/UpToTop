create extension if not exists pgcrypto;

create table if not exists public.lobbies (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  host_id uuid not null references auth.users(id) on delete cascade,
  host_name text not null,
  status text not null default 'lobby' check (status in ('lobby', 'starting', 'playing', 'closed')),
  seed bigint,
  max_players integer not null default 6 check (max_players between 2 and 6),
  player_count integer not null default 1,
  started_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.lobby_players (
  id bigserial primary key,
  lobby_id uuid not null references public.lobbies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  character text not null,
  is_host boolean not null default false,
  joined_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  unique (lobby_id, user_id)
);

create index if not exists lobbies_code_idx on public.lobbies (code);
create index if not exists lobbies_active_idx on public.lobbies (status, updated_at desc);
create index if not exists lobby_players_lobby_idx on public.lobby_players (lobby_id);
create index if not exists lobby_players_user_idx on public.lobby_players (user_id);

alter table public.lobbies enable row level security;
alter table public.lobby_players enable row level security;

drop policy if exists lobbies_read on public.lobbies;
create policy lobbies_read on public.lobbies
  for select to authenticated using (true);

drop policy if exists lobbies_insert on public.lobbies;
create policy lobbies_insert on public.lobbies
  for insert to authenticated with check (host_id = auth.uid());

drop policy if exists lobbies_update on public.lobbies;
create policy lobbies_update on public.lobbies
  for update to authenticated
  using (host_id = auth.uid())
  with check (host_id = auth.uid());

drop policy if exists lobbies_delete on public.lobbies;
create policy lobbies_delete on public.lobbies
  for delete to authenticated using (host_id = auth.uid());

drop policy if exists players_read on public.lobby_players;
create policy players_read on public.lobby_players
  for select to authenticated using (true);

drop policy if exists players_insert on public.lobby_players;
create policy players_insert on public.lobby_players
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists players_update on public.lobby_players;
create policy players_update on public.lobby_players
  for update to authenticated
  using (user_id = auth.uid() or exists (
    select 1 from public.lobbies l where l.id = lobby_id and l.host_id = auth.uid()
  ))
  with check (user_id = auth.uid() or exists (
    select 1 from public.lobbies l where l.id = lobby_id and l.host_id = auth.uid()
  ));

drop policy if exists players_delete on public.lobby_players;
create policy players_delete on public.lobby_players
  for delete to authenticated
  using (user_id = auth.uid() or exists (
    select 1 from public.lobbies l where l.id = lobby_id and l.host_id = auth.uid()
  ));

grant select, insert, update, delete on public.lobbies to authenticated;
grant select, insert, update, delete on public.lobby_players to authenticated;
grant usage, select on sequence public.lobby_players_id_seq to authenticated;
