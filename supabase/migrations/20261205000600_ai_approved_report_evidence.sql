begin;
-- Only human-approved decisions are returned. Unreviewed model output stays private.
create or replace function public.ai_get_approved_report_evidence(p_app_id bigint)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'appId', r.app_id,
    'title', r.game_title,
    'runId', r.id,
    'findings', coalesce(
      (select jsonb_agg(jsonb_build_object(
        'finding', r.findings -> v.finding_index,
        'category', v.edited_category,
        'claim', v.edited_claim
      ) order by v.finding_index)
      from public.ai_research_finding_reviews v
      where v.run_id=r.id and v.decision='approved'
        and v.edited_category is not null and v.edited_claim is not null),
      '[]'::jsonb
    )
  )
  from public.ai_research_runs r
  where r.app_id=p_app_id and exists (
    select 1 from public.ai_research_finding_reviews v
    where v.run_id=r.id and v.decision='approved'
  )
  order by r.created_at desc,r.id desc
  limit 1;
$$;
revoke all on function public.ai_get_approved_report_evidence(bigint) from public,anon,authenticated;
grant execute on function public.ai_get_approved_report_evidence(bigint) to playsafe_v2_app,service_role;
commit;
