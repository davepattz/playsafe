import { previewAuthorized } from "@/lib/consolePreviewAuth";
import { v2Database } from "@/lib/v2Database";
import { geminiResearch } from "@/lib/geminiResearch";
import { steamResearchDocuments } from "@/lib/aiSourceFirst";
import { fetchOfficialResearchDocuments, officialEvidenceLeads } from "@/lib/aiOfficialDocuments";
import { getValveBlogDocument, getSteamNewsDocuments } from "@/lib/aiOfficialNews";
import { detectEvidenceGaps, matchEvidenceGaps } from "@/lib/aiResearchGaps";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };
const pipelineVersion = "source_extraction_coverage_comparison_v6";
const configuredModel = () => process.env.AI_MODEL || "gemini-3.5-flash-lite";
type QuotaWindow = {
  used: number; remaining: number; limit: number;
  cooldownActive: boolean; nextAllowedAt: string; resetsAt: string;
};
type DiagnosticQuotaStatus = {
  serverTime: string; research: QuotaWindow; sources: QuotaWindow;
};
const getQuota = () => v2Database<DiagnosticQuotaStatus>(
  "rpc/ai_diagnostic_quota_status", { body: {} }
).catch(() => null);
const authorised = (request: Request) => process.env.NODE_ENV === "development" ||
  (process.env.AI_DIAGNOSTIC_ENABLED === "true" &&
    previewAuthorized(request.headers.get("authorization")));

// This protected, read-only endpoint neither increments counters nor runs Gemini.
export async function GET(request: Request) {
  if (!authorised(request)) return new Response(null, {status:404,headers});
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin)
    return new Response(null, {status:403,headers});
  const quota = await getQuota();
  return quota
    ? Response.json({quota}, {headers})
    : Response.json({error:"diagnostic_quota_unavailable"}, {status:503,headers});
}


export async function POST(request: Request) {
  const local = process.env.NODE_ENV === "development";
  if (!authorised(request))
    return new Response(null, { status: 404, headers });
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return new Response(null, { status: 403, headers });
  try {
    if (!request.headers.get("content-type")?.startsWith("application/json"))
      return new Response(null, { status: 415, headers });
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body))
      return Response.json({ error: "invalid_request" }, { status: 400, headers });
    const input = body as Record<string, unknown>;
    if (!Number.isSafeInteger(input.appId) || (input.appId as number) <= 0)
      return Response.json({ error: "invalid_app_id" }, { status: 400, headers });
    const appId = input.appId as number;
    const mode = input.mode === undefined ? "research" : input.mode;
    if (mode !== "research" && mode !== "sources")
      return Response.json({ error: "invalid_mode" }, { status: 400, headers });

    // Cache checks are protected by the same diagnostic credentials, and are
    // independent of the AI quota. No second Gemini request for a fresh hit.
    if (mode === "research") {
      const cached = await v2Database<Record<string, unknown> | null>("rpc/ai_get_cached_research", {
        body: { p_app_id: appId, p_model: configuredModel(), p_version: pipelineVersion }
      }).catch(() => null);
      if (cached && typeof cached === "object" && !Array.isArray(cached)) {
        return Response.json({ ...cached, cacheStatus: "hit", aiRequestMade: false }, { headers });
      }
    }

    if (!local) {
      const quota = mode === "sources" ? "rpc/ai_reserve_source_preview" : "rpc/ai_reserve_diagnostic";
      const allowed = await v2Database<boolean>(quota, { body: {} }).catch(() => null);
      if (allowed === null)
        return Response.json({ error: "diagnostic_quota_unavailable" }, { status: 503, headers });
      if (allowed !== true) {
        const quota = await getQuota();
        const window = mode === "sources" ? quota?.sources : quota?.research;
        const blockedDaily = window?.remaining === 0;
        return Response.json({
          error: mode === "sources"
            ? blockedDaily ? "source_preview_limit" : "source_preview_cooldown"
            : blockedDaily ? "diagnostic_limit" : "diagnostic_cooldown",
          quota,
          explanation: blockedDaily ? "daily_request_limit_reached" : "one_request_per_utc_minute"
        }, { status: 429, headers });
      }
    }
    const upstream = await fetch("https://store.steampowered.com/api/appdetails?appids=" + appId + "&cc=au&l=english", {
      signal: AbortSignal.timeout(10000), cache: "no-store"
    });
    if (!upstream.ok) throw new Error("steam_unavailable");
    const data = (await upstream.json())[String(appId)];
    if (!data?.success || data.data?.type !== "game" || typeof data.data.name !== "string")
      return Response.json({ error: "game_not_found" }, { status: 404, headers });
    const documents = steamResearchDocuments(appId, data.data);
    if (documents.length === 0)
      return Response.json({ error: "no_source_documents" }, { status: 422, headers });

    const [official, blog, news] = await Promise.all([
      fetchOfficialResearchDocuments(appId), getValveBlogDocument(appId), getSteamNewsDocuments(appId)
    ]);
    const allDocs = [...documents, ...official.documents, ...blog.documents, ...news.documents];
    const sourceChecks = [...official.sourceChecks, ...blog.sourceChecks, ...news.sourceChecks];
    const leads = officialEvidenceLeads(official.documents);
    const evidenceGaps = detectEvidenceGaps(allDocs);
    const targetedNewsLeads = matchEvidenceGaps(allDocs, evidenceGaps);
    if (mode === "sources") {
      return Response.json({
        input: { appId, title: data.data.name }, researchMode: "source_preview",
        aiRequestMade: false, cacheStatus: "not_applicable",
        evidenceGaps, targetedNewsLeads, officialEvidenceLeads: leads,
        sources: allDocs.map(({ id, url, provenance, field, publishedAt, applicability, retrievedAt, text }) =>
          ({ id, url, provenance, field, publishedAt, applicability, retrievedAt, length: text.length })),
        sourceChecks, resultStatus: "source_preview_only", warning: "Source preview is private. No Gemini request made and no findings published."
      }, { headers });
    }

    const research = await geminiResearch.research({ appId, title: data.data.name }, allDocs) as {
      model: string; findings: unknown[]; groundingEnabled: boolean; [key: string]: unknown;
    };
    const saved = await v2Database<number>("rpc/ai_save_research", { body: {
      p_app_id: appId, p_title: data.data.name, p_model: research.model,
      p_findings: research.findings, p_grounding_enabled: research.groundingEnabled
    } }).catch(() => null);
    const response = {
      ...research, sourceChecks, officialEvidenceLeads: leads,
      researchId: saved, storageStatus: saved === null ? "unavailable" : "saved_for_manual_review",
      cacheStatus: "miss", aiRequestMade: true
    };
    // Store only a compact, successful private result. Do not persist raw
    // Gemini responses or model reasoning signatures in the cache.
    if (saved !== null && research.parseStatus === "parsed") {
      const cacheable: Record<string, unknown> = { ...response };
      delete cacheable.raw;
      await v2Database<boolean>("rpc/ai_cache_research", { body: {
        p_app_id: appId, p_model: research.model, p_version: pipelineVersion,
        p_result: cacheable
      } }).catch(() => null);
    }
    return Response.json(response, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    return Response.json({ error: /^(missing_api_key|invalid_model|diagnostic_limit|gemini_http_\d{3}|gemini_model_unavailable|gemini_grounding_unavailable|no_source_documents|steam_unavailable)$/.test(message) ? message : "research_failed" }, { status: 503, headers });
  }
}
