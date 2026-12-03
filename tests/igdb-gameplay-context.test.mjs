import assert from "node:assert/strict";
import test from "node:test";
import { cachedIgdbGameplay, supplementaryGameplay } from "../lib/igdbGameplayContext.ts";
const now=Date.parse("2026-12-04T00:00:00Z");
const mapping={app_id:1623730,status:"matched",igdb_id:151665,expires_at:"2027-01-02"};
const row={igdb_id:151665,retrieved_at:"2026-12-03",expires_at:"2026-12-10",metadata:{id:151665,summary:"Players enjoy crafting and base-building.",url:"https://www.igdb.com/games/palworld"}};
test("only fresh exact mappings supply gameplay context",()=>{
 const context=cachedIgdbGameplay(1623730,mapping,row,now);
 assert.ok(context);
 assert.equal(context.sourceUrl,row.metadata.url);
 assert.equal(cachedIgdbGameplay(552100,mapping,row,now),null);
 assert.equal(cachedIgdbGameplay(1623730,mapping,row,Date.parse("2026-12-11")),null);
 assert.equal(cachedIgdbGameplay(1623730,{...mapping,status:"ambiguous"},row,now),null);
});
test("supplementary gameplay avoids existing and negated concepts",()=>{
 const context=cachedIgdbGameplay(1623730,mapping,row,now);
 assert.deepEqual(supplementaryGameplay(context,"A survival game.",[]),["building","crafting"]);
 assert.deepEqual(supplementaryGameplay(context,"Features building.",["No crafting is available."]),[]);
 assert.deepEqual(supplementaryGameplay({...context,summary:"Crafting may arrive in a future update. No base-building is available."},"",[]),[]);
});
test("generic genre or combat terms alone do not establish gameplay additions",()=>{
 assert.deepEqual(supplementaryGameplay({summary:"A strategy RPG with combat.",sourceUrl:"https://www.igdb.com/",retrievedAt:"2026-12-03"},"",[]),[]);
});
