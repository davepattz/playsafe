import type { SteamGameMetadata } from "./steamMetadata";
import { steamDescriptionText } from "./steamDescription.ts";

export const POSITIVE_FEATURES = {
  creativity: ["Creativity", "Players can make, design or paint something of their own in the game."],
  observation: ["Visual observation", "Players look for details that help them spot hidden targets or tell things apart."],
  spatialReasoning: ["Spatial reasoning", "Players work out how objects or shapes fit together or where to place them."],
  problemSolving: ["Problem-solving", "Players can solve puzzles or challenges using clues, logic or experimentation."],
  strategy: ["Strategic thinking", "Players can plan, prepare or adapt their approach to a challenge."],
  decisions: ["Choices and consequences", "Players can make decisions that change what happens in the game."],
  time: ["Time management", "Players can decide which activities to prioritise within the game's time limits."],
  narrative: ["Narrative-driven gameplay", "Players take part in a story through quests, conversations or other in-game actions."],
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

const paintingCamouflage = /\b(?:paint|(?:splash|apply) paint (?:across|over|on)) (?:[\w'-]+ ){0,4}(?:body|character|avatar)\b[^.!?]{0,55}\b(?:to blend (?:in|into)|to camouflage|(?:to|and) match (?:the|your) (?:[\w'-]+ ){0,3}(?:surroundings|walls?|scenery|stage|background))\b/i;

