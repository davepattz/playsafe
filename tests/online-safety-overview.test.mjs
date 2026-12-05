import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { onlineSafetyOverview } from "../lib/onlineSafetyOverview.ts";

const entry=(name)=>({name,id:null});
test("generic multiplayer does not imply internet multiplayer",()=>{
 assert.equal(onlineSafetyOverview({multiplayer:[entry("Multi-player")],workshop:true}).multiplayer,"Available (mode unspecified)");
});
test("specific Steam multiplayer modes are preserved without repetitive generic label",()=>{
 const summary=onlineSafetyOverview({multiplayer:[entry("Multi-player"),entry("PvP"),entry("Online PvP"),entry("Online PvP")],workshop:null});
 assert.equal(summary.multiplayer,"PvP · Online PvP");
 assert.equal(summary.workshop,"Not listed in available Steam data.");
});
test("missing multiplayer or Workshop data does not imply absence",()=>{
 assert.deepEqual(onlineSafetyOverview({multiplayer:null,workshop:null}),{
  multiplayer:"Not identified in Steam data",workshop:"Not listed in available Steam data."
 });
});
test("Workshop listing uses neutral wording, not a safety warning",()=>{
 const result=onlineSafetyOverview({multiplayer:[],workshop:true});
 assert.equal(result.workshop,"Available — community content may differ from the base game.");
});
test("report retains existing Player communication table and Evidence dropdown",()=>{
 const source=readFileSync(new URL("../components/report/GameReport.tsx",import.meta.url),"utf8");
 assert.match(source,/onlineSafetyOverview\(game\)/);
 assert.match(source,/<dt className="font-bold">Multiplayer<\/dt>/);
 assert.match(source,/<dt className="font-bold">Steam Workshop<\/dt>/);
 assert.match(source,/Identified features and controls\. Others may still be present\./);
 assert.match(source,/communication\.map\(item =>/);
 assert.match(source,/<summary className="min-h-11 cursor-pointer py-3 font-bold text-ps-accent">Evidence<\/summary>/);
});
