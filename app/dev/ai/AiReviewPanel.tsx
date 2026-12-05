"use client";
import { useEffect, useState } from "react";
import { ReportStatus } from "@/components/report/ReportSections";
import { consolidateApprovedEvidence } from "@/lib/aiApprovedReportPreview";
import { romanceOnlyEvidence } from "@/lib/aiFindingReview";
type Finding = {
  category: string; claim: string; supportingQuote: string; status: string;
  sourceUrl: string; publishedAt?: string;
};
type Review = { index: number; decision: "approved" | "rejected"; category?: string; claim?: string };
type Run = {
  id: number | string; appId: number; title: string; model: string; createdAt: string;
  findings: Finding[]; reviews: Review[]; suggestedDrafts: Array<{ category: string; claim: string }>;
};
type ApprovedEvidence = {
  category:string; label:string; claim:string; supportingQuote:string; sourceUrl:string; publishedAt?:string;
  scope:"historical_announced"|"regional_historical_announced";
};
type ApprovedPreview = {
  sections:{ playerCommunication:ApprovedEvidence[]; spendingConsiderations:ApprovedEvidence[]; userGeneratedContent:ApprovedEvidence[]; romanceRelationships:ApprovedEvidence[] };
  approvedCount:number; displayedCount:number; excludedCount:number;
  disclaimer:string; reportStatus:"private_preview_only";
};
function previewGroups(items: ApprovedEvidence[]) {
  return consolidateApprovedEvidence(items.map(item=>({...item,sourceLabel:"Valve announcement"})));
}
function ApprovedEvidenceDropdown({items}: {items:ApprovedEvidence[]}) {
  const deduped = [...new Map(items.map(item=>[
    item.category+"|"+item.sourceUrl+"|"+item.supportingQuote,item
  ])).values()];
  return <details className="mt-2 border-t border-ps-divider pt-1 text-sm text-ps-muted">
    <summary className="min-h-11 cursor-pointer py-3 font-bold text-ps-accent">Evidence</summary>
    <p className="mb-2">Reviewed, dated Valve announcements. Current operation is not independently confirmed.</p>
    <ul className="list-disc space-y-3 pl-5">
      {deduped.map((item,index)=><li key={item.sourceUrl+":"+index} className="break-words">
        <strong>{item.category==="voice_chat"?"Voice chat":item.category==="communication_controls"
          ?"Communication controls":item.category==="ugc"?"User-generated content":item.category==="romance"?"Romance and relationships":"In-game purchases"}:</strong> {item.claim}
        <p className="mt-1">{item.publishedAt ? `Valve announcement · ${item.publishedAt}` : "Steam developer description"} ·{" "}
          <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer"
            className="font-bold text-ps-accent underline">Official source</a>
        </p>
        <p className="mt-1">Original evidence: “{item.supportingQuote}”</p>
        {item.scope==="regional_historical_announced" && <p className="mt-1">
          Switzerland only. This does not establish randomised paid rewards or worldwide availability.
        </p>}
      </li>)}
    </ul>
  </details>;
}
function CommunicationPreview({items,userContent}: {items:ApprovedEvidence[];userContent:ApprovedEvidence[]}) {
  const groups=previewGroups(items);
  const voice=groups.find(group=>group.category==="voice_chat");
  const text=groups.find(group=>group.category==="text_chat");
  const proximity=groups.find(group=>group.category==="proximity_chat");
  const controls=groups.find(group=>group.category==="communication_controls");
  // Voice-chat announcements support an in-game communication indication;
  // they do not establish typed chat or proximity voice chat.
  const rows=[
    {label:"In-game chat",group:voice??text},
    {label:"Voice chat",group:voice},
    {label:"Text chat",group:text},
    {label:"Proximity voice chat",group:proximity},
    {label:"Communication controls",group:controls}
  ];
  return <section className="rounded-2xl border border-ps-border bg-ps-panel p-4 sm:p-6">
    <h3 className="mb-4 text-2xl font-bold tracking-tight">Online safety</h3>
    <div className="mb-4 rounded-xl border border-ps-border bg-ps-canvas p-4">
      <h4 className="font-bold">Player communication</h4>
      <p className="mt-1 text-sm text-ps-muted">
        Preview of reviewed announcement evidence. Features not identified may still be present.
      </p>
      <dl className="mt-3 divide-y divide-ps-divider">
        {rows.map(row=><div key={row.label}
          className="flex flex-col items-start gap-1 py-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-3">
          <dt className="min-w-0 text-sm font-semibold">{row.label}</dt>
          <dd className="shrink-0">
            <ReportStatus state={row.group?.state??"insufficient_information"}
              label={row.group?.chipLabel??"Not identified"}/>
          </dd>
        </div>)}
      </dl>
      {items.length>0 && <ApprovedEvidenceDropdown items={items}/>}
    </div>
    <UserContentPreview items={userContent}/>
    <p className="text-xs text-ps-muted">
      Proposed additions only; existing report findings and status chips remain unchanged.
    </p>
  </section>;
}
function UserContentPreview({items}: {items:ApprovedEvidence[]}) {
  const ugc=previewGroups(items).find(group=>group.category==="ugc");
  if (!ugc) return null;
  return <div className="grid gap-3 sm:grid-cols-2">
    <article className="min-w-0 scroll-mt-6 rounded-xl border border-ps-border px-3 py-4 sm:px-4">
      <h4 className="mb-2 text-lg font-bold leading-tight">User-generated content and modifications</h4>
      <ReportStatus state={ugc.state} label={ugc.chipLabel}/>
      <p className="mt-2 text-sm leading-relaxed text-ps-muted">
        Reviewed Valve announcements describe user-created content. Current content and moderation are not independently verified.
      </p>
      <ApprovedEvidenceDropdown items={ugc.evidence}/>
    </article>
  </div>;
}
function RomancePreview({items}: {items:ApprovedEvidence[]}) {
  if (!items.length) return null;
  return <section className="rounded-2xl border border-ps-border bg-ps-panel p-4 sm:p-6">
    <h3 className="mb-4 text-2xl font-bold tracking-tight">Content suitability</h3>
    <div className="grid gap-3 sm:grid-cols-2">
      <article className="min-w-0 scroll-mt-6 rounded-xl border border-ps-border px-3 py-4 sm:px-4">
        <h4 className="mb-2 text-lg font-bold leading-tight">Romance and relationships</h4>
        <ReportStatus state="informational" label="Romance identified"/>
        <p className="mt-2 text-sm leading-relaxed text-ps-muted">
          Dating and marriage are informational. Mature themes and sexual content are assessed separately.
        </p>
        <ApprovedEvidenceDropdown items={items}/>
      </article>
    </div>
  </section>;
}
function SpendingPreview({items}: {items:ApprovedEvidence[]}) {
  const groups=previewGroups(items);
  const purchase=groups.find(group=>group.category==="purchases");
  const loot=groups.find(group=>group.category==="loot_boxes");
  const all=[...(purchase?.evidence??[]),...(loot?.evidence??[])];
  return <section className="rounded-2xl border border-ps-border bg-ps-panel p-4 sm:p-6">
    <h3 className="mb-4 text-2xl font-bold tracking-tight">Spending considerations</h3>
    <p className="mb-4 text-sm text-ps-muted">
      Additional purchasing evidence from reviewed announcements is shown below; it does not replace the existing Steam assessment.
    </p>
    <div className="grid gap-3 sm:grid-cols-2">
      <article className="min-w-0 scroll-mt-6 rounded-xl border border-ps-border px-3 py-4 sm:px-4">
        <h4 className="mb-2 text-lg font-bold leading-tight">In-game purchases</h4>
        <ReportStatus state={purchase?.state??loot?.state??"insufficient_information"}
          label={purchase?.chipLabel??loot?.chipLabel??"Not identified"}/>
        <p className="mt-2 text-sm leading-relaxed text-ps-muted">
          {purchase?.explanation??loot?.explanation??"No approved purchasing evidence in this research run."}
        </p>
        {all.length>0 && <ApprovedEvidenceDropdown items={all}/>}
      </article>
    </div>
  </section>;
}
function ReviewItem({finding, draft, review, onSave, busy}: {
  finding: Finding; draft: {category:string;claim:string}; review?: Review;
  busy:boolean; onSave:(decision:"approved"|"rejected",category:string,claim:string)=>Promise<void>;
}) {
  const [category,setCategory]=useState(review?.category || draft.category);
  const [claim,setClaim]=useState(review?.claim || draft.claim);
  return <article className="space-y-3 rounded border p-4">
    <p className="text-sm font-medium">{finding.category} — {review?.decision ?? "Pending review"}</p>
    <p className="text-sm">{finding.status}{finding.publishedAt ? " · Announcement "+finding.publishedAt : ""}</p>
    <blockquote className="border-l-2 pl-3 text-sm">“{finding.supportingQuote}”</blockquote>
    <a className="text-sm underline" href={finding.sourceUrl} target="_blank" rel="noopener noreferrer">Official source</a>
    <label className="block text-sm">Reviewed category
      <select value={category} onChange={event=>setCategory(event.target.value)} className="mt-1 block w-full rounded border p-2">
        <option value={finding.category}>{finding.category}</option>
        {finding.category === "loot_boxes" && <option value="purchases">purchases (regional container mechanics)</option>}
        {romanceOnlyEvidence(finding) && <option value="romance">romance (informational, not mature themes)</option>}
      </select>
    </label>
    <label className="block text-sm">Reviewed claim
      <textarea value={claim} onChange={event=>setClaim(event.target.value)} rows={3} maxLength={700}
        className="mt-1 block w-full rounded border p-2"/>
    </label>
    <div className="flex flex-wrap gap-2">
      <button type="button" className="rounded border px-3 py-2 disabled:opacity-50" disabled={busy}
        onClick={()=>void onSave("approved",category,claim)}>Approve private finding</button>
      <button type="button" className="rounded border px-3 py-2 disabled:opacity-50" disabled={busy}
        onClick={()=>void onSave("rejected",category,claim)}>Reject finding</button>
    </div>
  </article>;
}
export default function AiReviewPanel({requiresKey,diagnosticKey,initialRunId,currentRunId}: {
  requiresKey:boolean; diagnosticKey:string; initialRunId:string; currentRunId?:string|null;
}) {
  const [id,setId]=useState(initialRunId);
  const [run,setRun]=useState<Run|null>(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [preview,setPreview]=useState<ApprovedPreview|null>(null);
  useEffect(()=>{
    if(currentRunId){setId(currentRunId);setRun(null);setPreview(null);setMessage("Latest saved research selected. Choose Load findings to review it.");}
  },[currentRunId]);
  async function call(body:object) {
    const response=await fetch("/api/dev/ai/review",{
      method:"POST", headers:{
        "Content-Type":"application/json",
        ...(requiresKey ? {Authorization:"Bearer "+diagnosticKey}: {})
      },body:JSON.stringify(body)
    });
    const json=await response.json();
    if (!response.ok) throw new Error(typeof json.error==="string"?json.error:"Request failed");
    return json;
  }
  async function load() {
    setBusy(true); setMessage("");setRun(null);setPreview(null);
    try {
      const data=await call({action:"load",runId:Number(id)});
      setRun(data as Run);
      setMessage("Private review record loaded. No public reports are changed.");
    } catch(error) {setMessage(error instanceof Error?error.message:"Unable to load review");}
    finally {setBusy(false);}
  }
  async function save(index:number,decision:"approved"|"rejected",category:string,claim:string) {
    if (!run) return;
    setBusy(true);setMessage("");setPreview(null);
    try {
      const result=await call({action:"review",runId:Number(run.id),index,decision,category,claim});
      const updated=result.run as Run;
      setRun({...updated,suggestedDrafts:run.suggestedDrafts});
      setMessage("Saved "+decision+" decision. Public game reports remain unchanged.");
    } catch(error) {setMessage(error instanceof Error?error.message:"Unable to save decision");}
    finally {setBusy(false);}
  }
  async function previewApproved() {
    if (!run) return;
    setBusy(true);setMessage("");setPreview(null);
    try {
      const result=await call({action:"preview",runId:Number(run.id)});
      setPreview(result as ApprovedPreview);
      setMessage("Private report-section preview generated. No public report updates.");
    } catch(error) {setMessage(error instanceof Error?error.message:"Preview unavailable");}
    finally {setBusy(false);}
  }
  return <section className="space-y-4 rounded-2xl border border-ps-border bg-ps-panel p-4 sm:p-5" aria-label="Manual AI finding review">
    <div className="space-y-1">
      <h2 className="text-lg font-bold">4. Manual finding review</h2>
      <p className="text-sm leading-relaxed text-ps-muted">
        Review saved findings against their original quotations. Approval is private and does not publish or change game reports.
      </p>
    </div>
    <div className="flex flex-wrap items-end gap-3">
      <div className="min-w-[180px] flex-1 space-y-1.5 sm:max-w-xs">
        <label htmlFor="ai-review-id" className="block text-sm font-semibold">Saved research ID</label>
        <input id="ai-review-id" inputMode="numeric"
          className="w-full rounded-lg border border-ps-border bg-ps-canvas px-3 py-2.5"
          value={id} onChange={e=>setId(e.target.value)}/>
      </div>
      <button type="button" className="min-h-11 rounded-lg border border-ps-border px-4 py-2 text-sm font-semibold hover:bg-ps-canvas disabled:cursor-not-allowed disabled:opacity-45"
        disabled={busy || (requiresKey && diagnosticKey.length<32) || !/^[1-9]\\d*$/.test(id)}
        onClick={()=>void load()}>{busy?"Loading…":"Load findings"}</button>
    </div>
    {requiresKey && diagnosticKey.length<32 && <p className="text-xs text-ps-muted">
      Enter your diagnostic key in the research panel above to unlock saved findings.
    </p>}
    {message && <p role="status" className="rounded-lg border border-ps-border bg-ps-canvas p-3 text-sm">{message}</p>}
    {run && <div className="space-y-4">
      <h3 className="font-medium">{run.title} — Research #{run.id}</h3>
      <p className="text-sm">{run.findings.length} extracted findings · {run.reviews.length} reviewed</p>
      <div className="space-y-2 rounded-xl border border-ps-border bg-ps-canvas p-3">
        <p className="text-sm">Compare approved additions with the existing report sections. No Gemini request is made.</p>
        <button type="button" className="rounded border px-3 py-2 disabled:opacity-50"
          disabled={busy || run.reviews.every(item=>item.decision!=="approved")}
          onClick={()=>void previewApproved()}>Preview approved evidence in report sections</button>
      </div>
      {preview && <section className="space-y-3" aria-label="Private report section preview">
        <h3 className="text-xl font-bold">Private report preview — {run.title}</h3>
        <p className="text-sm text-ps-muted">{preview.approvedCount} approved · {preview.displayedCount} displayed · {preview.excludedCount} excluded</p>
        <p className="text-sm text-ps-muted">{preview.disclaimer}</p>
        <p className="text-sm font-semibold">Proposed additions only. The existing report statuses, concerns and evidence remain unchanged.</p>
        <CommunicationPreview items={preview.sections.playerCommunication} userContent={preview.sections.userGeneratedContent ?? []}/>
        <SpendingPreview items={preview.sections.spendingConsiderations}/>
        <RomancePreview items={preview.sections.romanceRelationships ?? []}/>
      </section>}
      {run.findings.map((finding,index)=>{
        const review=run.reviews.find(r=>r.index===index);
        return <ReviewItem key={String(run.id)+":"+index+":"+(review?.decision??"pending")+":"+(review?.claim??"")}
          finding={finding} draft={run.suggestedDrafts[index] ?? {category:finding.category,claim:finding.claim}}
          review={review} busy={busy}
          onSave={(decision,category,claim)=>save(index,decision,category,claim)}/>;
      })}
    </div>}
  </section>;
}
