import { steamPlatformReport } from "@/lib/steamPlatformReport";
import { headers } from "next/headers";
import { cache } from "react";
import { assessSteamGame } from "@/lib/assessmentEngine";
import { isStagingBuild } from "@/lib/staging";
import { allowV2Request } from "@/lib/v2RateLimit";
import { parseSteamAppId } from "@/lib/gameSearch";
import { getCachedSteamGame, readPublishedReport } from "@/lib/steamPersistentCache";
import { canRefreshReport, isIndexableReport } from "@/lib/reportSeo";

export const loadReport = cache(async (value: string) => {
  const id = parseSteamAppId(value);
  if (id === null) return { status: "unavailable" } as const;
  const requestHeaders = await headers();
  const interactive = canRefreshReport(requestHeaders);
  if (!await allowV2Request("report", requestHeaders)) return { status: "busy" } as const;
  const lookup = interactive ? await getCachedSteamGame(id, requestHeaders) : null;
  let snapshot = lookup?.snapshot;
  if (!interactive) {
    try {
      snapshot = await readPublishedReport(id);
    } catch {
      return { status: "error" } as const;
    }
  }
  if (!snapshot && lookup?.diagnostics.refresh === "rate_limited") return { status: "busy" } as const;
  if (!snapshot?.metadata.title) {
    return { status: !interactive || lookup?.diagnostics.refresh === "unavailable" ? "unavailable" : "error" } as const;
  }
  const stale = Date.parse(snapshot.expires_at) <= Date.now();
  const assessment = assessSteamGame(snapshot.metadata, new Date().toISOString());
  return {
    status: "ready", game: { ...snapshot.metadata, title: snapshot.metadata.title },
    sources: snapshot.sources,
    incomplete: Object.values(snapshot.sources).some((available) => !available),
    classificationSourcesAvailable: snapshot.sources.appdetails && snapshot.sources.getItems && !stale,
    staleRetrievedAt: stale ? snapshot.retrieved_at : undefined,
    platformReport: steamPlatformReport(snapshot.metadata, assessment, snapshot.sources, { stale }),
    assessment, interactive, indexable: !isStagingBuild() && isIndexableReport(snapshot, assessment),
  } as const;
});
