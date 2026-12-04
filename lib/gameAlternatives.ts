import type { SteamGameMetadata } from "./steamMetadata";
import type { MetadataSnapshot } from "./metadataCache";
import type { SteamAssessment } from "./assessmentEngine";
import { assessSteamGame } from "./assessmentEngine.ts";
import { isSafetyCategory } from "./assessmentRules.ts";
import { positiveGameplayFeatures, reportCoverage, reportFinding, steamGameModes } from "./reportPresentation.ts";
import { reportClassifications } from "./reportClassifications.ts";
import { gameReportPath, steamArtworkUrl } from "./gameSearch.ts";

const normalise = (value: string) => value.trim().toLowerCase();
const generic = new Set(["action", "adventure", "indie", "casual", "simulation", "singleplayer", "multiplayer", "single-player", "multi-player", "3d", "2d", "family friendly", "early access"]);
function tags(game: SteamGameMetadata) {
  return new Set((game.tags ?? []).flatMap(({ name }) => name && !generic.has(normalise(name)) ? [normalise(name)] : []));
}
const intersection = <T>(left: Set<T>, right: Set<T>) => [...left].filter(item => right.has(item));
const directFeatures = (assessment: SteamAssessment) => positiveGameplayFeatures(assessment.categories).filter(({ evidence }) =>
  evidence.some(item => !item.exclusionReason && item.source !== "community_tag"));
const severity = (state: string) => state === "significant_concern" ? 2 : state === "potential_concern" ? 1 : 0;
const ratingOrders: Record<string, string[]> = {
  acb: ["G", "PG", "M", "MA15", "R18", "X18", "RC"],
  esrb: ["EC", "E", "E10", "T", "M", "AO"],
  pegi: ["3", "7", "12", "16", "18"],
  dejus: ["L", "10", "12", "14", "16", "18"],
  usk: ["0", "6", "12", "16", "18"],
};
const ratingRank = (system: string, code: string) => ratingOrders[system]?.indexOf(code.toUpperCase().replace(/[^A-Z0-9]/g, "")) ?? -1;
const complete = (snapshot: MetadataSnapshot, now: number) =>
  snapshot.metadata.appType === "game" && !snapshot.metadata.comingSoon &&
  Date.parse(snapshot.expires_at) > now && snapshot.sources.appdetails && snapshot.sources.getItems && snapshot.sources.getTagList &&
  Boolean(snapshot.metadata.title?.trim() && snapshot.metadata.shortDescription?.trim() && snapshot.metadata.tags?.length);
