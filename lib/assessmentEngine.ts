import type { SteamGameMetadata } from "./steamMetadata";
import { ASSESSMENT_CATEGORIES, ASSESSMENT_RULES, isSafetyCategory } from "./assessmentRules.ts";
import type { AssessmentRules, AssessmentState, Category, Finding } from "./assessmentRules.ts";

import { detectPositiveGameplay } from "./positiveGameplay.ts";
import type { PositiveFeature } from "./positiveGameplay";
import { classificationTagLimit, explicitlyDeniesTag } from "./classificationTagLimits.ts";
import { steamDescriptionText } from "./steamDescription.ts";
import { classificationEvidence, gameSpecificAdvice, translateClassificationAdvice } from "./classificationEvidence.ts";
import type { SteamEdition, VerifiedClassification } from "./verifiedClassifications";

type Source = "official_classification" | "developer_disclosure" | "steam_descriptor"
  | "steam_generated_rating" | "unverified_rating" | "steam_feature" | "community_tag" | "manual_review" | "developer_description";

type Evidence = {
  source: Source;
  label: string;
  state: Finding;
  id?: number;
  weight?: number | null;
  positiveFeature?: PositiveFeature;
  authority?: string;
  sourceName?: string;
  sourceUrl?: string;
  exclusionReason?: string;
  originalAdvice?: string;
  rating?: string;
};

type CategoryAssessment = {
  category: Category;
  label: string;
  state: AssessmentState;
  explanation: string;
  explanationEvidence?: { start: number; label: string };
  evidence: Evidence[];
  dataCoverage: "direct_evidence" | "community_tags_only" | "no_matching_evidence";
  unresolvedMention?: true;
};

const sourceOrder: Record<Source, number> = {
  official_classification: 0,
  developer_disclosure: 1,
  developer_description: 1,
  manual_review: 2,
  steam_descriptor: 3,
  steam_generated_rating: 4,
  unverified_rating: 5,
  steam_feature: 5,
  community_tag: 6,
};
const strength: Record<Finding, number> = {
  informational: 0,
  no_concerns_identified: 0,
  potential_concern: 1,
  significant_concern: 2,
};
const categoryKeys = Object.keys(ASSESSMENT_CATEGORIES) as Category[];

