import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sharedStatement } from "../lib/v2SharedDatabase.ts";
const read=path=>readFileSync(new URL(path,import.meta.url),"utf8");
test("public report integration is opt-in and requires approved-only backend data",()=>{
 const loader=read("../lib/loadApprovedReportEvidence.ts");
 assert.match(loader,/return value === "true"/);
 assert.match(loader,/process\.env\.AI_APPROVED_REPORT_EVIDENCE_ENABLED/);
 assert.match(loader,/if \(!approvedReportEvidenceEnabled\(\) \|\| options\.stale \|\| options\.incomplete/);
 assert.match(loader,/rpc\/ai_get_approved_report_evidence/);
 assert.ok(!loader.includes("geminiResearch"));
 assert.ok(!loader.includes("ai_get_research_for_review"));
 const db=sharedStatement("rpc/ai_get_approved_report_evidence",{p_app_id:730});
 assert.equal(db.text,"select public.ai_get_approved_report_evidence($1) as result");
 assert.deepEqual(db.values,[730]);
 assert.equal(db.scalar,true);
});
test("report page passes approved research only to original GameReport component",()=>{
 const page=read("../app/games/[appId]/[slug]/page.tsx");
 assert.match(page,/loadApprovedReportEvidence\(game\.appId, game\.title/);
 assert.match(page,/approvedEvidence=\{approvedEvidence\}/);
 const component=read("../components/report/GameReport.tsx");
 assert.match(component,/const reviewedCommunication = approvedEvidence\?\.sections\.playerCommunication \?\? \[\]/);
 assert.match(component,/const reviewedSpending = approvedEvidence\?\.sections\.spendingConsiderations \?\? \[\]/);
 assert.match(component,/finding\.category === "purchases" \? reviewedSpending : finding\.category === "userContent" \? reviewedUserContent : finding\.category === "romance" \? reviewedRomance : \[\]/);
 assert.match(component,/ReviewedOfficialEvidence evidence=\{matched\}/);
 assert.match(component,/Dated evidence/);
 assert.ok(!component.includes("AI_ENRICHMENT_ENABLED"));
});
test("existing evidence dropdown remains unified and original status still takes priority",()=>{
 const component=read("../components/report/GameReport.tsx");
 assert.match(component,/state=\{identified \? controls \? "no_concerns_identified" : "potential_concern" : related \|\| historical \? "informational" : "insufficient_information"\}/);
 assert.match(component,/communication\.some\(item => item\.evidence\) \|\| reviewedCommunication\.length > 0/);
 const section=read("../components/report/ReportSections.tsx");
 assert.match(section,/reviewedEvidence = \[\]/);
 assert.match(section,/<ReviewedOfficialEvidence key=\{reviewed.category\} evidence=\{reviewed\}/);
 assert.match(section,/Dated announcement evidence; current settings may differ/);
 assert.match(section,/Steam developer information; not an independent safety classification/);
});
test("approved-only SQL does not return rejected or pending model findings",()=>{
 const sql=read("../supabase/migrations/20261205000600_ai_approved_report_evidence.sql");
 assert.match(sql,/v\.decision='approved'/);
 assert.match(sql,/revoke all on function public\.ai_get_approved_report_evidence\(bigint\) from public,anon,authenticated/);
 assert.match(sql,/grant execute on function public\.ai_get_approved_report_evidence\(bigint\) to playsafe_v2_app,service_role/);
});
