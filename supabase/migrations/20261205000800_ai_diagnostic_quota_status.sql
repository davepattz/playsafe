begin;
-- Private, read-only diagnostic quota status. Never increments counters.
-- Used only by authenticated server-side diagnostic endpoints.
create or replace function public.ai_diagnostic_quota_status()
returns jsonb language sql stable security definer set search_path = ''
as $$
  with snapshot_clock as (
    select statement_timestamp() as now_at,
           (statement_timestamp() at time zone 'UTC')::date as utc_day,
           floor(extract(epoch from statement_timestamp()) / 60)::bigint as minute_now
  ), counters as (
    select t.*,
      (select q.request_count from public.ai_diagnostic_quota q where q.day = t.utc_day) as research_used,
      (select q.last_minute from public.ai_diagnostic_quota q where q.day = t.utc_day) as research_last,
      (select q.request_count from public.ai_source_preview_quota q where q.day = t.utc_day) as source_used,
      (select q.last_minute from public.ai_source_preview_quota q where q.day = t.utc_day) as source_last
    from snapshot_clock t
  )
  select pg_catalog.jsonb_build_object(
    'serverTime', now_at,
    'research', pg_catalog.jsonb_build_object(
      'limit', 30,
      'used', coalesce(research_used,0),
      'remaining', greatest(0,30 - coalesce(research_used,0)),
      'cooldownActive', coalesce(research_last >= minute_now,false),
      'nextAllowedAt', case when coalesce(research_used,0) >= 30 then (utc_day + 1)::timestamp at time zone 'UTC'
        when research_last >= minute_now then pg_catalog.to_timestamp((minute_now + 1)*60)
        else now_at end,
      'resetsAt', (utc_day + 1)::timestamp at time zone 'UTC'
    ),
    'sources', pg_catalog.jsonb_build_object(
      'limit', 30,
      'used', coalesce(source_used,0),
      'remaining', greatest(0,30 - coalesce(source_used,0)),
      'cooldownActive', coalesce(source_last >= minute_now,false),
      'nextAllowedAt', case when coalesce(source_used,0) >= 30 then (utc_day + 1)::timestamp at time zone 'UTC'
        when source_last >= minute_now then pg_catalog.to_timestamp((minute_now + 1)*60)
        else now_at end,
      'resetsAt', (utc_day + 1)::timestamp at time zone 'UTC'
    )
  ) from counters;
$$;
revoke all on function public.ai_diagnostic_quota_status() from public, anon, authenticated;
grant execute on function public.ai_diagnostic_quota_status() to service_role, playsafe_v2_app;
commit;