function comparable(game: SteamGameMetadata, assessment: SteamAssessment, sources: MetadataSnapshot["sources"]) {
  const coverage = reportCoverage(game, sources);
  return assessment.categories.filter(item => isSafetyCategory(item.category)).every(item =>
    !["insufficient_information", "information_unavailable"].includes(reportFinding(item, coverage).state));
}
export function selectGameAlternatives(source: MetadataSnapshot, candidates: MetadataSnapshot[], now: number, similarAppIds: ReadonlySet<number> = new Set()) {
  if (!complete(source, now)) return [];
  const game = source.metadata;
  const assessment = assessSteamGame(game, new Date(now).toISOString());
  if (!comparable(game, assessment, source.sources)) return [];
  const sourceRatings = reportClassifications(game, true);
  if (sourceRatings.conflicts.length || !sourceRatings.official.length) return [];
  const sourceTags = tags(game);
  const sourceGenres = new Set((game.genres ?? []).map(({ name }) => normalise(name)));
  const sourceFeatures = new Set(directFeatures(assessment).map(({ id }) => id));
  const sourceModes = new Set(steamGameModes(game).map(({ id }) => id));
  const seen = new Set([game.appId]);
  const results = [];
  for (const candidate of candidates) {
    const other = candidate.metadata;
    if (seen.has(other.appId) || !complete(candidate, now) || !other.title) continue;
    seen.add(other.appId);
    const artwork = steamArtworkUrl(other.mainCapsuleImage ?? other.capsuleImage);
    // Only use cached main capsule artwork, not a small search thumbnail stretched to full width.
    if (!artwork || !/\/capsule_616x353(?:_2x)?\.(?:jpg|png)(?:\?|$)/i.test(artwork)) continue;
    const sharedTags = intersection(sourceTags, tags(other));
    const sharedGenres = intersection(sourceGenres, new Set((other.genres ?? []).map(({ name }) => normalise(name))));
    const otherAssessment = assessSteamGame(other, new Date(now).toISOString());
    const features = directFeatures(otherAssessment);
    const sharedFeatures = features.filter(({ id }) => sourceFeatures.has(id));
    const sharedModes = intersection(sourceModes, new Set(steamGameModes(other).map(({ id }) => id)));
    const similar = similarAppIds.has(other.appId);
    // A confirmed IGDB similarity hint can supplement one specific shared Steam
    // gameplay signal, but never replace Steam evidence or safety comparisons.
    const steamRelevant = sharedTags.length >= 2 || (sharedTags.length > 0 && sharedFeatures.length > 0) || sharedFeatures.length >= 2;
    const relatedRelevant = similar && (sharedTags.length > 0 || sharedFeatures.length > 0);
    if (!steamRelevant && !relatedRelevant) continue;
    if (!comparable(other, otherAssessment, candidate.sources)) continue;
    const ratings = reportClassifications(other, true);
    if (ratings.conflicts.length || !ratings.official.length) continue;
    // Compare only the same official regional system; missing or unknown codes do not count as lower ratings.
    const ratingImprovements: string[] = [];
    let lowerRating = false;
    let comparableRatings = 0;
    let worse = false;
    for (const original of sourceRatings.official) {
      const matches = ratings.official.filter(item => item.system === original.system && item.region === original.region);
      const originalRank = ratingRank(original.system, original.rating);
      if (!matches.length || originalRank < 0) { worse = true; break; }
      for (const match of matches) {
        const rank = ratingRank(match.system, match.rating);
        if (rank < 0 || rank > originalRank) worse = true;
        else {
          comparableRatings++;
          if (rank < originalRank) {
            lowerRating = true;
            ratingImprovements.push(`${original.system.toUpperCase()} (${original.region}): ${original.rating.toUpperCase()} → ${match.rating.toUpperCase()}`);
          }
        }
      }
    }
    if (worse || !comparableRatings) continue;
    const sourceFindings = assessment.categories.filter(item => isSafetyCategory(item.category));
    const otherFindings = otherAssessment.categories.filter(item => isSafetyCategory(item.category));
    // No newly flagged concern or increased severity in any category.
    if (otherFindings.some(item => severity(item.state) > severity(sourceFindings.find(original => original.category === item.category)?.state ?? ""))) continue;
    const reduction = sourceFindings.filter(item => severity(item.state) > severity(otherFindings.find(other => other.category === item.category)?.state ?? ""));
    const hasConcerns = sourceFindings.some(item => severity(item.state) > 0);
    // A missing finding alone cannot establish a safety improvement. Require a lower comparable official rating
    // or an explicit reduction from significant to potential supported by direct evidence.
    const supportedReductions = reduction.filter(item => item.state === "significant_concern" && otherFindings.some(other => other.category === item.category && other.state === "potential_concern" && other.dataCoverage === "direct_evidence"));
    const supportedReduction = supportedReductions.length > 0;
    if (hasConcerns && !lowerRating && !supportedReduction) continue;
    const gameplay = sharedFeatures.map(({ label }) => label.toLowerCase()).slice(0, 3);
    const ratingComparisons = [...new Set(ratingImprovements)].slice(0, 2);
    const concernComparisons = supportedReductions.map(item => item.label).slice(0, 2);
    const explanation = [
      gameplay.length ? `Like ${game.title}, this game offers ${gameplay.join(", ")}.` : `Shares Steam gameplay tags with ${game.title}: ${sharedTags.slice(0, 3).join(", ")}.`,
      similar ? "IGDB also lists this as a related game." : "",
      lowerRating ? `A lower official rating is reported: ${ratingComparisons.join("; ")}.` : supportedReduction ? `The available assessment flags a lower level of concern for ${concernComparisons.join(", ").toLowerCase()}.` : "Available assessments flag comparable concerns.",
    ].filter(Boolean).join(" ");
    const relevanceEvidence = {
      sharedGameplay: gameplay,
      sharedTags: sharedTags.slice(0, 3),
      sharedGenres: sharedGenres.slice(0, 3),
      igdbSimilar: similar,
      ratingComparisons,
      concernComparisons,
    };
    results.push({ appId: other.appId, title: other.title, artwork, href: gameReportPath(other.appId, other.title),
      explanation, relevanceEvidence, features: positiveGameplayFeatures(otherAssessment.categories).filter(({ evidence }) => evidence.some(item => !item.exclusionReason)).slice(0, 3),
      relevance: Math.min(sharedTags.length, 5) * 3 + Math.min(sharedFeatures.length, 5) * 5 + Math.min(sharedGenres.length, 3) + Math.min(sharedModes.length, 2) + (similar ? 3 : 0),
      expiresAt: Date.parse(candidate.expires_at) });
  }
  return results.sort((a, b) => b.relevance - a.relevance || a.appId - b.appId).slice(0, 3)
    .map(item => ({ appId: item.appId, title: item.title, artwork: item.artwork, href: item.href, explanation: item.explanation, relevanceEvidence: item.relevanceEvidence, features: item.features, expiresAt: item.expiresAt }));
}
