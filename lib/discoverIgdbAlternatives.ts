import "server-only";
import { igdb } from "./igdbClient";
import { cachedSimilarIgdbIds, freshMappedIgdbId } from "./igdbAlternativeSimilarity";
import { reverseSteamCandidates } from "./igdbDiscoveryCandidates";
import { matchSteamExternalRows, positiveId } from "./igdbMapping";
import { getCachedSteamGame, readPublishedReport } from "./steamPersistentCache";
import { v2Database, v2DatabaseConfigured } from "./v2Database";

export async function discoverIgdbAlternatives(appId: number, headers: Pick<Headers, "get">) {
  if (process.env.IGDB_ENABLED === "false" || process.env.IGDB_ALTERNATIVE_DISCOVERY !== "true" || process.env.IGDB_AUTO_REFRESH !== "true" ||
      process.env.MONETISATION_ENABLED === "true" || !v2DatabaseConfigured() ||
      !process.env.IGDB_CLIENT_ID?.trim() || !process.env.IGDB_CLIENT_SECRET?.trim() ||
      !positiveId(appId) || appId > 4294967295) return;
  try {
    const [mapping] = await v2Database<unknown[]>(`v3_igdb_game_mapping?app_id=eq.${appId}&limit=1`);
    const igdbId = freshMappedIgdbId(appId, mapping, Date.now());
    if (!igdbId) return;
    const [row] = await v2Database<unknown[]>(`v3_igdb_game_metadata?igdb_id=eq.${igdbId}&limit=1`);
    const similar = cachedSimilarIgdbIds(appId, mapping, row, Date.now()).slice(0, 10);
    if (!similar.length || await v2Database<boolean>("rpc/v3_igdb_claim_discovery", {body:{p_app_id:appId}}) !== true) return;
    const sources = await igdb.query("external_game_sources", 'fields id,name; where name = "Steam"; limit 10;');
    const source = sources[0] as {id?:unknown;name?:unknown} | undefined;
    if (sources.length !== 1 || !positiveId(source?.id) || source?.name !== "Steam") return;
    const sourceId = source.id;
    const rows = await igdb.query("external_games", `fields uid,external_game_source,game; where external_game_source = ${sourceId} & game = (${similar.join(",")}); limit 100;`);
    const candidates = reverseSteamCandidates(appId, sourceId, similar, rows);
    // Bound database reads and rotate the starting point daily, including on failures.
    const offset = Math.floor(Date.now()/86400000) % Math.max(candidates.length,1);
    const ordered = [...candidates.slice(offset), ...candidates.slice(0,offset)].slice(0,5);
    for (const candidate of ordered) {
      const snapshot = await readPublishedReport(candidate.appId);
      if (snapshot && Date.parse(snapshot.expires_at) > Date.now()) continue;
      const forward = await igdb.query("external_games", `fields uid,external_game_source,game; where external_game_source = ${sourceId} & uid = "${candidate.appId}"; limit 100;`);
      const match = matchSteamExternalRows(candidate.appId, sourceId, forward);
      if (match.status !== "matched" || match.igdbId !== candidate.igdbId) return;
      const lookup = await getCachedSteamGame(candidate.appId, headers);
      if (lookup.snapshot?.metadata.appType !== "game" || lookup.snapshot.metadata.comingSoon ||
          !Object.values(lookup.snapshot.sources).every(Boolean) ||
          !["stored","not_needed"].includes(lookup.diagnostics.refresh)) return;
      const now = Date.now();
      await v2Database("v3_igdb_game_mapping?on_conflict=app_id", {body:{
        app_id:candidate.appId,status:"matched",igdb_id:candidate.igdbId,
        retrieved_at:new Date(now).toISOString(),expires_at:new Date(now+30*86400000).toISOString()
      },prefer:"resolution=merge-duplicates,return=minimal"});
      return;
    }
  } catch {
    console.warn("IGDB alternative discovery unavailable");
  }
}
