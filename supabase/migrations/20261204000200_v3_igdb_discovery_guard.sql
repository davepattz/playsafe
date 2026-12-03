begin;
create table public.v3_igdb_discovery_guard (
  app_id bigint primary key check (app_id between 1 and 4294967295),
  next_at timestamptz not null
);
alter table public.v3_igdb_discovery_guard enable row level security;
revoke all on public.v3_igdb_discovery_guard from public, anon, authenticated;
grant select, insert, update on public.v3_igdb_discovery_guard to service_role;
create function public.v3_igdb_claim_discovery(p_app_id bigint) returns boolean
language plpgsql security invoker set search_path = '' as $$
declare granted boolean;
begin
  if p_app_id is null or p_app_id not between 1 and 4294967295 then return false; end if;
  if exists (select 1 from public.v3_igdb_discovery_guard where app_id=p_app_id and next_at>clock_timestamp()) then return false; end if;
  if not public.v3_igdb_claim_refresh() then return false; end if;
  insert into public.v3_igdb_discovery_guard as g (app_id,next_at)
  values (p_app_id,clock_timestamp()+interval '24 hours')
  on conflict (app_id) do update set next_at=clock_timestamp()+interval '24 hours'
  where g.next_at<=clock_timestamp()
  returning true into granted;
  return coalesce(granted,false);
end;
$$;
revoke all on function public.v3_igdb_claim_discovery(bigint) from public, anon, authenticated;
grant execute on function public.v3_igdb_claim_discovery(bigint) to service_role;
do $$ begin
 if exists (select 1 from pg_roles where rolname='playsafe_v2_app') then
   grant select,insert,update on public.v3_igdb_discovery_guard to playsafe_v2_app;
   create policy v3_discovery_app on public.v3_igdb_discovery_guard to playsafe_v2_app using (true) with check (true);
   grant execute on function public.v3_igdb_claim_discovery(bigint) to playsafe_v2_app;
 end if;
end $$;
commit;
