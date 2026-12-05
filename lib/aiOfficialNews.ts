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
// Steam news contents use BBCode rather than HTML; strip markup while
// preserving visible article text for exact-source quote validation.
export function cleanSteamNewsText(input: string) {
  return cleanText(input
    .replace(/\[url=[^\]]*\]/gi, " ")
    .replace(/\[\/?(?:p|list|\*|i|b|u|url|h1|h2|h3|quote|code|table|tr|td)(?:=[^\]]*)?\]/gi, " ")
    .replace(/\\\[/g, "[")
  ).replace(/&#(?:x([0-9a-f]+)|([0-9]+));/gi, (original, hex: string | undefined, dec: string | undefined) => {
    const point = parseInt(hex ?? dec ?? "", hex ? 16 : 10);
    return Number.isInteger(point) && point > 0 && point <= 0x10ffff &&
      !(point >= 0xd800 && point <= 0xdfff) ? String.fromCodePoint(point) : original;
  }).replace(/\s+/g, " ").trim();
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
type NewsFilterSummary = {
  returned: number;
  inspected: number;
  accepted: number;
  skipped: {
    invalid: number;
    feed: number;
    content: number;
    url: number;
    body: number;
  };
  // Only diagnostic labels: never transmit candidate article bodies.
  feedSamples: string[];
  urlHostSamples: string[];
};
export function inspectSteamNewsItems(payload: unknown, appId: number, retrievedAt: string): {
  documents: ResearchDocument[];
  summary: NewsFilterSummary;
} {
  const empty = (): NewsFilterSummary => ({
    returned: 0, inspected: 0, accepted: 0,
    skipped: { invalid: 0, feed: 0, content: 0, url: 0, body: 0 },
    feedSamples: [], urlHostSamples: []
  });
  const summary = empty();
  const documents: ResearchDocument[] = [];
  if (!payload || typeof payload !== "object") return { documents, summary };
  const appnews = (payload as Record<string, unknown>).appnews;
  if (!appnews || typeof appnews !== "object") return { documents, summary };
  const result = appnews as Record<string, unknown>;
  if (result.appid !== appId || !Array.isArray(result.newsitems)) return { documents, summary };
  summary.returned = result.newsitems.length;
  const relevant = /\b(?:voice[ -]?chat|text[ -]?chat|mut(?:e|ing|ed)|communication|case key|weapon cases?|containers?|rent(?:al|ed|ing)?|x-ray scanner|random(?:ly)? (?:item|reward)|(?:opening|unlocking) cases)\b/i;
  for (const record of result.newsitems.slice(0, 60)) {
    summary.inspected++;
    if (!record || typeof record !== "object") { summary.skipped.invalid++; continue; }
    const item = record as Record<string, unknown>;
    const feed = typeof item.feedname === "string" ? item.feedname : "";
    if (feed && summary.feedSamples.length < 5 && !summary.feedSamples.includes(feed))
      summary.feedSamples.push(feed.slice(0, 80));
    if (typeof item.url === "string" && summary.urlHostSamples.length < 5) {
      try {
        const hostname = new URL(item.url).hostname;
        if (!summary.urlHostSamples.includes(hostname)) summary.urlHostSamples.push(hostname.slice(0, 100));
      } catch { /* malformed URL is rejected below */ }
    }
    if (typeof item.gid !== "string" || !/^\d{10,30}$/.test(item.gid) ||
        typeof item.title !== "string" || typeof item.contents !== "string" ||
        item.contents.length > 90000 || typeof item.url !== "string") {
      summary.skipped.invalid++; continue;
    }
    if (!(feed === "steam_community_announcements" || /^steam_announce\/\d{1,20}$/.test(feed))) {
      summary.skipped.feed++; continue;
    }
    if (!relevant.test(item.title + " " + item.contents)) { summary.skipped.content++; continue; }
    let url: URL;
    try { url = new URL(item.url); } catch { summary.skipped.url++; continue; }
    const storeLink = url.hostname === "store.steampowered.com" &&
      url.pathname.startsWith("/news/app/" + appId + "/view/") &&
      /^\/news\/app\/\d+\/view\/\d+\/?$/.test(url.pathname);
    const communityLink = appId === 730 && url.hostname === "steamcommunity.com" &&
      /^\/games\/(?:CSGO|730)\/announcements\/detail\/\d+\/?$/i.test(url.pathname);
    // Steam's public ISteamNews API commonly supplies its own CDN URLs for
    // developer announcements. Only the exact official feed/gid path is valid.
    // Never accept arbitrary CDN paths or other external publisher feeds.
    const steamCdnLink = url.hostname === "steamstore-a.akamaihd.net" &&
      url.pathname === "/news/externalpost/steam_community_announcements/" + item.gid;
    if (url.protocol !== "https:" || url.username || url.password || url.port ||
        (!storeLink && !communityLink && !steamCdnLink) ||
        url.search || url.hash || url.href.length > 600) {
      summary.skipped.url++; continue;
    }
    const text = cleanSteamNewsText(item.contents).slice(0, 4500);
    if (!relevant.test(text) || text.length < 100) { summary.skipped.body++; continue; }
    const timestamp = typeof item.date === "number" && item.date > 1200000000 &&
      item.date < Date.now() / 1000 + 86400 ? new Date(item.date * 1000).toISOString().slice(0, 10) : undefined;
    documents.push({ id: "steam:news:" + item.gid, url: url.href, provenance: "steam_news_api",
      field: item.title.slice(0, 130), retrievedAt, publishedAt: timestamp,
      applicability: "current_game_news", text });
    if (documents.length >= 8) break;
  }
  summary.accepted = documents.length;
  return { documents, summary };
}
export function parseSteamNewsItems(payload: unknown, appId: number, retrievedAt: string): ResearchDocument[] {
  return inspectSteamNewsItems(payload, appId, retrievedAt).documents;
}
// Strictly bounded historical discovery. These dates define search windows, not
// assumed publication dates. Additional titles stay on one recent window.
const historicalWindows = [
  { id: "recent", enddate: null },
  { id: "before_2025_august", enddate: Math.floor(Date.parse("2025-08-01T00:00:00Z") / 1000) },
  { id: "before_2024_july", enddate: Math.floor(Date.parse("2024-07-01T00:00:00Z") / 1000) }
] as const;
export function steamNewsWindows(appId: number) {
  return appId === 730 ? historicalWindows : [historicalWindows[0]];
}
export async function getSteamNewsDocuments(appId: number, fetcher: typeof fetch = fetch) {
  if (!Number.isSafeInteger(appId) || appId < 1) return { documents: [] as ResearchDocument[], sourceChecks: [] as SourceCheck[] };
  const base = "https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/";
  const windows = steamNewsWindows(appId);
  const results = await Promise.all(windows.map(async window => {
    const params = new URLSearchParams({ appid: String(appId), count: "50", maxlength: "0" });
    if (window.enddate !== null) params.set("enddate", String(window.enddate));
    // Do not restrict the query to one feed name: Steam uses several
    // announcement identifiers. Each result is checked separately.
    const url = base + "?" + params.toString();
    const id = "steam:news:" + window.id;
    try {
      const response = await fetcher(url, { redirect: "error", cache: "no-store",
        signal: AbortSignal.timeout(4000), headers: { Accept: "application/json" } });
      if (!response.ok) return { docs: [] as ResearchDocument[], check: check(id, url, "unavailable", "http_" + response.status) };
      if (!/^application\/json\b/i.test(response.headers.get("content-type") ?? ""))
        return { docs: [], check: check(id, url, "unusable", "unsupported_content_type") };
      if (Number(response.headers.get("content-length") ?? 0) > 900_000)
        return { docs: [], check: check(id, url, "unusable", "large_response") };
      const raw = await response.text();
      if (raw.length > 900_000) return { docs: [], check: check(id, url, "unusable", "large_response") };
      const payload: unknown = JSON.parse(raw);
      const { documents: docs, summary } = inspectSteamNewsItems(payload, appId, new Date().toISOString());
      return { docs, check: { ...check(id, url, "retrieved", docs.length ? "relevant_news_found" : "no_relevant_news",
        docs.map(doc => doc.field + ": " + doc.text.slice(0, 220)).join(" ").slice(0, 480)), newsFilter: summary } };
    } catch { return { docs: [] as ResearchDocument[], check: check(id, url, "unavailable", "request_failed") }; }
  }));
  const seen = new Set<string>();
  const documents = results.flatMap(result => result.docs).filter(doc => {
    if (seen.has(doc.id)) return false;
    seen.add(doc.id);
    return true;
  }).sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? "")).slice(0, 6);
  return { documents, sourceChecks: results.map(result => result.check) };
}
