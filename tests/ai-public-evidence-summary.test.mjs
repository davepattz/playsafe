import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { conciseApprovedEvidence } from "../lib/aiPublicEvidenceSummary.ts";

const url=(id)=>"https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/"+id;
const item=(category,supportingQuote,id,date,scope="historical_announced")=>({
  category,label:category,claim:"Reviewer-approved claim (Valve announcement, "+date+").",
  sourceUrl:url(id),supportingQuote,publishedAt:date,sourceLabel:"Valve announcement",scope
});
test("two voice chat announcements consolidate to one feature with two sources",()=>{
  const result=conciseApprovedEvidence([
    item("voice_chat","Added in-game lobby voice chat and voice chat during Premier Pick/Ban phase.","1803527891716520","2025-07-02"),
    item("voice_chat","Eliminated most hitching caused by in-game voice chat. Streamlined Push to Talk.","5747236506604648570","2024-06-11")
  ]);
  assert.equal(result.length,1);
  assert.equal(result[0].category,"voice_chat");
  assert.equal(result[0].sources.length,2);
  assert.match(result[0].summary,/Premier Pick\/Ban/);
  assert.match(result[0].summary,/push-to-talk settings/);
  assert.doesNotMatch(result[0].summary,/Eliminated most hitching/);
});
test("repeat source evidence does not duplicate links or summary",()=>{
  const original=item("communication_controls","Lobby invites from players marked with Block All Communication in Steam will now be ignored in-game.","1799088287813512","2025-05-07");
  const result=conciseApprovedEvidence([original,original]);
  assert.equal(result.length,1);
  assert.equal(result[0].sources.length,1);
  assert.match(result[0].summary,/communication blocking/);
});
test("regional purchase summary preserves scope without alleging random rewards",()=>{
  const result=conciseApprovedEvidence([item("purchases","Players in Switzerland will have an X-Ray Scanner tab in Inventory. Containers can only be opened via X-Ray Scanner.","1849827110426557","2026-11-19","regional_historical_announced")]);
  assert.equal(result.length,1);
  assert.equal(result[0].regional,true);
  assert.match(result[0].summary,/Switzerland/);
  assert.match(result[0].summary,/does not establish randomised paid rewards/);
});
test("public report components no longer print original evidence excerpts or a second AI evidence section",()=>{
  const sections=readFileSync(new URL("../components/report/ReportSections.tsx",import.meta.url),"utf8");
  const game=readFileSync(new URL("../components/report/GameReport.tsx",import.meta.url),"utf8");
  assert.ok(!sections.includes("Original evidence:"));
  assert.ok(!sections.includes("Reviewed Valve announcements"));
  assert.ok(!game.includes("Reviewed Valve announcements"));
  assert.match(game,/ReviewedOfficialEvidence evidence=\{matched\}/);
  assert.match(game,/reviewedCommunicationSummary\.filter/);
});
