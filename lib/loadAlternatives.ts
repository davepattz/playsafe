import "server-only";
import { unstable_cache } from "next/cache";
import { listFreshReportSnapshots, readPublishedReport } from "./steamPersistentCache";
import { selectGameAlternatives } from "./gameAlternatives";
import { loadIgdbAlternativeHints } from "./loadIgdbAlternativeHints";
import { ASSESSMENT_RULES } from "./assessmentRules";

const candidates = unstable_cache(async () => listFreshReportSnapshots(new Date().toISOString(), { limit: 80 }),
  ["alternative-candidates-v1"], { revalidate: 300 });
const recommendations = unstable_cache(async (appId: number, igdbEnabled: boolean) => {
  const source = await readPublishedReport(appId);
  if (!source) return [];
  const pool = await candidates();
  const hints = igdbEnabled ? await loadIgdbAlternativeHints(appId, pool.map(item => item.metadata.appId)) : new Set<number>();
  return selectGameAlternatives(source, pool, Date.now(), hints);
}, ["game-alternatives-v4", ASSESSMENT_RULES.version], { revalidate: 300 });

export async function loadAlternatives(appId: number) {
  try {
    const igdbEnabled = process.env.IGDB_ENABLED !== "false" && process.env.MONETISATION_ENABLED !== "true";
    return (await recommendations(appId, igdbEnabled)).filter(item => item.expiresAt > Date.now());
  } catch {
    return [];
  }
}
