"use client";
import { useState } from "react";
import AiReviewPanel from "./AiReviewPanel";

type QuotaWindow = {
  used:number; remaining:number; limit:number;
  cooldownActive:boolean; nextAllowedAt:string; resetsAt:string;
};
type QuotaStatus = { serverTime:string; research:QuotaWindow; sources:QuotaWindow };
type ResearchResponse = {
  error?:string; explanation?:string; quota?:QuotaStatus;
  researchId?:string | number | null; input?:{title?:string};
  aiRequestMade?:boolean; cacheStatus?:string;
  identifiedEvidence?:unknown[];
  coverageComparison?:{
    newFindings?:unknown[]; alreadyCovered?:unknown[];
    misclassified?:unknown[]; unverified?:unknown[];
  };
  extractionStatus?:string; parseStatus?:string;
};

const displayDate = (iso:string) => new Date(iso).toLocaleString("en-AU", {
  dateStyle:"medium",timeStyle:"short",timeZone:"Australia/Brisbane"
});
const fieldClass = "w-full min-w-0 rounded-lg border border-ps-border bg-ps-canvas px-3 py-2.5 text-ps-text outline-offset-2 focus-visible:outline-2 focus-visible:outline-ps-accent";
const buttonClass = "inline-flex min-h-11 items-center justify-center rounded-lg border border-ps-border px-4 py-2 text-sm font-semibold transition-colors hover:bg-ps-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ps-accent disabled:cursor-not-allowed disabled:opacity-45";

