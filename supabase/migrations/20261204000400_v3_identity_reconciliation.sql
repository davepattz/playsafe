begin;
-- A relationship is an observation, not a permanent provider identifier assignment.
-- Multiple Steam editions can reference one IGDB record without sharing safety evidence.
create table public.v3_game_identity_links (
  app_id bigint primary key check (app_id between 1 and 4294967295),
  game_id uuid not null references public.v3_games(id),
  release_id uuid not null,
  igdb_id bigint check (igdb_id > 0),
  status text not null check (status in ('matched','ambiguous','not_found','conflict','expired','unavailable')),
  mapping_retrieved_at timestamptz,
  mapping_expires_at timestamptz,
  checked_at timestamptz not null default now(),
  foreign key (release_id,game_id) references public.v3_game_releases(id,game_id),
  check (status <> 'matched' or (igdb_id is not null and mapping_retrieved_at is not null and mapping_expires_at > mapping_retrieved_at))
);
create index v3_identity_links_igdb_idx on public.v3_game_identity_links(igdb_id);
alter table public.v3_game_identity_links enable row level security;
revoke all on public.v3_game_identity_links from public,anon,authenticated;
grant select,insert,update on public.v3_game_identity_links to service_role;

-- Recheck live cache state on read, including other Steam mappings. A previously
-- matched observation is never sufficient to establish current uniqueness.
create function public.v3_resolve_igdb_identity(p_app_id bigint) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare ident record; m record; state text; candidate bigint;
begin
  if p_app_id is null or p_app_id not between 1 and 4294967295 then return null; end if;
  select game_id,release_id into ident from public.v3_game_identifiers where provider='steam' and external_id=p_app_id::text;
  if not found then return null; end if;
  select * into m from public.v3_igdb_game_mapping where app_id=p_app_id;
  if not found then state:='unavailable';
  elsif m.expires_at<=clock_timestamp() or m.retrieved_at>clock_timestamp() then state:='expired';
  elsif m.status<>'matched' then state:=m.status;
  else
    candidate:=m.igdb_id;
    if exists(select 1 from public.v3_igdb_game_mapping other where other.igdb_id=candidate and other.app_id<>p_app_id and other.status='matched' and other.expires_at>clock_timestamp())
      or exists(select 1 from public.v3_game_identifiers i where i.provider='igdb' and i.external_id=candidate::text and i.game_id<>ident.game_id)
      or exists(select 1 from public.v3_game_identity_links l where l.app_id=p_app_id and l.igdb_id is not null and l.igdb_id<>candidate)
    then state:='conflict';
    else state:='matched'; end if;
  end if;
  return jsonb_build_object('gameId',ident.game_id,'releaseId',ident.release_id,'igdbId',candidate,'status',state,'mappingRetrievedAt',m.retrieved_at,'mappingExpiresAt',m.expires_at);
end;
$$;

create function public.v3_reconcile_igdb_identity(p_app_id bigint) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare result jsonb; candidate bigint;
begin
  if p_app_id is null or p_app_id not between 1 and 4294967295 then return null; end if;
  perform pg_catalog.pg_advisory_xact_lock(6130426000000000::bigint+p_app_id);
  result:=public.v3_resolve_igdb_identity(p_app_id);
  if result is null then return null; end if;
  candidate:=(result->>'igdbId')::bigint;
  insert into public.v3_game_identity_links as l
    (app_id,game_id,release_id,igdb_id,status,mapping_retrieved_at,mapping_expires_at,checked_at)
  values(p_app_id,(result->>'gameId')::uuid,(result->>'releaseId')::uuid,candidate,result->>'status',
    (result->>'mappingRetrievedAt')::timestamptz,(result->>'mappingExpiresAt')::timestamptz,clock_timestamp())
  on conflict(app_id) do update set
    -- Retain original observed candidate so changed provider mappings remain conflicts.
    igdb_id=coalesce(l.igdb_id,excluded.igdb_id),
    status=excluded.status,mapping_retrieved_at=excluded.mapping_retrieved_at,
    mapping_expires_at=excluded.mapping_expires_at,checked_at=excluded.checked_at;
  return result;
end;
$$;
revoke all on function public.v3_resolve_igdb_identity(bigint),public.v3_reconcile_igdb_identity(bigint) from public,anon,authenticated;
grant execute on function public.v3_resolve_igdb_identity(bigint),public.v3_reconcile_igdb_identity(bigint) to service_role;
do $$ begin
 if exists(select 1 from pg_roles where rolname='playsafe_v2_app') then
   grant select,insert,update on public.v3_game_identity_links to playsafe_v2_app;
   create policy v3_identity_links_app on public.v3_game_identity_links to playsafe_v2_app using(true) with check(true);
   grant execute on function public.v3_resolve_igdb_identity(bigint),public.v3_reconcile_igdb_identity(bigint) to playsafe_v2_app;
 end if;
end $$;
commit;
