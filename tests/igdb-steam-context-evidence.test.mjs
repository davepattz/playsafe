import test from "node:test";
import assert from "node:assert/strict";
import {steamContextEvidence} from "../lib/igdbSteamContextEvidence.ts";
import {cachedIgdbGameplay} from "../lib/igdbGameplayContext.ts";
const base={summary:"Online multiplayer servers host player-created maps. The game includes in-game purchases.",sourceUrl:"https://www.igdb.com/games/example",retrievedAt:"2026-12-04T00:00:00Z"};
test("related descriptions surface online, UGC and purchase evidence",()=>{
 const e=steamContextEvidence(base);
 assert.equal(e.online.length,1);assert.equal(e.ugc.length,1);assert.equal(e.spending.length,1);assert.deepEqual(e.modes,[]);
});
test("no claims from negation, planned content or stale context",()=>{
 const e=steamContextEvidence({...base,summary:"Online multiplayer is planned. No user-generated content. No in-game purchases."});
 assert.deepEqual(e,{online:[],ugc:[],spending:[],modes:[]});
 assert.deepEqual(steamContextEvidence(base,[],true),e);
 assert.deepEqual(steamContextEvidence(base,["No online multiplayer. No user-generated content. No purchases."]),e);
});
test("additional content is not proof of paid DLC",()=>{
 const e=steamContextEvidence({...base,summary:"An adventure game.",additionalContent:{dlcCount:2,expansionCount:1}});
 assert.equal(e.spending.length,1);assert.match(e.spending[0],/cost are unconfirmed/);
});
test("only matching Windows PC records are projected, ambiguous rows ignored",()=>{
 const now=Date.parse("2026-12-04T12:00:00Z");
 const mapping={app_id:123,status:"matched",igdb_id:456,expires_at:"2027-01-01"};
 const row={igdb_id:456,retrieved_at:"2026-12-04",expires_at:"2026-12-11",metadata:{id:456,summary:"A game.",platforms:[{id:6},{id:130}],multiplayer_modes:[{game:456,platform:130,onlinecoop:true}],dlcs:[7,7,8],expansions:[9]}};
 assert.equal(cachedIgdbGameplay(123,mapping,row,now).pcMultiplayer,undefined);
 assert.deepEqual(cachedIgdbGameplay(123,mapping,row,now).additionalContent,{dlcCount:2,expansionCount:1});
 row.metadata.multiplayer_modes.push({game:456,platform:6,onlinecoop:true});
 assert.deepEqual(steamContextEvidence(cachedIgdbGameplay(123,mapping,row,now)).modes,["Online co-op"]);
 row.metadata.multiplayer_modes.push({game:456,platform:6,onlinecoop:false});
 assert.equal(cachedIgdbGameplay(123,mapping,row,now).pcMultiplayer,undefined);
});
