import { geminiResearch } from "@/lib/geminiResearch";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };
export async function POST(request: Request) {
  // Local development only; no production or preview requests.
  if (process.env.NODE_ENV !== "development") return new Response(null, { status: 404, headers });
  if (request.headers.get("origin") !== new URL(request.url).origin) return new Response(null, { status: 403, headers });
  try {
    const body = await request.json();
    if (!Number.isSafeInteger(body.appId) || body.appId <= 0) return Response.json({ error: "invalid_app_id" }, { status: 400, headers });
    const upstream = await fetch("https://store.steampowered.com/api/appdetails?appids=" + body.appId + "&cc=au&l=english", { signal: AbortSignal.timeout(10000), cache: "no-store" });
    if (!upstream.ok) throw new Error("steam_unavailable");
    const data = (await upstream.json())[String(body.appId)];
    if (!data?.success || data.data?.type !== "game" || typeof data.data.name !== "string") return Response.json({ error: "game_not_found" }, { status: 404, headers });
    return Response.json(await geminiResearch.research({ appId: body.appId, title: data.data.name }), { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    return Response.json({ error: /^(missing_api_key|invalid_model|diagnostic_limit|gemini_http_\d{3}|steam_unavailable)$/.test(message) ? message : "research_failed" }, { status: 503, headers });
  }
}
