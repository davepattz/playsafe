import "server-only";
import { v2Database } from "./v2Database";
import { buildApprovedReportPreview, type ApprovedReportPreview } from "./aiApprovedReportPreview";
import type { SourceFirstFinding } from "./aiSourceFirst";

type StoredApproval = { finding: SourceFirstFinding; category: string; claim: string };
type StoredApprovedRun = {
  appId: number;
  title: string;
  runId: number;
  findings: StoredApproval[];
};
// A separate opt-in from automated AI enrichment. No model request is made.
// When disabled we never touch the AI database from public report routes.
export function approvedReportEvidenceEnabled(env: Pick<NodeJS.ProcessEnv, "AI_APPROVED_REPORT_EVIDENCE_ENABLED"> = process.env) {
  return env.AI_APPROVED_REPORT_EVIDENCE_ENABLED === "true";
}
export function projectApprovedReportEvidence(
  appId: number, title: string, stored: StoredApprovedRun | null
): ApprovedReportPreview | null {
  if (!stored || stored.appId !== appId || stored.title !== title ||
    !Array.isArray(stored.findings) || stored.findings.length > 12) return null;
  const findings: SourceFirstFinding[]=[];
  const reviews: Array<{index:number;decision:"approved";category:string;claim:string}>=[];
  for(const entry of stored.findings){
    if (!entry || !entry.finding || typeof entry.category !== "string" ||
      typeof entry.claim !== "string") continue;
    reviews.push({index:findings.length,decision:"approved",category:entry.category,claim:entry.claim});
    findings.push(entry.finding);
  }
  const report=buildApprovedReportPreview({appId,title,findings,reviews});
  return report.displayedCount>0 ? report : null;
}
export async function loadApprovedReportEvidence(
  appId: number, title: string, options: {stale?: boolean; incomplete?: boolean}={}
): Promise<ApprovedReportPreview | null> {
  if (!approvedReportEvidenceEnabled() || options.stale || options.incomplete ||
    !Number.isSafeInteger(appId) || appId<1 || !title) return null;
  try {
    const stored=await v2Database<StoredApprovedRun|null>("rpc/ai_get_approved_report_evidence",{
      body:{p_app_id:appId}
    });
    return projectApprovedReportEvidence(appId,title,stored);
  } catch {
    // Missing DB permissions, stale migrations and outages must not break
    // existing game reports, or imply that missing findings are negative.
    return null;
  }
}
