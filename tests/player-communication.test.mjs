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
