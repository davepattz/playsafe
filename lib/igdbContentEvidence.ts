import { igdbProvenance, type EvidenceProvenance } from "./reportEvidencePolicy.ts";
import type { Category } from "./assessmentRules";
import type { IgdbReportRating } from "./igdbReportRatings";

// Exact descriptor vocabulary only. A related rating never establishes severity,
// absence of content, online functionality, or purchase availability on Steam.
const groups: Partial<Record<Category, readonly string[]>> = {
  violence: ["violence", "fantasy violence", "cartoon violence", "mild violence", "intense violence", "strong violence", "graphic violence", "violent references"],
  graphicViolence: ["blood and gore", "gore", "graphic violence", "graphic blood"],
  strongLanguage: ["language", "mild language", "strong language", "bad language", "profanity"],
  sexualContent: ["sexual content", "strong sexual content", "sexual themes", "suggestive themes", "nudity", "partial nudity", "sexual violence"],
  substances: ["drug reference", "drug references", "use of drugs", "alcohol reference", "alcohol references", "use of alcohol", "use of tobacco", "tobacco reference", "drugs"],
  horror: ["fear", "horror", "fear/horror"],
  gambling: ["simulated gambling", "real gambling", "gambling"],
  matureThemes: ["mature themes", "criminal acts"],
  onlineInteraction: ["users interact", "online interactivity", "online interaction"],
  purchases: ["in-game purchases", "in-game purchases (includes random items)", "in-game purchases (including random items)", "in-app purchases"],
  userContent: ["user-generated content"],
};
const normalize = (value: string) => value.normalize("NFKC").trim().toLowerCase().replace(/[‐‑–—]/g, "-").replace(/\s+/g, " ");
export type IgdbContentEvidence = { descriptor: string; rating: IgdbReportRating; provenance: EvidenceProvenance };
export function supplementaryContentEvidence(ratings: readonly IgdbReportRating[], category: Category): IgdbContentEvidence[] {
  const allowed = new Set(groups[category] ?? []);
  const seen = new Set<string>();
  const result: IgdbContentEvidence[] = [];
  for (const rating of ratings) {
    for (const descriptor of rating.descriptors) {
      const key = normalize(descriptor);
      const identity = JSON.stringify([rating.id, key]);
      if (!allowed.has(key) || seen.has(identity)) continue;
      seen.add(identity);
      result.push({ descriptor, rating, provenance: igdbProvenance("content", rating.sourceUrl, rating.retrievedAt) });
    }
  }
  return result;
}
