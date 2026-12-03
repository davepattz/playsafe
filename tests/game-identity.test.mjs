import test from "node:test";
import assert from "node:assert/strict";
import { steamIdentityInput, parseGameIdentity } from "../lib/gameIdentity.ts";
test("valid Steam identifiers preserve existing app identity",()=>{
 assert.deepEqual(steamIdentityInput(552100," Brick Rigs "),{p_app_id:552100,p_title:"Brick Rigs"});
 for(const id of [0,-1,1.5,4294967296,NaN,"552100"]) assert.equal(steamIdentityInput(id,"Game"),null);
 for(const title of [""," ","a".repeat(301),null]) assert.equal(steamIdentityInput(1,title),null);
});
test("game and release identities must be distinct valid UUIDs",()=>{
 const gameId="12345678-1234-4234-8234-123456789abc";
 const releaseId="12345678-1234-4234-8234-123456789abd";
 assert.deepEqual(parseGameIdentity({gameId,releaseId}),{gameId,releaseId});
 for(const value of [null,{}, {gameId,releaseId:gameId},{gameId,releaseId:123},{gameId:"552100",releaseId}]) assert.equal(parseGameIdentity(value),null);
});
