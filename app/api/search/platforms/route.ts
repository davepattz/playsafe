import { searchCombinedGames } from "@/lib/combinedSearch";
import { normalizeGameQuery, GAME_SEARCH_MIN_LENGTH } from "@/lib/gameSearch";
import { allowV2Request } from "@/lib/v2RateLimit";
import { isCrawler } from "@/lib/reportSeo";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function GET(request:Request) {
  const headers={"Cache-Control":"no-store","X-Robots-Tag":"noindex, nofollow"};
  if (process.env.IGDB_ENABLED === "false" || process.env.IGDB_PUBLIC_SEARCH!=="true" || process.env.IGDB_COMBINED_SEARCH!=="true" ||
    process.env.IGDB_SEARCH_ENABLED!=="true" || process.env.MONETISATION_ENABLED==="true") return new Response(null,{status:404,headers});
  if(isCrawler(request.headers.get("user-agent")??"")) return new Response(null,{status:403,headers});
  const query=normalizeGameQuery(new URL(request.url).searchParams.get("q")??"");
  if(query.length<GAME_SEARCH_MIN_LENGTH) return Response.json({suggestions:[]},{headers});
  if(!await allowV2Request("search",request.headers)) return Response.json({error:"Too many searches. Try again in a moment."},{status:429,headers:{...headers,"Retry-After":"60"}});
  try{return Response.json(await searchCombinedGames(query),{headers});}
  catch{return Response.json({error:"Search is temporarily unavailable."},{status:503,headers});}
}
