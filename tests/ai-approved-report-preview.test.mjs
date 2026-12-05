import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildApprovedReportPreview, consolidateApprovedEvidence } from "../lib/aiApprovedReportPreview.ts";
const newsUrl = gid => "https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/"+gid;
const base = {
 platform:"PC Steam",sourceType:"steam_news_api",
 sourceField:"Counter-Strike 2 Update",retrievedAt:"2026-12-05",
 applicability:"current_game_news",status:"source_quote_matched_unreviewed",
 check:"quote_matched_supplied_source_not_claim_verified"
};
const findings = [
 {...base, category:"voice_chat",claim:"Lobby voice chat was added.",
 sourceId:"steam:news:1803527891716520",sourceUrl:newsUrl("1803527891716520"),
 publishedAt:"2025-07-02", supportingQuote:"Added in-game lobby voice chat and voice chat during Premier Pick/Ban phase."},
 {...base, category:"communication_controls",claim:"Steam blocking affects lobby invitations.",
 sourceId:"steam:news:1799088287813512",sourceUrl:newsUrl("1799088287813512"),
 publishedAt:"2025-05-07",supportingQuote:'Lobby invites from players marked with "Block All Communication" in Steam will now be ignored in-game.'},
 {...base,category:"voice_chat",claim:"Most voice chat hitching was eliminated.",
 sourceId:"steam:news:5747236506604648570",sourceUrl:newsUrl("5747236506604648570"),
 publishedAt:"2024-06-11",supportingQuote:"Eliminated most hitching caused by in-game voice chat. Some users may still experience a hitch."},
 {...base,category:"loot_boxes",claim:"Players in Switzerland have X-Ray Scanner containers.",
 sourceId:"steam:news:1849827110426557",sourceUrl:newsUrl("1849827110426557"),
 publishedAt:"2026-11-19",supportingQuote:"Players in Switzerland will have an X-Ray Scanner tab in their Inventory. For those players, containers can only be opened via X-Ray Scanner."}
];
const reviews = [
 {index:0,decision:"approved",category:"voice_chat",claim:"Lobby voice chat was added in the Premier phase (Valve announcement 2025-07-02)."},
 {index:1,decision:"approved",category:"communication_controls",claim:"Blocked Steam users' invitations were ignored in-game (Valve announcement 2025-05-07)."},
 {index:2,decision:"approved",category:"voice_chat",claim:"Valve eliminated most voice chat hitching (Valve announcement 2024-06-11)."},
 {index:3,decision:"approved",category:"purchases",claim:"For players in Switzerland, an X-Ray Scanner opens containers (Valve announcement 2026-11-19)."}
];
test("reviewed Counter-Strike 2 findings map only to report's named sections",()=>{
 const result=buildApprovedReportPreview({appId:730,title:"Counter-Strike 2",findings,reviews});
 assert.equal(result.displayedCount,4);
 assert.equal(result.sections.playerCommunication.length,3);
 assert.equal(result.sections.spendingConsiderations.length,1);
 assert.equal(result.sections.spendingConsiderations[0].category,"purchases");
 assert.equal(result.sections.spendingConsiderations[0].scope,"regional_historical_announced");
 assert.equal(result.publicReportChanged,false);
 assert.equal(result.reportStatus,"private_preview_only");
});
test("rejected, unverified, missing-date, unreviewed, unsafe URLs never display",()=>{
 const unsafe=[
 {...findings[0],sourceUrl:"https://evil.example/news"},
 {...findings[0],status:"unverified"},
 {...findings[0],publishedAt:undefined},
 {...findings[0],sourceType:"steam_appdetails"}
 ];
 const all=[...findings,...unsafe];
 const incoming=[
 {index:0,decision:"rejected",category:"voice_chat",claim:"Ignored"},
 ...unsafe.map((_,i)=>({...reviews[0],index:findings.length+i}))
 ];
 const result=buildApprovedReportPreview({appId:730,title:"Counter-Strike 2",findings:all,reviews:incoming});
 assert.equal(result.displayedCount,0);
 assert.equal(result.approvedCount,4);
 assert.equal(result.excludedCount,4);
});
test("approved-but-unsupported loot box labels and regional scope removal are excluded",()=>{
 const result=buildApprovedReportPreview({appId:730,title:"Counter-Strike 2",findings,reviews:[
 {...reviews[3],category:"loot_boxes"},
 {...reviews[0],index:0,claim:"Lobby voice chat is enabled now (2025)."},
 {...reviews[3],index:3,claim:"Scanner opens containers (Valve announcement, 2026-11-19)."}
 ]});
 assert.equal(result.displayedCount,1);
 assert.equal(result.sections.spendingConsiderations.length,0);
});

test("private report preview consolidates duplicate voice evidence under one warning chip", () => {
  const result=buildApprovedReportPreview({appId:730,title:"Counter-Strike 2",findings,reviews});
  const communications=consolidateApprovedEvidence(result.sections.playerCommunication);
  const spending=consolidateApprovedEvidence(result.sections.spendingConsiderations);
  assert.deepEqual(communications.map(group=>group.label),["Voice chat","Communication controls"]);
  assert.equal(communications[0].state,"potential_concern");
  assert.equal(communications[0].chipLabel,"Potential concern");
  assert.equal(communications[0].evidence.length,2);
  assert.equal(communications[1].state,"informational");
  assert.equal(communications[1].chipLabel,"Control documented");
  assert.equal(spending.length,1);
  assert.equal(spending[0].state,"informational");
  assert.equal(spending[0].chipLabel,"Regional information");
  assert.match(spending[0].explanation,/does not establish randomised rewards/i);
});
test("exact duplicate approved excerpts are shown only once in Evidence", () => {
 const result=buildApprovedReportPreview({appId:730,title:"Counter-Strike 2",findings,reviews});
 const item=result.sections.playerCommunication[0];
 const grouped=consolidateApprovedEvidence([item,item]);
 assert.equal(grouped.length,1);
 assert.equal(grouped[0].evidence.length,1);
});

