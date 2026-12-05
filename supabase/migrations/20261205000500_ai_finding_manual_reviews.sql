begin;
create table public.ai_research_finding_reviews (
 run_id bigint not null references public.ai_research_runs(id) on delete cascade,
 finding_index integer not null check (finding_index >= 0 and finding_index < 12),
 decision text not null check (decision in ('approved','rejected')),
 edited_category text,
 edited_claim text,
 reviewed_at timestamptz not null default now(),
 primary key(run_id, finding_index)
);
alter table public.ai_research_finding_reviews enable row level security;
revoke all on public.ai_research_finding_reviews from public, anon, authenticated;
create or replace function public.ai_get_research_for_review(p_run_id bigint)
returns jsonb language sql stable security definer set search_path = ''
as $$
 select jsonb_build_object(
   'id',r.id,'appId',r.app_id,'title',r.game_title,'model',r.model,
   'createdAt',r.created_at,'findings',r.findings,'status','manual_review_only',
   'reviews',coalesce((select jsonb_agg(jsonb_build_object(
     'index',v.finding_index,'decision',v.decision,
     'category',v.edited_category,'claim',v.edited_claim,
     'reviewedAt',v.reviewed_at) order by v.finding_index)
     from public.ai_research_finding_reviews v where v.run_id=r.id),'[]'::jsonb)
 ) from public.ai_research_runs r where r.id=p_run_id;
$$;
create or replace function public.ai_review_research_finding(
 p_run_id bigint,p_index integer,p_decision text,p_category text,p_claim text
) returns boolean language plpgsql volatile security definer set search_path = ''
as $$
declare
 finding jsonb;
 original_quote text;
 original_category text;
 original_status text;
 published text;
begin
 if p_run_id is null or p_run_id < 1 or p_index is null or p_index not between 0 and 11
   or p_decision not in ('approved','rejected') then return false; end if;
 select findings -> p_index into finding from public.ai_research_runs
 where id=p_run_id and jsonb_array_length(findings)>p_index;
 if finding is null or jsonb_typeof(finding)<>'object' then return false; end if;
 original_quote := coalesce(finding->>'supportingQuote','');
 original_category := coalesce(finding->>'category','');
 original_status := coalesce(finding->>'status','');
 published := coalesce(finding->>'publishedAt','');
 if p_decision='approved' then
   if original_status<>'source_quote_matched_unreviewed'
     or length(original_quote)<16 or coalesce(finding->>'sourceUrl','')=''
     or p_category not in ('voice_chat','text_chat','proximity_chat','communication_controls','online','purchases','loot_boxes','ugc','violence','mature_themes','romance','positive_gameplay')
     or length(p_claim) not between 15 and 700 then return false; end if;
   -- Date and local-scope qualifiers must survive editing.
   if published ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
     and position(substring(published,1,4) in p_claim)=0 then return false; end if;
   if original_quote ~* '\mSwitzerland\M' and p_claim !~* '\mSwitzerland\M' then return false; end if;
   if original_quote ~* '\mmost hitching\M' and p_claim !~* '\mmost\M' then return false; end if;
   -- A container or scanner does not demonstrate randomized paid rewards.
   if p_category='loot_boxes' and not
     (original_quote ~* '\m(random(ised|ized|ly)?|chance|odds|random rewards?)\M'
       and original_quote ~* '\m(case|container|key|box)\M') then return false; end if;
   -- Don't relabel an unrelated extracted finding without additional research.
   if p_category <> original_category and not
     (original_category='loot_boxes' and p_category='purchases') then return false; end if;
 else
   p_category := null; p_claim := null;
 end if;
 insert into public.ai_research_finding_reviews(run_id,finding_index,decision,edited_category,edited_claim)
 values(p_run_id,p_index,p_decision,p_category,p_claim)
 on conflict(run_id,finding_index) do update set
  decision=excluded.decision,edited_category=excluded.edited_category,
  edited_claim=excluded.edited_claim,reviewed_at=clock_timestamp();
 return true;
end;
$$;
revoke all on function public.ai_get_research_for_review(bigint) from public,anon,authenticated;
revoke all on function public.ai_review_research_finding(bigint,integer,text,text,text) from public,anon,authenticated;
grant execute on function public.ai_get_research_for_review(bigint) to service_role,playsafe_v2_app;
grant execute on function public.ai_review_research_finding(bigint,integer,text,text,text) to service_role,playsafe_v2_app;
commit;
