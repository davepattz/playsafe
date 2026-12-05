import type { SourceFirstFinding } from "./aiSourceFirst";

export type ReviewDecision = "approved" | "rejected";
const allowed = new Set([
  "voice_chat", "text_chat", "proximity_chat", "communication_controls",
  "online", "purchases", "loot_boxes", "ugc", "violence",
  "mature_themes", "romance", "positive_gameplay"
]);
export function romanceOnlyEvidence(finding: Pick<SourceFirstFinding, "category" | "supportingQuote">) {
  return finding.category === "mature_themes" &&
    /\b(?:court and marry|courtship|romance|romantic relationships?|dating|marriage|marry|bachelors? and bachelorettes?)\b/i.test(finding.supportingQuote) &&
    !/\b(?:suicid|self[- ]harm|abuse|coercion|sexual violence|explicit sex|violence|assault|gore|trauma)\b/i.test(finding.supportingQuote);
}
export function reviewDraft(finding: SourceFirstFinding) {
  const sourceQualified = /\bmost hitching\b/i.test(finding.supportingQuote)
    ? "Valve reported eliminating most voice-chat hitching, while some players could still experience initial push-to-talk hitching."
    : finding.claim;
  const claim = finding.publishedAt && /^\d{4}-\d{2}-\d{2}$/.test(finding.publishedAt)
    ? sourceQualified + " (Valve announcement, " + finding.publishedAt + ")."
    : sourceQualified;
  return { category: finding.category === "loot_boxes" &&
    !isRandomPaidRewardEvidence(finding.supportingQuote) ? "purchases" : romanceOnlyEvidence(finding) ? "romance" : finding.category, claim };
}
export function isRandomPaidRewardEvidence(quote: string): boolean {
  return /\b(?:random(?:ised|ized|ly)?|chance|odds|random rewards?)\b/i.test(quote) &&
    /\b(?:cases?|containers?|keys?|boxes?)\b/i.test(quote);
}
export function validateReviewDecision(
  finding: SourceFirstFinding, decision: unknown, category: unknown, claim: unknown
): string | null {
  if (decision === "rejected") return null;
  if (decision !== "approved") return "invalid_decision";
  if (finding.status !== "source_quote_matched_unreviewed") return "unverified_source";
  if (typeof category !== "string" || !allowed.has(category)) return "invalid_category";
  if (category !== finding.category &&
    !(finding.category === "loot_boxes" && category === "purchases") &&
    !(category === "romance" && romanceOnlyEvidence(finding))) return "unsupported_category_change";
  if (typeof claim !== "string" || claim.trim().length < 15 || claim.length > 700)
    return "invalid_claim";
  if (finding.publishedAt && /^\d{4}-\d{2}-\d{2}$/.test(finding.publishedAt) &&
    !claim.includes(finding.publishedAt.slice(0, 4))) return "missing_announcement_date";
  if (/\bSwitzerland\b/i.test(finding.supportingQuote) && !/\bSwitzerland\b/i.test(claim))
    return "missing_region";
  if (/\bmost hitching\b/i.test(finding.supportingQuote) && !/\bmost\b/i.test(claim))
    return "missing_source_qualifier";
  if (category === "loot_boxes" && !isRandomPaidRewardEvidence(finding.supportingQuote))
    return "random_reward_not_established";
  return null;
}
