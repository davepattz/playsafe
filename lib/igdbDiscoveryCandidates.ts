import { positiveId } from "./igdbMapping.ts";
export function reverseSteamCandidates(sourceAppId: number, sourceId: number, similarIds: readonly number[], rows: unknown[]) {
  if (!positiveId(sourceId) || rows.length >= 100) return [];
  const allowed = new Set(similarIds);
  const matches = new Map<number, Set<number>>();
  for (const value of rows) {
    if (!value || typeof value !== "object") return [];
    const row = value as {uid?: unknown; external_game_source?: unknown; game?: unknown};
    if (row.external_game_source !== sourceId || !positiveId(row.game) || !allowed.has(row.game) ||
        typeof row.uid !== "string" || !/^[1-9]\d{0,9}$/.test(row.uid)) return [];
    const appId = Number(row.uid);
    if (!positiveId(appId) || appId > 4294967295) return [];
    if (appId === sourceAppId) continue;
    const ids = matches.get(appId) ?? new Set<number>();
    ids.add(row.game);
    matches.set(appId, ids);
  }
  return [...matches].filter(([,ids])=>ids.size===1).map(([appId,ids])=>({appId,igdbId:[...ids][0]}))
    .sort((a,b)=>a.appId-b.appId);
}
