begin;
create table public.ai_research_runs (
  id bigint generated always as identity primary key,
  app_id bigint not null check (app_id > 0),
  game_title text not null,
  model text not null,
  grounding_enabled boolean not null default false,
  findings jsonb not null default '[]'::jsonb check (jsonb_typeof(findings) = 'array'),
  review_status text not null default 'pending_manual_review' check (review_status = 'pending_manual_review'),
  created_at timestamptz not null default now()
);
create index ai_research_runs_app_created_idx on public.ai_research_runs(app_id, created_at desc);
alter table public.ai_research_runs enable row level security;
revoke all on public.ai_research_runs from public, anon, authenticated;
create function public.ai_save_research(p_app_id bigint, p_title text, p_model text, p_findings jsonb, p_grounding_enabled boolean)
returns bigint language plpgsql volatile security definer set search_path = ''
as $$
declare result_id bigint;
begin
  if p_app_id is null or p_app_id <= 0 or length(p_title) not between 1 and 300
    or length(p_model) not between 1 and 100 or jsonb_typeof(p_findings) <> 'array'
    or jsonb_array_length(p_findings) > 12 or pg_column_size(p_findings) > 30000 then
    raise exception 'invalid ai research payload';
  end if;
  insert into public.ai_research_runs(app_id, game_title, model, findings, grounding_enabled)
    values(p_app_id, p_title, p_model, p_findings, coalesce(p_grounding_enabled,false))
    returning id into result_id;
  return result_id;
end;
$$;
revoke all on function public.ai_save_research(bigint,text,text,jsonb,boolean) from public, anon, authenticated;
grant execute on function public.ai_save_research(bigint,text,text,jsonb,boolean) to service_role, playsafe_v2_app;
commit;
