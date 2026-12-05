import type { ApprovedPreviewEvidence } from "./aiApprovedReportPreview";

export type PublicOfficialEvidence = {
  category:string;
  label:string;
  summary:string;
  sources: Array<{url:string;publishedAt?:string}>;
  regional:boolean;
};
// Public summaries are conservative descriptions of specific reviewed source
// phrases. Claims and full quotations remain in the private review store.
export function conciseApprovedEvidence(items: ApprovedPreviewEvidence[]): PublicOfficialEvidence[] {
  const groups = new Map<string,PublicOfficialEvidence>();
  const seen = new Set<string>();
  for (const item of items) {
    const key = item.category+"|"+item.sourceUrl+"|"+item.supportingQuote;
    if(seen.has(key)) continue;
    seen.add(key);
    const regional=item.scope==="regional_historical_announced";
    const quote=item.supportingQuote;
    let detail:string;
    if (item.category==="romance" && /\b(?:court and marry|courtship|romance|marriage|marry|dating|bachelors? and bachelorettes?)\b/i.test(quote)) {
      detail="The Steam developer description documents optional dating, courtship or marriage";
    } else if (item.category==="voice_chat" && /lobby voice chat|Premier Pick\/Ban/i.test(quote)) {
      detail="Valve documented lobby and Premier Pick/Ban voice chat";
    } else if(item.category==="voice_chat" && /push.to.talk|hitching/i.test(quote)) {
      detail="Valve documented push-to-talk settings and voice-chat performance improvements";
    } else if(item.category==="communication_controls" && /Block All Communication/i.test(quote)) {
      detail="Valve documented Steam communication blocking affecting in-game lobby invitations";
    } else if(item.category==="ugc" && /all the content is made by the users/i.test(quote)) {
      detail="VRChat described its worlds, avatars and other content as user-created";
    } else if(regional && item.category==="purchases" && /X-Ray Scanner/i.test(quote)) {
      detail="Valve documented X-Ray Scanner container-opening mechanics for players in Switzerland; this does not establish randomised paid rewards";
    } else {
      // A reviewer-edited claim is supported by the source quote but still
      // refers to the announcement, not confirmed present-day availability.
      const claim=item.claim.replace(/\s*\(Valve announcement,?\s*\d{4}-\d{2}-\d{2}\)\.?$/i,"").trim();
      detail="A Valve announcement described: "+claim.slice(0,240);
    }
    const existing=groups.get(item.category);
    if (existing) {
      if (!existing.summary.includes(detail)) existing.summary += "; "+detail.charAt(0).toLowerCase()+detail.slice(1);
      existing.regional=existing.regional||regional;
      if (!existing.sources.some(source=>source.url===item.sourceUrl)) {
        existing.sources.push({url:item.sourceUrl,publishedAt:item.publishedAt});
      }
    } else {
      groups.set(item.category,{
        category:item.category,label:item.category==="purchases"?"In-game purchases":item.category==="ugc"?"User-generated content and modifications":item.label,
        summary:detail,
        sources:[{url:item.sourceUrl,publishedAt:item.publishedAt}],regional
      });
    }
  }
  return [...groups.values()];
}