export default function AiInspector({requiresKey}:{requiresKey:boolean}) {
  const [key,setKey]=useState("");
  const [showKey,setShowKey]=useState(false);
  const [id,setId]=useState("730");
  const [mode,setMode]=useState<"sources"|"research">("research");
  const [busy,setBusy]=useState(false);
  const [quotaBusy,setQuotaBusy]=useState(false);
  const [result,setResult]=useState("");
  const [resultError,setResultError]=useState("");
  const [quota,setQuota]=useState<QuotaStatus|null>(null);
  const [quotaMessage,setQuotaMessage]=useState("");
  const [copyStatus,setCopyStatus]=useState<"idle"|"copied"|"failed">("idle");
  const [latestRunId,setLatestRunId]=useState<string|null>(null);

  const keyReady=!requiresKey || key.length>=32;
  const validId=/^[1-9]\d*$/.test(id);
  const selectedQuota=mode==="research"?quota?.research:quota?.sources;
  const canRun=keyReady && validId && !busy && !quotaBusy;
  const parsed:ResearchResponse|null=(()=>{
    if(!result) return null;
    try {return JSON.parse(result) as ResearchResponse;} catch {return null;}
  })();
  const coverage=parsed?.coverageComparison;

  async function getQuotaStatus() {
    if(!keyReady) {
      setQuotaMessage("Enter your diagnostic key to view the allowance.");
      return;
    }
    setQuotaBusy(true);
    setQuotaMessage("Checking the live allowance…");
    try {
      const response=await fetch("/api/dev/ai",{
        method:"GET",cache:"no-store",
        headers:requiresKey?{Authorization:"Bearer "+key}:{}
      });
      if(response.status===404 || response.status===403) {
        setQuota(null);
        setQuotaMessage("Diagnostic key was not accepted. Check the key and try again.");
        return;
      }
      const body=await response.json() as {quota?:QuotaStatus;error?:string};
      if(!response.ok || !body.quota) throw new Error("unavailable");
      setQuota(body.quota);
      setQuotaMessage("Allowance updated. Checking does not use a request.");
    } catch {
      setQuota(null);
      setQuotaMessage("Could not retrieve the allowance. Check the connection or diagnostic service.");
    } finally {
      setQuotaBusy(false);
    }
  }

  async function run() {
    if(!canRun) return;
    setBusy(true);
    setResult("");
    setResultError("");
    setCopyStatus("idle");
    try {
      const response=await fetch("/api/dev/ai",{
        method:"POST",
        headers:{"Content-Type":"application/json",...(requiresKey?{Authorization:"Bearer "+key}:{})},
        body:JSON.stringify({appId:Number(id),mode})
      });
      if(response.status===403 || response.status===404) {
        setResultError("Request not authorised. Check your diagnostic key and Steam App ID.");
        return;
      }
      const data=await response.json() as ResearchResponse;
      setResult(JSON.stringify(data,null,2));
      if(data.quota) setQuota(data.quota);
      if(response.ok && data.researchId != null) setLatestRunId(String(data.researchId));
      if(!response.ok) {
        const error=data.error;
        setResultError(error==="diagnostic_cooldown"||error==="source_preview_cooldown"
          ? "One request per UTC minute. Check the next-available time in the allowance panel."
          : error==="diagnostic_limit"||error==="source_preview_limit"
          ? "The daily allowance has been reached. Check its reset time below."
          : error==="gemini_http_503"
          ? "Gemini returned HTTP 503 after up to three attempts. One PlaySafe request slot was reserved; additional Gemini calls may count toward provider usage."
          : error==="diagnostic_quota_unavailable"
          ? "The quota service is unavailable. No Gemini research was started."
          : "This request could not be completed. See the technical details below.");
      }
    } catch {
      setResultError("Could not reach the research service. Check allowance before retrying; the request outcome is unknown.");
    } finally {
      setBusy(false);
      void getQuotaStatus();
    }
  }

  async function copyResult() {
    if(!result) return;
    try {await navigator.clipboard.writeText(result);setCopyStatus("copied");}
    catch {setCopyStatus("failed");}
  }

  return <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
    <header className="space-y-2">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-ps-accent">PlaySafe · Developer tools</p>
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">AI research inspector</h1>
      <p className="max-w-3xl text-sm leading-relaxed text-ps-muted">
        Inspect official game evidence, compare coverage and review potential additions.
        Research is private; generating or approving evidence here does not publish a report.
      </p>
    </header>

    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(300px,0.85fr)]">
      <section className="space-y-4 rounded-2xl border border-ps-border bg-ps-panel p-4 sm:p-5" aria-labelledby="research-controls">
        <div className="space-y-1">
          <h2 id="research-controls" className="text-lg font-bold">1. Research a game</h2>
          <p className="text-xs text-ps-muted">Use the same diagnostic key configured in Netlify for this protected tool.</p>
        </div>
        {requiresKey && <div className="space-y-1.5">
          <label htmlFor="ai-diagnostic-key" className="block text-sm font-semibold">Diagnostic key <span className="text-ps-muted">(required)</span></label>
          <div className="flex min-w-0 gap-2">
            <input id="ai-diagnostic-key" type={showKey?"text":"password"} autoComplete="off"
              spellCheck={false} className={fieldClass} value={key}
              placeholder="Enter diagnostic key" onChange={event=>{
                setKey(event.target.value);
                setQuota(null);setQuotaMessage("");
              }}/>
            <button type="button" className={buttonClass+" shrink-0"} onClick={()=>setShowKey(!showKey)}
              aria-label={showKey?"Hide diagnostic key":"Show diagnostic key"} aria-pressed={showKey}>
              {showKey?"Hide":"Show"}
            </button>
          </div>
          <p className="text-xs text-ps-muted" role="status">
            {keyReady?"Key entered. Use Check allowance to verify access.":"Enter the 32+ character key to enable the inspector controls."}
          </p>
        </div>}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="ai-app-id" className="block text-sm font-semibold">Steam App ID</label>
            <input id="ai-app-id" className={fieldClass} inputMode="numeric" value={id}
              onChange={event=>setId(event.target.value)} aria-invalid={!validId}/>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="ai-mode" className="block text-sm font-semibold">Research mode</label>
            <select id="ai-mode" className={fieldClass} value={mode}
              onChange={event=>setMode(event.target.value as "sources"|"research")}>
              <option value="research">Gemini research</option>
              <option value="sources">Inspect sources only</option>
            </select>
          </div>
        </div>
        <p className="text-xs leading-relaxed text-ps-muted">
          {mode==="research"
            ?"Gemini extracts evidence and compares it with PlaySafe. Recent results can be reused from the six-hour cache."
            :"Inspect official sources and missing evidence without using Gemini tokens."}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className={buttonClass+" border-ps-accent bg-ps-accent px-5 text-white hover:opacity-90"}
            onClick={()=>void run()} disabled={!canRun}>
            {busy?"Researching…":mode==="research"?"Run Gemini research":"Inspect sources"}
          </button>
          {!keyReady && <span className="text-xs text-ps-muted">Diagnostic key required first</span>}
          {keyReady && !validId && <span className="text-xs text-ps-muted">Enter a valid Steam App ID</span>}
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-ps-border bg-ps-panel p-4 sm:p-5" aria-label="Diagnostic request allowance">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-lg font-bold">2. Request allowance</h2>
            <p className="text-xs text-ps-muted">Live quota · read-only check</p>
          </div>
          <button type="button" className={buttonClass} onClick={()=>void getQuotaStatus()}
            disabled={!keyReady||busy||quotaBusy}>{quotaBusy?"Checking…":"Check allowance"}</button>
        </div>
        {!keyReady && <p className="rounded-lg border border-ps-border bg-ps-canvas p-3 text-sm text-ps-muted">
          Enter your diagnostic key to unlock the allowance check.
        </p>}
        {keyReady && !quota && !quotaBusy && !quotaMessage && <p className="text-sm text-ps-muted">
          Click Check allowance to see remaining requests and the next available time.
        </p>}
        {quota && <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          {([["Gemini research",quota.research],["Source previews",quota.sources]] as const).map(([label,window])=>
            <div key={label} className="space-y-2 rounded-xl border border-ps-border bg-ps-canvas p-3">
              <p className="text-xs font-semibold text-ps-muted">{label}</p>
              <div className="flex items-end gap-1">
                <span className="text-2xl font-bold tabular-nums">{window.remaining}</span>
                <span className="pb-1 text-xs text-ps-muted">/ {window.limit} left</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-ps-divider" role="progressbar"
                aria-label={label+" daily requests remaining"} aria-valuemin={0} aria-valuemax={window.limit}
                aria-valuenow={window.remaining}>
                <div className="h-full rounded-full bg-ps-accent" style={{width:String((window.remaining/window.limit)*100)+"%"}}/>
              </div>
              <p className="text-xs">
                {window.remaining===0?"Daily limit reached":window.cooldownActive?"Minute cooldown active":"Available"}
              </p>
              {window.remaining===0||window.cooldownActive
                ? <p className="text-xs text-ps-muted">Next: {displayDate(window.nextAllowedAt)} Brisbane</p>:null}
              <p className="text-xs text-ps-muted">Resets {displayDate(window.resetsAt)} Brisbane</p>
            </div>)}
        </div>}
        {quotaMessage && <p role="status" aria-live="polite" className="text-xs leading-relaxed text-ps-muted">{quotaMessage}</p>}
        <p className="text-xs leading-relaxed text-ps-muted">
          Separate limits: 30 per UTC day and one request per UTC minute for each mode.
          A failed Gemini request can still use its reserved slot; cached results use no new slot.
        </p>
      </section>
    </div>

    <section className="space-y-4 rounded-2xl border border-ps-border bg-ps-panel p-4 sm:p-5" aria-label="Research result">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-lg font-bold">3. Research results</h2>
          <p className="text-xs text-ps-muted">The readable overview appears first. Full JSON is available below.</p>
        </div>
        {result && <button type="button" className={buttonClass} disabled={busy}
          onClick={()=>void copyResult()}>{copyStatus==="copied"?"Copied":"Copy JSON"}</button>}
      </div>
      {resultError && <p className="rounded-lg border border-ps-border bg-ps-canvas p-3 text-sm" role="alert">{resultError}</p>}
      {busy && <p role="status" className="rounded-lg border border-ps-border bg-ps-canvas p-4 text-sm">Retrieving evidence and checking PlaySafe coverage…</p>}
      {!result&&!resultError&&!busy && <p className="rounded-lg border border-dashed border-ps-border p-6 text-center text-sm text-ps-muted">
        No research yet. Enter your key, select a game and run an inspection.
      </p>}
      {parsed && !parsed.error && <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          {parsed.input?.title && <span className="font-semibold">{parsed.input.title}</span>}
          {parsed.cacheStatus && <span className="text-ps-muted">Cache: {parsed.cacheStatus}</span>}
          {parsed.aiRequestMade===false && <span className="text-ps-muted">No new Gemini request</span>}
          {parsed.researchId!=null && <a href="#ai-review" className="font-semibold text-ps-accent underline">
            Saved research #{String(parsed.researchId)} · Review below
          </a>}
        </div>
        {coverage && <div className="space-y-3">
          <h3 className="text-sm font-bold">Extraction and coverage</h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {([
              ["Identified",parsed.identifiedEvidence?.length??0],
              ["New",coverage.newFindings?.length??0],
              ["Covered",coverage.alreadyCovered?.length??0],
              ["Misclassified",coverage.misclassified?.length??0],
              ["Unverified",coverage.unverified?.length??0]
            ] as const).map(([label,count])=>
              <div key={label} className="rounded-lg border border-ps-border bg-ps-canvas px-3 py-3">
                <p className="text-2xl font-bold tabular-nums">{count}</p>
                <p className="text-xs text-ps-muted">{label}</p>
              </div>)}
          </div>
          {parsed.extractionStatus==="no_evidence_extracted" && <p className="text-sm text-ps-muted">
            Gemini extracted no evidence. This does not mean the game lacks those features.
          </p>}
        </div>}
      </div>}
      {result && <details className="rounded-lg border border-ps-border bg-ps-canvas">
        <summary className="cursor-pointer px-4 py-3 text-sm font-semibold">Technical details · JSON</summary>
        <pre className="max-h-[520px] overflow-auto whitespace-pre-wrap break-words border-t border-ps-border p-4 text-xs">{result}</pre>
      </details>}
      {copyStatus==="failed" && <p role="status" className="text-xs text-ps-muted">Could not copy. Open technical details to select the JSON.</p>}
    </section>
    <div id="ai-review" className="scroll-mt-6">
      <AiReviewPanel requiresKey={requiresKey} diagnosticKey={key} initialRunId="8"
        currentRunId={latestRunId}/>
    </div>
  </main>;
}
