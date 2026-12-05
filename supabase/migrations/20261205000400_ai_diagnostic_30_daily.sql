begin;
-- Widen the private diagnostic budget without clearing existing usage counts.
-- Requests are still globally throttled to one per UTC minute and never
-- granted to anonymous / authenticated clients.
create or replace function public.ai_reserve_diagnostic()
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
  where q.request_count < 30 and q.last_minute < minute_now
  returning request_count into hits;
  return hits is not null;
end;
$$;
revoke all on function public.ai_reserve_diagnostic() from public, anon, authenticated;
grant execute on function public.ai_reserve_diagnostic() to service_role, playsafe_v2_app;
commit;
