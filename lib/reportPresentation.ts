import type { SteamAssessment } from "./assessmentEngine";
import type { SteamGameMetadata } from "./steamMetadata";
import type { MetadataSnapshot } from "./metadataCache";
import { ASSESSMENT_RULES, ASSESSMENT_STATE_LABELS, isSafetyCategory } from "./assessmentRules.ts";
import type { AssessmentState, Category } from "./assessmentRules";

import { POSITIVE_FEATURES } from "./positiveGameplay.ts";
import type { PositiveFeature } from "./positiveGameplay";

type UnresolvedState = "insufficient_information" | "not_mentioned" | "information_unavailable";
export type ReportState = AssessmentState | UnresolvedState;
export type AssessmentSources = Pick<MetadataSnapshot["sources"], "appdetails" | "getItems">;
type CategoryAssessment = SteamAssessment["categories"][number];
type ReportCoverage = Record<Category, UnresolvedState>;

export const REPORT_STATE_LABELS: Record<ReportState, string> = {
  ...ASSESSMENT_STATE_LABELS,
  not_mentioned: "Not identified",
  information_unavailable: "Information unavailable",
};

export const NONE_IDENTIFIED = {
  label: "None identified",
  description: "No specific positive gameplay features were identified from the available game information.",
};

export const ONLINE_INTERACTION_EXPLANATION = "The available evidence suggests players may interact with other people online. Check who your child can play or communicate with and which privacy controls the game offers.";

export const REPORT_STATE_DESCRIPTIONS: Record<UnresolvedState, string> = {
  not_mentioned: "No evidence of this concern was identified in the available game information. This does not confirm its absence.",
  insufficient_information: "The available source information is missing or inadequate to make an assessment.",
  information_unavailable: "Relevant source information was missing or could not be retrieved.",
};

export const REPORT_STATUS_GUIDE = [
  { label: REPORT_STATE_LABELS.informational, description: "Available Steam information indicates romance or dating. This finding does not affect overall guidance." },
  { label: REPORT_STATE_LABELS.not_mentioned, description: REPORT_STATE_DESCRIPTIONS.not_mentioned },
  NONE_IDENTIFIED,
  { label: REPORT_STATE_LABELS.insufficient_information, description: REPORT_STATE_DESCRIPTIONS.insufficient_information },
  { label: REPORT_STATE_LABELS.information_unavailable, description: REPORT_STATE_DESCRIPTIONS.information_unavailable },
];

export function reportCoverage(game: SteamGameMetadata, sources: AssessmentSources): ReportCoverage {
  const tags = Array.isArray(game.tags);
  const features = Array.isArray(game.categories) || Boolean(game.multiplayer?.length || game.workshop || game.inAppPurchases);
  const advice = Boolean(game.developerMatureDisclosure || game.contentDescriptors?.notes || game.contentDescriptors?.ids?.length ||
    game.reportedClassifications?.some(({ descriptors }) => descriptors) || game.classifications?.some(({ descriptors }) => descriptors) || game.australianClassification?.descriptors ||
    game.steamAustralianRating?.descriptors);
  const coverage = (available: boolean): UnresolvedState => {
    if (!available || (!sources.appdetails && !sources.getItems)) return "information_unavailable";
    return sources.appdetails && sources.getItems ? "not_mentioned" : "insufficient_information";
  };
  const content = coverage(advice || tags);
  const description = Boolean(game.shortDescription || game.aboutTheGame || game.detailedDescription);
  return {
    violence: content, graphicViolence: content, strongLanguage: content,
    romance: coverage(description || advice || tags), sexualContent: content,
    substances: content, horror: content, gambling: content, matureThemes: content,
    onlineInteraction: coverage(advice || features || tags), userContent: coverage(advice || features || tags),
    purchases: coverage(advice || features),
    positive: coverage(description || features || tags),
  };
}

export function reportFinding(finding: CategoryAssessment, coverage: ReportCoverage) {
  const positive = finding.category === "positive";
  const romance = finding.category === "romance";
  const state = finding.state === "insufficient_information"
    ? finding.unresolvedMention ? "insufficient_information" : coverage[finding.category]
    : finding.state;
  const subject = romance ? "relationship content" : positive ? "feature" : "concern";
  const label = positive && state === "no_concerns_identified" ? "Positive features identified"
    : positive && state === "not_mentioned" ? NONE_IDENTIFIED.label : REPORT_STATE_LABELS[state];
  const descriptions = {
    not_mentioned: romance ? "No romantic relationships were identified in the available Steam information."
      : positive ? NONE_IDENTIFIED.description : "The available game information was assessed for this concern.",
    information_unavailable: `Relevant Steam information about this ${subject} is unavailable.`,
    insufficient_information: `The available evidence does not establish whether this ${subject} applies.`,
  };
  const evidenceCoverage = {
    direct_evidence: "Direct evidence available",
    community_tags_only: "Community tags only",
    no_matching_evidence: finding.evidence.some(({ exclusionReason }) => exclusionReason) ? "Community tag excluded from the assessment"
      : state === "information_unavailable" ? "Relevant Steam data unavailable"
      : state === "insufficient_information" ? "Evidence is incomplete or inconclusive" : "Relevant Steam data reviewed",
  }[finding.dataCoverage];
  const unresolved = state === "not_mentioned" || state === "information_unavailable" || state === "insufficient_information";
  const onlineConcernExplanation = finding.category === "onlineInteraction"
    ? ONLINE_INTERACTION_EXPLANATION
    : finding.category === "userContent"
      ? "The available evidence suggests players may be able to use content made by other players, such as mods. That content can differ from the base game."
      : undefined;
  return {
    state, label, evidenceCoverage,
    explanation: unresolved ? descriptions[state] : finding.explanation,
    explanationEvidence: unresolved ? undefined : finding.explanationEvidence,
    tooltip: romance && state === "informational"
      ? "Romance, dating or marriage is indicated by the available evidence. Sexual content and nudity are assessed separately."
      : romance && state === "not_mentioned" ? "Available Steam information can omit relationship content."
      : state === "not_mentioned" && !positive
      ? REPORT_STATE_DESCRIPTIONS.not_mentioned
      : state === "potential_concern" ? onlineConcernExplanation : undefined,
  };
}

