import "server-only";
import { igdb, IgdbError } from "./igdbClient";
import { positiveId } from "./igdbMapping";
import { buildIgdbPlatformReport } from "./igdbPlatformReportModel";
import { buildIgdbParentalGuidance } from "./igdbParentalGuidance";
import { normalizePlatformContext, PLATFORM_CONTEXT_VERSION, type IgdbPlatformContext } from "./igdbPlatformContext";
import { normalizeIgdbRatings } from "./igdbRatings";
import { v2Database, v2DatabaseConfigured } from "./v2Database";

type Result = NonNullable<ReturnType<typeof buildIgdbPlatformReport>> & {
  ratings: ReturnType<typeof normalizeIgdbRatings>;
  retrievedAt: string;
  context: IgdbPlatformContext;
  guidance: ReturnType<typeof buildIgdbParentalGuidance>;
};
const cache=new Map<string,{value:Result;expires:number}>();
const pending=new Map<string,Promise<Result|null>>();
export async function loadIgdbPlatformReport(gameId:number,platformId:number):Promise<Result|null>{
  if (process.env.IGDB_ENABLED === "false" || process.env.IGDB_PLATFORM_REPORTS!=="true" || process.env.MONETISATION_ENABLED==="true")throw new IgdbError("disabled");
  if(!v2DatabaseConfigured() || !positiveId(gameId) || !positiveId(platformId))throw new IgdbError("configuration");
  const key=gameId+":"+platformId;
  const existing=cache.get(key);
  if(existing && existing.expires>Date.now())return existing.value;
  const active=pending.get(key);
  if(active)return active;
  if(pending.size>=2)throw new IgdbError("busy");
  const work=(async()=>{
    const [stored]=await v2Database<{igdb_id:number;metadata:Record<string,unknown>;ratings:unknown;retrieved_at:string|Date;expires_at:string|Date}[]>("v3_igdb_platform_cache?igdb_id=eq."+gameId+"&limit=1");
    if(stored && stored.igdb_id===gameId && stored.metadata?.playsafe_context_version===PLATFORM_CONTEXT_VERSION && new Date(stored.expires_at).getTime()>Date.now() && new Date(stored.retrieved_at).getTime()<=Date.now()){
      const projection=buildIgdbPlatformReport(gameId,platformId,stored.metadata);
      if(!projection)return null;
      const raw=stored.metadata.age_ratings??[];
      if(!Array.isArray(raw)||raw.length>100||!raw.every(positiveId)||!Array.isArray(stored.ratings))throw new IgdbError("invalid_response");
      const ratings=normalizeIgdbRatings([...new Set(raw)].sort((a,b)=>a-b),stored.ratings);
      const context=normalizePlatformContext(gameId,platformId,stored.metadata);
      if(!context)throw new IgdbError("invalid_response");
      const retrievedAt=new Date(stored.retrieved_at).toISOString();
      return {...projection,context,ratings,retrievedAt,guidance:buildIgdbParentalGuidance(projection.report,ratings,retrievedAt,context,projection.summary)};
    }

    const rows=await igdb.query("games","fields id,name,summary,version_title,url,cover.image_id,platforms.id,platforms.name,game_modes.name,age_ratings,genres.name,themes.name,keywords.name,storyline,multiplayer_modes.*,dlcs,expansions,similar_games; where id = "+gameId+"; limit 1;");
    if(!rows.length)return null;
    if(rows.length!==1)throw new IgdbError("invalid_response");
    const projection=buildIgdbPlatformReport(gameId,platformId,rows[0]);
    if(!projection)return null;
    const raw=(rows[0] as Record<string,unknown>).age_ratings??[];
    if(!Array.isArray(raw)||raw.length>100||!raw.every(positiveId))throw new IgdbError("invalid_response");
    const ids=[...new Set(raw)].sort((a,b)=>a-b);
    const records=ids.length?await igdb.query("age_ratings","fields id,organization.name,rating_category.rating,rating_category.organization,rating_content_descriptions.description,rating_content_descriptions.organization; where id = ("+ids.join(",")+"); limit 100;"):[];
    const ratings=normalizeIgdbRatings(ids,records);
    const context=normalizePlatformContext(gameId,platformId,rows[0]);
    if(!context)throw new IgdbError("invalid_response");
    const retrievedAt=new Date().toISOString();
    const value:Result={...projection,context,ratings,retrievedAt,guidance:buildIgdbParentalGuidance(projection.report,ratings,retrievedAt,context,projection.summary)};
    await v2Database("v3_igdb_platform_cache?on_conflict=igdb_id",{body:{igdb_id:gameId,metadata:{...(rows[0] as Record<string,unknown>),playsafe_context_version:PLATFORM_CONTEXT_VERSION},ratings:records,retrieved_at:value.retrievedAt,expires_at:new Date(Date.now()+7*86400000).toISOString()},prefer:"resolution=merge-duplicates,return=minimal"});
    cache.delete(key);
    if(cache.size>=64){const oldest=cache.keys().next().value;if(oldest!==undefined)cache.delete(oldest);}
    cache.set(key,{value,expires:Date.now()+300000});
    return value;
  })().finally(()=>pending.delete(key));
  pending.set(key,work);
  return work;
}
