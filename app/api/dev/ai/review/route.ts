import { previewAuthorized } from "@/lib/consolePreviewAuth";
import { v2Database } from "@/lib/v2Database";
import { reviewDraft, validateReviewDecision } from "@/lib/aiFindingReview";
import type { SourceFirstFinding } from "@/lib/aiSourceFirst";
import { buildApprovedReportPreview } from "@/lib/aiApprovedReportPreview";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };
type SavedRun = {
  id: number | string;
  appId: number;
  title: string;
  model: string;
  createdAt: string;
  findings: SourceFirstFinding[];
  reviews: Array<{ index: number; decision: "approved" | "rejected"; category?: string; claim?: string }>;
};
export async function POST(request: Request) {
  const local = process.env.NODE_ENV === "development";
  if (!local && (process.env.AI_DIAGNOSTIC_ENABLED !== "true" ||
    !previewAuthorized(request.headers.get("authorization"))))
    return new Response(null, { status: 404, headers });
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return new Response(null, { status: 403, headers });
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return new Response(null, { status: 415, headers });
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body))
      return Response.json({ error: "invalid_request" }, { status: 400, headers });
    const input = body as Record<string, unknown>;
    const id = Number(input.runId);
    if (!Number.isSafeInteger(id) || id < 1)
      return Response.json({ error: "invalid_run_id" }, { status: 400, headers });
    if (input.action !== "load" && input.action !== "review" && input.action !== "preview")
      return Response.json({ error: "invalid_action" }, { status: 400, headers });
    const run = await v2Database<SavedRun | null>("rpc/ai_get_research_for_review", {
      body: { p_run_id: id }
    });
    if (!run || !Array.isArray(run.findings))
      return Response.json({ error: "run_not_found" }, { status: 404, headers });
    if (input.action === "preview") {
      if (process.env.AI_REVIEWED_EVIDENCE_PREVIEW_ENABLED !== "true")
        return Response.json({ error: "approved_preview_disabled" }, { status: 403, headers });
      if (!Number.isSafeInteger(run.appId) || run.appId < 1 ||
          typeof run.title !== "string" || !Array.isArray(run.reviews))
        return Response.json({ error: "invalid_saved_run" }, { status: 422, headers });
      return Response.json(buildApprovedReportPreview({
        appId: run.appId, title: run.title, findings: run.findings, reviews: run.reviews
      }), { headers });
    }
    if (input.action === "load") return Response.json({
      ...run, suggestedDrafts: run.findings.map(reviewDraft),
      warning: "Review decisions remain private and are not used by public reports."
    }, { headers });
    const index = input.index;
    if (typeof index !== "number" || !Number.isInteger(index) ||
        index < 0 || index >= run.findings.length || index >= 12)
      return Response.json({ error: "invalid_finding_index" }, { status: 400, headers });
    const finding = run.findings[index];
    const validation = validateReviewDecision(finding, input.decision, input.category, input.claim);
    if (validation) return Response.json({ error: validation }, { status: 422, headers });
    const reviewed = await v2Database<boolean>("rpc/ai_review_research_finding", { body: {
      p_run_id: id, p_index: index, p_decision: input.decision,
      p_category: input.decision === "approved" ? input.category : null,
      p_claim: input.decision === "approved" ? input.claim : null
    } });
    if (reviewed !== true) return Response.json({ error: "review_rejected_by_database" }, { status: 422, headers });
    const updated = await v2Database<SavedRun | null>("rpc/ai_get_research_for_review", { body: { p_run_id: id } });
    return Response.json({ saved: true, run: updated, publicReportUpdated: false }, { headers });
  } catch {
    return Response.json({ error: "review_service_unavailable" }, { status: 503, headers });
  }
}
