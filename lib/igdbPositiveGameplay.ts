import type { SteamGameMetadata } from "./steamMetadata";
import type { SteamAssessment } from "./assessmentEngine";
import { igdbGameplaySignals } from "./igdbGuidanceSignals.ts";
import { POSITIVE_FEATURES, type PositiveFeature } from "./positiveGameplay.ts";
import { positiveGameplayFeatures } from "./reportPresentation.ts";
import type { IgdbGameplayContext } from "./igdbGameplayContext";

type Feature = ReturnType<typeof positiveGameplayFeatures>[number];
type SupplementaryFeature = Feature & { supplementary?: { excerpt: string; sourceUrl: string; retrievedAt: string } };

// Only explicit playable actions; genre, theme and generic multiplayer labels
// are deliberately insufficient. Do not infer educational or developmental benefits.
const signals: ReadonlyArray<readonly [PositiveFeature, RegExp, RegExp]> = [
  ["building", /\b(?:build|construct) (?:your own |your |a |new )?(?:bases?|houses?|homes?|buildings?|structures?)\b|\bbase[- ]building\b/i, /\b(?:build(?:ing)?|construct(?:ion)?|bases?|structures?)\b/i],
  ["crafting", /\bcraft(?:ing)? (?:your own |your |new )?(?:items?|tools?|equipment|materials?|weapons?)\b|\b(?:with|includes?|combines|features?) crafting\b/i, /\bcraft(?:s|ed|ing)?\b/i],
  ["problemSolving", /\bsolv(?:e|ing) (?:[\w-]+ ){0,3}(?:puzzles?|riddles?)\b/i, /\b(?:puzzles?|riddles?)\b/i],
  ["exploration", /\b(?:explore|exploring) (?:[\w-]+ ){0,4}(?:worlds?|locations?|islands?|environments?|dungeons?|regions?|areas?)\b/i, /\b(?:explor\w*|discover\w*)\b/i],
  ["customisation", /\bcustomi[sz](?:e|ing) (?:[\w-]+ ){0,3}(?:characters?|avatars?|vehicles?|cars?|outfits?)\b|\bbuild your own vehicles\b/i, /\b(?:customi[sz]\w*|personali[sz]\w*|modify|build)\b/i],
  ["cooperation", /\b(?:work|play) together to (?:solve|build|complete|achieve|survive)\b/i, /\b(?:co[- ]?op\w*|together|teamwork|cooperat\w*)\b/i],
  ["imaginativePlay", /\b(?:make up|create|act out|play out) (?:your own |new )?(?:stories|scenes|scenarios)\b/i, /\b(?:pretend|imaginative|stories|scenes|scenarios)\b/i],
  ["resources", /\b(?:manage|allocate|ration|budget) (?:your |limited )?(?:resources|supplies|materials|funds|inventory)\b/i, /\b(?:resources|supplies|materials|funds|inventory)\b/i],
];
const uncertain = /\b(?:no|not|never|without|cannot|lack\w*|removed|unavailable|planned|upcoming|future|will|would|could|may|might|mods?|modifications?|trailer|demo|sequel|expansion|dlc)\b|\b\w+n't\b/i;

export function enrichedPositiveGameplay(game: SteamGameMetadata, assessment: SteamAssessment, context: IgdbGameplayContext | null, stale = false): SupplementaryFeature[] {
  const existing: SupplementaryFeature[] = positiveGameplayFeatures(assessment.categories);
  if (!context || stale || game.appType !== "game" || game.comingSoon) return existing;
  const ids = new Set(existing.map(feature => feature.id));
  const steam = [game.shortDescription, game.aboutTheGame, game.detailedDescription, game.developerMatureDisclosure].filter(Boolean).join("\n");
  const clauses = context.summary.split(/\n|(?<=[.!?;])\s+/).map(text => text.trim()).filter(text => text.length > 0 && text.length <= 500 && !uncertain.test(text));
  const steamClauses = steam.split(/[.!?;\n]+/);
  for (const [id, pattern, concept] of signals) {
    if (ids.has(id) || steamClauses.some(text => uncertain.test(text) && concept.test(text))) continue;
    const excerpt = clauses.find(text => pattern.test(text));
    if (!excerpt) continue;
    const [label, description] = POSITIVE_FEATURES[id];
    existing.push({ id, label, description, evidence: [], supplementary: { excerpt, sourceUrl: context.sourceUrl, retrievedAt: context.retrievedAt } });
    ids.add(id);
  }
  // Shared description-only signals: never import another platform's co-op record.
  // Preserve existing chips and legacy ordering. For new signals, suppress
  // enrichment when Steam's own copy contains uncertain or conflicting claims.
  const extraConcepts: Partial<Record<PositiveFeature, RegExp>> = {
    creativity: /\b(?:creat\w*|build\w*|design\w*|paint\w*|draw\w*|construct\w*)\b/i,
    sandbox: /\b(?:sandbox|open[- ]ended|free[- ]form|creat\w*|build\w*)\b/i,
    strategy: /\b(?:strateg\w*|tactic\w*|plan\w*|approach\w*|loadout\w*)\b/i,
    observation: /\b(?:hidden|spot\w*|find\w*|observ\w*|identif\w*)\b/i,
    spatialReasoning: /\b(?:shapes?|pieces?|blocks?|objects?|tiles?|fit\w*|arrang\w*)\b/i,
    decisions: /\b(?:choices?|decisions?|outcomes?|endings?|story)\b/i,
    time: /\b(?:time|clock|deadline|schedul\w*|prioriti\w*)\b/i,
    narrative: /\b(?:story|narrative|plot|quests?|dialogue)\b/i,
    education: /\b(?:learn\w*|educat\w*|practi\w*|lessons?|quizzes?)\b/i,
    rhythm: /\b(?:rhythm|music|beat|tim\w*)\b/i,
  };
  for (const signal of igdbGameplaySignals(context.summary)) {
    const id=signal.positiveFeature;
    const concept=signals.find(s=>s[0]===id)?.[2] ?? extraConcepts[id];
    if (signal.kind!=="description" || ids.has(id) || !concept ||
        steamClauses.some(text=>uncertain.test(text)&&concept.test(text)) ||
        uncertain.test(signal.label)) continue;
    const [label,description]=POSITIVE_FEATURES[id];
    existing.push({id,label,description,evidence:[],supplementary:{excerpt:signal.label,sourceUrl:context.sourceUrl,retrievedAt:context.retrievedAt}});
    ids.add(id);
  }
  return existing;
}
