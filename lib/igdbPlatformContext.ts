import {positiveId} from "./igdbMapping.ts";
const obj=(v:unknown)=>v && typeof v==="object" && !Array.isArray(v)?v as Record<string,unknown>:undefined;
const names=(v:unknown)=>Array.isArray(v)?[...new Set(v.slice(0,100).map(obj).map(o=>o?.name).filter((n):n is string=>typeof n==="string"&&!!n.trim()&&n.length<=150).map(n=>n.trim()))]:[];
const ids=(v:unknown)=>Array.isArray(v)?[...new Set(v.filter(positiveId))].slice(0,100):[];
const flags=["campaigncoop","dropin","lancoop","offlinecoop","onlinecoop","splitscreen","splitscreenonline"] as const;
const counts=["offlinecoopmax","offlinemax","onlinecoopmax","onlinemax"] as const;
export const PLATFORM_CONTEXT_VERSION=3;
export function normalizePlatformContext(gameId:number,platformId:number,value:unknown){
 const row=obj(value);
 if(!row||row.id!==gameId||!positiveId(gameId)||!positiveId(platformId))return null;
 const matches=Array.isArray(row.multiplayer_modes)?row.multiplayer_modes.map(obj).filter(m=>m&&m.game===gameId&&m.platform===platformId):[];
 const multiplayer=matches.length===1?matches[0]:undefined;
 const capabilities:Partial<Record<typeof flags[number],boolean>>={};
 const playerLimits:Partial<Record<typeof counts[number],number>>={};
 if(multiplayer){
  for(const key of flags){const v=multiplayer[key];if(typeof v==="boolean")capabilities[key]=v;}
  for(const key of counts){const v=multiplayer[key];if(typeof v==="number"&&Number.isSafeInteger(v)&&v>0&&v<=100000)playerLimits[key]=v;}
 }
 return {platformId,multiplayer:{status:matches.length===1?"reported":matches.length>1?"ambiguous":"unknown",capabilities,playerLimits},
  genres:names(row.genres),themes:names(row.themes),keywords:names(row.keywords),
  dlcIds:ids(row.dlcs),expansionIds:ids(row.expansions),similarGameIds:ids(row.similar_games),
  storyline:typeof row.storyline==="string"&&row.storyline.length<=12000?row.storyline:undefined,
  note:"Multiplayer records are provider-reported for the selected platform, not independently verified. Missing or zero limits are unknown. Additional content references do not establish paid purchases."};
}
export type IgdbPlatformContext=NonNullable<ReturnType<typeof normalizePlatformContext>>;
