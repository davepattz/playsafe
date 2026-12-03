import "server-only";
import { parseGameIdentity, steamIdentityInput } from "./gameIdentity";
import { v2Database, v2DatabaseConfigured } from "./v2Database";
export async function ensureSteamIdentity(appId: number, title: string) {
  if (process.env.PLAYSAFE_GAME_IDENTITY !== "true" || !v2DatabaseConfigured()) return null;
  const body = steamIdentityInput(appId,title);
  if (!body) return null;
  try {
    const identity = parseGameIdentity(await v2Database<unknown>("rpc/v3_ensure_steam_identity",{body}));
    if (identity && process.env.PLAYSAFE_IDENTITY_RECONCILIATION === "true" && process.env.MONETISATION_ENABLED !== "true") {
      await v2Database("rpc/v3_reconcile_igdb_identity",{body:{p_app_id:appId}}).catch(() => console.warn("Identity reconciliation unavailable"));
    }
    return identity;
  } catch {
    console.warn("Game identity registration unavailable");
    return null;
  }
}
