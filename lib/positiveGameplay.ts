import type { SteamGameMetadata } from "./steamMetadata";

export const POSITIVE_FEATURES = {
  creativity: ["Creativity", "Players can make or design their own creations in the game."],
  problemSolving: ["Problem-solving", "Players can solve puzzles or challenges using clues, logic or experimentation."],
  strategy: ["Strategic thinking", "Players can plan an approach or make choices that affect how they play."],
  customisation: ["Customisation", "Players can change how something in the game looks or works."],
  exploration: ["Exploration and discovery", "Players can explore places or seek out hidden areas and discoveries."],
  cooperation: ["Cooperation and teamwork", "Players can work together in a supported mode or activity."],
  education: ["Learning and education", "The game includes activities for practising a subject or real-world skill."],
  rhythm: ["Rhythm and coordination", "Players time their actions to a beat or a sequence of cues."],
  resources: ["Resource management", "Players can manage or allocate supplies, money or other in-game resources."],
  imaginativePlay: ["Imaginative play", "The game gives players ways to make up stories, act out scenes or try pretend-play activities."],
  sandbox: ["Sandbox", "Players can set their own goals or experiment with how they play."],
  crafting: ["Crafting", "Players can use materials to make items, tools or equipment."],
  building: ["Building", "Players can construct things such as buildings, bases or other structures."],
  relaxing: ["Relaxing", "Steam players describe the game as relaxing."],
} as const;

export type PositiveFeature = keyof typeof POSITIVE_FEATURES;
type PositiveEvidence = {
  positiveFeature: PositiveFeature;
  source: "developer_description" | "steam_feature" | "community_tag";
  label: string;
  id?: number;
  weight?: number | null;
};

