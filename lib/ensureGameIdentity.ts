import "server-only";
import { parseGameIdentity, steamIdentityInput } from "./gameIdentity";
import { v2Database, v2DatabaseConfigured } from "./v2Database";
export async function ensureSteamIdentity(appId: number, title: string) {
  if (process.env.PLAYSAFE_GAME_IDENTITY !== "true" || !v2DatabaseConfigured()) return null;
  const body = steamIdentityInput(appId,title);
  if (!body) return null;
  try {
    return parseGameIdentity(await v2Database<unknown>("rpc/v3_ensure_steam_identity",{body}));
  } catch {
    console.warn("Game identity registration unavailable");
    return null;
  }
}
