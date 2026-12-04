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

test("expanded exact descriptors retain original consumer advice without assigning severity",()=>{
 const related={...rating,descriptors:["Mild Fantasy Violence","Violência (Violence)","Animated Blood","Crime","Mild Suggestive Themes","Tobacco Use","Frightening Content","Romantic Themes"]};
 for(const [category,count] of [["violence",2],["graphicViolence",1],["matureThemes",2],["substances",1],["horror",1],["romance",1]]){
  const evidence=supplementaryContentEvidence([related],category);
  assert.equal(evidence.length,count,category);
  assert.ok(evidence.every(e=>e.rating.id===rating.id&&e.provenance.scope==="unconfirmed"&&!Object.hasOwn(e,"state")));
 }
 assert.deepEqual(supplementaryContentEvidence([related],"sexualContent"),[]);
});
test("ambiguous or negated descriptions do not become classification signals",()=>{
 const related={...rating,descriptors:["Comic Mischief","No frightening content","Possible crime","Not violent","No blood"]};
 for(const category of ["violence","graphicViolence","matureThemes","horror"])assert.deepEqual(supplementaryContentEvidence([related],category),[]);
});
