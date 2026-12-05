import { ASSESSMENT_RULES } from "./assessmentRules.ts";
import { positiveDescriptionSignals } from "./positiveGameplay.ts";
import type { ResearchDocument, SourceFirstFinding } from "./aiSourceFirst";

// Manually reviewed official source IDs; model outputs never control outbound URLs.
// This pilot covers Counter-Strike 2 only. Add more games after validating each source.
const registry: Record<number, ReadonlyArray<{ id: string; url: string; title: string; articleEvidence: RegExp }>> = {
  730: [
    { id: "steam:support:cs2_communication", url: "https://help.steampowered.com/en/faqs/view/3E8D-FA11-0704-C0CD", title: "CS2 - Communication Penalties", articleEvidence: /accounts with communication penalties|cannot communicate with other users via voice or text chat|reporting a user for abusive communication/i },
    { id: "steam:support:cs2_rentals", url: "https://help.steampowered.com/en/faqs/view/53CC-95C7-37F8-DDBC", title: "CS2 - Weapon rentals", articleEvidence: /rented items|rental period|rent weapons|rental is available/i },
    { id: "steam:support:cs2_xray", url: "https://help.steampowered.com/en/faqs/view/7336-6EBC-1923-EE1B", title: "CS2 - X-Ray Scanner", articleEvidence: /x-ray scanner allows|using the x-ray scanner|x-ray scan reveals|reveal the item inside/i },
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
export type SourceCheck = {
  id: string;
  url: string;
  status: "retrieved" | "unavailable" | "unusable";
  reason: string;
  length: number;
  // Protected inspector only: a short excerpt showing the text that reached Gemini.
  preview: string;
};
export type OfficialSourceResult = { documents: ResearchDocument[]; sourceChecks: SourceCheck[] };
export async function fetchOfficialResearchDocuments(appId: number, fetcher: typeof fetch = fetch): Promise<OfficialSourceResult> {
  const sources = registry[appId] ?? [];
  const result = await Promise.all(sources.slice(0, 3).map(async source => {
    const failed = (status: "unavailable" | "unusable", reason: string, text = "") => ({
      doc: null, check: {
        id: source.id, url: source.url, status, reason, length: text.length, preview: text.slice(0, 480)
      } satisfies SourceCheck
    });
    try {
      const response = await fetcher(source.url, {
        redirect: "error", cache: "no-store", signal: AbortSignal.timeout(3500),
        headers: { "Accept": "text/html, text/plain", "Accept-Language": "en" }
      });
      if (!response.ok) return failed("unavailable", "http_" + response.status);
      if (!/^(text\/html|text\/plain)\b/i.test(response.headers.get("content-type") ?? "")) return failed("unusable", "unsupported_content_type");
      if (Number(response.headers.get("content-length") ?? 0) > 300_000) return failed("unusable", "large_response");
      const html = await response.text();
      if (html.length > 300_000) return failed("unusable", "large_response");
      const text = supportText(html);
      // Sites sometimes serve JavaScript shells or challenges, not the support article.
      if (text.length < 180) return failed("unusable", "too_short", text);
      if (!source.articleEvidence.test(text)) return failed("unusable", "article_body_missing", text);
      const doc: ResearchDocument = {
        id: source.id, url: source.url, provenance: "steam_support",
        field: source.title, retrievedAt: new Date().toISOString(), text: text.slice(0, 4200)
      };
      return { doc, check: { id: source.id, url: source.url, status: "retrieved" as const, reason: "ok", length: doc.text.length, preview: doc.text.slice(0, 480) } };
    } catch { return failed("unavailable", "request_failed"); }
  }));
  return {
    documents: result.flatMap(x => x.doc ? [x.doc] : []),
    sourceChecks: result.map(x => x.check)
  };
}

// A quote about streamer/parental display options or Twitch audience tools
// is not evidence of positive *gameplay*. These remain diagnostic-only and
// cannot become approved positive-gameplay findings under that label.
// The match must be source-verified and describe the setting/integration itself.
export function misclassifiedPositiveGameplay(finding: SourceFirstFinding) {
  if (finding.category !== "positive_gameplay" ||
      finding.status !== "source_quote_matched_unreviewed" ||
      finding.sourceType !== "steam_appdetails") return null;
  const quote = finding.supportingQuote;
  if (/\b(?:twitch integration|streaming integration|interact directly with (?:your|an|the) audience)\b/i.test(quote)) {
    return "streaming_audience_integration";
  }
  if (/(?:\bstreamer[- ]friendly\b|\bstreamer mode\b|\bcontent (?:filter|setting)s?\b)/i.test(quote) &&
      /\b(?:nudity|explicit content|sexual content)\b/i.test(quote) &&
      /\b(?:disable|hide|toggle|filter|settings?|options?|customi[sz]ation)\b/i.test(quote)) {
    return "content_display_settings";
  }
  return null;
}

// Existing deterministic rules already handle explicit Steam categories and disclosures.
// More detailed claims derived from support documents remain for human review.
export function excludeAlreadyCoveredFindings(findings: SourceFirstFinding[], documents: ResearchDocument[]) {
  const steamFields = documents.filter(d => d.provenance === "steam_appdetails");
  const categories = steamFields.find(d => d.field === "categories")?.text.toLowerCase() ?? "";
  const about = steamFields.find(d => d.field === "about_the_game")?.text.toLowerCase() ?? "";
  const hasMatureNote = steamFields.some(d => d.field === "content_descriptors.notes");
  const romanceAlreadyCovered = steamFields.filter(d=>["short_description","about_the_game","detailed_description"].includes(d.field))
    .some(d=>d.text.split(/[.!?;\n]+/).some(clause=>
      ASSESSMENT_RULES.romance.some(pattern=>pattern.test(clause)) &&
      !/\b(?:no|not|without|never|cannot|free of|planned|coming soon)\b/i.test(clause)));
  // Compare the *actual quoted passage* against the deterministic description
  // signals used by PlaySafe's positive gameplay engine. A loose keyword match
  // or another positive feature somewhere in the game is not a duplicate.
  // This deliberately checks only the Steam-description subset: unsupported
  // assertions and novel gameplay details still require human review.
  const descriptionDocuments = steamFields.filter(d =>
    ["short_description", "about_the_game", "detailed_description"].includes(d.field));
  const existingPositiveFeatures = new Set(positiveDescriptionSignals(
    descriptionDocuments.map(d => d.text)
  ).map(signal => signal.positiveFeature));
  const positiveAlreadyCovered = (finding: SourceFirstFinding) => {
    if (finding.sourceType !== "steam_appdetails" ||
        !["short_description", "about_the_game", "detailed_description"].includes(finding.sourceField) ||
        finding.status !== "source_quote_matched_unreviewed") return false;
    const quoteFeatures = positiveDescriptionSignals([finding.supportingQuote])
      .map(signal => signal.positiveFeature);
    return quoteFeatures.length > 0 &&
      quoteFeatures.every(feature => existingPositiveFeatures.has(feature));
  };
  const excluded: SourceFirstFinding[] = [];
  const remaining: SourceFirstFinding[] = [];
  const notPositiveGameplay: Array<{category:string;sourceId:string;reason:string}> = [];
  const coverageDecisions: Array<{finding:SourceFirstFinding;coverage:"new_finding"|"already_covered"|"misclassified"|"unverified";reason?:string}> = [];
  for (const finding of findings) {
    // Unmatched or historically inapplicable evidence is diagnostic-only.
    // It must never enter the new-findings review queue or Supabase approval path.
    if (finding.status !== "source_quote_matched_unreviewed") {
      coverageDecisions.push({finding,coverage:"unverified"});
      continue;
    }
    const categoryError = misclassifiedPositiveGameplay(finding);
    if (categoryError) {
      notPositiveGameplay.push({category:finding.category,sourceId:finding.sourceId,reason:categoryError});
      coverageDecisions.push({finding,coverage:"misclassified",reason:categoryError});
      continue;
    }
    const known = finding.status === "source_quote_matched_unreviewed" && finding.sourceType === "steam_appdetails" &&
      ((finding.category === "positive_gameplay" && positiveAlreadyCovered(finding)) ||
      (finding.category === "romance" && romanceAlreadyCovered) ||
      (finding.category === "purchases" && categories.includes("in-app purchases")) ||
      (finding.category === "online" && /multi-player|online pvp|online co-op/.test(categories)) ||
      (finding.category === "ugc" && (categories.includes("steam workshop") || about.includes("community workshop") || about.includes("steam workshop"))) ||
      (finding.category === "violence" && finding.sourceField === "content_descriptors.notes" && hasMatureNote) ||
      (finding.category === "mature_themes" && finding.sourceField === "content_descriptors.notes" && hasMatureNote && finding.status === "source_quote_matched_unreviewed"));
    (known ? excluded : remaining).push(finding);
    coverageDecisions.push({finding,coverage:known ? "already_covered" : "new_finding"});
  }
  return { findings: remaining,
    alreadyCovered: excluded.map(({ category, sourceId }) => ({ category, sourceId })),
    notPositiveGameplay, coverageDecisions };
}

// Source leads are exact excerpts from fetched support text, not AI judgements.
// They are never injected into public reports or marked as verified claims.
export function officialEvidenceLeads(documents: ResearchDocument[]) {
  const leads: Array<{ category: "communication_controls" | "loot_boxes" | "purchases"; sourceId: string; sourceUrl: string; excerpt: string; reviewStatus: "needs_manual_review" }> = [];
  for (const doc of documents.filter(d => d.provenance === "steam_support")) {
    const content = doc.text.toLowerCase();
    const patterns: Array<{ category: "communication_controls" | "loot_boxes" | "purchases"; phrase: string; required: RegExp }> = [
      { category: "communication_controls", phrase: "voice or text chat", required: /communication penalt|muted by default|manually unmuted/ },
      { category: "communication_controls", phrase: "manually unmuted", required: /scoreboard|voice|text chat/ },
      { category: "loot_boxes", phrase: "weapon case", required: /key|random|container|rent/ },
      { category: "purchases", phrase: "x-ray scanner", required: /container|case|key/ }
    ];
    for (const pattern of patterns) {
      const index = content.indexOf(pattern.phrase);
      if (index < 0 || !pattern.required.test(content)) continue;
      const excerpt = doc.text.slice(Math.max(0, index - 70), Math.min(doc.text.length, index + pattern.phrase.length + 110)).trim();
      if (excerpt.length < 25) continue;
      leads.push({ category: pattern.category, sourceId: doc.id, sourceUrl: doc.url, excerpt, reviewStatus: "needs_manual_review" });
    }
  }
  return leads.slice(0, 8);
}
