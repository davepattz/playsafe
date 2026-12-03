import assert from "node:assert/strict";
import test from "node:test";
import { classificationCardSummary } from "../lib/classificationCardSummary.ts";

const card = { group:"official", descriptors:"Fantasy Violence\nBlood\nMild Language\nUse of Alcohol", englishDescriptors:null, steam:[{}], external:[], igdb:[{descriptors:["Blood","fantasy violence","Use of Alcohol","Mild Language","In-Game Purchases","Users Interact"]}] };
test("Hogwarts example preserves primary advice and displays only additional IGDB descriptors",()=>{
 const result=classificationCardSummary(card);
 assert.deepEqual(result.primary,["Fantasy Violence","Blood","Mild Language","Use of Alcohol"]);
 assert.deepEqual(result.additionalIgdb,["In-Game Purchases","Users Interact"]);
 assert.deepEqual(result.sources,["Steam","IGDB"]);
 assert.equal(result.hasIgdb,true);
});
test("translated advice is preferred and empty IGDB descriptors do not add copy",()=>{
 const result=classificationCardSummary({...card,descriptors:"Violência",englishDescriptors:"Violence",igdb:[{descriptors:[]}]});
 assert.deepEqual(result.primary,["Violence"]);
 assert.deepEqual(result.additionalIgdb,[]);
});
test("IGDB-only cards retain related status",()=>{
 const result=classificationCardSummary({...card,group:"related",descriptors:null,steam:[],igdb:[{descriptors:["Violence"," violence "]}]});
 assert.deepEqual(result.primary,[]);
 assert.deepEqual(result.additionalIgdb,["Violence"]);
 assert.deepEqual(result.sources,["IGDB"]);
 assert.equal(result.related,true);
});
