begin;
create table public.v3_igdb_game_mapping (
  app_id bigint primary key check (app_id between 1 and 4294967295),
  status text not null check (status in ('matched','not_found','ambiguous')),
  igdb_id bigint check (igdb_id > 0),
  retrieved_at timestamptz not null,
  expires_at timestamptz not null check (expires_at > retrieved_at),
  check ((status = 'matched') = (igdb_id is not null))
);
create table public.v3_igdb_game_metadata (
  igdb_id bigint primary key check (igdb_id > 0),
  metadata jsonb not null check (jsonb_typeof(metadata) = 'object'),
  retrieved_at timestamptz not null,
  expires_at timestamptz not null check (expires_at > retrieved_at)
);
create table public.v3_igdb_budget (
  id integer primary key check (id = 1),
  next_at timestamptz not null
);
alter table public.v3_igdb_game_mapping enable row level security;
alter table public.v3_igdb_game_metadata enable row level security;
alter table public.v3_igdb_budget enable row level security;
revoke all on public.v3_igdb_game_mapping, public.v3_igdb_game_metadata, public.v3_igdb_budget from public, anon, authenticated;
grant select, insert, update on public.v3_igdb_game_mapping, public.v3_igdb_game_metadata, public.v3_igdb_budget to service_role;
create function public.v3_igdb_reserve_request() returns boolean
language plpgsql security invoker set search_path = '' as $$
declare granted boolean;
begin
  insert into public.v3_igdb_budget as b (id, next_at)
  values (1, clock_timestamp() + interval '1500 milliseconds')
  on conflict (id) do update set next_at = clock_timestamp() + interval '1500 milliseconds'
  where b.next_at <= clock_timestamp()
  returning true into granted;
  return coalesce(granted, false);
end;
$$;
revoke all on function public.v3_igdb_reserve_request() from public, anon, authenticated;
grant execute on function public.v3_igdb_reserve_request() to service_role;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'playsafe_v2_app') then
    grant select, insert, update on public.v3_igdb_game_mapping, public.v3_igdb_game_metadata, public.v3_igdb_budget to playsafe_v2_app;
    create policy v3_mapping_app on public.v3_igdb_game_mapping to playsafe_v2_app using (true) with check (true);
    create policy v3_metadata_app on public.v3_igdb_game_metadata to playsafe_v2_app using (true) with check (true);
    create policy v3_budget_app on public.v3_igdb_budget to playsafe_v2_app using (true) with check (true);
    grant execute on function public.v3_igdb_reserve_request() to playsafe_v2_app;
  end if;
end $$;
commit;
