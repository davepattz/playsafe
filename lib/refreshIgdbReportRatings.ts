import "server-only";
import { v2Database, v2DatabaseConfigured } from "./v2Database";
import { inspectIgdbSteamGame } from "./igdbMetadata";
import { positiveId } from "./igdbMapping";
import { needsIgdbRefresh } from "./igdbRefreshPolicy";

export async function refreshIgdbReportRatings(appId: number): Promise<void> {
  if (process.env.IGDB_ENABLED === "false" || process.env.IGDB_AUTO_REFRESH !== "true" || process.env.MONETISATION_ENABLED === "true" ||
      !process.env.IGDB_CLIENT_ID?.trim() || !process.env.IGDB_CLIENT_SECRET?.trim() ||
      !v2DatabaseConfigured() || !positiveId(appId) || appId > 4294967295) return;
  try {
    const [mapping] = await v2Database<{ igdb_id: number | null; status: string; expires_at: string }[]>("v3_igdb_game_mapping?app_id=eq." + appId + "&limit=1");
    let row: unknown;
    if (mapping?.status === "matched" && positiveId(mapping.igdb_id) && Date.parse(mapping.expires_at) > Date.now()) {
      [row] = await v2Database<unknown[]>("v3_igdb_game_metadata?igdb_id=eq." + mapping.igdb_id + "&limit=1");
    }
    if (!needsIgdbRefresh(mapping, row)) return;
    if (await v2Database<boolean>("rpc/v3_igdb_claim_refresh", { body: {} }) !== true) return;
    await inspectIgdbSteamGame(appId, true);
  } catch {
    // Never fail the Steam report or log provider credentials.
    console.warn("IGDB automatic refresh unavailable");
  }
}
