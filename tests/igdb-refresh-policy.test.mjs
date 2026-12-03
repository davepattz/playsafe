import assert from "node:assert/strict";
import test from "node:test";
import { needsIgdbRefresh } from "../lib/igdbRefreshPolicy.ts";
const now=Date.parse("2026-12-04T00:00:00Z");
const expiry="2026-12-10T00:00:00Z";
const mapping={status:"matched",igdb_id:42,expires_at:expiry};
const row={igdb_id:42,expires_at:expiry,metadata:{id:42,age_ratings:[9],playsafe_rating_snapshot:{ids:[9],records:[{id:9}],expiresAt:expiry}}};
test("missing and expired mappings refresh, fresh negative mappings do not",()=>{
 assert.equal(needsIgdbRefresh(undefined,undefined,now),true);
 for(const status of ["not_found","ambiguous"]){
  assert.equal(needsIgdbRefresh({status,expires_at:expiry},undefined,now),false);
  assert.equal(needsIgdbRefresh({status,expires_at:"2026-12-03"},undefined,now),true);
 }
});
test("fresh and complete snapshots skip enrichment",()=>{
 assert.equal(needsIgdbRefresh(mapping,row,now),false);
 assert.equal(needsIgdbRefresh(mapping,{...row,expires_at:"2026-12-03"},now),true);
 assert.equal(needsIgdbRefresh(mapping,{...row,metadata:{...row.metadata,age_ratings:[9,10]}},now),true);
 assert.equal(needsIgdbRefresh(mapping,{...row,metadata:{id:42,playsafe_rating_snapshot:{ids:[],records:[],expiresAt:expiry}}},now),false);
 assert.equal(needsIgdbRefresh(mapping,{...row,igdb_id:43},now),true);
});
