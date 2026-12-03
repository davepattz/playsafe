import assert from "node:assert/strict";
import test from "node:test";
import { supplementaryContentEvidence } from "../lib/igdbContentEvidence.ts";
const rating={id:158038,authority:"ESRB",authorityId:"esrb",region:"North America",rating:"T",descriptors:["Fantasy Violence","Drug Reference","Mild Language"," fantasy violence "],sourceUrl:"https://www.igdb.com/games/teardown",retrievedAt:"2026-12-04"};
test("known descriptors map to relevant categories and preserve rating provenance",()=>{
 assert.equal(supplementaryContentEvidence([rating],"violence").length,1);
 assert.equal(supplementaryContentEvidence([rating],"substances")[0].rating.id,158038);
 assert.equal(supplementaryContentEvidence([rating],"strongLanguage")[0].descriptor,"Mild Language");
 assert.deepEqual(supplementaryContentEvidence([rating],"graphicViolence"),[]);
});
test("empty, negative and unknown descriptors do not create findings",()=>{
 for(const descriptors of [[],["No violence"],["Possibly violent"],["Blood"]]){
  assert.deepEqual(supplementaryContentEvidence([{...rating,descriptors}],"violence"),[]);
 }
});
test("interactive descriptors do not imply online mode or purchase severity",()=>{
 const evidence=supplementaryContentEvidence([{...rating,descriptors:["Users Interact","In-Game Purchases"]}],"onlineInteraction");
 assert.equal(evidence[0].descriptor,"Users Interact");
 assert.equal(Object.hasOwn(evidence[0],"state"),false);
});
