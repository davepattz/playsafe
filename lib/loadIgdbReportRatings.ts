import "server-only";
import { v2Database, v2DatabaseConfigured } from "./v2Database";
import { cachedIgdbReportRatings, type IgdbReportRating } from "./igdbReportRatings";
import { positiveId } from "./igdbMapping";

export async function loadIgdbReportRatings(appId: number): Promise<IgdbReportRating[]> {
  if (process.env.MONETISATION_ENABLED === "true" || !v2DatabaseConfigured() || !positiveId(appId) || appId > 4294967295) return [];
  try {
    const [mapping] = await v2Database<{ igdb_id: number | null; status: string; expires_at: string }[]>("v3_igdb_game_mapping?app_id=eq." + appId + "&limit=1");
    if (!mapping || mapping.status !== "matched" || !positiveId(mapping.igdb_id) || !(Date.parse(mapping.expires_at) > Date.now())) return [];
    const [row] = await v2Database<unknown[]>("v3_igdb_game_metadata?igdb_id=eq." + mapping.igdb_id + "&limit=1");
    return cachedIgdbReportRatings(appId, mapping, row);
  } catch {
    return [];
  }
}
