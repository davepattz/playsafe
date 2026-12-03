"use client";
import { useState } from "react";

export default function IgdbInspector() {
  const [appId, setAppId] = useState("1167630");
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState(false);
  async function check(mapping: boolean) {
    setBusy(true);
    try {
      const response = await fetch("/api/dev/igdb" + (mapping ? "?appId=" + encodeURIComponent(appId) : ""), { method: "POST", cache: "no-store" });
      setResult(JSON.stringify(await response.json(), null, 2));
    } catch {
      setResult("Diagnostic request failed.");
    } finally { setBusy(false); }
  }
  return <main className="mx-auto max-w-3xl space-y-4 p-6">
    <h1 className="text-2xl font-bold">IGDB connectivity inspector</h1>
    <p>Local development only. This checks authentication and a single game record without changing any report.</p>
    <button disabled={busy} onClick={() => check(false)} className="rounded-xl bg-[#4c2b66] px-4 py-3 text-white">{busy ? "Checking…" : "Test connection"}</button>
    <div className="flex flex-wrap items-center gap-3">
      <label htmlFor="appId">Steam App ID</label>
      <input id="appId" className="rounded border p-2" value={appId} onChange={e => setAppId(e.target.value)} />
      <button disabled={busy} onClick={() => check(true)} className="rounded border px-4 py-3">Inspect mapping and cache</button>
    </div>
    <pre className="whitespace-pre-wrap" aria-live="polite">{result}</pre>
    <p>Data provided by <a href="https://www.igdb.com" className="underline">IGDB</a>.</p>
  </main>;
}
