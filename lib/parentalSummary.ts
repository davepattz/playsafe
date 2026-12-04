import { enrichedPositiveGameplay } from "./igdbPositiveGameplay.ts";
import { steamContextEvidence } from "./igdbSteamContextEvidence.ts";
import { supplementaryContentEvidence } from "./igdbContentEvidence.ts";
import type { IgdbReportRating } from "./igdbReportRatings";
import { type IgdbGameplayContext } from "./igdbGameplayContext.ts";
import type { SteamAssessment } from "./assessmentEngine";
import type { SteamGameMetadata } from "./steamMetadata";
import type { Category } from "./assessmentRules";
import type { PositiveFeature } from "./positiveGameplay";
import { isSafetyCategory } from "./assessmentRules.ts";
import { positiveGameplayFeatures, reportCoverage, reportFinding, steamGameModes, australianRatingLabel } from "./reportPresentation.ts";
import type { AssessmentSources } from "./reportPresentation";
import { formatSteamDescription } from "./steamDescription.ts";
import { reportClassifications } from "./reportClassifications.ts";

type SummaryOptions = { incomplete?: boolean; stale?: boolean; igdbGameplay?: IgdbGameplayContext | null; igdbRatings?: IgdbReportRating[] };
const join = (items: string[]) => items.length < 2 ? items.join("") : items.length === 2 ? items.join(" and ") : items.slice(0, -1).join(", ") + " and " + items[items.length - 1];
const activities: Record<PositiveFeature, string> = {
  creativity: "creative design", observation: "spotting visual details",
  spatialReasoning: "arranging shapes and objects", problemSolving: "solving puzzles or challenges",
  strategy: "strategy and planning", decisions: "choices that affect outcomes",
  time: "time management", narrative: "story-driven gameplay", customisation: "customisation",
  exploration: "exploration", cooperation: "cooperative play",
  education: "practising a subject or skill", rhythm: "rhythm-based activities",
  resources: "resource management", imaginativePlay: "imaginative play",
  sandbox: "open-ended gameplay", crafting: "crafting", building: "building",
  relaxing: "relaxing play",
};

