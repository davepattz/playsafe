import type { ResearchDocument } from "./aiSourceFirst";

// These are investigation targets, not statements that a feature is absent.
// Steam category flags cannot establish chat settings or random purchase mechanics.
export type EvidenceGap = { category: "voice_chat" | "text_chat" | "communication_controls" | "loot_boxes" | "purchases"; question: string; sourceSignal: "not_established_in_steam_metadata" | "basic_feature_only" };
export function detectEvidenceGaps(documents: ResearchDocument[]): EvidenceGap[] {
  const metadata = documents.filter(d => d.provenance === "steam_appdetails");
  const categoryText = metadata.find(d => d.field === "categories")?.text.toLowerCase() ?? "";
  const hasVoiceCategory = categoryText.includes("in-game voice chat");
  const hasPurchasesCategory = categoryText.includes("in-app purchases");
  const gaps: EvidenceGap[] = [];
  if (!hasVoiceCategory) gaps.push({ category: "voice_chat", question: "Is voice chat available and in which PC Steam modes?", sourceSignal: "not_established_in_steam_metadata" });
  gaps.push({ category: "text_chat", question: "Is player-to-player text chat documented for the PC Steam game?", sourceSignal: "not_established_in_steam_metadata" });
  gaps.push({ category: "communication_controls", question: "Are player mute, block or parental communication settings documented for the current game?", sourceSignal: "not_established_in_steam_metadata" });
  gaps.push({ category: "loot_boxes", question: "Are randomised paid cases, keys or item rewards documented?", sourceSignal: "not_established_in_steam_metadata" });
  gaps.push({ category: "purchases", question: "What specific purchase mechanics are documented beyond the basic in-app purchase category?", sourceSignal: hasPurchasesCategory ? "basic_feature_only" : "not_established_in_steam_metadata" });
  return gaps;
}
const signals: Record<EvidenceGap["category"], RegExp> = {
  voice_chat: /voice[ -]?chat|voice communication|voice comms/i,
  text_chat: /text[ -]?chat|text communication/i,
  communication_controls: /mut(?:e|ed|ing)|block(?:ed|ing)? (?:player|user)|communication penalt|parental (?:control|communication)/i,
  loot_boxes: /weapon case|case key|container|random(?:ly)? (?:item|reward)|opening cases/i,
  purchases: /rent(?:al|ed)?|case key|purchase|buying|paid item|weapon case|x-ray scanner/i
};
export function matchEvidenceGaps(documents: ResearchDocument[], gaps: EvidenceGap[]) {
  const matches: Array<{ category: EvidenceGap["category"]; sourceId: string; sourceUrl: string; publishedAt?: string; excerpt: string; status: "needs_manual_review" }> = [];
  for (const doc of documents.filter(d => d.provenance === "steam_news_api")) {
    for (const gap of gaps) {
      const match = signals[gap.category].exec(doc.text);
      if (!match || match.index === undefined) continue;
      const start = Math.max(0, match.index - 100);
      const end = Math.min(doc.text.length, match.index + match[0].length + 160);
      matches.push({
        category: gap.category, sourceId: doc.id, sourceUrl: doc.url,
        publishedAt: doc.publishedAt, excerpt: doc.text.slice(start, end).trim(),
        status: "needs_manual_review"
      });
      if (matches.length >= 12) return matches;
    }
  }
  return matches;
}
