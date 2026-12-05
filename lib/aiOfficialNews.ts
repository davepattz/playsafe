import type { ResearchDocument } from "./aiSourceFirst";
import type { SourceCheck } from "./aiOfficialDocuments";

// This is an explicitly selected Valve-published historical CS:GO article. It
// does not establish that every named control still exists in today's CS2.
const valveBlogPilot = {
  appId: 730,
  id: "valve:blog:communication_2020",
  url: "https://blog.counter-strike.net/2020/02/28450/",
  title: "Valve: Squelching the Noise (CS:GO, 2020)",
  publishedAt: "2020-02-06"
} as const;

function cleanText(input: string) {
  return input.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&(?:nbsp|amp|quot|apos|lt|gt|#39|rsquo|lsquo|rdquo|ldquo);/gi, entity => ({
      "&nbsp;": " ", "&amp;": "&", "&quot;": '"', "&apos;": "'", "&lt;": "<", "&gt;": ">", "&#39;": "'",
      "&rsquo;": "’", "&lsquo;": "‘", "&rdquo;": "”", "&ldquo;": "“"
    }[entity.toLowerCase()] ?? entity))
    .replace(/\s+/g, " ").trim();
}
function check(id: string, url: string, status: SourceCheck["status"], reason: string, text = ""): SourceCheck {
  return { id, url, status, reason, length: text.length, preview: text.slice(0, 480) };
}
export function extractValveBlogArticle(html: string): string | null {
  const text = cleanText(html);
  const start = text.indexOf("We take feedback about communication abuse seriously");
  if (start < 0) return null;
  const endMarker = "As always, you can send feedback";
  const end = text.indexOf(endMarker, start);
  if (end < 0 || end - start < 240 || end - start > 4000) return null;
  const article = text.slice(start, end).trim();
  if (!/settings.*voice\/text chat/i.test(article) ||
      !/scoreboard/i.test(article) || !/default mute/i.test(article)) return null;
  return article;
}
export async function getValveBlogDocument(appId: number, fetcher: typeof fetch = fetch) {
  if (appId !== valveBlogPilot.appId) return { documents: [] as ResearchDocument[], sourceChecks: [] as SourceCheck[] };
  const { id, url, title, publishedAt } = valveBlogPilot;
  try {
    const response = await fetcher(url, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(4000),
      headers: { Accept: "text/html", "Accept-Language": "en" } });
    if (!response.ok) return { documents: [], sourceChecks: [check(id, url, "unavailable", "http_" + response.status)] };
    if (!/^text\/html\b/i.test(response.headers.get("content-type") ?? "")) return { documents: [], sourceChecks: [check(id, url, "unusable", "unsupported_content_type")] };
    if (Number(response.headers.get("content-length") ?? 0) > 400_000) return { documents: [], sourceChecks: [check(id, url, "unusable", "large_response")] };
    const html = await response.text();
    if (html.length > 400_000) return { documents: [], sourceChecks: [check(id, url, "unusable", "large_response")] };
    const text = extractValveBlogArticle(html);
    if (!text) return { documents: [], sourceChecks: [check(id, url, "unusable", "article_body_missing", cleanText(html))] };
    const doc: ResearchDocument = { id, url, provenance: "valve_publisher_blog",
      field: title, publishedAt, applicability: "historical_legacy_game", retrievedAt: new Date().toISOString(), text };
    return { documents: [doc], sourceChecks: [check(id, url, "retrieved", "historical_csgo_not_current_cs2", text)] };
  } catch { return { documents: [], sourceChecks: [check(id, url, "unavailable", "request_failed")] }; }
}

// Steam's documented public ISteamNews/GetNewsForApp v2 endpoint.
// News is an optional corroborating source, not a substitute for live game settings.
export function parseSteamNewsItems(payload: unknown, appId: number, retrievedAt: string): ResearchDocument[] {
  if (!payload || typeof payload !== "object") return [];
  const appnews = (payload as Record<string, unknown>).appnews;
  if (!appnews || typeof appnews !== "object") return [];
  const result = appnews as Record<string, unknown>;
  if (result.appid !== appId || !Array.isArray(result.newsitems)) return [];
  const relevant = /voice chat|text chat|mute|communication|case key|weapon case|container|rent(?:al)?|x-ray scanner|random item/i;
  const docs: ResearchDocument[] = [];
  for (const record of result.newsitems.slice(0, 20)) {
    if (!record || typeof record !== "object") continue;
    const item = record as Record<string, unknown>;
    if (item.feedname !== "steam_community_announcements" || typeof item.gid !== "string" || !/^\d{10,30}$/.test(item.gid) ||
        typeof item.title !== "string" || typeof item.contents !== "string" ||
        item.contents.length > 90000 || !relevant.test(item.title + " " + item.contents) ||
        typeof item.url !== "string") continue;
    let url: URL;
    try { url = new URL(item.url); } catch { continue; }
    if (url.protocol !== "https:" || url.username || url.password ||
        !["store.steampowered.com", "steamcommunity.com"].includes(url.hostname) ||
        url.href.length > 600) continue;
    const text = cleanText(item.contents).slice(0, 4500);
    if (!relevant.test(text) || text.length < 100) continue;
    const timestamp = typeof item.date === "number" && item.date > 1200000000 &&
      item.date < Date.now() / 1000 + 86400 ? new Date(item.date * 1000).toISOString().slice(0, 10) : undefined;
    docs.push({ id: "steam:news:" + item.gid, url: url.href, provenance: "steam_news_api",
      field: item.title.slice(0, 130), retrievedAt, publishedAt: timestamp,
      applicability: "current_game_news", text });
    if (docs.length >= 3) break;
  }
  return docs;
}
export async function getSteamNewsDocuments(appId: number, fetcher: typeof fetch = fetch) {
  if (!Number.isSafeInteger(appId) || appId < 1) return { documents: [] as ResearchDocument[], sourceChecks: [] as SourceCheck[] };
  const url = "https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=" + appId + "&count=20&maxlength=0&feeds=steam_community_announcements";
  const id = "steam:news:recent";
  try {
    const response = await fetcher(url, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(4000), headers: { Accept: "application/json" } });
    if (!response.ok) return { documents: [], sourceChecks: [check(id, url, "unavailable", "http_" + response.status)] };
    if (!/^application\/json\b/i.test(response.headers.get("content-type") ?? "")) return { documents: [], sourceChecks: [check(id, url, "unusable", "unsupported_content_type")] };
    if (Number(response.headers.get("content-length") ?? 0) > 600_000) return { documents: [], sourceChecks: [check(id, url, "unusable", "large_response")] };
    const raw = await response.text();
    if (raw.length > 600_000) return { documents: [], sourceChecks: [check(id, url, "unusable", "large_response")] };
    const docs = parseSteamNewsItems(JSON.parse(raw) as unknown, appId, new Date().toISOString());
    return { documents: docs, sourceChecks: [check(id, url, "retrieved", docs.length ? "relevant_news_found" : "no_relevant_news", docs.map(doc => doc.text).join(" ").slice(0, 480))] };
  } catch { return { documents: [], sourceChecks: [check(id, url, "unavailable", "request_failed")] }; }
}
