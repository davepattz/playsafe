// A matching quotation is only a retrieval check, never independent confirmation of a claim.
export type ResearchFinding = {
  category: string;
  claim: string;
  platform: string;
  sourceUrl: string;
  supportingQuote: string;
};
export type ReviewedFinding = ResearchFinding & {
  status: "unverified" | "source_quote_matched_unreviewed";
  check: string;
};
const categories = new Set(["voice_chat","text_chat","proximity_chat","communication_controls","online","purchases","loot_boxes","ugc","violence","mature_themes","romance","positive_gameplay"]);
const hosts = new Set(["store.steampowered.com","steamcommunity.com","help.steampowered.com","developer.valvesoftware.com","blog.counter-strike.net"]);
export function parseResearchFindings(value: unknown): ResearchFinding[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];
  const findings = (value as Record<string, unknown>).findings;
  if (!Array.isArray(findings)) return [];
  return findings.slice(0, 24).flatMap((entry): ResearchFinding[] => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return [];
    const v = entry as Record<string, unknown>;
    if (typeof v.category !== "string" || !categories.has(v.category) ||
      typeof v.claim !== "string" || v.claim.length < 12 || v.claim.length > 700 ||
      typeof v.platform !== "string" || v.platform.length > 100 ||
      typeof v.sourceUrl !== "string" || v.sourceUrl.length > 1000 ||
      typeof v.supportingQuote !== "string" || v.supportingQuote.length > 500) return [];
    return [{ category: v.category, claim: v.claim, platform: v.platform, sourceUrl: v.sourceUrl, supportingQuote: v.supportingQuote }];
  });
}
export function safeResearchSource(raw: string): URL | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || !hosts.has(url.hostname.toLowerCase()) ||
      url.username || url.password || url.port || url.hash || url.href.length > 1000) return null;
    return url;
  } catch { return null; }
}
function flattenHtml(html: string) {
  return html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&(?:nbsp|amp|quot|apos|lt|gt);/gi, entity => ({ "&nbsp;":" ", "&amp;":"&", "&quot;":'"', "&apos;":"'", "&lt;":"<", "&gt;":">" }[entity.toLowerCase()] ?? entity))
    .replace(/\s+/g, " ").trim();
}
function normalize(input: string) { return input.replace(/\s+/g, " ").trim().toLowerCase(); }
export async function checkResearchSource(finding: ResearchFinding, fetcher: typeof fetch = fetch): Promise<ReviewedFinding> {
  const fallback = (check: string): ReviewedFinding => ({ ...finding, status: "unverified", check });
  const url = safeResearchSource(finding.sourceUrl);
  if (!url) return fallback("source_not_allowlisted");
  const quote = normalize(finding.supportingQuote);
  if (quote.length < 35) return fallback("quote_too_short");
  try {
    const response = await fetcher(url, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(7000), headers: { Accept: "text/html, text/plain" } });
    if (!response.ok) return fallback("source_http_error");
    const type = response.headers.get("content-type") ?? "";
    if (!/^(text\/html|text\/plain)/i.test(type)) return fallback("unsupported_source_type");
    const length = Number(response.headers.get("content-length") ?? "0");
    if (length > 500_000) return fallback("source_too_large");
    const text = await response.text();
    if (text.length > 500_000) return fallback("source_too_large");
    if (!normalize(flattenHtml(text)).includes(quote)) return fallback("quote_not_found");
    return { ...finding, status: "source_quote_matched_unreviewed", check: "quotation_found_on_source_page_not_claim_verified" };
  } catch { return fallback("source_unavailable"); }
}
export async function reviewResearchFindings(findings: ResearchFinding[], fetcher: typeof fetch = fetch): Promise<ReviewedFinding[]> {
  // Sequential and capped to avoid uncontrolled website requests.
  const reviewed: ReviewedFinding[] = [];
  for (const finding of findings.slice(0, 12)) reviewed.push(await checkResearchSource(finding, fetcher));
  return reviewed;
}