const patterns = {
  creativity: [
    /\b(?:build(?:ing)?|design(?:ing)?|construct(?:ing)?|creat(?:e|ing)|decorat(?:e|ing)|rebuild) (?:[\w'-]+ ){0,5}(?:cities|city|farms?|buildings?|structures?|houses?|homes?|valley|worlds?|bases?|scrapbooks?|pages|levels?|maps|gardens?|puzzles?)\b/i,
    /\b(?:paint|draw|sketch|doodle) (?:freely|on (?:(?:a|your) (?:blank )?canvas|any surface)|(?:your own|original) (?:body|artwork|pictures?|paintings?|portraits?))\b/i,
    /\bturn (?:[\w'-]+ ){1,6}into (?:[\w'-]+ ){0,3}canvas\b[^.!?]{0,65}\b(?:paint|draw|do whatever you please)\b/i,
    paintingCamouflage,
  ],
  observation: [
    /\b(?:spot|find|look for|search for|reveal|pick out) (?:[\w'-]+ ){0,4}(?:hidden|disguised|camouflaged) (?:players?|hiders?|characters?|objects?|targets?)\b/i,
    /\bseekers?\b[^.!?]{0,40}\b(?:find|spot|locate) (?:everyone|(?:all |the )?hiders?)\b/i,
    /\b(?:spot|notice|identify|find) (?:[\w'-]+ ){0,4}(?:differences|outliers|impostors?)\b[^.!?]{0,50}\b(?:between|among|in) (?:[\w'-]+ ){0,3}(?:pictures?|images?|scenes?|crowds?|objects?|characters?)\b/i,
  ],
  spatialReasoning: [
    /\b(?:rotate|flip|rearrange|position|orient) (?:[\w'-]+ ){0,4}(?:shapes?|pieces?|blocks?|objects?|tiles?)\b[^.!?]{0,55}\b(?:to fit|to fill|to form|until they fit|into (?:the |a )?(?:outline|grid|container))\b/i,
    /\b(?:pack|fit) (?:[\w'-]+ ){0,4}(?:objects?|items?|shapes?|pieces?)\b[^.!?]{0,40}\binto (?:[\w'-]+ ){0,4}(?:spaces?|boxes?|containers?|grids?|outlines?)\b/i,
    /\b(?:sort|stack|arrange|organi[sz]e) (?:[\w'-]+ ){0,4}(?:objects?|items?|pieces?)\b[^.!?]{0,40}\binto (?:just )?the (?:right|correct) (?:spots?|positions?|places?)\b/i,
  ],
  problemSolving: [
    /\bsolv(?:e|ing) (?:[\w-]+ ){0,4}(?:puzzles?|riddles?|logic challenges?)\b/i,
    /\b(?:puzzles?|riddles?) to solve\b|\b(?:physics|logic|environmental|co-?op) puzzles?\b/i,
    /\b(?:complete|tackle) (?:logic(?:al)?|puzzle) challenges?\b/i,
    /\b(?:use|follow) (?:[\w-]+ ){0,3}clues to (?:solve|deduce|figure out)\b/i,
    /\b(?:piece together|connect|compare|cross[- ]reference) (?:[\w'-]+ ){0,4}(?:clues|evidence|testimony)\b/i,
    /\b(?:investigate|reconstruct) (?:[\w'-]+ ){0,4}(?:murders?|crimes?|disappearances?|incidents?)\b[^.!?]{0,90}\b(?:clues|evidence|suspects|witnesses)\b/i,
    /\b(?:solve|crack) (?:[\w'-]+ ){0,4}(?:murders?|murder investigations?|cases?)\b/i,
    /\bmultiple solutions\b[^.!?]{0,55}\bpuzzl(?:e|es)\b/i,
    /\b(?:deduce|work out|figure out|infer) (?:[\w'-]+ ){0,5}(?:impostors?|suspects?|culprits?|which players?)\b[^.!?]{0,65}\b(?:from|using|based on)\b[^.!?]{0,35}\b(?:behaviou?r|clues|evidence|testimony)\b/i,
  ],
  strategy: [
    /\b(?:make|weigh) (?:[\w-]+ ){0,3}(?:strategic|tactical) (?:decisions|choices)\b/i,
    /\b(?:plan|adapt|coordinate) (?:[\w-]+ ){0,3}(?:strategies|tactics|routes|attacks|defen[cs]es)\b/i,
    /\b(?:choose|balance|trade off) between (?:[\w-]+ ){0,6}(?:speed|handling|performance|risk|costs?)\b/i,
    /\b(?:experiment with|test different) (?:[\w-]+ ){0,3}(?:builds|loadouts|equipment configurations)\b/i,
    /\bbuild (?:[\w-]+ ){0,3}(?:ride|vehicle|loadout|craft)\b[^.!?]{0,85}\b(?:competitive edge|performance|handling)\b/i,
    /\b(?:weigh|adapt to) (?:[\w-]+ ){0,3}(?:trade[- ]offs|changing conditions)\b[^.!?]{0,60}\b(?:tactics|strategy|plans?)\b/i,
    /\b(?:rush|charge) in\b[^.!?]{0,50}\bor\b[^.!?]{0,35}\bprepare\b/i,
    /\b(?:choose|plan|change) (?:[\w'-]+ ){0,4}(?:approach|route|loadout)\b[^.!?]{0,80}\b(?:depending on|based on|to suit|before each)\b/i,
    paintingCamouflage,
    /\b(?:pose|position|disguise) (?:[\w'-]+ ){0,4}(?:body|character|avatar|yourself)\b[^.!?]{0,50}\b(?:to blend (?:in|into)|to camouflage|to match (?:the|your) surroundings)\b/i,
    /\b(?:choose|pick|switch|change) (?:[\w'-]+ ){0,4}(?:hiding spots?|poses?|disguises?)\b[^.!?]{0,65}\b(?:to (?:avoid|evade|fool|blend|hide|match)|depending on|based on)\b/i,
    /\bblend (?:in with|into) (?:[\w'-]+ ){0,5}(?:crowds?|npcs?|ai characters)\b[^.!?]{0,65}\b(?:to (?:evade|avoid|fool)|before (?:they|other players))\b/i,
  ],
  decisions: [
    /\b(?:your|player) (?:choices|decisions|actions)\b[^.!?]{0,55}\b(?:shape|affect|change|influence|determine|alter)\b[^.!?]{0,45}\b(?:story|plot|world|outcomes?|endings?|relationships?|what happens)\b/i,
    /\b(?:story|plot|world|outcomes?|endings?) (?:is |are )?(?:shaped|changed|determined|influenced) by (?:your|the player's) (?:choices|decisions|actions)\b/i,
    /\b(?:experiment with|choose between) (?:[\w'-]+ ){0,4}approaches\b[^.!?]{0,65}\b(?:world|characters?) reacts? to (?:your|the player's) (?:actions|choices)\b/i,
    /\b(?:ending|outcome) (?:changes|depends) (?:based )?on (?:your|the player's) (?:choices|decisions|actions)\b/i,
    /\b(?:every|each) (?:choice|decision) you make\b[^.!?]{0,55}\b(?:affects?|changes?|shapes?|determines?)\b[^.!?]{0,35}\b(?:outcomes?|endings?|story|plot)\b/i,
  ],
  time: [
    /\b(?:take on|start|complete|undertake) (?:[\w'-]+ ){0,4}(?:quests?|missions?|tasks?)\b[^.!?]{0,60}\b(?:time|the clock) (?:moves? forward|advances?|ticks? down)\b/i,
    /\b(?:quests?|tasks?|actions?|activities) (?:each )?(?:pass|advance|consume|use up|cost) (?:[\w'-]+ ){0,3}(?:time|hours?|days?)\b/i,
    /\b(?:plan|prioriti[sz]e|schedule|balance) (?:[\w'-]+ ){0,4}(?:quests?|missions?|activities|tasks?|appointments?)\b[^.!?]{0,70}\b(?:deadline|limited time|before (?:nightfall|dawn|the deadline))\b/i,
  ],
  narrative: [
    /\b(?:shape|steer) (?:[\w'-]+ ){0,4}(?:plot|story|narrative)\b/i,
    /\b(?:play through|follow|progress through|unfolds through) (?:[\w'-]+ ){0,4}(?:a (?:branching|interactive) story|story quests?|dialogue choices|conversations and quests)\b/i,
    /\b(?:story|narrative) (?:unfolds|progresses) through (?:[\w'-]+ ){0,4}(?:quests?|dialogue|conversations|interviews)\b/i,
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
    /\b(?:venture|roam|travel|trek) (?:through|across|into) (?:[\w'-]+ ){0,5}(?:open world|forests?|plains|mountains?|settlements?|ruins)\b/i,
    /\b(?:uncover|seek out|find) (?:[\w'-]+ ){0,4}(?:hidden areas|secret passages|unmarked locations|forgotten ruins)\b/i,
  ],
  cooperation: [
    /\b(?:work(?:ing)?|play(?:ing)?) together (?:to|towards?) (?:[\w-]+ ){0,4}(?:solve|build|complete|achieve|shared|common|win|survive|reach|defeat)\b/i,
    /\b(?:team up|cooperate|collaborate) (?:[\w-]+ ){0,5}(?:to solve|to complete|to defeat|to build|to survive|shared objectives?)\b/i,
    /\b(?:co-?op|cooperative) (?:[\w-]+ ){0,4}(?:campaign|puzzles?|missions?)\b/i,
    /\b(?:explore|build|solve)\b[^.!?]{0,70}\bside[- ]by[- ]side\b/i,
    /\b(?:coordinate|divide up|share) (?:[\w-]+ ){0,3}(?:tasks|roles|responsibilities) (?:with (?:your )?(?:teammates|other players)|to (?:complete|achieve) (?:[\w-]+ ){0,3}(?:objectives?|goals?))\b/i,
    /\b(?:coordinate|share|combine) (?:[\w'-]+ ){0,3}(?:clues|information|discoveries|abilities|search efforts)\b[^.!?]{0,55}\b(?:with (?:your )?teammates|to (?:solve|complete|find|identify))\b/i,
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
    /\b(?:ration|conserve|stretch|restock) (?:[\w'-]+ ){0,4}(?:food|water|medicine|ammunition|supplies|fuel)\b/i,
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
  ["Choices Matter", "decisions"], ["Multiple Endings", "decisions"], ["Time Management", "time"], ["Story Rich", "narrative"],
]);

const listedCoop = new Map([
  [9, "Co-op"], [38, "Online Co-op"], [39, "Shared/Split Screen Co-op"], [48, "LAN Co-op"],
]);

const negated = /\b(?:no|not(?! only\b)|never(?!-before-seen)|without|cannot|neither|lack(?:s|ing)?|removed|unavailable)\b|\b\w+n't\b/i;
const nonGameplay = /\b(?:planned|coming soon|future updates?|would (?:like|love) to|will (?:add|include)|used to|imagine if|unlike other games|in (?:the )?(?:demo|sequel|trailer) only|(?:developers?|studio) (?:had to|can|could|wanted to)|(?:trailer|soundtrack) (?:shows?|features?|includes?))\b/i;
const cosmeticBuild = /\b(?:cosmetic|visual|appearance[- ]only)\b[^.!?]{0,30}\b(?:builds?|loadouts?|configurations?|only)\b|\b(?:builds?|loadouts?|configurations?)\b[^.!?]{0,30}\b(?:purely cosmetic|cosmetic only)\b/i;

export function positiveDescriptionSignals(descriptions: readonly string[]): {positiveFeature: PositiveFeature; label: string}[] {
  const clauses = new Set(steamDescriptionText([...new Set(descriptions)].join("\n")).split(/\n|(?<=[.!?;])\s+|\s+(?:but|however)\s+/i).map(clause=>clause.replace(/\s+/g," ").trim()).filter(clause=>clause.length>0&&clause.length<=500&&!negated.test(clause)&&!nonGameplay.test(clause)&&!/\b(?:mods?|modifications?|dlc|expansion|trailer|demo|sequel|might|could|may|will)\b/i.test(clause)));
  const result: {positiveFeature: PositiveFeature; label: string}[]=[];
  for(const positiveFeature of Object.keys(patterns) as Array<keyof typeof patterns>){
    const label=[...clauses].find(clause=>(positiveFeature!=="strategy"||!cosmeticBuild.test(clause))&&patterns[positiveFeature].some(pattern=>pattern.test(clause)));
    if(label)result.push({positiveFeature,label});
  }
  for(const [positiveFeature,pattern] of [["building",/\b(?:build|construct) (?:your own |your |a |new )?(?:bases?|houses?|homes?|buildings?|structures?)\b/i],["crafting",/\bcraft(?:ing)? (?:your own |your |new )?(?:items?|tools?|equipment|materials?|weapons?)\b/i]] as const){
    const label=[...clauses].find(clause=>pattern.test(clause));if(label)result.push({positiveFeature,label});
  }
  return result;
}

export function detectPositiveGameplay(game: SteamGameMetadata): PositiveEvidence[] {
  const evidence: PositiveEvidence[] = [];
  const descriptions = new Set([game.aboutTheGame, game.detailedDescription, game.shortDescription].filter(Boolean));
  // Keep the action and its object within a sentence or store-description block.
  const clauses = new Set(steamDescriptionText([...descriptions].join("\n")).split(/\n|(?<=[.!?;])\s+|\s+(?:but|however)\s+/i)
    .map((clause) => clause.replace(/\s+/g, " ").trim())
    .filter((clause) => clause.length > 0 && clause.length <= 500 && !negated.test(clause) && !nonGameplay.test(clause)));
  const uniqueClauses = [...clauses];
  for (const positiveFeature of Object.keys(patterns) as Array<keyof typeof patterns>) {
    const label = uniqueClauses.find((clause) => (positiveFeature !== "strategy" || !cosmeticBuild.test(clause)) &&
      patterns[positiveFeature].some((pattern) => pattern.test(clause)));
    if (label) evidence.push({ positiveFeature, source: "developer_description", label });
  }
  const ids = new Set([...(game.categories ?? []), ...(game.multiplayer ?? [])].map(({ id }) => id));
  for (const [id, label] of listedCoop) {
    if (ids.has(id)) evidence.push({ positiveFeature: "cooperation", source: "steam_feature", id, label });
  }
  // Objective-focused competitive play plus corroborating community tags
  // supports descriptive gameplay chips, not developmental benefits.
  // Do not infer teamwork merely from multiplayer or team membership.
  const objectivePlay = uniqueClauses.some(clause => /\b(?:objective[- ]focused|objective[- ]based) gameplay\b/i.test(clause) &&
    !/\b(?:mods?|modifications?|dlc|expansion|trailer|demo|sequel|might|could|may|will)\b/i.test(clause));
  const tagNames = new Set((game.tags ?? []).map(tag => tag.name?.trim().toLowerCase()));
  if (objectivePlay && [1, 9, 27, 36, 38, 47].some(id => ids.has(id)) &&
      tagNames.has("team-based") && tagNames.has("tactical") && tagNames.has("strategy")) {
    for (const tag of game.tags ?? []) {
      const name = tag.name?.trim().toLowerCase();
      const feature = name === "team-based" ? "cooperation" : name === "tactical" || name === "strategy" ? "strategy" : undefined;
      if (feature && !evidence.some(item => item.positiveFeature === feature && item.source === "community_tag" && item.label === tag.name)) {
        evidence.push({positiveFeature: feature, source:"community_tag", label:tag.name!, id:tag.id, weight:tag.weight});
      }
    }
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
    if (positiveFeature && !evidence.some(item => item.positiveFeature === positiveFeature && item.source === "community_tag" && item.label === label)) evidence.push({ positiveFeature, source: "community_tag", label, id, weight });
  }
  return evidence;
}
