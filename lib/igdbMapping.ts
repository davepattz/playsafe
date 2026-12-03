export type IgdbMatch = { status: "matched"; igdbId: number } | { status: "not_found" | "ambiguous"; igdbId: null };
export function positiveId(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}
export function matchSteamExternalRows(appId: number, sourceId: number, rows: unknown[]): IgdbMatch {
  if (!positiveId(appId) || appId > 4294967295 || !positiveId(sourceId)) throw new Error("Invalid mapping input");
  const ids = new Set<number>();
  for (const value of rows) {
    const row = value as { uid?: unknown; external_game_source?: unknown; game?: unknown } | null;
    if (!row || row.uid !== String(appId) || row.external_game_source !== sourceId || !positiveId(row.game)) throw new Error("Invalid external mapping response");
    ids.add(row.game);
  }
  if (!ids.size) return { status: "not_found", igdbId: null };
  if (ids.size !== 1 || rows.length >= 100) return { status: "ambiguous", igdbId: null };
  return { status: "matched", igdbId: [...ids][0] };
}
