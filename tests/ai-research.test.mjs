import test from "node:test";
import assert from "node:assert/strict";
import { groundedCandidates } from "../lib/aiResearch.ts";
test("missing grounding produces no evidence", () => {
  assert.deepEqual(groundedCandidates({}), []);
});
test("only linked HTTPS grounding is retained and remains pending", () => {
  const result = groundedCandidates({ groundingMetadata: {
    groundingChunks: [{web:{uri:"https://example.com",title:"Example"}},{web:{uri:"http://example.com"}}],
    groundingSupports: [{segment:{text:"Example claim"},groundingChunkIndices:[0,1,9]}]
  }});
  assert.deepEqual(result,[{excerpt:"Example claim",url:"https://example.com",title:"Example",validation:"pending"}]);
});

import { retryGemini503 } from "../lib/aiGeminiRetry.ts";
import { readFileSync } from "node:fs";

test("temporary Gemini 503 uses at most two retries with exponential backoff", async()=>{
  const statuses=[503,503,200], delays=[]; let attempts=0;
  const result=await retryGemini503(async()=>({status:statuses[attempts++]}),async ms=>{delays.push(ms);});
  assert.equal(result.attempts,3);
  assert.equal(result.response.status,200);
  assert.deepEqual(delays,[400,800]);
});
test("persistent Gemini 503 stops after three upstream calls, not an unbounded loop",async()=>{
 let calls=0;const delays=[];
 const result=await retryGemini503(async()=>{calls++;return {status:503};},async ms=>{delays.push(ms);});
 assert.equal(calls,3);
 assert.equal(result.response.status,503);
 assert.deepEqual(delays,[400,800]);
});
test("non-503 failures are never retried",async()=>{
 for(const code of [400,403,429,500,504]){
  let calls=0;
  const result=await retryGemini503(async()=>{calls++;return {status:code};},async()=>{throw Error("unexpected retry");});
  assert.equal(calls,1);
  assert.equal(result.attempts,1);
 }
});
test("quota status remains read-only and never bypasses existing auth or daily reservation",()=>{
 const route=readFileSync(new URL("../app/api/dev/ai/route.ts",import.meta.url),"utf8");
 const inspector=readFileSync(new URL("../app/dev/ai/AiInspector.tsx",import.meta.url),"utf8");
 const sql=readFileSync(new URL("../supabase/migrations/20261205000800_ai_diagnostic_quota_status.sql",import.meta.url),"utf8");
 assert.match(route,/export async function GET\(request: Request\)/);
 assert.match(route,/if \(!authorised\(request\)\)/);
 assert.match(route,/rpc\/ai_diagnostic_quota_status/);
 assert.match(route,/rpc\/ai_reserve_diagnostic/);
 assert.match(route,/diagnostic_cooldown/);
 assert.match(route,/diagnostic_limit/);
 assert.match(route,/await getQuota\(\)/);
 assert.match(inspector,/Check allowance/);
 assert.match(inspector,/Gemini returned HTTP 503/);
 assert.match(sql,/revoke all on function public\.ai_diagnostic_quota_status\(\) from public, anon, authenticated/);
 assert.match(sql,/grant execute on function public\.ai_diagnostic_quota_status\(\) to service_role, playsafe_v2_app/);
 assert.doesNotMatch(sql,/insert into public\.ai_diagnostic_quota/i);
});

test("protected inspector explains key gating and quota lookup errors",()=>{
 const ui=readFileSync(new URL("../app/dev/ai/AiInspector.tsx",import.meta.url),"utf8");
 const review=readFileSync(new URL("../app/dev/ai/AiReviewPanel.tsx",import.meta.url),"utf8");
 assert.match(ui,/Enter your diagnostic key to unlock the allowance check/);
 assert.match(ui,/disabled=\{!keyReady\|\|busy\|\|quotaBusy\}/);
 assert.match(ui,/response\.status===404 \|\| response\.status===403/);
 assert.match(ui,/Key was not accepted|Diagnostic key was not accepted/);
 assert.match(ui,/Checking does not use a request/);
 assert.match(ui,/aria-label="Diagnostic request allowance"/);
 assert.match(ui,/Technical details · JSON/);
 assert.match(ui,/initialRunId=\{latestRunId \?\? "8"\}/);
 assert.match(ui,/key=\{latestRunId \?\? "initial"\}/);
 assert.match(review,/initialRunId:string/);
 assert.match(ui,/timeZone:"Australia\/Brisbane"/);
});
