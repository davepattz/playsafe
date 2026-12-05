"use client";
import { useState } from "react";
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
  label:string; claim:string; supportingQuote:string; sourceUrl:string; publishedAt?:string;
  scope:"historical_announced"|"regional_historical_announced";
};
type ApprovedPreview = {
  sections:{ playerCommunication:ApprovedEvidence[]; spendingConsiderations:ApprovedEvidence[] };
  approvedCount:number; displayedCount:number; excludedCount:number;
  disclaimer:string; reportStatus:"private_preview_only";
};
function PreviewSection({ title, items }: {title:string;items:ApprovedEvidence[]}) {
  return <section className="rounded-2xl border border-ps-border bg-ps-panel p-4 sm:p-6">
    <h3 className="mb-3 text-lg font-bold">{title}</h3>
    {items.length===0 ? <p className="text-sm text-ps-muted">No approved evidence to preview for this section.</p> :
    <div className="space-y-3">{items.map((item,index)=><article key={item.sourceUrl+":"+index}
      className="rounded-xl border border-ps-border p-3">
      <h4 className="font-bold">{item.label}</h4>
      <p className="mt-1 text-sm">{item.claim}</p>
      <p className="mt-1 text-xs text-ps-muted">{item.scope==="regional_historical_announced"
        ? "Regional historical announcement — not a global feature"
        : "Historical announcement — current availability not confirmed"}</p>
      <details className="mt-2 border-t border-ps-divider pt-2 text-sm">
        <summary className="cursor-pointer font-semibold text-ps-accent">Evidence</summary>
        <blockquote className="mt-2 border-l-2 border-ps-border pl-3">{item.supportingQuote}</blockquote>
        <p className="mt-2 text-ps-muted">Valve announcement {item.publishedAt} · <a
          className="font-semibold underline" href={item.sourceUrl} rel="noopener noreferrer"
          target="_blank">Official source</a></p>
      </details>
    </article>)}</div>}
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
export default function AiReviewPanel({requiresKey,diagnosticKey,initialRunId}: {
  requiresKey:boolean; diagnosticKey:string; initialRunId:string;
}) {
  const [id,setId]=useState(initialRunId);
  const [run,setRun]=useState<Run|null>(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [preview,setPreview]=useState<ApprovedPreview|null>(null);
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
  return <section className="space-y-4 rounded border p-4" aria-label="Manual AI finding review">
    <h2 className="text-xl font-semibold">Phase 5B — Manual finding review</h2>
    <p className="text-sm">Protected review only. Approving a finding does not publish it or change PlaySafe assessments. Every finding retains its original source and quotation.</p>
    <div className="flex flex-wrap items-center gap-2">
      <label htmlFor="ai-review-id">Saved research ID</label>
      <input id="ai-review-id" className="rounded border p-2" value={id} onChange={e=>setId(e.target.value)}/>
      <button type="button" className="rounded border px-3 py-2 disabled:opacity-50"
        disabled={busy || (requiresKey && diagnosticKey.length<32) || !/^[1-9]\d*$/.test(id)}
        onClick={()=>void load()}>Load findings</button>
    </div>
    <p role="status" className="text-sm">{message}</p>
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
        <p className="text-sm font-semibold">Proposed additions only. The existing report's statuses, concerns and evidence remain unchanged.</p>
        <PreviewSection title="Online safety → Player communication" items={preview.sections.playerCommunication}/>
        <PreviewSection title="Spending considerations" items={preview.sections.spendingConsiderations}/>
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
