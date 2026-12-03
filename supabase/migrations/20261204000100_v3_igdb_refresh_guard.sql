begin;
create table public.v3_igdb_refresh_guard (
  id integer primary key check (id = 1),
  next_at timestamptz not null,
  blocked_until timestamptz not null default '-infinity'
);
alter table public.v3_igdb_refresh_guard enable row level security;
revoke all on public.v3_igdb_refresh_guard from public, anon, authenticated;
grant select, insert, update on public.v3_igdb_refresh_guard to service_role;
create function public.v3_igdb_claim_refresh() returns boolean
language plpgsql security invoker set search_path = '' as $$
declare granted boolean;
begin
  insert into public.v3_igdb_refresh_guard as g (id,next_at)
  values (1,clock_timestamp()+interval '60 seconds')
  on conflict (id) do update set next_at=clock_timestamp()+interval '60 seconds'
  where g.next_at <= clock_timestamp() and g.blocked_until <= clock_timestamp()
  returning true into granted;
  return coalesce(granted,false);
end;
$$;
create function public.v3_igdb_cooldown() returns boolean
language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.v3_igdb_refresh_guard as g (id,next_at,blocked_until)
  values (1,clock_timestamp(),clock_timestamp()+interval '60 seconds')
  on conflict (id) do update set blocked_until=greatest(g.blocked_until,excluded.blocked_until);
  return true;
end;
$$;
create or replace function public.v3_igdb_reserve_request() returns boolean
language plpgsql security invoker set search_path = '' as $$
declare granted boolean;
begin
  if exists (select 1 from public.v3_igdb_refresh_guard where id=1 and blocked_until>clock_timestamp()) then return false; end if;
  insert into public.v3_igdb_budget as b (id,next_at)
  values (1,clock_timestamp()+interval '1500 milliseconds')
  on conflict (id) do update set next_at=clock_timestamp()+interval '1500 milliseconds'
  where b.next_at <= clock_timestamp()
  returning true into granted;
  return coalesce(granted,false);
end;
$$;
revoke all on function public.v3_igdb_claim_refresh(), public.v3_igdb_cooldown() from public, anon, authenticated;
grant execute on function public.v3_igdb_claim_refresh(), public.v3_igdb_cooldown() to service_role;
do $$ begin
 if exists (select 1 from pg_roles where rolname='playsafe_v2_app') then
   grant select,insert,update on public.v3_igdb_refresh_guard to playsafe_v2_app;
   create policy v3_refresh_app on public.v3_igdb_refresh_guard to playsafe_v2_app using (true) with check (true);
   grant execute on function public.v3_igdb_claim_refresh(), public.v3_igdb_cooldown() to playsafe_v2_app;
 end if;
end $$;
commit;