const patterns = {
  creativity: [
    /\b(?:build(?:ing)?|design(?:ing)?|construct(?:ing)?|creat(?:e|ing)|decorat(?:e|ing)|rebuild) (?:[\w'-]+ ){0,5}(?:cities|city|farms?|buildings?|structures?|houses?|homes?|valley|worlds?|bases?|scrapbooks?|pages|levels?|maps|gardens?|puzzles?)\b/i,
  ],
  problemSolving: [
    /\bsolv(?:e|ing) (?:[\w-]+ ){0,4}(?:puzzles?|riddles?|logic challenges?)\b/i,
    /\b(?:puzzles?|riddles?) to solve\b|\b(?:physics|logic|environmental|co-?op) puzzles?\b/i,
    /\b(?:complete|tackle) (?:logic(?:al)?|puzzle) challenges?\b/i,
    /\b(?:use|follow) (?:[\w-]+ ){0,3}clues to (?:solve|deduce|figure out)\b/i,
  ],
  strategy: [
    /\b(?:make|weigh) (?:[\w-]+ ){0,3}(?:strategic|tactical) (?:decisions|choices)\b/i,
    /\b(?:plan|adapt|coordinate) (?:[\w-]+ ){0,3}(?:strategies|tactics|routes|attacks|defen[cs]es)\b/i,
    /\b(?:choose|balance|trade off) between (?:[\w-]+ ){0,6}(?:speed|handling|performance|risk|costs?)\b/i,
    /\b(?:experiment with|test different) (?:[\w-]+ ){0,3}(?:builds|loadouts|equipment configurations)\b/i,
    /\bbuild (?:[\w-]+ ){0,3}(?:ride|vehicle|loadout|craft)\b[^.!?]{0,85}\b(?:competitive edge|performance|handling)\b/i,
    /\b(?:weigh|adapt to) (?:[\w-]+ ){0,3}(?:trade[- ]offs|changing conditions)\b[^.!?]{0,60}\b(?:tactics|strategy|plans?)\b/i,
  ],
  customisation: [
    /\b(?:customi[sz](?:e|ing)|personali[sz](?:e|ing)|tun(?:e|ing)|modify|upgrade) (?:[\w'-]+ ){0,4}(?:vehicles?|cars?|craft|rides?|equipment|gear|weapons?|loadouts?|avatars?|characters?|skills|outfits?|appearance|liveries|paintwork|world|engines?)\b/i,
    /\b(?:vehicle|car|character|gear|cosmetic|avatar|equipment) customi[sz]ation\b/i,
    /\b(?:build|configure) (?:[\w'-]+ ){0,3}(?:ride|loadout|vehicle|craft)\b/i,
    /\bexperiment with (?:[\w-]+ ){0,3}(?:builds|loadouts|equipment configurations)\b/i,
  ],
  exploration: [
    /\b(?:explor(?:e|ing)|discover|delve into) (?:(?!stories\b|story\b|of\b)[\w'-]+[, ]+){0,5}(?:worlds?|environments?|lands?|forests?|cav(?:es|erns)|secrets|locations?|hometown|areas?|islands?|dungeons?|regions?|biomes?|ruins|paths?)\b/i,
    /\b(?:areas?|worlds?|places?|regions?) to explore\b|\bfree[- ]roaming areas\b/i,
    /\bdelve (?:[\w-]+ ){0,2}into (?:[\w-]+ ){0,2}(?:caverns?|cavernous expanses)\b/i,
  ],
  cooperation: [
    /\b(?:work(?:ing)?|play(?:ing)?) together (?:to|towards?) (?:[\w-]+ ){0,4}(?:solve|build|complete|achieve|shared|common|win|survive|reach|defeat)\b/i,
    /\b(?:team up|cooperate|collaborate) (?:[\w-]+ ){0,5}(?:to solve|to complete|to defeat|to build|to survive|shared objectives?)\b/i,
    /\b(?:co-?op|cooperative) (?:[\w-]+ ){0,4}(?:campaign|puzzles?|missions?)\b/i,
    /\b(?:explore|build|solve)\b[^.!?]{0,70}\bside[- ]by[- ]side\b/i,
    /\b(?:coordinate|divide up|share) (?:[\w-]+ ){0,3}(?:tasks|roles|responsibilities) (?:with (?:your )?(?:teammates|other players)|to (?:complete|achieve) (?:[\w-]+ ){0,3}(?:objectives?|goals?))\b/i,
  ],
  education: [
    /\bpracti[cs]e (?:[\w-]+ ){0,3}(?:arithmetic|multiplication|maths?|spelling|vocabulary|grammar|pronunciation|typing|traffic rules|driving maneuvers)\b/i,
    /\b(?:lessons|quizzes|exercises) (?:in|on|for) (?:[\w-]+ ){0,3}(?:maths?|spelling|history|geography|science|languages?|instruction in driving)\b/i,
  ],
  rhythm: [
    /\b(?:tap|press|hit|match|move|dance|time (?:your )?(?:moves|actions|inputs)) (?:[\w-]+ ){0,4}(?:to|with|on|in sync with) (?:the )?(?:beat|rhythm|musical cues|music)\b/i,
  ],
  resources: [
    /\b(?:manag(?:e|ing)|budget|allocate|ration|balanc(?:e|ing)) (?:[\w'-]+[, ]+){0,6}(?:resources?|inventor(?:y|ies)|budgets?|tax(?:es|ation)|supplies|materials|funds|fuel|finances|stockpiles|water|electricity)\b/i,
    /\b(?:keep|maintain) (?:[\w'-]+ ){0,3}(?:supplies|budget|inventory) (?:balanced|stocked)\b/i,
    /\b(?:decide|choose|plan) (?:how|where|when) to (?:spend|invest|allocate|ration) (?:[\w'-]+ ){0,3}(?:money|funds|resources?|supplies|materials|credits)\b/i,
  ],
  imaginativePlay: [
    /\b(?:make up|create|tell|play out|act out) (?:[\w'-]+ ){0,4}(?:stories|scenes|scenarios)\b/i,
    /\b(?:pretend play|make-believe|imaginative play) (?:activities|games)\b|\btips for real[- ]life creative play\b/i,
  ],
} satisfies Partial<Record<PositiveFeature, readonly RegExp[]>>;

// These legacy gameplay tags can support a chip on their own.
const standaloneTags = new Map<string, PositiveFeature>([
  ["Sandbox", "sandbox"], ["Building", "building"], ["Crafting", "crafting"],
  ["Puzzle", "problemSolving"], ["Exploration", "exploration"], ["Relaxing", "relaxing"],
  ["Education", "education"], ["Language Learning", "education"],
]);
const legacyTagNames = new Map([
  [1664, "Puzzle"], [1654, "Relaxing"], [1036, "Education"], [21635, "Language Learning"],
]);

const corroboratingTags = new Map<string, PositiveFeature>([
  ["Strategy", "strategy"], ["Tactical", "strategy"], ["Character Customization", "customisation"],
  ["Co-op", "cooperation"], ["Online Co-Op", "cooperation"], ["Local Co-Op", "cooperation"],
  ["Rhythm", "rhythm"], ["Resource Management", "resources"], ["Inventory Management", "resources"],
]);

const listedCoop = new Map([
  [9, "Co-op"], [38, "Online Co-op"], [39, "Shared/Split Screen Co-op"], [48, "LAN Co-op"],
]);

function steamDescriptionText(html: string) {
  return html
    .replace(/<\s*\/?(?:p|br|div|li|h[1-6])\b[^>]*>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&(?:nbsp|amp|apos|quot|#39|#160);/gi, (entity) => ({
      "&nbsp;": " ", "&amp;": "&", "&apos;": "'", "&quot;": '"', "&#39;": "'", "&#160;": " ",
    })[entity.toLowerCase()] ?? entity)
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replaceAll("’", "'");
}

const negated = /\b(?:no|not|never(?!-before-seen)|without|cannot|neither|lack(?:s|ing)?|removed|unavailable)\b|\b\w+n't\b/i;
const nonGameplay = /\b(?:planned|coming soon|future updates?|would (?:like|love) to|will (?:add|include)|used to|imagine if|unlike other games|in (?:the )?(?:demo|sequel|trailer) only|(?:developers?|studio) (?:had to|can|could|wanted to)|(?:trailer|soundtrack) (?:shows?|features?|includes?))\b/i;
const cosmeticBuild = /\b(?:cosmetic|visual|appearance[- ]only)\b[^.!?]{0,30}\b(?:builds?|loadouts?|configurations?|only)\b|\b(?:builds?|loadouts?|configurations?)\b[^.!?]{0,30}\b(?:purely cosmetic|cosmetic only)\b/i;

export function detectPositiveGameplay(game: SteamGameMetadata): PositiveEvidence[] {
  const evidence: PositiveEvidence[] = [];
  const descriptions = [game.aboutTheGame, game.shortDescription].filter(Boolean).join("\n");
  // Keep the action and its object within a sentence or store-description block.
  const clauses = steamDescriptionText(descriptions).split(/\n|(?<=[.!?;])\s+|\s+(?:but|however)\s+/i)
    .map((clause) => clause.replace(/\s+/g, " ").trim())
    .filter((clause) => clause.length > 0 && clause.length <= 500 && !negated.test(clause) && !nonGameplay.test(clause));
  for (const positiveFeature of Object.keys(patterns) as Array<keyof typeof patterns>) {
    const label = clauses.find((clause) => (positiveFeature !== "strategy" || !cosmeticBuild.test(clause)) &&
      patterns[positiveFeature].some((pattern) => pattern.test(clause)));
    if (label) evidence.push({ positiveFeature, source: "developer_description", label });
  }
  const ids = new Set([...(game.categories ?? []), ...(game.multiplayer ?? [])].map(({ id }) => id));
  for (const [id, label] of listedCoop) {
    if (ids.has(id)) evidence.push({ positiveFeature: "cooperation", source: "steam_feature", id, label });
  }
  const supported = new Set(evidence.map(({ positiveFeature }) => positiveFeature));
  const seenTags = new Set<string>();
  for (const { id, name, weight } of game.tags ?? []) {
    const label = name ?? legacyTagNames.get(id);
    if (!label || seenTags.has(label)) continue;
    seenTags.add(label);
    const corroborated = corroboratingTags.get(label);
    const positiveFeature = standaloneTags.get(label) ??
      (corroborated && supported.has(corroborated) ? corroborated : undefined);
    if (positiveFeature) evidence.push({ positiveFeature, source: "community_tag", label, id, weight });
  }
  return evidence;
}
