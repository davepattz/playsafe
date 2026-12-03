import test from "node:test";
import assert from "node:assert/strict";
import { cachedSimilarIgdbIds, freshMappedIgdbId } from "../lib/igdbAlternativeSimilarity.ts";
const now=Date.parse("2026-12-04T00:00:00Z");
const mapping={app_id:552100,status:"matched",igdb_id:30650,retrieved_at:"2026-12-03",expires_at:"2026-12-30"};
const row={igdb_id:30650,retrieved_at:"2026-12-03",expires_at:"2026-12-10",metadata:{id:30650,similar_games:[122666,122666,30650,91]}};
test("fresh exact mapping produces deduplicated similarity hints",()=>{
 assert.deepEqual(cachedSimilarIgdbIds(552100,mapping,row,now),[122666,91]);
});
test("stale, ambiguous and mismatched records are excluded",()=>{
 for(const bad of [{...mapping,status:"ambiguous"},{...mapping,app_id:1},{...mapping,expires_at:"2026-12-01"}]){
  assert.equal(freshMappedIgdbId(552100,bad,now),null);
  assert.deepEqual(cachedSimilarIgdbIds(552100,bad,row,now),[]);
 }
 for(const bad of [{...row,igdb_id:1},{...row,expires_at:"2026-12-01"},{...row,metadata:{id:30650,similar_games:["91"]}}]){
  assert.deepEqual(cachedSimilarIgdbIds(552100,mapping,bad,now),[]);
 }
});
