"use client";
import { useState } from "react";
export default function AiInspector() {
  const [id, setId] = useState("730");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");
  async function run() {
    setBusy(true); setResult("");
    try {
      const response = await fetch("/api/dev/ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ appId: Number(id) }) });
      setResult(JSON.stringify(await response.json(), null, 2));
    } catch { setResult("Research request failed."); }
    finally { setBusy(false); }
  }
  return <main className="mx-auto max-w-5xl space-y-4 p-6">
    <h1 className="text-2xl font-bold">AI research inspector</h1>
    <p>Local diagnostic only. All findings are unverified and never published.</p>
    <label className="block">Steam App ID <input className="rounded border p-2" value={id} onChange={e => setId(e.target.value)} /></label>
    <button className="rounded border px-4 py-2" disabled={busy || !/^[1-9]\d*$/.test(id)} onClick={run}>{busy ? "Researching…" : "Run research"}</button>
    <pre className="overflow-auto whitespace-pre-wrap break-all rounded border p-4 text-sm">{result}</pre>
  </main>;
}