function ratingCode(rating: string) {
  return rating.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function matchText(text: string, rules: AssessmentRules, unresolved: Set<Category>) {
  const clauses = text.split(/[,.;!?\n\r]+/).map((clause) => clause.trim());
  return clauses.flatMap((label) => {
    // Treat mixed or negated clauses conservatively. An omitted finding remains unknown.
    if (/\b(no|not|without|never|free of|non[- ])\b/i.test(label)) {
      for (const { category, pattern } of rules.text) if (pattern.test(label)) unresolved.add(category);
      return [];
    }
    return rules.text.flatMap(({ category, pattern, significant }) =>
      pattern.test(label)
        ? [{ category, label, state: significant?.test(label) ? "significant_concern" as const : "potential_concern" as const }]
        : []);
  });
}

function assessCategory(category: Category, matches: Evidence[]): CategoryAssessment {
  const evidence = matches.sort((left, right) => sourceOrder[left.source] - sourceOrder[right.source]);
  const supporting = evidence.filter(({ exclusionReason }) => !exclusionReason);
  let leading: Evidence | undefined;
  for (const item of supporting) {
    if (!leading || strength[item.state] > strength[leading.state]) leading = item;
  }
  const label = ASSESSMENT_CATEGORIES[category];
  const dataCoverage = supporting.some(({ source }) => source !== "community_tag")
    ? "direct_evidence" : supporting.length ? "community_tags_only" : "no_matching_evidence";
  let prefix = "No finding was established for this category.";
  let suffix = "";
  if (leading?.state === "no_concerns_identified") {
    prefix = category === "positive"
      ? "Available evidence highlights "
      : "A documented review found no concerns in this category. ";
    if (category === "positive") suffix = ". These features can coexist with content concerns.";
  } else if (leading) {
    const intro = {
      official_classification: "Classification board advice lists",
      developer_disclosure: "The developer disclosure mentions",
      developer_description: "The developer describes",
      manual_review: "A documented review identifies",
      steam_descriptor: "Steam lists the content descriptor",
      steam_generated_rating: "Steam-generated rating advice lists",
      unverified_rating: "Steam rating advice of unverified origin lists",
      steam_feature: "Steam lists the feature",
      community_tag: "Steam players tagged this game",
    }[leading.source];
    prefix = `${intro} “`;
    suffix = "”.";
    if (dataCoverage === "community_tags_only") suffix += " Check this against the store listing or gameplay before deciding.";
  }
  return {
    category, label, state: leading?.state ?? "insufficient_information", evidence, dataCoverage,
    explanation: prefix + (leading?.label ?? "") + suffix,
    explanationEvidence: leading && { start: prefix.length, label: leading.label },
  };
}

export function assessSteamGame(metadata: SteamGameMetadata, assessmentDate: string, rules = ASSESSMENT_RULES,
  records?: readonly VerifiedClassification[], edition: SteamEdition = {}) {
  const eligible = metadata.appType === null || metadata.appType === "game";
  const { steam, external } = classificationEvidence(metadata, records, edition);
  const ratingAdvice = steam.map(({ entry, group, known, englishDescriptors }) => ({
    ...entry, authority: entry.authority.trim().toLowerCase(),
    descriptors: gameSpecificAdvice(entry.descriptors),
    translated: gameSpecificAdvice(entry.descriptors) ? englishDescriptors : null, group, known,
    sourceName: undefined as string | undefined, sourceUrl: undefined as string | undefined,
  }));
  const verifiedAdvice = external.filter(({ applies }) => applies).map(({ record }) => ({
    authority: record.authorityId.toLowerCase(), rating: record.rating,
    descriptors: gameSpecificAdvice(record.consumerAdvice ?? null),
    translated: translateClassificationAdvice(record.authorityId, gameSpecificAdvice(record.consumerAdvice ?? null)),
    sourceName: record.authority, sourceUrl: record.sourceUrl,
  }));
  const officialClassifications = [...ratingAdvice.filter(({ group, authority }) => group === "official" && rules.officialAuthorities.includes(authority)), ...verifiedAdvice];
  const generatedAdvice = ratingAdvice.filter(({ group }) => group === "generated");
  // An endpoint may repeat a rating without consumer advice. Keep the richer
  // record in the assessment, while classificationEvidence retains provenance
  // for the display cards. Distinct advice and conflicting ratings remain.
  const steamGeneratedRatings = generatedAdvice.flatMap((record, index) => {
    const sameRating = (other: typeof record) => other.authority === record.authority &&
      ratingCode(other.rating) === ratingCode(record.rating);
    const matching = generatedAdvice.filter(sameRating);
    const richer = matching.filter(other => Boolean(other.descriptors));
    if (!richer.length) return [record];
    // Emit at the first occurrence, preserving source order as well as advice.
    if (generatedAdvice.findIndex(sameRating) !== index) return [];
    return richer;
  });
  const otherRatings = ratingAdvice.filter(({ group, authority }) => group === "unverified" || (group === "official" && !rules.officialAuthorities.includes(authority)));
  // Conflicting ratings within an authority cannot safely exclude tag evidence.
  const system = (authority: string) => /^(acb|oflc)$/.test(authority) ? "acb" : authority;
  const reliableLimits = officialClassifications.filter(({ authority, rating }) =>
    officialClassifications.every(other => system(other.authority) !== system(authority)
      || ratingCode(other.rating) === ratingCode(rating)));
  const evidence = new Map<Category, Evidence[]>();
  const unresolved = new Set<Category>();
  function add(category: Category, item: Evidence) {
    const items = evidence.get(category) ?? [];
    if (!items.some(existing => existing.source === item.source && existing.authority === item.authority && existing.rating === item.rating
      && existing.label.toLowerCase() === item.label.toLowerCase() && existing.sourceUrl === item.sourceUrl && existing.id === item.id && existing.positiveFeature === item.positiveFeature && existing.state === item.state && existing.exclusionReason === item.exclusionReason)) items.push(item);
    evidence.set(category, items);
  }
  function addText(text: string | null, source: Source, authority?: string) {
    if (!text) return;
    for (const { category, ...match } of matchText(text, rules, unresolved)) add(category, { ...match, source, authority });
  }
  function addRomance(text: string | null | undefined, source: Source, authority?: string, provenance: Pick<Evidence, "rating" | "sourceName" | "sourceUrl" | "originalAdvice"> = {}) {
    if (!text) return;
    const clauses = new Set(steamDescriptionText(text).split(/\n|(?<=[.!?;])\s+|\s+(?:but|however)\s+/i)
      .map((clause) => clause.replace(/\s+/g, " ").trim()));
    for (const label of clauses) {
      if (!rules.romance.some((pattern) => pattern.test(label))) continue;
      if (/\b(?:no|not(?! only\b)|without|never|cannot|free of|planned|coming soon|future updates?)\b|\b\w+n't\b/i.test(label)) {
        unresolved.add("romance");
      }
      else {
        add("romance", { source, authority, label, state: "informational", ...provenance });
      }
    }
  }

  if (eligible) {
    for (const description of new Set([metadata.shortDescription, metadata.aboutTheGame, metadata.detailedDescription])) {
      addRomance(description, "developer_description");
    }
    for (const item of detectPositiveGameplay(metadata)) add("positive", { ...item, state: "no_concerns_identified" });
    function assessRating(record: { authority: string; rating: string; descriptors: string | null; translated: string | null; sourceName?: string; sourceUrl?: string }, source: Source) {
      for (const text of new Set([record.descriptors, record.translated])) {
        if (!text) continue;
        const matches = matchText(text, rules, unresolved);
        // A criminal-acts descriptor indicates mature subject matter, not necessarily violence.
        if (text.split(/[,.;!?\n\r]+/).some(clause => /^criminal acts$/i.test(clause.trim()))) {
          matches.push({ category: "matureThemes", label: "Criminal acts", state: "potential_concern" });
        }
        for (const { category, ...match } of matches) {
          add(category, {
            ...match, state: source === "unverified_rating" ? "potential_concern" : match.state,
            source, authority: record.authority, rating: record.rating,
            sourceName: record.sourceName, sourceUrl: record.sourceUrl,
            ...(text === record.translated && text !== record.descriptors && record.descriptors ? { originalAdvice: record.descriptors } : {}),
          });
        }
        // Unverified origins cannot establish a neutral romance finding.
        if (source !== "unverified_rating") addRomance(text, source, record.authority, {
          rating: record.rating, sourceName: record.sourceName, sourceUrl: record.sourceUrl,
          ...(text === record.translated && text !== record.descriptors && record.descriptors ? { originalAdvice: record.descriptors } : {}),
        });
      }
    }
    for (const record of officialClassifications) assessRating(record, "official_classification");
    for (const record of steamGeneratedRatings) assessRating(record, "steam_generated_rating");
    for (const record of otherRatings) if (record.known) assessRating(record, "unverified_rating");
    const disclosure = metadata.developerMatureDisclosure ?? metadata.contentDescriptors?.notes ?? null;
    addText(disclosure, "developer_disclosure");
    addRomance(disclosure, "developer_disclosure");
    for (const id of new Set(metadata.contentDescriptors?.ids)) {
      const signal = rules.descriptors[id];
      if (signal) add(signal.category, { ...signal, source: "steam_descriptor", id });
    }
    const ids = new Set<number>(metadata.categories?.map(({ id }) => id));
    for (const { id } of metadata.multiplayer ?? []) {
      if (id !== null) ids.add(id);
    }
    if (metadata.workshop && !ids.has(51)) ids.add(30);
    if (metadata.inAppPurchases) ids.add(35);
    for (const id of ids) {
      const signal = rules.features[id];
      if (signal) add(signal.category, { ...signal, source: "steam_feature", id });
    }
    for (const { id, weight } of metadata.tags ?? []) {
      const signal = rules.tags[id];
      if (signal) {
        const limits = [...new Set(reliableLimits.flatMap(({ authority, rating }) =>
          classificationTagLimit(id, authority, ratingCode(rating)) ?? []))];
        const denial = reliableLimits.find(({ descriptors }) => explicitlyDeniesTag(id, descriptors));
        const exclusionReason = denial ? `Official classification advice from ${denial.authority.toUpperCase()} explicitly contradicts this tag.`
          : explicitlyDeniesTag(id, disclosure) ? "The developer’s content disclosure explicitly contradicts this tag."
          : limits.length ? `This tag indicates content outside the limits of the recorded ${limits.join(", ")} rating${limits.length > 1 ? "s" : ""}.`
          : undefined;
        add(signal.category, {
          label: signal.label,
          state: signal.state === "significant_concern" ? "potential_concern" : signal.state,
          source: "community_tag",
          id,
          weight,
          ...(exclusionReason && { exclusionReason }),
        });
      }
    }
    for (const override of rules.overrides) {
      if (override.appId === metadata.appId) {
        add(override.category, {
          source: "manual_review", label: override.reason, state: override.state,
          sourceName: override.sourceName, sourceUrl: override.sourceUrl,
        });
      }
    }
  }

  const categories = categoryKeys.map((category) => {
    const finding = assessCategory(category, evidence.get(category) ?? []);
    if (finding.state === "insufficient_information" && unresolved.has(category)) finding.unresolvedMention = true;
    return finding;
  });
  const concerns = categories.filter(({ category, state }) => isSafetyCategory(category) && (state === "significant_concern" || state === "potential_concern"));
  const significant = concerns.filter(({ state }) => state === "significant_concern");
  const listed = (significant.length ? significant : concerns).slice(0, 3).map(({ label }) => label.toLowerCase()).join(", ");
  const unknownCount = categories.filter(({ state }) => state === "insufficient_information").length;
  const summary = !eligible ? "This Steam listing is outside the game assessment scope."
    : significant.length ? `Available evidence shows significant concerns about ${listed}.`
    : concerns.length ? `Check these potential concerns before play: ${listed}.`
    : "Review the category details before deciding whether this game is suitable for your child.";
  const australianOfficial = reliableLimits.find(({ authority }) => /^(acb|oflc)$/i.test(authority));
  const australianSteam = steamGeneratedRatings.find(({ authority }) => /^steam_australia$/i.test(authority));
  const restricted = australianOfficial && rules.restrictedAustralianRatings.includes(ratingCode(australianOfficial.rating));
  const overallGuidance = !eligible ? "Select the base game to review its available evidence."
    : restricted ? `Available evidence lists an Australian board classification of ${australianOfficial.rating.toUpperCase()}. Check the official classification and consumer advice for this edition before making a decision.`
    : significant.length ? "Review the significant findings and their sources before deciding whether to allow play."
    : concerns.length ? "Review the flagged features and content, and check the game or its store listing where evidence is limited."
    : "Check the game, its store listing, and any available official classification before deciding.";

  return {
    appId: metadata.appId,
    assessmentDate,
    rulesVersion: rules.version,
    categories,
    dataCoverage: {
      appType: metadata.appType,
      weightedTags: metadata.tags?.length ?? 0,
      listedFeatures: metadata.categories?.length ?? 0,
      developerDisclosure: Boolean(metadata.developerMatureDisclosure ?? metadata.contentDescriptors?.notes),
      steamDescriptorIds: metadata.contentDescriptors?.ids ?? null,
      unknownCategories: unknownCount,
    },
    officialClassifications,
    steamGeneratedRatings,
    otherRatings,
    australianOfficialClassification: australianOfficial ?? null,
    steamAustralianRating: australianSteam ?? null,
    summary,
    overallGuidance,
  };
}

export type SteamAssessment = ReturnType<typeof assessSteamGame>;
