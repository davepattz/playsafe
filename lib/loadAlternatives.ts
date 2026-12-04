import "server-only";
import { unstable_cache } from "next/cache";
import { listFreshReportSnapshots, readPublishedReport } from "./steamPersistentCache";
import { selectGameAlternatives } from "./gameAlternatives";
import { loadIgdbAlternativeHints } from "./loadIgdbAlternativeHints";
import { ASSESSMENT_RULES } from "./assessmentRules";

const candidates = unstable_cache(async () => listFreshReportSnapshots(new Date().toISOString(), { limit: 80 }),
  ["alternative-candidates-v1"], { revalidate: 300 });
const recommendations = unstable_cache(async (appId: number, useIgdb: boolean) => {
  const source = await readPublishedReport(appId);
  if (!source) return [];
  const pool = await candidates();
  const hints = useIgdb
    ? await loadIgdbAlternativeHints(appId, pool.map(item => item.metadata.appId))
    : new Set<number>();
  return selectGameAlternatives(source, pool, Date.now(), hints);
}, ["game-alternatives-v4", ASSESSMENT_RULES.version], { revalidate: 300 });

export async function loadAlternatives(appId: number) {
  try {
    // Function arguments form part of the Next.js cache key. Evaluate the
    // runtime flags outside the cache so disabled requests cannot reuse enriched results.
    const useIgdb = process.env.IGDB_ENABLED !== "false" && process.env.MONETISATION_ENABLED !== "true";
    return (await recommendations(appId, useIgdb)).filter(item => item.expiresAt > Date.now());
  } catch {
    return [];
  }
}
