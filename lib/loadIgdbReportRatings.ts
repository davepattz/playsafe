import "server-only";
import { v2Database, v2DatabaseConfigured } from "./v2Database";
import { cachedIgdbReportRatings, type IgdbReportRating } from "./igdbReportRatings";
import { cachedIgdbGameplay, type IgdbGameplayContext } from "./igdbGameplayContext";
import { positiveId } from "./igdbMapping";

export async function loadIgdbReportContext(appId: number): Promise<{ ratings: IgdbReportRating[]; gameplay: IgdbGameplayContext | null }> {
  const empty = { ratings: [], gameplay: null };
  if (process.env.IGDB_ENABLED === "false" || process.env.MONETISATION_ENABLED === "true" || !v2DatabaseConfigured() || !positiveId(appId) || appId > 4294967295) return empty;
  try {
    const [mapping] = await v2Database<{ igdb_id: number | null; status: string; expires_at: string }[]>("v3_igdb_game_mapping?app_id=eq." + appId + "&limit=1");
    if (!mapping || mapping.status !== "matched" || !positiveId(mapping.igdb_id) || !(Date.parse(mapping.expires_at) > Date.now())) return empty;
    const [row] = await v2Database<unknown[]>("v3_igdb_game_metadata?igdb_id=eq." + mapping.igdb_id + "&limit=1");
    return { ratings: cachedIgdbReportRatings(appId, mapping, row), gameplay: cachedIgdbGameplay(appId, mapping, row) };
  } catch {
    return empty;
  }
}

export async function loadIgdbReportRatings(appId: number): Promise<IgdbReportRating[]> {
  return (await loadIgdbReportContext(appId)).ratings;
}
