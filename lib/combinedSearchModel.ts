import type { SteamSuggestion } from "./steamMetadata";
import type { IgdbSuggestion } from "./igdbSearchModel";
import { rankGameTitles, gameReportPath } from "./gameSearch.ts";
import { freshMappedIgdbId } from "./igdbAlternativeSimilarity.ts";

export type CombinedSuggestion =
  | (SteamSuggestion & {provider:"steam"; assessmentStatus:"report_available"|"report_on_demand"; href:string; relatedIgdbId?:number; relatedPlatforms?:IgdbSuggestion["platforms"]})
  | IgdbSuggestion;

export function combineSearchResults(steam:SteamSuggestion[], igdb:IgdbSuggestion[], mappings:unknown[], assessed:ReadonlySet<number>, query:string, now:number):CombinedSuggestion[] {
  const steamUnique=[...new Map(steam.map(item=>[item.appId,item])).values()];
  const igdbUnique=[...new Map(igdb.map(item=>[item.igdbId,item])).values()];
  const links=new Map<number,number>();
  for(const item of steamUnique){
    const rows=mappings.filter(row=>row && typeof row==="object" && "app_id" in row && row.app_id===item.appId);
    if(rows.length!==1) continue;
    const id=freshMappedIgdbId(item.appId,rows[0],now);
    if(id) links.set(item.appId,id);
  }
  const linked=new Set<number>();
  const steamResults:CombinedSuggestion[]=steamUnique.map(item=>{
    const id=links.get(item.appId);
    // A globally checked mapping is required from the caller. Never collapse multiple editions.
    const related=id && [...links.values()].filter(value=>value===id).length===1?igdbUnique.find(game=>game.igdbId===id):undefined;
    if(related) linked.add(related.igdbId);
    return {...item,provider:"steam",assessmentStatus:assessed.has(item.appId)?"report_available":"report_on_demand",
      href:gameReportPath(item.appId,item.title),relatedIgdbId:related?.igdbId,relatedPlatforms:related?.platforms};
  });
  // Stable tie order favors existing reports, but exact title relevance still wins.
  const ordered=[...steamResults.filter(item=>item.assessmentStatus==="report_available"),
    ...steamResults.filter(item=>item.assessmentStatus!=="report_available"),...igdbUnique.filter(item=>!linked.has(item.igdbId))];
  return rankGameTitles(ordered,query).slice(0,12);
}
