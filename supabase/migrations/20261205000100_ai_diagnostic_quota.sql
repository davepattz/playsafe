begin;
create table public.ai_diagnostic_quota (
  day date primary key,
  request_count integer not null,
  last_minute bigint not null
);
alter table public.ai_diagnostic_quota enable row level security;
revoke all on public.ai_diagnostic_quota from public, anon, authenticated;
create function public.ai_reserve_diagnostic()
returns boolean language plpgsql volatile security definer set search_path = ''
as $$
declare
  now_at timestamptz := clock_timestamp();
  utc_day date := (now_at at time zone 'UTC')::date;
  minute_now bigint := floor(extract(epoch from now_at)/60);
  hits integer;
begin
  insert into public.ai_diagnostic_quota as q (day, request_count, last_minute)
  values (utc_day, 1, minute_now)
  on conflict (day) do update set request_count = q.request_count + 1, last_minute = minute_now
  where q.request_count < 10 and q.last_minute < minute_now
  returning request_count into hits;
  return hits is not null;
end;
$$;
revoke all on function public.ai_reserve_diagnostic() from public, anon, authenticated;
grant execute on function public.ai_reserve_diagnostic() to service_role, playsafe_v2_app;
commit;