test("private preview follows existing five-row communication and one-card spending report structures",()=>{
  const component=readFileSync(new URL("../app/dev/ai/AiReviewPanel.tsx",import.meta.url),"utf8");
  for (const label of ["In-game chat","Voice chat","Text chat","Proximity voice chat","Communication controls"]) {
    assert.ok(component.includes('label:"'+label+'"'),"missing communication row "+label);
  }
  assert.match(component,/function CommunicationPreview/);
  assert.match(component,/function SpendingPreview/);
  assert.match(component,/<ApprovedEvidenceDropdown items=\{items\}\/>/);
  assert.match(component,/<ApprovedEvidenceDropdown items=\{all\}\/>/);
  assert.ok(!component.includes("PreviewSection"));
  assert.match(component,/<ReportStatus state=\{row\.group\?\.state\?\?"insufficient_information"\}/);
  assert.match(component,/className="grid gap-3 sm:grid-cols-2"/);
});

test("VRChat UGC approval appears in existing Online safety preview and is not excluded",()=>{
 const ugc={
   ...base,
   category:"ugc",
   claim:"VRChat includes user-created content.",
   sourceField:"Joining VRChat for the First Time? Welcome!",
   sourceId:"steam:news:1833968530898605",
   sourceUrl:newsUrl("1833968530898605"),
   publishedAt:"2026-06-01",
   supportingQuote:"In VRChat, all the content is made by the users."
 };
 const result=buildApprovedReportPreview({
   appId:438100,title:"VRChat",findings:[ugc],
   reviews:[{index:0,decision:"approved",category:"ugc",
     claim:"In a 2026 announcement, VRChat stated that its content is created by users."}]
 });
 assert.equal(result.approvedCount,1);
 assert.equal(result.displayedCount,1);
 assert.equal(result.excludedCount,0);
 assert.equal(result.sections.userGeneratedContent.length,1);
 assert.equal(result.sections.userGeneratedContent[0].category,"ugc");
 assert.equal(result.sections.userGeneratedContent[0].sourceUrl,ugc.sourceUrl);
});
test("private UGC card and public UGC card share the established report layout",()=>{
 const preview=readFileSync(new URL("../app/dev/ai/AiReviewPanel.tsx",import.meta.url),"utf8");
 const report=readFileSync(new URL("../components/report/GameReport.tsx",import.meta.url),"utf8");
 assert.match(preview,/function UserContentPreview/);
 assert.match(preview,/userContent=\{preview.sections.userGeneratedContent \?\? \[\]\}/);
 assert.match(preview,/User-generated content and modifications/);
 assert.match(report,/finding.category === "userContent" \? reviewedUserContent/);
});

test("source-matched Stardew marriage supports informational romance from Steam description",()=>{
 const excerpt="Court and marry a partner to share your life on the farm with. There are 12 available bachelors and bachelorettes to woo, each with unique character progression cutscenes.";
 const romance={...base,category:"mature_themes",sourceType:"steam_appdetails",
   sourceField:"about_the_game",sourceId:"steam:appdetails:about_the_game",
   sourceUrl:"https://store.steampowered.com/api/appdetails?appids=413150&cc=au&l=english",
   claim:"Players can court and marry available bachelors and bachelorettes.",
   publishedAt:undefined,supportingQuote:excerpt};
 const result=buildApprovedReportPreview({appId:413150,title:"Stardew Valley",
   findings:[romance],reviews:[{index:0,decision:"approved",category:"romance",
   claim:"Players can court and marry available characters on the farm."}]});
 assert.equal(result.displayedCount,1);
 assert.equal(result.excludedCount,0);
 assert.equal(result.sections.romanceRelationships.length,1);
 assert.equal(result.sections.romanceRelationships[0].category,"romance");
 assert.equal(result.sections.romanceRelationships[0].sourceLabel,"Steam developer description");
 assert.equal(result.sections.playerCommunication.length,0);
 assert.equal(result.sections.spendingConsiderations.length,0);
});
test("romance Steam description must match the game's own Steam App ID and approved category",()=>{
 const excerpt="Court and marry a partner to share your life on the farm with.";
 const entry={...base,category:"romance",sourceType:"steam_appdetails",
  sourceField:"about_the_game",sourceId:"steam:appdetails:about_the_game",
  sourceUrl:"https://store.steampowered.com/api/appdetails?appids=123456&cc=au&l=english",
  publishedAt:undefined,supportingQuote:excerpt,claim:"Players can court and marry a partner."};
 const result=buildApprovedReportPreview({appId:413150,title:"Stardew Valley",
  findings:[entry],reviews:[{index:0,decision:"approved",category:"romance",claim:entry.claim}]});
 assert.equal(result.displayedCount,0);
 assert.equal(result.excludedCount,1);
});
test("romance card is displayed within original report under an off-by-default flag",()=>{
 const game=readFileSync(new URL("../components/report/GameReport.tsx",import.meta.url),"utf8");
 const inspector=readFileSync(new URL("../app/dev/ai/AiReviewPanel.tsx",import.meta.url),"utf8");
 assert.match(game,/ROMANCE_REPORT_ENABLED === "true"/);
 assert.match(game,/category !== "romance" \|\| showRomance/);
 assert.match(game,/reviewedEvidence=\{finding.category === "purchases"/);
 assert.match(inspector,/function RomancePreview/);
 assert.match(inspector,/<RomancePreview items=\{preview.sections.romanceRelationships \?\? \[\]\}\/>/);
});
