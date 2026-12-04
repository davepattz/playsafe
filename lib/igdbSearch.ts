import "server-only";
import { igdb, IgdbError } from "./igdbClient";
import { igdbSearchBody, igdbSearchTerm, normalizeIgdbSuggestions, type IgdbSuggestion } from "./igdbSearchModel";
import { v2DatabaseConfigured } from "./v2Database";

const cache = new Map<string,{expires:number;items:IgdbSuggestion[]}>();
const pending = new Map<string,Promise<IgdbSuggestion[]>>();
export async function searchIgdbGames(input:string):Promise<IgdbSuggestion[]> {
  if (process.env.IGDB_ENABLED === "false" || process.env.IGDB_SEARCH_ENABLED !== "true" || process.env.MONETISATION_ENABLED === "true") throw new IgdbError("disabled");
  if (!v2DatabaseConfigured()) throw new IgdbError("configuration");
  const term=igdbSearchTerm(input);
  const body=igdbSearchBody(term);
  if (!body) return [];
  const key=term.toLowerCase();
  const existing=cache.get(key);
  if (existing && existing.expires>Date.now()) return existing.items;
  const active=pending.get(key);
  if (active) return active;
  if (pending.size>=2) throw new IgdbError("busy");
  const work=(async()=>{
    const rows=await igdb.query("games",body);
    const items=normalizeIgdbSuggestions(rows,term);
    cache.delete(key);
    if(cache.size>=128){
      const oldest=cache.keys().next().value;
      if(oldest!==undefined) cache.delete(oldest);
    }
    cache.set(key,{items,expires:Date.now()+300000});
    return items;
  })().finally(()=>pending.delete(key));
  pending.set(key,work);
  return work;
}
