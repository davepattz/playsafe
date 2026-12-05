// Only official Steam appdetails fields already fetched and identity-checked by the API.
// No URL supplied by a model is ever fetched.
export type ResearchDocument = {
  id: string;
  url: string;
  provenance: "steam_appdetails" | "steam_support" | "valve_publisher_blog" | "steam_news_api";
  field: string;
  retrievedAt: string;
  text: string;
  publishedAt?: string;
  applicability?: "historical_legacy_game" | "current_game_news";
};
export type SourceFirstFinding = {
  category: string;
  claim: string;
  platform: string;
  sourceId: string;
  sourceUrl: string;
  sourceType: string;
  sourceField: string;
  retrievedAt: string;
  publishedAt?: string;
  applicability?: string;
  supportingQuote: string;
  status: "source_quote_matched_unreviewed" | "unverified";
  check: string;
};
const allowedCategories = new Set(["voice_chat", "text_chat", "proximity_chat", "communication_controls", "online", "purchases", "loot_boxes", "ugc", "violence", "mature_themes", "romance", "positive_gameplay"]);
function textValue(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&(?:nbsp|amp|quot|apos|lt|gt|#39);/gi, entity => ({
      "&nbsp;": " ", "&amp;": "&", "&quot;": '"', "&apos;": "'", "&lt;": "<", "&gt;": ">", "&#39;": "'"
    }[entity.toLowerCase()] ?? entity))
    .replace(/\s+/g, " ").trim();
}
const comparable = (value: string) => value.replace(/\s+/g, " ").toLowerCase().trim();

export function steamResearchDocuments(appId: number, metadata: unknown, retrievedAt = new Date().toISOString()): ResearchDocument[] {
  if (!Number.isSafeInteger(appId) || appId < 1 || !metadata || typeof metadata !== "object" || Array.isArray(metadata)) return [];
  const data = metadata as Record<string, unknown>;
  const url = `https://store.steampowered.com/api/appdetails?appids=${appId}&cc=au&l=english`;
  const documents: ResearchDocument[] = [];
  function add(field: string, raw: unknown, maxLength: number) {
    const text = textValue(raw).slice(0, maxLength);
    if (text.length < 12) return;
    documents.push({ id: `steam:appdetails:${field}`, url, provenance: "steam_appdetails", field, retrievedAt, text });
  }
  add("short_description", data.short_description, 1800);
  add("about_the_game", data.about_the_game, 5500);
  add("detailed_description", data.detailed_description, 5500);
  const categories = Array.isArray(data.categories) ? data.categories : [];
  add("categories", categories.slice(0, 45).map(row =>
    row && typeof row === "object" && "description" in row && typeof row.description === "string" ? row.description : ""
  ).filter(Boolean).join("; "), 1800);
  const genres = Array.isArray(data.genres) ? data.genres : [];
  add("genres", genres.slice(0, 25).map(row =>
    row && typeof row === "object" && "description" in row && typeof row.description === "string" ? row.description : ""
  ).filter(Boolean).join("; "), 1200);
  if (data.content_descriptors && typeof data.content_descriptors === "object" && !Array.isArray(data.content_descriptors)) {
    add("content_descriptors.notes", (data.content_descriptors as Record<string, unknown>).notes, 1800);
  }
  return documents;
}
export function validateSourceFirstFindings(input: unknown, documents: ResearchDocument[]): SourceFirstFinding[] {
  const object = input && typeof input === "object" && !Array.isArray(input) ? input as Record<string, unknown> : null;
  const entries = Array.isArray(input) ? input : object?.findings;
  if (!Array.isArray(entries)) return [];
  const byId = new Map(documents.map(doc => [doc.id, doc]));
  return entries.slice(0, 12).flatMap((value): SourceFirstFinding[] => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return [];
    const v = value as Record<string, unknown>;
    if (typeof v.category !== "string" || !allowedCategories.has(v.category) ||
      typeof v.claim !== "string" || v.claim.length < 12 || v.claim.length > 700 ||
      v.platform !== "PC Steam" || typeof v.sourceId !== "string" ||
      typeof v.quote !== "string" || v.quote.length > 500) return [];
    const doc = byId.get(v.sourceId);
    const quote = textValue(v.quote);
    // Steam categories are short, discrete labels (e.g. "Online Co-op").
    // Accept only a full label from the trusted, identity-checked Steam
    // categories/genres field; never weaken substring matching for prose.
    const normalisedQuote = comparable(quote);
    const exactSteamLabel = doc?.provenance === "steam_appdetails" &&
      (doc.field === "categories" || doc.field === "genres") &&
      normalisedQuote.length >= 5 &&
      doc.text.split(";").some(label => comparable(label) === normalisedQuote);
    const discreteSteamField = doc?.provenance === "steam_appdetails" &&
      (doc.field === "categories" || doc.field === "genres");
    const matched = doc && (discreteSteamField
      ? exactSteamLabel
      : normalisedQuote.length >= 16 && comparable(doc.text).includes(normalisedQuote));
    const historicalWithoutContext = doc?.applicability === "historical_legacy_game" && !/2020|historical|cs:go|global offensive|previous version|legacy/i.test(v.claim);
    return [{
      category: v.category, claim: v.claim, platform: v.platform, sourceId: v.sourceId,
      sourceUrl: doc?.url ?? "", sourceType: doc?.provenance ?? "unknown",
      sourceField: doc?.field ?? "", retrievedAt: doc?.retrievedAt ?? "",
      publishedAt: doc?.publishedAt, applicability: doc?.applicability,
      supportingQuote: quote,
      status: matched && !historicalWithoutContext ? "source_quote_matched_unreviewed" : "unverified",
      check: !doc ? "source_id_not_supplied" : historicalWithoutContext ? "historical_source_not_current_evidence" : matched ? "quote_matched_supplied_source_not_claim_verified" : "quote_not_in_supplied_source"
    }];
  });
}
