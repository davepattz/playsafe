"use client";
import { useState } from "react";
import AiReviewPanel from "./AiReviewPanel";
export default function AiInspector({ requiresKey }: { requiresKey: boolean }) {
  const [key, setKey] = useState("");
  const [id, setId] = useState("730");
  const [mode, setMode] = useState<"sources" | "research">("sources");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">("idle");
  const audit: { identifiedEvidence?: unknown[]; coverageComparison?: { newFindings?: unknown[]; alreadyCovered?: unknown[]; misclassified?: unknown[]; unverified?: unknown[] }; extractionStatus?: string; parseStatus?: string } | null = (() => {
    try { return JSON.parse(result); } catch { return null; }
  })();
  const auditItems = audit?.coverageComparison;
  async function run() {
    setBusy(true); setResult(""); setCopyStatus("idle");
    try {
      const response = await fetch("/api/dev/ai", { method: "POST", headers: { "Content-Type": "application/json", ...(requiresKey ? { Authorization: "Bearer " + key } : {}) }, body: JSON.stringify({ appId: Number(id), mode }) });
      setResult(JSON.stringify(await response.json(), null, 2));
    } catch { setResult("Research request failed."); }
    finally { setBusy(false); }
  }
  async function copyResult() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("failed");
    }
  }
  return <main className="mx-auto max-w-5xl space-y-4 p-6">
    <h1 className="text-2xl font-bold">AI research inspector</h1>
    <p>Protected diagnostic only. All findings are unverified and never published.</p>
    {requiresKey && <label className="block">Diagnostic key <input type="password" autoComplete="off" className="rounded border p-2" value={key} onChange={e => setKey(e.target.value)} /></label>}
    <label className="block">Steam App ID <input className="rounded border p-2" value={id} onChange={e => setId(e.target.value)} /></label>
    <label className="block">Test mode
      <select className="ml-2 rounded border p-2" value={mode} onChange={e => setMode(e.target.value as "sources" | "research")}>
        <option value="sources">Sources only (no Gemini tokens)</option>
        <option value="research">Gemini research (6-hour result cache)</option>
      </select>
    </label>
    <p className="text-sm">Source previews have a separate limit of 30 per UTC day and one per minute. Gemini research allows 30 requests per UTC day. Cached research does not use another Gemini request.</p>
    <button className="rounded border px-4 py-2" disabled={busy || (requiresKey && key.length < 32) || !/^[1-9]\d*$/.test(id)} onClick={run}>{busy ? "Loading…" : mode === "sources" ? "Inspect sources" : "Run AI research"}</button>
    <section aria-label="Research result" className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Result</h2>
        <div className="flex items-center gap-3">
          <span role="status" aria-live="polite" className="text-sm">{copyStatus === "copied" ? "Copied!" : copyStatus === "failed" ? "Unable to copy. Select the text manually." : ""}</span>
          <button type="button" className="rounded border px-3 py-2 text-sm disabled:opacity-50" disabled={!result || busy} onClick={copyResult}>Copy result</button>
        </div>
      </div>
      {auditItems && <div className="space-y-2 rounded border p-4 text-sm" aria-label="Extraction and coverage comparison">
        <h3 className="font-semibold">Extraction and coverage comparison</h3>
        <p>Gemini extracts source evidence first. PlaySafe independently checks coverage; only new findings enter manual review.</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {([
            ["Identified", audit.identifiedEvidence?.length ?? 0],
            ["New findings", auditItems.newFindings?.length ?? 0],
            ["Already covered", auditItems.alreadyCovered?.length ?? 0],
            ["Misclassified", auditItems.misclassified?.length ?? 0],
            ["Unverified", auditItems.unverified?.length ?? 0]
          ] as const).map(([label, count]) => <div key={label} className="rounded border p-2"><span className="block font-semibold">{count}</span><span>{label}</span></div>)}
        </div>
        {audit.extractionStatus === "no_evidence_extracted" && <p>No evidence was extracted by Gemini. This does not establish that the game lacks these features.</p>}
        {audit.extractionStatus === "model_output_invalid" && <p>Gemini returned an invalid research response; no extracted findings can be assessed.</p>}
      </div>}
      <pre className="overflow-auto whitespace-pre-wrap break-all rounded border p-4 text-sm">{result}</pre>
    </section>
    <AiReviewPanel requiresKey={requiresKey} diagnosticKey={key} initialRunId="8"/>
  </main>;
}
