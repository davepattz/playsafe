import { positiveId } from "./igdbMapping.ts";
type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj | undefined => v && typeof v === "object" && !Array.isArray(v) ? v as Obj : undefined;
const time = (v: unknown) => typeof v === "string" || v instanceof Date ? new Date(v).getTime() : NaN;
export type IgdbGameplayContext = { summary: string; sourceUrl: string; retrievedAt: string };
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
  return { summary: metadata.summary.slice(0, 12000), sourceUrl, retrievedAt: new Date(retrieved).toISOString() };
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
