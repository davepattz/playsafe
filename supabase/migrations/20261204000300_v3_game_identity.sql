begin;
create table public.v3_games (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 300),
  created_at timestamptz not null default now()
);
create table public.v3_game_releases (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.v3_games(id),
  platform text not null check (platform in ('pc','playstation','xbox','nintendo','mobile','other','unknown')),
  edition_title text not null check (length(trim(edition_title)) between 1 and 300),
  created_at timestamptz not null default now(),
  unique (id,game_id)
);
create table public.v3_game_identifiers (
  provider text not null check (provider in ('steam','igdb')),
  external_id text not null check (length(external_id) between 1 and 100),
  game_id uuid not null references public.v3_games(id),
  release_id uuid,
  created_at timestamptz not null default now(),
  primary key (provider,external_id),
  foreign key (release_id,game_id) references public.v3_game_releases(id,game_id),
  check (provider <> 'steam' or (release_id is not null and external_id ~ '^[1-9][0-9]{0,9}$'))
);
create index v3_game_releases_game_idx on public.v3_game_releases(game_id);
create index v3_game_identifiers_game_idx on public.v3_game_identifiers(game_id);
alter table public.v3_games enable row level security;
alter table public.v3_game_releases enable row level security;
alter table public.v3_game_identifiers enable row level security;
revoke all on public.v3_games,public.v3_game_releases,public.v3_game_identifiers from public,anon,authenticated;
grant select,insert on public.v3_games,public.v3_game_releases,public.v3_game_identifiers to service_role;

-- Existing Steam releases remain isolated until a later, reviewed linking phase.
-- A transaction-scoped lock prevents concurrent first-use duplicate identities.
create function public.v3_ensure_steam_identity(p_app_id bigint,p_title text) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare gid uuid; rid uuid;
begin
  if p_app_id is null or p_app_id not between 1 and 4294967295 or p_title is null or length(trim(p_title)) not between 1 and 300 then
    raise exception 'Invalid Steam identity';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(6130426000000000::bigint+p_app_id);
  select game_id,release_id into gid,rid from public.v3_game_identifiers
    where provider='steam' and external_id=p_app_id::text;
  if gid is null then
    insert into public.v3_games(title) values(trim(p_title)) returning id into gid;
    insert into public.v3_game_releases(game_id,platform,edition_title)
      values(gid,'pc',trim(p_title)) returning id into rid;
    insert into public.v3_game_identifiers(provider,external_id,game_id,release_id)
      values('steam',p_app_id::text,gid,rid);
  end if;
  return jsonb_build_object('gameId',gid,'releaseId',rid);
end;
$$;
revoke all on function public.v3_ensure_steam_identity(bigint,text) from public,anon,authenticated;
grant execute on function public.v3_ensure_steam_identity(bigint,text) to service_role;
do $$ begin
 if exists (select 1 from pg_roles where rolname='playsafe_v2_app') then
   grant select,insert on public.v3_games,public.v3_game_releases,public.v3_game_identifiers to playsafe_v2_app;
   create policy v3_games_read on public.v3_games for select to playsafe_v2_app using (true);
   create policy v3_games_insert on public.v3_games for insert to playsafe_v2_app with check (true);
   create policy v3_releases_read on public.v3_game_releases for select to playsafe_v2_app using (true);
   create policy v3_releases_insert on public.v3_game_releases for insert to playsafe_v2_app with check (true);
   create policy v3_identifiers_read on public.v3_game_identifiers for select to playsafe_v2_app using (true);
   create policy v3_identifiers_insert on public.v3_game_identifiers for insert to playsafe_v2_app with check (true);
   grant execute on function public.v3_ensure_steam_identity(bigint,text) to playsafe_v2_app;
 end if;
end $$;
commit;
