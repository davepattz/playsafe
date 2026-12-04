import { positiveId } from "./igdbMapping.ts";
export type IgdbSuggestion = {
  provider: "igdb"; igdbId: number; title: string; platforms: {id:number;name:string}[];
  releaseYear?: number; coverImage?: string; gameType: number; versionParent?: number; assessmentStatus: "not_assessed";
};
export function igdbSearchTerm(input: string) {
  // Restrict the query grammar rather than interpolating arbitrary APICalypse strings.
  return Array.from(input.normalize("NFKC").replace(/[^\p{L}\p{N}\p{M} '&.:-]/gu," ").replace(/\s+/g," ").trim()).slice(0,100).join("").trim();
}
export function igdbSearchBody(input: string) {
  const term = igdbSearchTerm(input);
  if (term.length < 2) return null;
  return `search "${term}"; fields id,name,game_type,platforms.id,platforms.name,cover.image_id,first_release_date,total_rating_count,version_parent; limit 100;`;
}
const object = (value:unknown) => value && typeof value==="object" && !Array.isArray(value) ? value as Record<string,unknown> : undefined;
// Main game, standalone expansion, remake, remaster, expanded game, port.
// Unknown types and DLC, bundles, episodes, mods and other ancillary entries are excluded.
const playableTypes = new Set([0,4,8,9,10,11]);
export function normalizeIgdbSuggestions(rows: unknown[], query:string): IgdbSuggestion[] {
  const result = new Map<number,IgdbSuggestion>();
  const popularity = new Map<number,number>();
  for (const value of rows.slice(0,100)) {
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
    popularity.set(row.id,typeof row.total_rating_count==='number' && Number.isFinite(row.total_rating_count)?Math.max(0,row.total_rating_count):0);
    result.set(row.id,{provider:"igdb",igdbId:row.id,title:row.name.trim(),platforms:[...platforms.values()],
      releaseYear:year>=1950 && year<=2100?year:undefined,coverImage,gameType:row.game_type,versionParent:positiveId(row.version_parent) && row.version_parent!==row.id?row.version_parent:undefined,assessmentStatus:"not_assessed"});
  }
  const exact = (title:string) => title.normalize("NFKC").toLowerCase().trim()===query.normalize("NFKC").toLowerCase().trim();
  const modern = (item:IgdbSuggestion) => item.platforms.some(p=>/Nintendo Switch|PlayStation [45]|Xbox (One|Series)|PC \(Microsoft Windows\)/i.test(p.name));
  const score = (item:IgdbSuggestion) => Math.log1p(popularity.get(item.igdbId)??0) * 2 + (modern(item)?8:0) + (item.releaseYear && item.releaseYear>=2017?3:0) - (item.versionParent?4:0);
  return [...result.values()].sort((a,b)=>Number(exact(b.title))-Number(exact(a.title)) ||
    score(b)-score(a) || (b.releaseYear??0)-(a.releaseYear??0) || a.igdbId-b.igdbId)
    .slice(0,8);
}
