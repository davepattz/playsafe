import type { SteamAssessment } from "./assessmentEngine";
import type { SteamGameMetadata } from "./steamMetadata";
import type { Category } from "./assessmentRules";
import type { PositiveFeature } from "./positiveGameplay";
import { isSafetyCategory } from "./assessmentRules.ts";
import { positiveGameplayFeatures, reportCoverage, reportFinding, steamGameModes, australianRatingLabel } from "./reportPresentation.ts";
import type { AssessmentSources } from "./reportPresentation";
import { reportClassifications } from "./reportClassifications.ts";

type SummaryOptions = { incomplete?: boolean; stale?: boolean };
const join = (items: string[]) => items.length < 2 ? items.join("") : items.length === 2 ? items.join(" and ") : items.slice(0, -1).join(", ") + " and " + items[items.length - 1];
const activities: Record<PositiveFeature, string> = {
  creativity: "creating original designs", observation: "spotting visual details",
  spatialReasoning: "arranging objects and shapes", problemSolving: "solving puzzles or challenges",
  strategy: "planning approaches", decisions: "making choices that affect outcomes",
  time: "managing time", narrative: "following a story", customisation: "customising creations or characters",
  exploration: "exploring and discovering places", cooperation: "working together",
  education: "practising a subject or skill", rhythm: "timing actions to cues",
  resources: "managing resources", imaginativePlay: "imaginative play",
  sandbox: "setting their own goals", crafting: "crafting items", building: "building creations",
  relaxing: "relaxing play",
};
const concerns: Partial<Record<Category, string>> = {
  violence: "violence", graphicViolence: "graphic violence or gore", strongLanguage: "strong language",
  sexualContent: "sexual content or nudity", substances: "drug or alcohol content", horror: "frightening content",
  gambling: "gambling", matureThemes: "mature themes", onlineInteraction: "online interaction",
  userContent: "player-created content", purchases: "in-game purchases",
};

export function parentalSummary(game: SteamGameMetadata, assessment: SteamAssessment, sources: AssessmentSources, options: SummaryOptions = {}) {
  const title = game.title?.trim() || "This game";
  const features = positiveGameplayFeatures(assessment.categories).filter(({ evidence }) => evidence.some(item => !item.exclusionReason));
  const direct = features.filter(({ evidence }) => evidence.some(item => !item.exclusionReason && item.source !== "community_tag"));
  const tagged = features.filter(item => !direct.includes(item) && item.id !== "education");
  const modes = steamGameModes(game);
  const localCoop = modes.some(({ id }) => id === "localcoop" || id === "shared/splitscreencoop");
  const selected = direct.filter(({ id }) => !(localCoop && id === "cooperation")).slice(0, 3);
  const genre = (game.genres ?? []).map(({ name }) => name.trim()).filter(name => /^(action|adventure|casual|racing|simulation|sports|strategy|rpg)$/i.test(name)).slice(0, 2);
  const genreText = genre.length ? " Steam lists it under " + join(genre) + "." : "";
  let gameplay = selected.length ? title + " offers opportunities for " + join(selected.map(({ id }) => activities[id])) + "."
    : title + " is listed on Steam." + genreText;
  if (localCoop) gameplay += " Local cooperative play lets players work together.";
  else if (modes.some(({ id }) => id === "singleplayer")) gameplay += " Single-player mode is listed.";
  if (tagged.length && selected.length < 2) gameplay += " Community tags suggest " + join(tagged.slice(0, 2).map(({ id }) => activities[id])) + ".";
  if (!selected.length && !tagged.length && !localCoop) gameplay += " Specific positive gameplay features could not be established from the available evidence.";

  const coverage = reportCoverage(game, sources);
  const safety = assessment.categories.filter(({ category }) => isSafetyCategory(category));
  const flagged = safety.filter(({ state }) => state === "significant_concern" || state === "potential_concern");
  const label = (category: Category) => concerns[category] ?? "";
  const names = (state: string) => flagged.filter(item => item.state === state && label(item.category)).map(item => label(item.category));
  const significant = names("significant_concern");
  const potential = names("potential_concern");
  const sentences: string[] = [];
  if (significant.length) sentences.push("Significant concerns include " + join(significant.slice(0, 5)) + ".");
  if (potential.length) sentences.push("Parents should consider potential concerns around " + join(potential.slice(0, significant.length ? 3 : 5)) + ".");
  const unresolved = safety.some(finding => ["insufficient_information", "information_unavailable"].includes(reportFinding(finding, coverage).state));
  const limited = options.incomplete || options.stale || unresolved || !sources.appdetails || !sources.getItems;
  const classifications = reportClassifications(game, sources.appdetails && sources.getItems && !options.stale);
  const conflict = classifications.conflicts.length > 0;
  const australian = assessment.officialClassifications.filter(item => /^(acb|oflc)$/i.test(item.authority));
  const australianCodes = [...new Set(australian.map(item => australianRatingLabel(item.rating)))];
  if (!flagged.length) sentences.push(limited ? "Available information is too limited for a confident safety assessment." : "No content or safety concerns were flagged in the available data.");
  if (conflict) sentences.push("Classification records differ; check the applicable regional rating.");
  else if (australianCodes.length === 1) sentences.push("Australian classification: " + australianCodes[0] + "; ratings vary by region.");
  if (flagged.length && limited) sentences.push("Some evidence is incomplete or unavailable.");
  else if (flagged.some(item => item.dataCoverage === "community_tags_only")) sentences.push("Some findings rely on community tags.");
  else if (!flagged.length && !limited) sentences.push("This does not confirm that concerns are absent.");
  if (options.stale) sentences.push("Cached information may be outdated.");
  const parental = sentences.join(" ");

  // Use whole clauses and preserve the uncertainty qualifier; never truncate a concern mid-word.
  const metaParts = [
    significant.length ? "Significant concerns: " + join(significant.slice(0, 3)) + "." : "",
    potential.length ? "Potential concerns: " + join(potential.slice(0, significant.length ? 1 : 3)) + "." : "",
    !flagged.length ? (limited ? "Safety information is limited." : "No concerns flagged in available data.") : "",
  ].filter(Boolean);
  const qualifier = conflict ? " Ratings conflict." : options.stale ? " Cached data may be outdated." : limited ? " Evidence incomplete." : "";
  const metaPrefix = title + ": ";
  let description = metaPrefix + metaParts.join(" ") + qualifier;
  while (description.length > 160 && metaParts.length > 1) {
    metaParts.pop();
    description = metaPrefix + metaParts.join(" ") + qualifier;
  }
  if (description.length > 160) description = metaPrefix + (significant.length ? "Significant concerns identified." : potential.length ? "Potential concerns identified." : "Safety evidence is limited.") + qualifier;
  if (description.length < 150 && selected.length) {
    const addition = " Gameplay includes " + activities[selected[0].id] + ".";
    if (description.length + addition.length <= 160) description += addition;
  }
  return { gameplay, parental, description };
}
