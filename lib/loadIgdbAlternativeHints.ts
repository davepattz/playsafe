import "server-only";
import { v2Database, v2DatabaseConfigured } from "./v2Database";
import { cachedSimilarIgdbIds, freshMappedIgdbId } from "./igdbAlternativeSimilarity";
export async function loadIgdbAlternativeHints(appId: number, candidateIds: number[]): Promise<Set<number>> {
  const empty = new Set<number>();
  const valid = (id: number) => Number.isSafeInteger(id) && id > 0 && id <= 4294967295;
  if (process.env.IGDB_ENABLED === "false" || process.env.MONETISATION_ENABLED === "true" || !v2DatabaseConfigured() || !valid(appId)) return empty;
  const ids = [...new Set(candidateIds.filter(id => valid(id) && id !== appId))].slice(0, 80);
  if (!ids.length) return empty;
  try {
    const [mapping] = await v2Database<unknown[]>(`v3_igdb_game_mapping?app_id=eq.${appId}&limit=1`);
    const igdbId = freshMappedIgdbId(appId, mapping, Date.now());
    if (!igdbId) return empty;
    const [row] = await v2Database<unknown[]>(`v3_igdb_game_metadata?igdb_id=eq.${igdbId}&limit=1`);
    const similar = new Set(cachedSimilarIgdbIds(appId, mapping, row, Date.now()));
    if (!similar.size) return empty;
    const mappings = await v2Database<unknown[]>(`v3_igdb_game_mapping?app_id=in.(${ids.join(",")})&limit=80`);
    const now = Date.now();
    const result = new Set<number>();
    for (const id of ids) {
      const matches = mappings.filter(value => value && typeof value === "object" && "app_id" in value && value.app_id === id);
      if (matches.length !== 1) continue;
      const match = freshMappedIgdbId(id, matches[0], now);
      if (match && similar.has(match)) result.add(id);
    }
    return result;
  } catch {
    return empty;
  }
}
