begin;
create table if not exists public.ai_research_result_cache (
  app_id bigint not null check (app_id > 0),
  model text not null,
  pipeline_version text not null,
  result jsonb not null check (jsonb_typeof(result) = 'object' and pg_column_size(result) <= 100000),
  created_at timestamptz not null default now(),
  primary key (app_id, model, pipeline_version)
);
alter table public.ai_research_result_cache enable row level security;
revoke all on public.ai_research_result_cache from public, anon, authenticated;
create or replace function public.ai_get_cached_research(p_app_id bigint, p_model text, p_version text)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select c.result from public.ai_research_result_cache c
  where c.app_id = p_app_id and c.model = p_model and c.pipeline_version = p_version
    and c.created_at > now() - interval '6 hours'
  limit 1;
$$;
create or replace function public.ai_cache_research(p_app_id bigint, p_model text, p_version text, p_result jsonb)
returns boolean language plpgsql volatile security definer set search_path = ''
as $$
begin
  if p_app_id <= 0 or p_app_id is null or length(p_model) not between 1 and 100
    or length(p_version) not between 1 and 100 or p_result is null
    or jsonb_typeof(p_result) <> 'object' or pg_column_size(p_result) > 100000
    or not (p_result ? 'researchId') or not (p_result ? 'findings') then return false; end if;
  insert into public.ai_research_result_cache (app_id, model, pipeline_version, result)
  values (p_app_id, p_model, p_version, p_result)
  on conflict (app_id, model, pipeline_version) do update
    set result = excluded.result, created_at = now();
  return true;
end;
$$;
create table if not exists public.ai_source_preview_quota (
  day date primary key,
  request_count integer not null,
  last_minute bigint not null
);
alter table public.ai_source_preview_quota enable row level security;
revoke all on public.ai_source_preview_quota from public, anon, authenticated;
create or replace function public.ai_reserve_source_preview()
returns boolean language plpgsql volatile security definer set search_path = ''
as $$
declare
  now_at timestamptz := clock_timestamp();
  utc_day date := (now_at at time zone 'UTC')::date;
  minute_now bigint := floor(extract(epoch from now_at)/60);
  hits integer;
begin
  insert into public.ai_source_preview_quota as q (day, request_count, last_minute)
  values (utc_day, 1, minute_now)
  on conflict (day) do update set request_count = q.request_count + 1, last_minute = minute_now
  where q.request_count < 30 and q.last_minute < minute_now
  returning request_count into hits;
  return hits is not null;
end;
$$;
revoke all on function public.ai_get_cached_research(bigint,text,text) from public, anon, authenticated;
revoke all on function public.ai_cache_research(bigint,text,text,jsonb) from public, anon, authenticated;
revoke all on function public.ai_reserve_source_preview() from public, anon, authenticated;
grant execute on function public.ai_get_cached_research(bigint,text,text) to service_role, playsafe_v2_app;
grant execute on function public.ai_cache_research(bigint,text,text,jsonb) to service_role, playsafe_v2_app;
grant execute on function public.ai_reserve_source_preview() to service_role, playsafe_v2_app;
commit;