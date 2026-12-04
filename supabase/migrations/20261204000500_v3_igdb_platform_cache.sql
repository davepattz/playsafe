begin;
create table public.v3_igdb_platform_cache (
  igdb_id bigint primary key check (igdb_id between 1 and 9007199254740991),
  metadata jsonb not null check (jsonb_typeof(metadata)='object'),
  ratings jsonb not null check (jsonb_typeof(ratings)='array'),
  retrieved_at timestamptz not null,
  expires_at timestamptz not null check (expires_at > retrieved_at)
);
alter table public.v3_igdb_platform_cache enable row level security;
revoke all on public.v3_igdb_platform_cache from public,anon,authenticated;
grant select,insert,update on public.v3_igdb_platform_cache to service_role;
do $$ begin
 if exists(select 1 from pg_roles where rolname='playsafe_v2_app') then
  grant select,insert,update on public.v3_igdb_platform_cache to playsafe_v2_app;
  create policy v3_platform_cache_app on public.v3_igdb_platform_cache to playsafe_v2_app using(true) with check(true);
 end if;
end $$;
commit;
