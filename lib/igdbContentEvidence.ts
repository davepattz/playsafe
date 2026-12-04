import { igdbProvenance, type EvidenceProvenance } from "./reportEvidencePolicy.ts";
import type { Category } from "./assessmentRules";
import type { IgdbReportRating } from "./igdbReportRatings";

// Exact descriptor vocabulary only. A related rating never establishes severity,
// absence of content, online functionality, or purchase availability on Steam.
export const IGDB_DESCRIPTOR_GROUPS: Partial<Record<Category, readonly string[]>> = {
  violence: ["violence", "fantasy violence", "cartoon violence", "mild violence", "mild fantasy violence", "violência (violence)", "intense violence", "strong violence", "graphic violence", "violent references"],
  graphicViolence: ["blood", "animated blood", "blood and gore", "gore", "graphic violence", "graphic blood"],
  strongLanguage: ["language", "mild language", "strong language", "bad language", "profanity"],
  sexualContent: ["sexual content", "strong sexual content", "sexual themes", "nudity", "partial nudity", "sexual violence"],
  substances: ["drug reference", "drug references", "drug use", "use of drugs", "alcohol reference", "alcohol references", "alcohol use", "use of alcohol", "use of tobacco", "tobacco reference", "tobacco references", "tobacco use", "drugs"],
  horror: ["fear", "horror", "fear/horror", "frightening content"],
  gambling: ["simulated gambling", "real gambling", "gambling"],
  matureThemes: ["mature themes", "criminal acts", "crime", "suggestive themes", "mild suggestive themes"],
  onlineInteraction: ["users interact", "online interactivity", "online interaction"],
  purchases: ["in-game purchases", "in-game purchases (includes random items)", "in-game purchases (including random items)", "in-app purchases"],
  romance: ["romance", "romantic themes", "dating"],
  userContent: ["user-generated content"],
};
const normalize = (value: string) => value.normalize("NFKC").trim().toLowerCase().replace(/[‐‑–—]/g, "-").replace(/\s+/g, " ");
export type IgdbContentEvidence = { descriptor: string; rating: IgdbReportRating; provenance: EvidenceProvenance };
export function supplementaryContentEvidence(ratings: readonly IgdbReportRating[], category: Category): IgdbContentEvidence[] {
  const allowed = new Set(IGDB_DESCRIPTOR_GROUPS[category] ?? []);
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