export function reportOverviewStatus(categories: SteamAssessment["categories"], coverage: ReportCoverage) {
  const overview = reportOverview(categories);
  if (overview.status !== "insufficient_information") return {
    ...overview, label: overview.status === "significant_concern" ? "Significant concerns identified" : "Potential concerns identified",
  };
  const states = categories.filter(({ category }) => isSafetyCategory(category)).map((finding) => reportFinding(finding, coverage).state);
  const status: UnresolvedState = states.includes("insufficient_information") ? "insufficient_information"
    : states.every((state) => state === "information_unavailable") ? "information_unavailable" : "not_mentioned";
  return { ...overview, status, label: status === "not_mentioned" ? "No concerns flagged in available data" : REPORT_STATE_LABELS[status] };
}

export function reportOverview(categories: SteamAssessment["categories"]) {
  const significant = categories.filter(({ category, state }) => isSafetyCategory(category) && state === "significant_concern");
  const potential = categories.filter(({ category, state }) => isSafetyCategory(category) && state === "potential_concern");
  return {
    status: significant.length ? "significant_concern" : potential.length ? "potential_concern" : "insufficient_information",
    concerns: [...significant, ...potential].slice(0, 4),
  } as const;
}

export function positiveGameplayFeatures(findings: SteamAssessment["categories"]) {
  const byFeature = new Map<PositiveFeature, CategoryAssessment["evidence"]>();
  for (const item of findings.find(({ category }) => category === "positive")?.evidence ?? []) {
    if (!item.positiveFeature) continue;
    const evidence = byFeature.get(item.positiveFeature) ?? [];
    evidence.push(item);
    byFeature.set(item.positiveFeature, evidence);
  }
  return [...byFeature].map(([feature, evidence]) => {
    const [label, description] = POSITIVE_FEATURES[feature];
    return { id: feature, label, description, evidence };
  });
}

const playModeDescriptions = new Map([
  ["singleplayer", "One player can play on their own."],
  ["multiplayer", "Two or more players can play together."],
  ["coop", "Players can work together toward a shared goal."],
  ["onlinecoop", "Players can work together over the internet."],
  ["onlinemultiplayer", "Two or more players can play together over the internet."],
  ["localcoop", "Players in the same room can work together toward a shared goal."],
  ["localmultiplayer", "Players in the same room can play together."],
  ["shared/splitscreen", "Players can use the same display. They may share one view or each have a separate view."],
  ["shared/splitscreencoop", "Players work together on one display, either sharing a view or using separate views."],
  ["shared/splitscreenpvp", "Players compete against each other on one display, either sharing a view or using separate views."],
  ["pvp", "Players can compete against each other."],
  ["onlinepvp", "Players can compete against each other over the internet."],
  ["localpvp", "Players in the same room can compete against each other."],
  ["lancoop", "Players can work together over a local network."],
  ["lanpvp", "Players can compete against each other over a local network."],
  ["lanmultiplayer", "Players can play together over a local network."],
  ["crossplatformmultiplayer", "Players on supported platforms can play together."],
  ["mmo", "Many players can play together online."],
  ["massivelymultiplayer", "Many players can play together online."],
  ["remoteplaytogether", "Friends can join a host's local multiplayer session over the internet through Steam Remote Play Together."],
]);

const featureKey = (label: string) => label.toLowerCase().replaceAll(/[\s-]/g, "");

export function steamGameModes(game: Pick<SteamGameMetadata, "categories" | "multiplayer">) {
  const modes = new Map<string, { id: string; label: string; description: string; onlineConcern: boolean }>();
  for (const { id, name } of [...(game.categories ?? []), ...(game.multiplayer ?? [])]) {
    const key = featureKey(name);
    const description = playModeDescriptions.get(key);
    if (!description) continue;
    const signal = id === null ? undefined : ASSESSMENT_RULES.features[id];
    const onlineConcern = signal?.category === "onlineInteraction" && signal.state === "potential_concern";
    const existing = modes.get(key);
    if (existing) existing.onlineConcern ||= onlineConcern;
    else modes.set(key, { id: key, label: name, description, onlineConcern });
  }
  return [...modes.values()];
}

export function australianRatingLabel(value: string) {
  const code = value.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (code === "MA15") return "MA 15+";
  if (code === "R18") return "R 18+";
  return value.toUpperCase();
}
