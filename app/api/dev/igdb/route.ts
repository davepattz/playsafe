import { auditNintendoCoverage } from "@/lib/igdbCoverageAudit";
import { loadIgdbPlatformReport } from "@/lib/loadIgdbPlatformReport";
import { searchCombinedGames } from "@/lib/combinedSearch";
import { searchIgdbGames } from "@/lib/igdbSearch";
import { timingSafeEqual } from "node:crypto";
import { inspectIgdbSteamGame } from "@/lib/igdbMetadata";
import { parseSteamAppId } from "@/lib/gameSearch";
import { igdb, IgdbError } from "@/lib/igdbClient";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function authorized(request: Request) {
  if (process.env.NODE_ENV === "development") return true;
  const key = process.env.IGDB_DIAGNOSTIC_KEY;
  if (!key || key.length < 32) return false;
  const expected = Buffer.from("Bearer " + key);
  const actual = Buffer.from(request.headers.get("authorization") ?? "");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export async function POST(request: Request) {
  if (process.env.IGDB_ENABLED === "false") return new Response(null, {status:404,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow"}});
  const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };
  if (!authorized(request)) return new Response(null, { status: 404, headers });
  try {
    const params = new URL(request.url).searchParams;
    const audit=params.get("nintendoAudit");
    if(audit!==null){
      if(!/^[0-9]$/.test(audit))return Response.json({error:"invalid_audit_index"},{status:400,headers});
      return Response.json(await auditNintendoCoverage(Number(audit)),{headers});
    }
    const game = params.get("igdbId");
    if(game!==null){
      const platform=params.get("platformId")??"";
      if(!/^[1-9]\d{0,14}$/.test(game)||!/^[1-9]\d{0,14}$/.test(platform))return Response.json({error:"invalid_identifier"},{status:400,headers});
      const result=await loadIgdbPlatformReport(Number(game),Number(platform));
      return result?Response.json(result,{headers}):Response.json({error:"platform_game_not_found"},{status:404,headers});
    }
    const combined = params.get("combined");
    if (combined !== null) return Response.json(await searchCombinedGames(combined), { headers });
    const search = params.get("search");
    if (search !== null) {
      return Response.json({ provider: "IGDB", suggestions: await searchIgdbGames(search) }, { headers });
    }
    const raw = params.get("appId");
    if (raw !== null) {
      const appId = parseSteamAppId(raw);
      if (appId === null) return Response.json({ error: "invalid_app_id" }, { status: 400, headers });
      return Response.json(await inspectIgdbSteamGame(appId, new URL(request.url).searchParams.get("ratings") === "true"), { headers });
    }
    const rows = await igdb.query("games", "fields id,name; where id > 0; limit 1;");
    const row = rows[0] as { id?: unknown; name?: unknown } | undefined;
    if (!row || !Number.isSafeInteger(row.id) || typeof row.name !== "string") throw new IgdbError("invalid_response");
    return Response.json({ connected: true, provider: "IGDB", sample: { id: row.id, name: row.name } }, { headers });
  } catch (error) {
    return Response.json({ connected: false, error: error instanceof IgdbError ? error.code : "upstream" }, { status: 503, headers });
  }
}
