import type { SteamGameMetadata } from "./steamMetadata";
import type { IgdbGameplayContext } from "./igdbGameplayContext";
import { formatSteamDescription } from "./steamDescription.ts";

const rules = [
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
  return rules.map(([label, pattern]) => {
    const mentions = steam.filter(c=>pattern.test(c));
    const direct = mentions.find(c=>!excluded.test(c));
    const category = categories.find(c=>label==="Voice chat" ? /^Chat Speech-to-text$/i.test(c) : label==="Text chat" ? /^Chat Text-to-speech$/i.test(c) : false);
    // Do not resolve contradictory or qualified descriptions by assuming availability.
    const ambiguous = mentions.some(c=>excluded.test(c));
    const supplementary = !mentions.length && !category ? related.find(c=>pattern.test(c)&&!excluded.test(c)) : undefined;
    const evidence = ambiguous ? undefined : category ?? direct;
    const source = evidence ? "Steam" : supplementary ? "IGDB" : null;
    return {label, status: evidence ? "Identified" : supplementary ? "Related information" : "Unknown", source, evidence: evidence ?? supplementary ?? null};
  });
}
