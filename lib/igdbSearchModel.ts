import { positiveId } from "./igdbMapping.ts";
import { rankGameTitles } from "./gameSearch.ts";
export type IgdbSuggestion = {
  provider: "igdb"; igdbId: number; title: string; platforms: {id:number;name:string}[];
  releaseYear?: number; coverImage?: string; gameType: number; assessmentStatus: "not_assessed";
};
export function igdbSearchTerm(input: string) {
  // Restrict the query grammar rather than interpolating arbitrary APICalypse strings.
  return Array.from(input.normalize("NFKC").replace(/[^\p{L}\p{N}\p{M} '&.:-]/gu," ").replace(/\s+/g," ").trim()).slice(0,100).join("").trim();
}
export function igdbSearchBody(input: string) {
  const term = igdbSearchTerm(input);
  if (term.length < 2) return null;
  return `search "${term}"; fields id,name,game_type,platforms.id,platforms.name,cover.image_id,first_release_date; limit 20;`;
}
const object = (value:unknown) => value && typeof value==="object" && !Array.isArray(value) ? value as Record<string,unknown> : undefined;
// Main game, standalone expansion, remake, remaster, expanded game, port.
// Unknown types and DLC, bundles, episodes, mods and other ancillary entries are excluded.
const playableTypes = new Set([0,4,8,9,10,11]);
export function normalizeIgdbSuggestions(rows: unknown[], query:string): IgdbSuggestion[] {
  const result = new Map<number,IgdbSuggestion>();
  for (const value of rows.slice(0,20)) {
    const row=object(value);
    if (!row || !positiveId(row.id) || typeof row.name!=="string" || !row.name.trim() ||
        row.name.length>300 || typeof row.game_type!=="number" || !playableTypes.has(row.game_type)) continue;
    const platforms = new Map<number,{id:number;name:string}>();
    for (const entry of Array.isArray(row.platforms)?row.platforms.slice(0,50):[]) {
      const p=object(entry);
      if (p && positiveId(p.id) && typeof p.name==="string" && p.name.trim() && p.name.length<=150) platforms.set(p.id,{id:p.id,name:p.name.trim()});
    }
    if (!platforms.size) continue;
    const image=object(row.cover)?.image_id;
    const coverImage=typeof image==="string" && /^[a-zA-Z0-9_-]{1,100}$/.test(image)?`https://images.igdb.com/igdb/image/upload/t_cover_small/${image}.jpg`:undefined;
    const year=typeof row.first_release_date==="number" && Number.isFinite(row.first_release_date)?new Date(row.first_release_date*1000).getUTCFullYear():NaN;
    result.set(row.id,{provider:"igdb",igdbId:row.id,title:row.name.trim(),platforms:[...platforms.values()],
      releaseYear:year>=1950 && year<=2100?year:undefined,coverImage,gameType:row.game_type,assessmentStatus:"not_assessed"});
  }
  return rankGameTitles([...result.values()],query).slice(0,8);
}
