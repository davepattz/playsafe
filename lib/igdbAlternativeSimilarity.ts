import { positiveId } from "./igdbMapping.ts";
const obj = (value: unknown) => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
const time = (value: unknown) => typeof value === "string" || value instanceof Date ? new Date(value).getTime() : NaN;
export function freshMappedIgdbId(appId: number, value: unknown, now: number): number | null {
  const row = obj(value);
  return row && row.app_id === appId && row.status === "matched" && positiveId(row.igdb_id) &&
    time(row.expires_at) > now && time(row.retrieved_at) <= now ? row.igdb_id : null;
}
export function cachedSimilarIgdbIds(appId: number, mapping: unknown, value: unknown, now: number): number[] {
  const id = freshMappedIgdbId(appId, mapping, now);
  const row = obj(value), metadata = obj(row?.metadata);
  if (!id || !row || row.igdb_id !== id || metadata?.id !== id || !(time(row.expires_at) > now) ||
      !(time(row.retrieved_at) <= now) || !Array.isArray(metadata.similar_games) ||
      metadata.similar_games.length > 100 || !metadata.similar_games.every(positiveId)) return [];
  return [...new Set(metadata.similar_games)].filter(other => other !== id);
}
