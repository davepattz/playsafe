import type { ResearchDocument, SourceFirstFinding } from "./aiSourceFirst";

// Manually reviewed official source IDs; model outputs never control outbound URLs.
// This pilot covers Counter-Strike 2 only. Add more games after validating each source.
const registry: Record<number, ReadonlyArray<{ id: string; url: string; title: string }>> = {
  730: [
    { id: "steam:support:cs2_communication", url: "https://help.steampowered.com/en/faqs/view/3E8D-FA11-0704-C0CD", title: "CS2 - Communication Penalties" },
    { id: "steam:support:cs2_rentals", url: "https://help.steampowered.com/en/faqs/view/53CC-95C7-37F8-DDBC", title: "CS2 - Weapon rentals" },
    { id: "steam:support:cs2_xray", url: "https://help.steampowered.com/en/faqs/view/7336-6EBC-1923-EE1B", title: "CS2 - X-Ray Scanner" },
  ]
};
function supportText(html: string) {
  return html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&(?:nbsp|amp|quot|apos|lt|gt|#39);/gi, entity => ({
      "&nbsp;": " ", "&amp;": "&", "&quot;": '"', "&apos;": "'", "&lt;": "<", "&gt;": ">", "&#39;": "'"
    }[entity.toLowerCase()] ?? entity))
    .replace(/\s+/g, " ").trim();
}
export type OfficialSourceResult = { documents: ResearchDocument[]; sourceChecks: Array<{ id: string; status: "retrieved" | "unavailable" | "unusable" }> };
export async function fetchOfficialResearchDocuments(appId: number, fetcher: typeof fetch = fetch): Promise<OfficialSourceResult> {
  const sources = registry[appId] ?? [];
  const result = await Promise.all(sources.slice(0, 3).map(async source => {
    const failed = (status: "unavailable" | "unusable") => ({ doc: null, check: { id: source.id, status } });
    try {
      const response = await fetcher(source.url, {
        redirect: "error", cache: "no-store", signal: AbortSignal.timeout(3500),
        headers: { "Accept": "text/html, text/plain", "Accept-Language": "en" }
      });
      if (!response.ok || !/^(text\/html|text\/plain)\b/i.test(response.headers.get("content-type") ?? "")) return failed("unavailable");
      if (Number(response.headers.get("content-length") ?? 0) > 300_000) return failed("unusable");
      const html = await response.text();
      if (html.length > 300_000) return failed("unusable");
      const text = supportText(html);
      // Sites sometimes serve JavaScript shells or challenges, not the support article.
      if (text.length < 180 || !/counter.strike|weapon case|container|communication penal/i.test(text)) return failed("unusable");
      const doc: ResearchDocument = {
        id: source.id, url: source.url, provenance: "steam_support",
        field: source.title, retrievedAt: new Date().toISOString(), text: text.slice(0, 4200)
      };
      return { doc, check: { id: source.id, status: "retrieved" as const } };
    } catch { return failed("unavailable"); }
  }));
  return {
    documents: result.flatMap(x => x.doc ? [x.doc] : []),
    sourceChecks: result.map(x => x.check)
  };
}

// Existing deterministic rules already handle explicit Steam categories and disclosures.
// More detailed claims derived from support documents remain for human review.
export function excludeAlreadyCoveredFindings(findings: SourceFirstFinding[], documents: ResearchDocument[]) {
  const steamFields = documents.filter(d => d.provenance === "steam_appdetails");
  const categories = steamFields.find(d => d.field === "categories")?.text.toLowerCase() ?? "";
  const hasMatureNote = steamFields.some(d => d.field === "content_descriptors.notes");
  const excluded: SourceFirstFinding[] = [];
  const remaining: SourceFirstFinding[] = [];
  for (const finding of findings) {
    const known = finding.sourceType === "steam_appdetails" &&
      ((finding.category === "purchases" && categories.includes("in-app purchases")) ||
      (finding.category === "online" && /multi-player|online pvp|online co-op/.test(categories)) ||
      (finding.category === "ugc" && categories.includes("steam workshop") && finding.sourceField === "categories") ||
      (finding.category === "violence" && finding.sourceField === "content_descriptors.notes" && hasMatureNote));
    (known ? excluded : remaining).push(finding);
  }
  return { findings: remaining, alreadyCovered: excluded.map(({ category, sourceId }) => ({ category, sourceId })) };
}
