export type GameIdentity = { gameId: string; releaseId: string };
export type GamePlatform = "pc" | "playstation" | "xbox" | "nintendo" | "mobile" | "other" | "unknown";
export type ProviderIdentifier = { provider: "steam" | "igdb"; externalId: string };
export function steamIdentityInput(appId: number, title: string) {
  const cleanTitle = typeof title === "string" ? title.trim() : "";
  if (!Number.isSafeInteger(appId) || appId < 1 || appId > 4294967295 || !cleanTitle || Array.from(cleanTitle).length > 300) return null;
  return { p_app_id: appId, p_title: cleanTitle };
}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function parseGameIdentity(value: unknown): GameIdentity | null {
  if (!value || typeof value !== "object") return null;
  const {gameId,releaseId} = value as Record<string,unknown>;
  return typeof gameId === "string" && typeof releaseId === "string" && uuid.test(gameId) && uuid.test(releaseId) && gameId !== releaseId
    ? {gameId,releaseId} : null;
}
