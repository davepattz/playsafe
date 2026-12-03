import assert from "node:assert/strict";
import test from "node:test";
import { enrichedPositiveGameplay } from "../lib/igdbPositiveGameplay.ts";
const game={appType:"game",shortDescription:"A survival adventure."};
const assessment={categories:[]};
const context={summary:"Build your own bases. Craft items. Explore the world.",sourceUrl:"https://www.igdb.com/games/example",retrievedAt:"2026-12-04T00:00:00Z"};
test("explicit activities produce attributed supplementary chips",()=>{
 const features=enrichedPositiveGameplay(game,assessment,context);
 assert.deepEqual(features.map(f=>f.id),["building","crafting","exploration"]);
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
