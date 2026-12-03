import test from "node:test";
import assert from "node:assert/strict";
import { unassessedPlatformReport } from "../lib/platformReport.ts";
import { steamPlatformReport } from "../lib/steamPlatformReport.ts";
import { assessSteamGame } from "../lib/assessmentEngine.ts";
const subject={identity:null,identifier:{provider:"igdb",externalId:"123"},title:"Console fixture",editionTitle:"Console fixture",platform:"nintendo"};
test("unassessed console release has unknown coverage and no findings",()=>{
 const report=unassessedPlatformReport(subject);
 assert.equal(report.assessment.status,"not_assessed");
 assert.deepEqual(report.assessment.findings,[]);
 assert.ok(Object.values(report.coverage).every(value=>value==="unknown"));
});
const game={appId:123,title:"Fixture",appType:"game",shortDescription:"Solve puzzles.",developerMatureDisclosure:"Strong violence",storeUrl:"https://store.steampowered.com/app/123/",tags:[],categories:[]};
const assessment=assessSteamGame(game,"2026-12-04T00:00:00Z");
const sources={appdetails:true,getItems:true,getTagList:true};
test("Steam adapter preserves findings and missing ratings",()=>{
 const report=steamPlatformReport(game,assessment,sources);
 assert.equal(report.subject.identifier.externalId,"123");
 assert.equal(report.subject.identity,null);
 assert.equal(report.assessment.findings.find(item=>item.category==="violence").state,"significant_concern");
 assert.equal(report.coverage.classification,"unknown");
});
test("supplementary IGDB advice does not alter findings",()=>{
 const ratings=[{id:1,authority:"ESRB",authorityId:"esrb",region:"North America",rating:"T",descriptors:["Fantasy Violence"],sourceUrl:"https://www.igdb.com/games/fixture",retrievedAt:"2026-12-04"}];
 const base=steamPlatformReport(game,assessment,sources);
 const enriched=steamPlatformReport(game,assessment,sources,{ratings});
 assert.deepEqual(enriched.assessment,base.assessment);
 assert.equal(enriched.supplementaryEvidence[0].applicability,"unconfirmed");
 assert.equal(enriched.supplementaryEvidence[0].provenance.provider,"igdb");
 const stale=steamPlatformReport(game,assessment,sources,{ratings,stale:true});
 assert.equal(stale.coverage.content,"stale");
 assert.deepEqual(stale.supplementaryEvidence,[]);
});
