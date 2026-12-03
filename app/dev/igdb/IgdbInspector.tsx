"use client";
import { useState } from "react";

export default function IgdbInspector() {
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState(false);
  async function check() {
    setBusy(true);
    try {
      const response = await fetch("/api/dev/igdb", { method: "POST", cache: "no-store" });
      setResult(JSON.stringify(await response.json(), null, 2));
    } catch {
      setResult("Diagnostic request failed.");
    } finally { setBusy(false); }
  }
  return <main className="mx-auto max-w-3xl space-y-4 p-6">
    <h1 className="text-2xl font-bold">IGDB connectivity inspector</h1>
    <p>Local development only. This checks authentication and a single game record without changing any report.</p>
    <button disabled={busy} onClick={check} className="rounded-xl bg-[#4c2b66] px-4 py-3 text-white">{busy ? "Checking…" : "Test connection"}</button>
    <pre className="whitespace-pre-wrap" aria-live="polite">{result}</pre>
    <p>Data provided by <a href="https://www.igdb.com" className="underline">IGDB</a>.</p>
  </main>;
}
