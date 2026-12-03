import { positiveId } from "./igdbMapping.ts";

const authorities = new Map<number, readonly [string,string,string,string]>([
  [1, ["ESRB","esrb","North America","ESRB"]],
  [2, ["PEGI","pegi","Europe","PEGI"]],
  [3, ["CERO","cero","Japan","CERO"]],
  [4, ["USK","usk","Germany","USK"]],
  [5, ["GRAC","kgrb","South Korea","GRAC"]],
  [6, ["CLASS_IND","dejus","Brazil","ClassInd"]],
  [7, ["ACB","acb","Australia","Australian Classification Board"]],
]);
export type IgdbReportRating = {
  id: number; authorityId: string; authority: string; region: string; rating: string;
  descriptors: string[]; sourceUrl: string; retrievedAt: string;
};
const obj = (v: unknown) => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string,unknown> : undefined;
const date = (v: unknown) => typeof v === "string" || v instanceof Date ? new Date(v).getTime() : NaN;
export function cachedIgdbReportRatings(appId: number, mappingValue: unknown, rowValue: unknown, now = Date.now()): IgdbReportRating[] {
  const mapping = obj(mappingValue), row = obj(rowValue), metadata = obj(row?.metadata);
  const snapshot = obj(metadata?.playsafe_rating_snapshot);
  if (!mapping || mapping.app_id !== appId || mapping.status !== "matched" || !positiveId(mapping.igdb_id) ||
      !(date(mapping.expires_at) > now) || !row || row.igdb_id !== mapping.igdb_id || metadata?.id !== mapping.igdb_id ||
      !(date(row.expires_at) > now) || !snapshot || !(date(snapshot.expiresAt) > now)) return [];
  const retrieved = date(snapshot.retrievedAt);
  if (!Number.isFinite(retrieved) || retrieved > now || retrieved < date(row.retrieved_at)) return [];
  const rawIds = metadata.age_ratings ?? [];
  if (!Array.isArray(rawIds) || rawIds.length > 100 || !rawIds.every(positiveId) || !Array.isArray(snapshot.ids) ||
      !Array.isArray(snapshot.records)) return [];
  const ids = [...new Set(rawIds)].sort((a,b)=>a-b);
  if (JSON.stringify(ids) !== JSON.stringify(snapshot.ids) || snapshot.records.length !== ids.length) return [];
  const seen = new Set<number>();
  const result: IgdbReportRating[] = [];
  for (const value of snapshot.records) {
    const record = obj(value);
    if (!record || !positiveId(record.id) || !ids.includes(record.id) || seen.has(record.id) ||
        record.source !== "IGDB" || record.applicability !== "unconfirmed") return [];
    seen.add(record.id);
    const authority = positiveId(record.organizationId) ? authorities.get(record.organizationId) : undefined;
    if (!authority || record.authority !== authority[0]) continue;
    if (typeof record.rating !== "string" || !/^[A-Za-z0-9+ -]{1,16}$/.test(record.rating) || !Array.isArray(record.descriptors)) return [];
    const descriptions: string[] = [];
    for (const value of record.descriptors) {
      const descriptor = obj(value);
      if (!descriptor || !positiveId(descriptor.id) || typeof descriptor.description !== "string" || !descriptor.description.trim()) return [];
      descriptions.push(descriptor.description.trim());
    }
    let sourceUrl = "https://www.igdb.com/";
    if (typeof metadata.url === "string") {
      try {
        const url = new URL(metadata.url);
        if (url.origin === "https://www.igdb.com" && !url.username && !url.password && /^\/games\/[a-z0-9-]+\/?$/.test(url.pathname)) sourceUrl = url.origin + url.pathname;
      } catch { /* use provider home */ }
    }
    result.push({ id: record.id, authorityId: authority[1], region: authority[2], authority: authority[3], rating: record.rating.trim(), descriptors: [...new Set(descriptions)], sourceUrl, retrievedAt: new Date(retrieved).toISOString() });
  }
  return result;
}
