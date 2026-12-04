import "server-only";
import { igdb, IgdbError } from "./igdbClient";
import { positiveId } from "./igdbMapping";
import { buildIgdbPlatformReport } from "./igdbPlatformReportModel";
import { normalizeIgdbRatings } from "./igdbRatings";
import { v2DatabaseConfigured } from "./v2Database";

type Result = NonNullable<ReturnType<typeof buildIgdbPlatformReport>> & {
  ratings: ReturnType<typeof normalizeIgdbRatings>;
  retrievedAt: string;
};
const cache=new Map<string,{value:Result;expires:number}>();
const pending=new Map<string,Promise<Result|null>>();
export async function loadIgdbPlatformReport(gameId:number,platformId:number):Promise<Result|null>{
  if(process.env.IGDB_PLATFORM_REPORTS!=="true" || process.env.MONETISATION_ENABLED==="true")throw new IgdbError("disabled");
  if(!v2DatabaseConfigured() || !positiveId(gameId) || !positiveId(platformId))throw new IgdbError("configuration");
  const key=gameId+":"+platformId;
  const existing=cache.get(key);
  if(existing && existing.expires>Date.now())return existing.value;
  const active=pending.get(key);
  if(active)return active;
  if(pending.size>=2)throw new IgdbError("busy");
  const work=(async()=>{
    const rows=await igdb.query("games","fields id,name,summary,version_title,platforms.id,platforms.name,game_modes.name,age_ratings; where id = "+gameId+"; limit 1;");
    if(!rows.length)return null;
    if(rows.length!==1)throw new IgdbError("invalid_response");
    const projection=buildIgdbPlatformReport(gameId,platformId,rows[0]);
    if(!projection)return null;
    const raw=(rows[0] as Record<string,unknown>).age_ratings??[];
    if(!Array.isArray(raw)||raw.length>100||!raw.every(positiveId))throw new IgdbError("invalid_response");
    const ids=[...new Set(raw)].sort((a,b)=>a-b);
    const records=ids.length?await igdb.query("age_ratings","fields id,organization.name,rating_category.rating,rating_category.organization,rating_content_descriptions.description,rating_content_descriptions.organization; where id = ("+ids.join(",")+"); limit 100;"):[];
    const ratings=normalizeIgdbRatings(ids,records);
    const value:Result={...projection,ratings,retrievedAt:new Date().toISOString()};
    cache.delete(key);
    if(cache.size>=64){const oldest=cache.keys().next().value;if(oldest!==undefined)cache.delete(oldest);}
    cache.set(key,{value,expires:Date.now()+300000});
    return value;
  })().finally(()=>pending.delete(key));
  pending.set(key,work);
  return work;
}
