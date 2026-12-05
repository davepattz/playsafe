import test from "node:test";
import assert from "node:assert/strict";
import {playerCommunication} from "../lib/playerCommunication.ts";
const game = (extra={})=>({appType:"game",categories:[],...extra});
const row=(g,label,context=null,options={})=>playerCommunication(g,context,options).find(x=>x.label===label);
test("explicit developer chat evidence and accessibility categories",()=>{
 assert.equal(row(game({shortDescription:"Talk to teammates using voice chat."}),"Voice chat").status,"Identified");
 assert.equal(row(game({categories:[{id:1,name:"Chat Text-to-Speech"}]}),"Text chat").source,"Steam");
 assert.equal(row(game({shortDescription:"Use proximity voice chat."}),"Proximity voice chat").status,"Identified");
});
test("multiplayer alone is not chat evidence",()=>{
 assert.ok(playerCommunication(game({shortDescription:"Online multiplayer with friends."})).every(x=>x.status==="Unknown"));
});
test("negations, external services and future features are not confirmation",()=>{
 for(const shortDescription of ["No voice chat.","Voice chat via Discord.","Voice chat will arrive later.","Voice chat in a mod."]){
  assert.equal(row(game({shortDescription}),"Voice chat",{summary:"Voice chat is supported."}).status,"Unknown");
 }
});
test("IGDB evidence stays supplementary and is suppressed for stale or incomplete reports",()=>{
 const context={summary:"Use text chat with teammates."};
 assert.equal(row(game(),"Text chat",context).status,"Related information");
 for(const options of [{stale:true},{incomplete:true}]) assert.equal(row(game(),"Text chat",context,options).status,"Unknown");
 assert.equal(row(game({comingSoon:true}),"Text chat",context).status,"Unknown");
});

test("classification chat descriptor does not imply voice or text",()=>{
 const g=game({classifications:[{authority:"usk",rating:"16",descriptors:"Violence, In-game chat, Online interactivity"}]});
 assert.equal(row(g,"In-game chat").status,"Identified");
 assert.equal(row(g,"Voice chat").status,"Unknown");
 assert.equal(row(g,"Text chat").status,"Unknown");
 assert.equal(row(game({classifications:[{descriptors:"Users Interact"}]}),"In-game chat").status,"Unknown");
});
test("CS2 verified evidence is scoped to app 730 and does not infer proximity",()=>{
 const g=game({appId:730});
 for(const label of ["In-game chat","Voice chat","Text chat","Communication controls"]){
  const result=row(g,label);
  assert.equal(result.status,"Verified");
  assert.match(result.sourceUrl,/help.steampowered.com/);
 }
 assert.equal(row(g,"Proximity voice chat").status,"Unknown");
 assert.equal(row(game({appId:731}),"Voice chat").status,"Unknown");
 assert.equal(row(game({appId:730,appType:"dlc"}),"Voice chat").status,"Unknown");
});

test("Call of Duty launcher has scoped publisher evidence and two sources",()=>{
 const g=game({appId:1938090});
 const rows=playerCommunication(g);
 assert.equal(rows.length,5);
 for(const item of rows){
  assert.equal(item.status,"Verified");
  assert.equal(item.source,"Activision support");
  assert.match(item.scope,/Black Ops 7 and Warzone/);
  assert.match(item.sourceUrl,/support.activision.com\/warzone/);
  assert.match(item.additionalSourceUrl,/black-ops-7/);
 }
 assert.equal(row(game({appId:1938091}),"Voice chat").status,"Unknown");
 assert.equal(row(game({appId:1938090,appType:"dlc"}),"Voice chat").status,"Unknown");
 assert.equal(row(game({appId:730}),"Voice chat").source,"Valve support");
});
