import { previewAuthorized } from "@/lib/consolePreviewAuth";
import { v2Database } from "@/lib/v2Database";
import { geminiResearch } from "@/lib/geminiResearch";
import { steamResearchDocuments } from "@/lib/aiSourceFirst";
import { fetchOfficialResearchDocuments, officialEvidenceLeads } from "@/lib/aiOfficialDocuments";
import { getValveBlogDocument, getSteamNewsDocuments } from "@/lib/aiOfficialNews";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };
export async function POST(request: Request) {
  const local = process.env.NODE_ENV === "development";
  if (!local && (process.env.AI_DIAGNOSTIC_ENABLED !== "true" || !previewAuthorized(request.headers.get("authorization")))) return new Response(null, { status: 404, headers });
  if (request.headers.get("origin") !== new URL(request.url).origin) return new Response(null, { status: 403, headers });
  try {
    if (!request.headers.get("content-type")?.startsWith("application/json")) return new Response(null, { status: 415, headers });
    if (!local) {
      // Shared per-minute throttle; fail closed if database unavailable.
      const allowed = await v2Database<boolean>("rpc/ai_reserve_diagnostic", { body: {} }).catch(() => null);
      if (allowed === null) return Response.json({ error: "diagnostic_quota_unavailable" }, { status: 503, headers });
      if (allowed !== true) return Response.json({ error: "diagnostic_limit" }, { status: 429, headers });
    }
    const body = await request.json();
    if (!Number.isSafeInteger(body.appId) || body.appId <= 0) return Response.json({ error: "invalid_app_id" }, { status: 400, headers });
    const upstream = await fetch("https://store.steampowered.com/api/appdetails?appids=" + body.appId + "&cc=au&l=english", { signal: AbortSignal.timeout(10000), cache: "no-store" });
    if (!upstream.ok) throw new Error("steam_unavailable");
    const data = (await upstream.json())[String(body.appId)];
    if (!data?.success || data.data?.type !== "game" || typeof data.data.name !== "string") return Response.json({ error: "game_not_found" }, { status: 404, headers });
    const documents = steamResearchDocuments(body.appId, data.data);
    if (documents.length === 0) return Response.json({ error: "no_source_documents" }, { status: 422, headers });
    const [official, blog, news] = await Promise.all([
      fetchOfficialResearchDocuments(body.appId), getValveBlogDocument(body.appId), getSteamNewsDocuments(body.appId)
    ]);
    const allDocs = [...documents, ...official.documents, ...blog.documents, ...news.documents];
    const research = await geminiResearch.research({ appId: body.appId, title: data.data.name }, allDocs) as {
      model: string; findings: unknown[]; groundingEnabled: boolean; [key: string]: unknown;
    };
    // Persist only restricted research candidates. Never publish them to public assessments.
    const saved = await v2Database<number>("rpc/ai_save_research", { body: {
      p_app_id: body.appId, p_title: data.data.name, p_model: research.model,
      p_findings: research.findings, p_grounding_enabled: research.groundingEnabled
    } }).catch(() => null);
    return Response.json({ ...research, sourceChecks: [...official.sourceChecks, ...blog.sourceChecks, ...news.sourceChecks], officialEvidenceLeads: officialEvidenceLeads(official.documents), researchId: saved, storageStatus: saved === null ? "unavailable" : "saved_for_manual_review" }, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    return Response.json({ error: /^(missing_api_key|invalid_model|diagnostic_limit|gemini_http_\d{3}|gemini_model_unavailable|gemini_grounding_unavailable|no_source_documents|steam_unavailable)$/.test(message) ? message : "research_failed" }, { status: 503, headers });
  }
}
