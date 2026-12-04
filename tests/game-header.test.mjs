import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { cachedIgdbGameplay } from "../lib/igdbGameplayContext.ts";

registerHooks({resolve(specifier,context,next){
  if(specifier==="server-only")return next("data:text/javascript,export%20%7B%7D",context);
  const local=context.parentURL?.startsWith(new URL("../lib/",import.meta.url).href);
  return next(local&&/^\.\/[^.]+$/.test(specifier)?specifier+".ts":specifier,context);
}});
const {normalizeSteamMetadata}=await import("../lib/steamMetadata.ts");
const {metadataCoverage,createMetadataCache}=await import("../lib/metadataCache.ts");
test("Steam company information is optional, trimmed and deduplicated without adding safety coverage",()=>{
  const game=normalizeSteamMetadata(1,{1:{success:true,data:{type:"game",name:"Example",developers:["Studio"," Studio ",null,42,""],publishers:["Publisher"]}}},null);
  assert.deepEqual(game.developers,["Studio"]);
  assert.deepEqual(game.publishers,["Publisher"]);
  const coverage=metadataCoverage(game,{appdetails:true,getItems:true,getTagList:true});
  assert.equal(coverage["field:developers"],undefined);
  assert.equal(coverage["field:publishers"],undefined);
  assert.equal(normalizeSteamMetadata(1,{1:{success:true,data:{type:"game",name:"Example"}}},null).developers,null);
});
test("fresh exact IGDB mappings expose perspective and game type without guessing missing values",()=>{
  const now=Date.parse("2026-12-04");
  const mapping={app_id:1,status:"matched",igdb_id:2,expires_at:"2026-12-10"};
  const row={igdb_id:2,retrieved_at:"2026-12-03",expires_at:"2026-12-10",metadata:{id:2,summary:"Example",player_perspectives:[{name:"Third person"},{name:"Third person"},{name:""}],game_type:0}};
  const context=cachedIgdbGameplay(1,mapping,row,now);
  assert.deepEqual(context.perspectives,["Third person"]);
  assert.equal(context.gameType,0);
  assert.equal(cachedIgdbGameplay(3,mapping,row,now),null);
  assert.equal(cachedIgdbGameplay(1,mapping,row,Date.parse("2026-12-11")),null);
  const missing=cachedIgdbGameplay(1,mapping,{...row,metadata:{id:2,summary:"Example"}},now);
  assert.equal(missing.perspectives,undefined);
  assert.equal(missing.gameType,undefined);
});
test("header mode links and detailed mode cards use matching fragment identifiers",()=>{
  const source=readFileSync(new URL("../components/report/GameReport.tsx",import.meta.url),"utf8");
  assert.ok(source.includes('href={`#game-mode-${id.replaceAll("/", "-")}`}'));
  assert.ok(source.includes('id={`game-mode-${id.replaceAll("/", "-")}`}'));
  assert.ok(!source.includes("View game mode details"));
  assert.ok(!source.includes("IGDB game information is supplementary; Steam edition applicability is unconfirmed."));
});

test("legacy fresh snapshots refresh once, preserving valid data if upstream fails",async()=>{
  const now=Date.parse("2026-12-04"), sources={appdetails:true,getItems:true,getTagList:true};
  const legacy={appId:1,appType:"game",title:"Example"};
  const snapshot={metadata:legacy,sources,coverage:metadataCoverage(legacy,sources),retrieved_at:new Date(now-1000).toISOString(),expires_at:new Date(now+86400000).toISOString()};
  let stored=snapshot, calls=0;
  const options={now:()=>now,ttlSeconds:86400,needsRefresh:m=>m.developers===undefined||m.publishers===undefined,read:async()=>stored,save:async(_id,value)=>{stored=value;return true;}};
  const failed=createMetadataCache({...options,load:async()=>{throw Error("unavailable");}});
  const fallback=await failed(1);
  assert.equal(fallback.snapshot,snapshot);
  assert.equal(fallback.diagnostics.cache,"hit");
  const cache=createMetadataCache({...options,load:async()=>{calls++;return {metadata:{...legacy,developers:["Studio"],publishers:null},sources,failed:false};}});
  assert.deepEqual((await cache(1)).snapshot.metadata.developers,["Studio"]);
  assert.equal((await cache(1)).snapshot.metadata.publishers,null);
  assert.equal(calls,1);
});