// Narrow, descriptive phrases only. Do not infer benefits or safety from marketing copy.
// Require positive wording within a clause; ignore negated or hypothetical descriptions.
function gameplayDescription(game: SteamGameMetadata) {
  const clauses = [game.shortDescription, game.aboutTheGame, game.detailedDescription]
    .flatMap(value => formatSteamDescription(value).split(/[.!?;\n]+/))
    .filter(clause => !/\b(?:no|not|never|without|cannot|can't|could|might|may|whether|planned|upcoming|will|would|mods?|modifications?|dlc|expansion|sequel|trailer)\b|\b\w+n't\b/i.test(clause));
  const matches = (pattern: RegExp) => clauses.some(clause => pattern.test(clause));
  const physics = matches(/\bphysics[- ](?:based|driven)\b|\bphysics sandbox\b/i);
  const sandbox = matches(/\bsandbox\b/i);
  // A character build, building a reputation or building a deck is not construction.
  const building = matches(/\b(?:base[- ]building|building (?:tools|mechanics|systems)|(?:build|construct|design) (?:[\w-]+ ){0,4}(?:bases?|houses?|homes?|settlements?|castles?|buildings?|structures?|vehicles?|shelters?))\b/i)
    || (sandbox && matches(/^\s*build\s*,\s*destroy\b/i));
  const destruction = matches(/\b(?:destroy|destruction|destructible)\b/i);
  const openWorld = matches(/\bopen[- ]world\b/i);
  const exploration = matches(/\b(?:explore|exploration)\b/i);
  const driving = matches(/\b(?:drive vehicles|drive cars|driving|vehicle driving)\b/i);
  const puzzle = matches(/\b(?:solve|solving) (?:[\w-]+ ){0,3}puzzles\b|\bphysics[- ]based puzzles\b/i);
  const farming = matches(/\b(?:grow crops|plant crops|tend (?:your|a) farm|farming)\b/i);
  const platforming = matches(/\b(?:platforming|platformer|platform game)\b/i);
  const survival = matches(/\b(?:survival (?:action |role-playing |sandbox )?(?:game|rpg|adventure)|survival mechanics)\b/i);
  const fantasy = matches(/\b(?:fantasy (?:action |role-playing |open[- ]world )?(?:rpg|adventure|game|world))\b/i);
  const combat = matches(/\b(?:combat|fight(?:ing)? (?:against |off )?(?:enemies|monsters|villains|criminals)|battle (?:enemies|monsters|bosses)|defeat (?:enemies|villains|bosses))\b/i);
  const rhythm = matches(/\b(?:musical (?:levels|stages)|rhythm[- ]based (?:gameplay|levels|stages)|(?:jump|move|play) to the beat)\b/i);
  const crafting = matches(/\b(?:crafting|craft (?:[\w-]+ ){0,3}(?:equipment|items|tools|weapons|materials))\b/i);
  const story = matches(/\b(?:story[- ]driven|narrative[- ]driven|original (?:action[- ]packed )?story|story campaign)\b/i);
  const webSwinging = matches(/\b(?:web[- ]swing\w*|swing through (?:[\w-]+ ){0,4}(?:city|new york|neighbou?rhoods))\b/i);
  const focus = [building && "building", destruction && "destruction", sandbox && "open-ended experimentation", exploration && "exploration", driving && "driving", puzzle && "puzzle-solving", farming && "farming", platforming && "platforming", rhythm && "musical or rhythm-based challenges", crafting && "crafting", combat && "combat", story && "story-driven gameplay", webSwinging && "web-swinging"].filter((item): item is string => Boolean(item));
  const kind = sandbox ? (physics ? "physics-based sandbox game" : "sandbox game")
    : survival ? (fantasy ? "fantasy survival adventure" : "survival adventure")
    : platforming ? "platforming adventure"
    : openWorld ? (fantasy ? "open-world fantasy adventure" : "open-world game")
    : fantasy ? "fantasy adventure" : null;
  return { kind, focus: focus.slice(0, 3) };
}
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
  const described = gameplayDescription(game);
  const selected = direct.filter(({ id }) => !(localCoop && id === "cooperation")
    && !(id === "building" && !described.focus.includes("building"))).slice(0, 3);
  const genre = (game.genres ?? []).map(({ name }) => name.trim().toLowerCase()).filter(name => /^(action|adventure|casual|racing|simulation|sports|strategy|rpg)$/.test(name)).slice(0, 2);
  const genreName = genre.map(name => name === "rpg" ? "role-playing" : name).join(" and ");
  const kind = described.kind ?? (genreName ? genreName + " game" : null);
  const selectedLabels = selected.map(({ id }) => activities[id]);
  let gameplay: string;
  if (described.focus.length) {
    const article = kind && /^[aeiou]/i.test(kind) ? "an" : "a";
    gameplay = kind ? title + " is " + article + " " + kind + " featuring " + join(described.focus) + "."
      : title + " features " + join(described.focus) + ".";
    const extra = selected.filter(({ id }) =>
      !((id === "building" || id === "creativity") && described.focus.includes("building")) &&
      !(id === "sandbox" && described.kind?.includes("sandbox")) &&
      !(id === "exploration" && described.focus.includes("exploration")) &&
      !(id === "problemSolving" && described.focus.includes("puzzle-solving")) &&
      !(id === "rhythm" && described.focus.includes("musical or rhythm-based challenges")) &&
      !(id === "narrative" && described.focus.includes("story-driven gameplay")) &&
      !described.focus.includes(activities[id]) && id !== "cooperation").slice(0, 2);
    if (extra.length) gameplay += " It also features " + join(extra.map(({ id }) => activities[id])) + ".";
  } else if (selected.length) {
    gameplay = title + " features " + join(selectedLabels) + ".";
  } else if (kind) {
    gameplay = title + " is " + (/^[aeiou]/i.test(kind) ? "an" : "a") + " " + kind + ".";
  } else {
    gameplay = "Available gameplay information for " + title + " is limited.";
  }
  const solo = modes.some(({ id }) => id === "singleplayer");
  const multi = modes.some(({ id }) => ["multiplayer", "onlinepvp", "onlinecoop", "onlinemultiplayer", "pvp"].includes(id));
  if (localCoop) gameplay += " Local cooperative play lets players work together.";
  else if (solo && multi) gameplay += " Players can play independently or with others.";
  else if (solo) gameplay += " Single-player play is supported.";
  const extraTags = tagged.filter(({ id }) =>
    !(id === "sandbox" && described.kind?.includes("sandbox")) &&
    id !== "building" &&
    !(id === "exploration" && described.focus.includes("exploration")) &&
    !(id === "problemSolving" && described.focus.includes("puzzle-solving")) &&
    !(id === "cooperation" && localCoop));
  if (extraTags.length && selected.length < 2 && !described.focus.length) gameplay += " Community tags suggest " + join(extraTags.slice(0, 2).map(({ id }) => activities[id])) + ".";
  const allowRelated = !options.stale && !options.incomplete && game.appType === "game" && !game.comingSoon;
  const igdbActivities = allowRelated ? enrichedPositiveGameplay(game, assessment, options.igdbGameplay ?? null)
    .filter(f => f.supplementary && !gameplay.toLowerCase().includes(activities[f.id].toLowerCase()))
    .filter(f => !(f.id==="building" && described.focus.includes("building")) &&
      !(f.id==="sandbox" && described.kind?.includes("sandbox")) &&
      !(f.id==="exploration" && described.focus.includes("exploration")) &&
      !(f.id==="cooperation" && (localCoop || multi)))
    .slice(0,3).map(f => activities[f.id]) : [];
  if (!selected.length && !tagged.length && !described.focus.length && !localCoop && !igdbActivities.length) gameplay += " Specific positive gameplay features could not be established from the available evidence.";
  if (igdbActivities.length) gameplay += " Related game information from IGDB also describes " + join(igdbActivities) + ".";
  // Only recognised perspectives, never free-form provider text or another platform's modes.
  const perspectiveLabels: Record<string,string> = {
    "first person": "first-person", "third person": "third-person",
    "side view": "side-view", "bird view / isometric": "top-down or isometric",
  };
  const perspectives = allowRelated ? [...new Set((options.igdbGameplay?.perspectives ?? [])
    .map(value => perspectiveLabels[value.toLowerCase().trim()])
    .filter((value): value is string => Boolean(value)))].slice(0,2) : [];
  if (perspectives.length) gameplay += " IGDB lists " + join(perspectives) + " gameplay perspectives.";

  const coverage = reportCoverage(game, sources);
  const safety = assessment.categories.filter(({ category }) => isSafetyCategory(category));
  const flagged = safety.filter(({ state }) => state === "significant_concern" || state === "potential_concern");
  const label = (category: Category) => concerns[category] ?? "";
  const names = (state: string) => flagged.filter(item => item.state === state && label(item.category)).map(item => label(item.category));
  const significant = names("significant_concern");
  const potential = names("potential_concern");
  const sentences: string[] = [];
  if (significant.length) sentences.push("Significant concerns include " + join(significant.slice(0, 5)) + ".");
  if (potential.length === 1 && potential[0] === "player-created content") sentences.push("Player-created content is a potential concern. Community content may differ from the base game.");
  else if (potential.length) sentences.push("Parents should consider potential concerns around " + join(potential.slice(0, significant.length ? 3 : 5)) + ".");
  if (potential.length > 1 && potential.includes("player-created content")) sentences.push("Community content may differ from the base game.");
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
  const related = allowRelated ? steamContextEvidence(options.igdbGameplay ?? null,
    [game.shortDescription,game.aboutTheGame,game.detailedDescription,game.developerMatureDisclosure]) : null;
  const flaggedIds = new Set(flagged.map(f => f.category));
  const relatedTopics = (Object.keys(concerns) as Category[]).filter(category => !flaggedIds.has(category) &&
    allowRelated && supplementaryContentEvidence(options.igdbRatings ?? [],category).length>0);
  if (related?.online.length && !flaggedIds.has("onlineInteraction") && !relatedTopics.includes("onlineInteraction")) relatedTopics.push("onlineInteraction");
  if (related?.ugc.length && !flaggedIds.has("userContent") && !relatedTopics.includes("userContent")) relatedTopics.push("userContent");
  // DLC references alone never imply paid purchases.
  if (related?.spending.some(s=>!s.startsWith("IGDB lists ")) && !flaggedIds.has("purchases") && !relatedTopics.includes("purchases")) relatedTopics.push("purchases");
  if (relatedTopics.length) sentences.push("Related IGDB information also mentions "+join(relatedTopics.slice(0,3).map(label))+". Check applicability to the Steam edition.");
  if (related?.online.length && !flaggedIds.has("onlineInteraction")) sentences.push("Check multiplayer and communication settings before play.");
  if (related?.spending.length && !game.downloadableContent && !flaggedIds.has("purchases") && !relatedTopics.includes("purchases")) sentences.push("IGDB lists additional content; check Steam for availability and cost.");
  // Advice is driven by confirmed Steam findings, not inferred severity from related data.
  if (flaggedIds.has("onlineInteraction")) sentences.push(localCoop
    ? "Local cooperative play offers an alternative to online interaction."
    : solo ? "Consider single-player play or review multiplayer access and communication settings."
    : "Review multiplayer access and communication settings before play.");
  if (flaggedIds.has("purchases")) sentences.push("Review purchase controls and any optional content before play.");
  if (flaggedIds.has("graphicViolence") || flaggedIds.has("horror")) sentences.push("Consider your child's sensitivity to intense or frightening content and check the applicable classification.");
  else if (flaggedIds.has("violence") || flaggedIds.has("matureThemes") || flaggedIds.has("substances")) sentences.push("Preview the content and consider your child's maturity alongside the applicable classification.");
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
  return { gameplay, parental, description, igdbGameplayUsed: igdbActivities.length > 0 || perspectives.length > 0 };
}
