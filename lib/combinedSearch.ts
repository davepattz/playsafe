import "server-only";
import { searchGameCatalogue } from "./steamCatalogue";
import { searchIgdbGames } from "./igdbSearch";
import { combineSearchResults } from "./combinedSearchModel";
import { readPublishedReport } from "./steamPersistentCache";
import { v2Database, v2DatabaseConfigured } from "./v2Database";
import { freshMappedIgdbId } from "./igdbAlternativeSimilarity";

export async function searchCombinedGames(query:string) {
  const enabled=process.env.IGDB_ENABLED!=="false" && process.env.IGDB_SEARCH_ENABLED==="true" && process.env.IGDB_COMBINED_SEARCH==="true" &&
    process.env.MONETISATION_ENABLED!=="true";
  const [steamResult,igdbResult]=await Promise.allSettled([
    searchGameCatalogue(query),
    enabled?searchIgdbGames(query):Promise.resolve([]),
  ]);
  const steam=steamResult.status==="fulfilled"?steamResult.value:[];
  const igdb=igdbResult.status==="fulfilled"?igdbResult.value:[];
  if(steamResult.status==="rejected" && (!enabled || igdbResult.status==="rejected")) throw steamResult.reason;
  const assessed=new Set<number>();
  let mappings:unknown[]=[];
  if(v2DatabaseConfigured() && steam.length){
    try{
      for(const item of steam.slice(0,8)){
        const snapshot=await readPublishedReport(item.appId);
        if(snapshot && snapshot.metadata.appId===item.appId && !snapshot.metadata.comingSoon &&
          Date.parse(snapshot.expires_at)>Date.now() && Object.values(snapshot.sources).every(Boolean)) assessed.add(item.appId);
      }
    }catch{/* No report availability claim if cache cannot be checked. */}
    if(enabled && igdb.length){
      try{
        const rows=await v2Database<unknown[]>(`v3_igdb_game_mapping?app_id=in.(${steam.map(item=>item.appId).join(",")})&limit=80`);
        const now=Date.now();
        // Reconciliation resolver checks other cached mappings and changed observations.
        // Do not suppress an IGDB result when an internal identity is absent or unresolved.
        for(const item of steam){
          const matches=rows.filter(row=>row && typeof row==="object" && "app_id" in row && row.app_id===item.appId);
          if(matches.length!==1) continue;
          const id=freshMappedIgdbId(item.appId,matches[0],now);
          if(!id || !igdb.some(game=>game.igdbId===id)) continue;
          const resolved=await v2Database<{status?:string;igdbId?:number}|null>("rpc/v3_resolve_igdb_identity",{body:{p_app_id:item.appId}});
          if(resolved?.status==="matched" && resolved.igdbId===id) mappings.push(matches[0]);
        }
      }catch{mappings=[];}
    }
  }
  return {suggestions:combineSearchResults(steam,igdb,mappings,assessed,query,Date.now()),
    providers:{steam:steamResult.status==="fulfilled"?"available":"unavailable",igdb:!enabled?"disabled":igdbResult.status==="fulfilled"?"available":"unavailable"}};
}
