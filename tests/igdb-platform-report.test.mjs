import test from "node:test";
import assert from "node:assert/strict";
import {buildIgdbPlatformReport,igdbPlatformFamily} from "../lib/igdbPlatformReportModel.ts";
const game={id:119388,name:"The Legend of Zelda: Tears of the Kingdom",summary:"Explore Hyrule",platforms:[{id:130,name:"Nintendo Switch"}],game_modes:[{name:"Single player"}]};
test("exact platform projection never implies an assessment",()=>{
 const result=buildIgdbPlatformReport(119388,130,game);
 assert.equal(result.platformName,"Nintendo Switch");
 assert.equal(result.report.subject.platform,"nintendo");
 assert.equal(result.report.subject.identifier.externalId,"119388");
 assert.equal(result.report.assessment.status,"not_assessed");
 assert.deepEqual(result.report.assessment.findings,[]);
 assert.ok(Object.values(result.report.coverage).every(v=>v==="unknown"));
 assert.deepEqual(result.gameModes,["Single player"]);
});
test("reject missing, conflicting or duplicate platform identifiers",()=>{
 assert.equal(buildIgdbPlatformReport(119388,167,game),null);
 assert.equal(buildIgdbPlatformReport(123,130,game),null);
 assert.equal(buildIgdbPlatformReport(119388,130,{...game,platforms:[...game.platforms,...game.platforms]}),null);
 assert.equal(buildIgdbPlatformReport(-1,130,game),null);
});
test("platform families are distinct",()=>{
 assert.equal(igdbPlatformFamily("PlayStation 5"),"playstation");
 assert.equal(igdbPlatformFamily("Xbox Series X|S"),"xbox");
 assert.equal(igdbPlatformFamily("Nintendo Switch 2"),"nintendo");
 assert.equal(igdbPlatformFamily("PC (Microsoft Windows)"),"pc");
});
