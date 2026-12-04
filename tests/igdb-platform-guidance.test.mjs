import test from "node:test";
import assert from "node:assert/strict";
import {normalizePlatformContext} from "../lib/igdbPlatformContext.ts";
import {buildIgdbPlatformReport} from "../lib/igdbPlatformReportModel.ts";
import {buildIgdbParentalGuidance} from "../lib/igdbParentalGuidance.ts";
const row={id:123,name:"Example",platforms:[{id:130,name:"Nintendo Switch"},{id:48,name:"PlayStation 4"}],summary:"Solve puzzles and build your own houses.",genres:[{name:"Adventure"}],multiplayer_modes:[{game:123,platform:130,offlinecoop:true,offlinecoopmax:2,onlinemax:0},{game:123,platform:48,onlinecoop:true,onlinemax:8}],dlcs:[45]};
const at="2026-12-04T00:00:00.000Z";
const rating={id:1,authority:"ESRB",organizationId:1,rating:"E10+",source:"IGDB",applicability:"unconfirmed",descriptors:[{id:2,description:"Mild Fantasy Violence"}]};
test("platform capabilities never inherit another platform's data",()=>{
 const c=normalizePlatformContext(123,130,row);
 assert.equal(c.multiplayer.capabilities.offlinecoop,true);
 assert.equal(c.multiplayer.playerLimits.offlinecoopmax,2);
 assert.equal(c.multiplayer.playerLimits.onlinemax,undefined);
 assert.equal(c.multiplayer.capabilities.onlinecoop,undefined);
 assert.equal(normalizePlatformContext(123,48,row).multiplayer.playerLimits.onlinemax,8);
});
test("duplicate and wrong-game multiplayer entries cannot establish capabilities",()=>{
 const c=normalizePlatformContext(123,130,{...row,multiplayer_modes:[row.multiplayer_modes[0],row.multiplayer_modes[0]]});
 assert.equal(c.multiplayer.status,"ambiguous");
 assert.deepEqual(c.multiplayer.playerLimits,{});
 assert.equal(normalizePlatformContext(123,130,{...row,multiplayer_modes:[{game:999,platform:130,onlinemax:8}]}).multiplayer.status,"unknown");
});
test("guidance preserves unassessed report and does not infer purchases from DLC",()=>{
 const projection=buildIgdbPlatformReport(123,130,row);
 const guidance=buildIgdbParentalGuidance(projection.report,[rating],at,normalizePlatformContext(123,130,row),projection.summary);
 assert.equal(projection.report.assessment.status,"not_assessed");
 assert.deepEqual(projection.report.assessment.findings,[]);
 assert.equal(guidance.status,"preliminary");
 assert.equal(guidance.onlinePlayReported,null);
 assert.equal(guidance.additionalContent.dlcCount,1);
 assert.equal(guidance.categories.find(c=>c.category==="purchases").state,"insufficient_information");
 assert.equal(guidance.categories.find(c=>c.category==="violence").state,"reported_signal");
 assert.ok(guidance.positiveGameplay.some(f=>f.id==="problemSolving"));
 assert.ok(guidance.positiveGameplay.some(f=>f.id==="building"));
 assert.ok(guidance.positiveGameplay.every(f=>f.applicability==="unconfirmed"));
});
test("negated and hypothetical descriptions and genre alone do not establish positives",()=>{
 const projection=buildIgdbPlatformReport(123,130,row);
 const context=normalizePlatformContext(123,130,{...row,genres:[{name:"Puzzle"}],multiplayer_modes:[]});
 const g=buildIgdbParentalGuidance(projection.report,[],at,context,"No puzzles to solve. You might build your own houses in a future expansion.");
 assert.deepEqual(g.positiveGameplay,[]);
 assert.equal(g.categories.find(c=>c.category==="violence").state,"insufficient_information");
});

test("creator-made online games establish related signals without platform confirmation",()=>{
 const projection=buildIgdbPlatformReport(123,130,row);
 const g=buildIgdbParentalGuidance(projection.report,[],at,undefined,"Fortnite is a free-to-play online game where you and your friends can create, play and battle. Discover creator-made games.");
 assert.equal(g.onlinePlayReported,null);
 for(const key of ["onlineInteraction","userContent"])assert.equal(g.categories.find(c=>c.category===key).state,"reported_signal");
 assert.match(g.gameplaySummary,/Related game information reports online interaction/);
});
test("platform co-op and online capabilities align with preliminary categories",()=>{
 const projection=buildIgdbPlatformReport(123,48,row);
 const g=buildIgdbParentalGuidance(projection.report,[],at,normalizePlatformContext(123,48,row),"Explore incredible places far from the kingdom.");
 assert.equal(g.onlinePlayReported,true);
 for(const key of ["onlineInteraction","positive"])assert.equal(g.categories.find(c=>c.category===key).state,"reported_signal");
 assert.ok(g.positiveGameplay.some(f=>f.id==="cooperation"));
 assert.ok(g.positiveGameplay.some(f=>f.id==="exploration"));
});
