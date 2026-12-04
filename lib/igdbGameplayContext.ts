import { positiveId } from "./igdbMapping.ts";
type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj | undefined => v && typeof v === "object" && !Array.isArray(v) ? v as Obj : undefined;
const time = (v: unknown) => typeof v === "string" || v instanceof Date ? new Date(v).getTime() : NaN;
export type IgdbGameplayContext = { summary: string; sourceUrl: string; retrievedAt: string; perspectives?: string[]; gameType?: number; additionalContent?: {dlcCount:number; expansionCount:number}; pcMultiplayer?: {onlineCoop:boolean; offlineCoop:boolean; splitScreen:boolean; onlinePlayers?:number} };
export function cachedIgdbGameplay(appId: number, mappingValue: unknown, rowValue: unknown, now = Date.now()): IgdbGameplayContext | null {
  const mapping = obj(mappingValue), row = obj(rowValue), metadata = obj(row?.metadata);
  if (!mapping || mapping.app_id !== appId || mapping.status !== "matched" || !positiveId(mapping.igdb_id) ||
      !(time(mapping.expires_at) > now) || !row || row.igdb_id !== mapping.igdb_id || !metadata ||
      metadata.id !== mapping.igdb_id || !(time(row.expires_at) > now)) return null;
  const retrieved = time(row.retrieved_at);
  if (!Number.isFinite(retrieved) || retrieved > now || typeof metadata.summary !== "string" || !metadata.summary.trim()) return null;
  let sourceUrl = "https://www.igdb.com/";
  if (typeof metadata.url === "string") {
    try {
      const url = new URL(metadata.url);
      if (url.origin === "https://www.igdb.com" && !url.username && !url.password && /^\/games\/[a-z0-9-]+\/?$/.test(url.pathname)) sourceUrl = url.origin + url.pathname;
    } catch { /* provider home */ }
  }
  const count=(value:unknown)=>Array.isArray(value)&&value.length<=100&&value.every(positiveId)?new Set(value).size:0;
  const dlcCount=count(metadata.dlcs), expansionCount=count(metadata.expansions);
  // IGDB platform 6 is Windows PC. Never borrow a console record or
  // treat a Windows record as independently verified for Steam.
  const windows=Array.isArray(metadata.platforms)&&metadata.platforms.some(v=>obj(v)?.id===6);
  const gameId=mapping.igdb_id;
  const matches=windows&&Array.isArray(metadata.multiplayer_modes)?metadata.multiplayer_modes.map(obj).filter((v): v is Obj=>v!==undefined&&v.game===gameId&&v.platform===6):[];
  const m=matches.length===1?matches[0]:undefined;
  const onlinePlayers=m&&typeof m.onlinemax==="number"&&Number.isSafeInteger(m.onlinemax)&&m.onlinemax>1&&m.onlinemax<=100000?m.onlinemax:undefined;
  const pcMultiplayer=m?{onlineCoop:m.onlinecoop===true,offlineCoop:m.offlinecoop===true,splitScreen:m.splitscreen===true,onlinePlayers}:undefined;
  const perspectives = [...new Set((Array.isArray(metadata.player_perspectives) ? metadata.player_perspectives : []).flatMap(value => {
    const name = obj(value)?.name;
    return typeof name === "string" && name.trim() && name.length <= 100 ? [name.trim()] : [];
  }))].slice(0, 8);
  const gameType = typeof metadata.game_type === "number" && Number.isSafeInteger(metadata.game_type) ? metadata.game_type : undefined;
  return { ...(perspectives.length ? { perspectives } : {}), ...(gameType !== undefined ? { gameType } : {}), summary: metadata.summary.slice(0, 12000), sourceUrl, retrievedAt: new Date(retrieved).toISOString(),
    ...(dlcCount+expansionCount>0?{additionalContent:{dlcCount,expansionCount}}:{}),
    ...(pcMultiplayer?{pcMultiplayer}:{}) };
}

const rules = [
  ["building", /\b(?:base[- ]building|build (?:your own|a|your) (?:base|house|home|vehicle|vehicles|structures?)|construct (?:buildings|structures))\b/i],
  ["crafting", /\b(?:crafting|craft (?:items|tools|equipment|weapons))\b/i],
  ["exploration", /\b(?:explore|exploring) (?:the |a |an |various |different |new )?(?:world|locations|islands|environments|dungeons|landscapes)\b/i],
  ["puzzle-solving", /\b(?:solve|solving) (?:[\w-]+ ){0,3}puzzles\b/i],
  ["vehicle customisation", /\b(?:customi[sz]e|customi[sz]ing) (?:your |the )?vehicles\b/i],
  ["character customisation", /\b(?:customi[sz]e|customi[sz]ing) (?:your |the )?(?:character|avatar)\b/i],
  ["farming", /\b(?:grow crops|plant crops|tend (?:your|a) farm)\b/i],
] as const;
export function supplementaryGameplay(context: IgdbGameplayContext | null | undefined, existingText: string, steamDescriptions: readonly (string | null | undefined)[]) {
  if (!context) return [];
  const uncertainty = /\b(?:no|not|never|without|cannot|can't|could|might|may|planned|upcoming|future|will|would|imagine|coming soon|optional mod|mods?)\b|\b\w+n't\b/i;
  const clauses = context.summary.split(/[.!?;\n]+/).map(x => x.trim()).filter(x => x && !uncertainty.test(x));
  const steam = steamDescriptions.filter(Boolean).join("\n");
  // If a Steam description contains the same concept anywhere, do not supplement it,
  // including when the developer explicitly denies it.
  const existing = existingText.toLowerCase();
  return rules.filter(([label, pattern]) => !existing.includes(label) && !pattern.test(steam) &&
    !steam.toLowerCase().includes(label) && clauses.some(clause => pattern.test(clause))).map(([label]) => label).slice(0, 3);
}
