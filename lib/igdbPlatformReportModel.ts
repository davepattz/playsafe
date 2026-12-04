import { positiveId } from "./igdbMapping.ts";
import { unassessedPlatformReport } from "./platformReport.ts";
import type { GamePlatform } from "./gameIdentity";
const obj=(value:unknown)=>value && typeof value==="object" && !Array.isArray(value)?value as Record<string,unknown>:undefined;
const label=(value:unknown,max=300)=>typeof value==="string" && value.trim() && value.length<=max?value.trim():undefined;
export function igdbPlatformFamily(name:string):GamePlatform{
  if(/playstation|ps vita|\bpsp\b/i.test(name))return "playstation";
  if(/xbox/i.test(name))return "xbox";
  if(/nintendo|game boy|gamecube|wii|famicom|virtual boy|game & watch|64dd|satellaview/i.test(name))return "nintendo";
  if(/windows|linux|macintosh|\bmac\b|\bpc\b/i.test(name))return "pc";
  if(/android|\bios\b/i.test(name))return "mobile";
  return "other";
}
export function buildIgdbPlatformReport(gameId:number,platformId:number,value:unknown){
  const row=obj(value);
  if(!positiveId(gameId)||!positiveId(platformId)||!row||row.id!==gameId)return null;
  const title=label(row.name);
  if(!title || !Array.isArray(row.platforms) || row.platforms.length>100)return null;
  const matches=row.platforms.map(obj).filter(p=>p?.id===platformId);
  if(matches.length!==1)return null;
  const platformName=label(matches[0]?.name,150);
  if(!platformName)return null;
  const report=unassessedPlatformReport({identity:null,identifier:{provider:"igdb",externalId:String(gameId)},title,
    platform:igdbPlatformFamily(platformName),editionTitle:label(row.version_title)??title});
  const summary=label(row.summary,12000);
  const modes=Array.isArray(row.game_modes)?row.game_modes.slice(0,30).map(obj).map(m=>label(m?.name,150)).filter((v):v is string=>!!v):[];
  const platforms=row.platforms.map(obj).filter(p=>p&&positiveId(p.id)&&label(p.name,150)).map(p=>({id:p!.id as number,name:label(p!.name,150)!})).filter((p,_,all)=>all.filter(q=>q.id===p.id).length===1);
  const coverId=obj(row.cover)?.image_id;
  const coverImage=typeof coverId==="string"&&/^[a-zA-Z0-9_]{1,80}$/.test(coverId)?"https://images.igdb.com/igdb/image/upload/t_cover_big/"+coverId+".jpg":undefined;
  const sourceUrl=typeof row.url==="string"&&/^https:\/\/www\.igdb\.com\/games\/[a-zA-Z0-9-]+\/?$/.test(row.url)?row.url:undefined;
  return {report,platformId,platformName,platforms,coverImage,sourceUrl,summary,gameModes:[...new Set(modes)],source:"IGDB" as const,
    notice:"Game-level information is provided by IGDB. It may not describe this particular platform edition. No release-specific safety assessment has been made."};
}
