import assert from "node:assert/strict";
import test from "node:test";
import { enrichedPositiveGameplay } from "../lib/igdbPositiveGameplay.ts";
const game={appType:"game",shortDescription:"A survival adventure."};
const assessment={categories:[]};
const context={summary:"Build your own bases. Craft items. Explore the world.",sourceUrl:"https://www.igdb.com/games/example",retrievedAt:"2026-12-04T00:00:00Z"};
test("explicit activities produce attributed supplementary chips",()=>{
 const features=enrichedPositiveGameplay(game,assessment,context);
 assert.deepEqual(features.map(f=>f.id).slice(0,3),["building","crafting","exploration"]);
 assert.ok(features.some(f=>f.id==="creativity"));
 assert.equal(new Set(features.map(f=>f.id)).size,features.length);
 assert.ok(features.every(f=>f.supplementary.sourceUrl===context.sourceUrl && f.evidence.length===0));
});
test("Steam chips remain primary and are not duplicated",()=>{
 const steam={categories:[{category:"positive",evidence:[{positiveFeature:"building",source:"community_tag",label:"Building"}]}]};
 const features=enrichedPositiveGameplay(game,steam,context);
 assert.equal(features.filter(f=>f.id==="building").length,1);
 assert.equal(features[0].supplementary,undefined);
 assert.equal(features[0].evidence[0].source,"community_tag");
});
test("negation, future content and stale reports cannot add chips",()=>{
 assert.deepEqual(enrichedPositiveGameplay(game,assessment,{...context,summary:"You cannot craft items. Explore the world in a future update."}),[]);
 assert.deepEqual(enrichedPositiveGameplay({...game,shortDescription:"You cannot build bases."},assessment,{...context,summary:"Build your own bases."}),[]);
 assert.deepEqual(enrichedPositiveGameplay(game,assessment,context,true),[]);
 assert.deepEqual(enrichedPositiveGameplay({...game,comingSoon:true},assessment,context),[]);
 assert.deepEqual(enrichedPositiveGameplay(game,assessment,{...context,summary:"A strategy multiplayer RPG."}),[]);
});

test("expanded explicit description signals enrich Steam without changing assessment",()=>{
 const a={categories:[]};
 const summary="Explore freely in a richly expressed open world. Crafting new blocks and tools is part of gameplay. The open-ended model allows players to create structures and artwork. Make strategic decisions. Your choices shape the story.";
 const features=enrichedPositiveGameplay(game,a,{...context,summary});
 for(const id of ["exploration","crafting","building","sandbox","creativity","strategy","decisions"])assert.ok(features.some(f=>f.id===id),id);
 assert.deepEqual(a.categories,[]);
 assert.ok(features.every(f=>f.supplementary&&f.evidence.length===0));
});
test("conflicting Steam descriptions suppress newly supported signals",()=>{
 const summary="The open-ended model allows players to create structures. Make strategic decisions.";
 const features=enrichedPositiveGameplay({...game,shortDescription:"No building or creative sandbox. There are no strategic decisions."},assessment,{...context,summary});
 assert.ok(!features.some(f=>["building","sandbox","creativity","strategy"].includes(f.id)));
});
test("expanded signals do not inherit platform records or genre labels",()=>{
 assert.deepEqual(enrichedPositiveGameplay(game,assessment,{...context,summary:"An adventure game.",multiplayer:{status:"reported",capabilities:{onlinecoop:true}},genres:["Puzzle","Strategy"]}),[]);
 assert.deepEqual(enrichedPositiveGameplay(game,assessment,{...context,summary:"You might make strategic decisions in a future update. No crafting new blocks and tools."}),[]);
});
