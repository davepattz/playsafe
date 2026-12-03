const obj = (v: unknown) => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string,unknown> : undefined;
const fresh = (v: unknown, now: number) => (typeof v === "string" || v instanceof Date) && new Date(v).getTime() > now;
export function needsIgdbRefresh(mappingValue: unknown, rowValue: unknown, now = Date.now()): boolean {
  const mapping = obj(mappingValue);
  if (!mapping || !fresh(mapping.expires_at, now)) return true;
  if (mapping.status === "not_found" || mapping.status === "ambiguous") return false;
  const row = obj(rowValue), metadata = obj(row?.metadata), snapshot = obj(metadata?.playsafe_rating_snapshot);
  if (mapping.status !== "matched" || !row || row.igdb_id !== mapping.igdb_id || !metadata || metadata.id !== mapping.igdb_id ||
      !fresh(row.expires_at, now) || !snapshot || !fresh(snapshot.expiresAt, now)) return true;
  const raw = metadata.age_ratings ?? [];
  if (!Array.isArray(raw) || !raw.every(id => Number.isSafeInteger(id) && id > 0) || !Array.isArray(snapshot.records)) return true;
  const ids = [...new Set(raw as number[])].sort((a,b)=>a-b);
  return JSON.stringify(ids) !== JSON.stringify(snapshot.ids) || snapshot.records.length !== ids.length;
}
