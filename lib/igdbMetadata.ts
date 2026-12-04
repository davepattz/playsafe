import "server-only";
import { normalizeIgdbRatings } from "./igdbRatings";
import { igdb, IgdbError } from "./igdbClient";
import { matchSteamExternalRows, positiveId } from "./igdbMapping";
import { v2Database, v2DatabaseConfigured } from "./v2Database";

type MappingRow = { app_id: number; status: "matched" | "not_found" | "ambiguous"; igdb_id: number | null; retrieved_at: string; expires_at: string };
type MetadataRow = { igdb_id: number; metadata: Record<string, unknown>; retrieved_at: string; expires_at: string };
const pending = new Map<string, ReturnType<typeof load>>();
let steamSource: number | undefined;
const day = 86400000;
const fresh = (row: { expires_at: string } | undefined) => !!row && Date.parse(row.expires_at) > Date.now();
function times(days: number) {
  const now = Date.now();
  return { retrieved_at: new Date(now).toISOString(), expires_at: new Date(now + days * day).toISOString() };
}
async function read<T>(table: string, key: string, id: number): Promise<T | undefined> {
  const rows = await v2Database<T[]>(table + "?" + key + "=eq." + id + "&limit=1");
  return rows[0];
}
async function save(table: string, key: string, body: unknown) {
  await v2Database(table + "?on_conflict=" + key, { body, prefer: "resolution=merge-duplicates,return=minimal" });
}
async function load(appId: number, includeRatings: boolean) {
  let mapping = await read<MappingRow>("v3_igdb_game_mapping", "app_id", appId);
  if (!fresh(mapping)) {
    if (!steamSource) {
      const sources = await igdb.query("external_game_sources", 'fields id,name; where name = "Steam"; limit 10;');
      const source = sources[0] as { id?: unknown; name?: unknown } | undefined;
      if (sources.length !== 1 || !source || !positiveId(source.id) || typeof source.name !== "string" || source.name.toLowerCase() !== "steam") throw new IgdbError("invalid_response");
      steamSource = source.id;
    }
    const rows = await igdb.query("external_games", 'fields uid,external_game_source,game; where external_game_source = ' + steamSource + ' & uid = "' + appId + '"; limit 100;');
    const match = matchSteamExternalRows(appId, steamSource, rows);
    mapping = { app_id: appId, status: match.status, igdb_id: match.igdbId, ...times(match.status === "matched" ? 30 : 1) };
    await save("v3_igdb_game_mapping", "app_id", mapping);
  }
  if (!mapping || mapping.status !== "matched" || !positiveId(mapping.igdb_id)) return { source: "IGDB", mapping, metadata: null };
  const id = mapping.igdb_id;
  let row = await read<MetadataRow>("v3_igdb_game_metadata", "igdb_id", id);
  const cacheHit = fresh(row);
  if (!cacheHit) {
    const records = await igdb.query("games", "fields id,name,url,summary,storyline,game_type,version_parent,version_title,parent_game,genres.name,themes.name,game_modes.name,platforms.id,platforms.name,multiplayer_modes.*,dlcs,expansions,player_perspectives.name,similar_games,age_ratings,updated_at; where id = " + id + "; limit 1;");
    const metadata = records[0] as Record<string, unknown> | undefined;
    if (records.length !== 1 || !metadata || metadata.id !== id || typeof metadata.name !== "string" || !metadata.name.trim()) throw new IgdbError("invalid_response");
    row = { igdb_id: id, metadata, ...times(7) };
    await save("v3_igdb_game_metadata", "igdb_id", row);
  }
  let ratingCacheHit = false;
  if (includeRatings && row) {
    const metadata = row.metadata;
    const rawIds = metadata.age_ratings ?? [];
    if (!Array.isArray(rawIds) || rawIds.length > 100 || !rawIds.every(positiveId)) throw new IgdbError("invalid_response");
    const ids = [...new Set(rawIds as number[])].sort((a,b) => a-b);
    const existing = metadata.playsafe_rating_snapshot as { ids?: unknown; records?: unknown; expiresAt?: string } | undefined;
    ratingCacheHit = !!existing && JSON.stringify(existing.ids) === JSON.stringify(ids) && Array.isArray(existing.records) && Date.parse(existing.expiresAt ?? "") > Date.now();
    if (!ratingCacheHit) {
      const records = ids.length ? await igdb.query("age_ratings", "fields id,organization.name,rating_category.rating,rating_category.organization,rating_content_descriptions.description,rating_content_descriptions.organization; where id = (" + ids.join(",") + "); limit 100;") : [];
      const normalized = normalizeIgdbRatings(ids, records);
      row = { ...row, metadata: { ...metadata, playsafe_rating_snapshot: { ids, records: normalized, retrievedAt: new Date().toISOString(), expiresAt: row.expires_at } } };
      await save("v3_igdb_game_metadata", "igdb_id", row);
    }
  }
  return { source: "IGDB", mapping, ratingCacheHit, metadata: row?.metadata ?? null, retrievedAt: row?.retrieved_at, expiresAt: row?.expires_at, cacheHit };
}
export async function inspectIgdbSteamGame(appId: number, includeRatings = false) {
  if (!positiveId(appId) || appId > 4294967295) throw new IgdbError("configuration");
  if (process.env.IGDB_ENABLED === "false" || process.env.MONETISATION_ENABLED === "true") throw new IgdbError("disabled");
  if (!v2DatabaseConfigured()) throw new IgdbError("configuration");
  const key = appId + ":" + includeRatings;
  const active = pending.get(key);
  if (active) return active;
  if (pending.size >= 4) throw new IgdbError("busy");
  const result = load(appId, includeRatings).finally(() => pending.delete(key));
  pending.set(key, result);
  return result;
}
