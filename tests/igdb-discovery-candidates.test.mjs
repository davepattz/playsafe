import test from "node:test";
import assert from "node:assert/strict";
import { reverseSteamCandidates } from "../lib/igdbDiscoveryCandidates.ts";
const row=(uid,game,external_game_source=1)=>({uid,game,external_game_source});
test("deduplicates valid candidates and excludes source and ambiguous IDs",()=>{
 assert.deepEqual(reverseSteamCandidates(10,1,[20,30],[row("10",20),row("11",20),row("11",20),row("12",20),row("12",30)]),[{appId:11,igdbId:20}]);
});
test("rejects malformed, unrelated and truncated responses",()=>{
 for(const rows of [[row("01",20)],[row("11",20,2)],[row("11",99)],[row("4294967296",20)],Array.from({length:100},()=>row("11",20))]){
  assert.deepEqual(reverseSteamCandidates(10,1,[20,30],rows),[]);
 }
});
