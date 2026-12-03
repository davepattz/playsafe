import test from "node:test";
import assert from "node:assert/strict";
import {combineSearchResults} from "../lib/combinedSearchModel.ts";
const now=Date.parse("2026-12-04");
const steam=[{appId:10,title:"Game"},{appId:20,title:"Game"}];
const igdb=[{provider:"igdb",igdbId:30,title:"Game",platforms:[{id:130,name:"Nintendo Switch"}],gameType:0,assessmentStatus:"not_assessed"}];
const mapping=(app_id)=>({app_id,igdb_id:30,status:"matched",retrieved_at:"2026-12-03",expires_at:"2026-12-05"});
test("same title does not establish identity and cached report wins ties",()=>{
 const results=combineSearchResults(steam,igdb,[],new Set([20]),"Game",now);
 assert.equal(results.length,3);
 assert.equal(results[0].appId,20);
 assert.equal(results[0].assessmentStatus,"report_available");
});
test("unique confirmed cached relationship preserves related platform data",()=>{
 const results=combineSearchResults(steam,igdb,[mapping(10)],new Set(),"Game",now);
 assert.equal(results.length,2);
 assert.equal(results[0].relatedPlatforms[0].name,"Nintendo Switch");
 assert.equal(results[0].assessmentStatus,"report_on_demand");
});
test("ambiguous and expired relationships keep separate results",()=>{
 assert.equal(combineSearchResults(steam,igdb,[mapping(10),mapping(20)],new Set(),"Game",now).length,3);
 assert.equal(combineSearchResults(steam,igdb,[{...mapping(10),expires_at:"2026-12-03"}],new Set(),"Game",now).length,3);
});
