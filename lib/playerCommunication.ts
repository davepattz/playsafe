import type { SteamGameMetadata } from "./steamMetadata";
import type { IgdbGameplayContext } from "./igdbGameplayContext";
import { formatSteamDescription } from "./steamDescription.ts";

import { verifiedCommunication } from "./verifiedCommunication.ts";

const rules = [
  ["In-game chat", /\b(?:in[- ]game chat|voice chat|text chat|proximity (?:voice )?chat)\b/i],
  ["Voice chat", /\b(?:voice chat|voice communication|proximity (?:voice )?chat|push-to-talk)\b/i],
  ["Text chat", /\b(?:text chat|text messaging|typed chat)\b/i],
  ["Proximity voice chat", /\bproximity (?:voice )?chat\b/i],
  ["Communication controls", /\b(?:mute (?:other |individual )?players|block (?:other )?players|disable (?:voice|text) chat|friends-only chat|chat (?:filtering|filters|moderation))\b/i],
] as const;
const excluded = /\b(?:no|not|never|without|cannot|can't|lack\w*|removed|unavailable|planned|upcoming|future|will|would|could|may|might|discord|steam overlay|external|third-party|mods?|sequel|trailer)\b|\b\w+n't\b/i;
const clauses = (values: readonly (string | null | undefined)[]) => values.flatMap(v => formatSteamDescription(v).split(/[.!?;\n]+/)).map(v=>v.trim()).filter(v=>v && v.length<=600);
export function playerCommunication(game: SteamGameMetadata, context: IgdbGameplayContext | null = null, options: { incomplete?: boolean; stale?: boolean } = {}) {
  const steam = clauses([game.shortDescription,game.aboutTheGame,game.detailedDescription,game.developerMatureDisclosure]);
  const related = options.incomplete || options.stale || game.comingSoon || game.appType!=="game" ? [] : clauses([context?.summary]);
  const categories = (game.categories ?? []).map(c=>c.name.trim());
  const verified = game.appType === "game" && !game.comingSoon ? verifiedCommunication[game.appId] : undefined;
  // Rating advice is a descriptor, not a developer gameplay claim. General
  // chat descriptors do not establish a specific communication modality.
  const ratings = [...(game.classifications ?? []), ...(game.reportedClassifications ?? [])];
  const descriptors = [...new Set(ratings.flatMap(r => (r.descriptors ?? "").split(/[,;\n]+/).map(d => d.trim()).filter(Boolean)))];
  const chatDescriptor = descriptors.find(d => /^(?:in[- ]game chat|chat|chat function|chat functionality)$/i.test(d));
  const rows = rules.map(([label, pattern]) => {
    const reviewed = verified?.features[label];
    if (reviewed && verified) return {label, status:"Verified", source:verified.sourceName ?? "Valve support", evidence:reviewed, sourceUrl:verified.sourceUrl, additionalSourceUrl:verified.additionalSourceUrl, scope:verified.scope, reviewedAt:verified.reviewedAt};

    const mentions = steam.filter(c=>pattern.test(c));
    const direct = mentions.find(c=>!excluded.test(c));
    const category = categories.find(c=>label==="Voice chat" ? /^Chat Speech-to-text$/i.test(c) : label==="Text chat" ? /^Chat Text-to-speech$/i.test(c) : label==="In-game chat" ? /^Chat (?:Speech-to-text|Text-to-speech)$/i.test(c) : false);
    const descriptor = label==="In-game chat" ? chatDescriptor : undefined;
    // Do not resolve contradictory or qualified descriptions by assuming availability.
    const ambiguous = mentions.some(c=>excluded.test(c));
    const supplementary = !mentions.length && !category && !descriptor ? related.find(c=>pattern.test(c)&&!excluded.test(c)) : undefined;
    const evidence = ambiguous ? undefined : category ?? direct ?? (descriptor ? "Classification advice: " + descriptor : undefined);
    const source = evidence ? "Steam" : supplementary ? "IGDB" : null;
    return {label, status: evidence ? "Identified" : supplementary ? "Related information" : "Unknown", source, evidence: evidence ?? supplementary ?? null, sourceUrl: evidence ? game.storeUrl : supplementary ? context?.sourceUrl : undefined, reviewedAt: undefined, additionalSourceUrl: undefined, scope: undefined};
  });
  // A verified or identified chat subtype also establishes general chat.
  const general = rows.find(row=>row.label==="In-game chat");
  const specific = rows.find(row=>["Voice chat","Text chat","Proximity voice chat"].includes(row.label) && ["Identified","Verified"].includes(row.status));
  if (general?.status==="Unknown" && specific && !steam.some(c=>rules[0][1].test(c)&&excluded.test(c))) Object.assign(general,{...specific,label:"In-game chat"});
  return rows;
}
