import { positiveId } from "./igdbMapping.ts";

type Obj = Record<string, unknown>;
const object = (v: unknown): Obj | undefined => v && typeof v === "object" && !Array.isArray(v) ? v as Obj : undefined;
const label = (v: unknown) => typeof v === "string" && v.trim() ? v.trim() : undefined;

export function normalizeIgdbRatings(ids: number[], rows: unknown[]) {
  const expected = new Set(ids);
  const seen = new Set<number>();
  const ratings = [];
  for (const value of rows) {
    const row = object(value);
    if (!row || !positiveId(row.id) || !expected.has(row.id) || seen.has(row.id)) throw new Error("Unexpected IGDB rating record");
    seen.add(row.id);
    const org = object(row.organization);
    const category = object(row.rating_category);
    const authority = label(org?.name);
    const rating = label(category?.rating);
    const categoryOrg = object(category?.organization)?.id ?? category?.organization;
    if (!org || !positiveId(org.id) || !authority || !category || !rating || categoryOrg !== org.id) throw new Error("Unresolved rating organization or category");
    const raw = row.rating_content_descriptions ?? [];
    if (!Array.isArray(raw)) throw new Error("Unresolved content descriptions");
    const descriptors = raw.map(value => {
      const descriptor = object(value);
      const descriptorOrg = object(descriptor?.organization)?.id ?? descriptor?.organization;
      const description = label(descriptor?.description);
      if (!descriptor || !positiveId(descriptor.id) || descriptorOrg !== org.id || !description) throw new Error("Unresolved content descriptor");
      return { id: descriptor.id, description };
    });
    ratings.push({ id: row.id, authority, organizationId: org.id, rating, descriptors, source: "IGDB" as const, applicability: "unconfirmed" as const });
  }
  if (seen.size !== expected.size) throw new Error("Incomplete IGDB rating response");
  return ratings.sort((a,b) => a.id-b.id);
}
