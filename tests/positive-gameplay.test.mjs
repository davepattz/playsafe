import assert from "node:assert/strict";
import test from "node:test";
import { assessSteamGame } from "../lib/assessmentEngine.ts";
import { ASSESSMENT_RULES } from "../lib/assessmentRules.ts";
import { positiveGameplayFeatures } from "../lib/reportPresentation.ts";

const date = "2026-11-29T00:00:00Z";
const assess = (metadata) => assessSteamGame({ appType: "game", ...metadata }, date);
const chips = (metadata) => positiveGameplayFeatures(assess(metadata).categories);
const ids = (...values) => values.map((id) => ({ id }));
const tags = (...names) => names.map((name) => ({ name }));

// Representative Australian-English Steam store excerpts and listed modes.
const catalogue = [
  {
    title: "STAR WARS: Galactic Racer", appId: 4078430,
    shortDescription: "A runs-based, high-stakes reinvention of racing born in the lawless Outer Rim.",
    aboutTheGame: "<p>Pilot different classes of repulsorcraft each with distinct physics and playstyles. Build a ride that showcases your style and gives you a competitive edge.</p>",
    categories: ids(2, 1, 49, 36, 27),
    expected: ["Strategic thinking", "Customisation"],
  },
  {
    title: "Bluey's Happy Snaps", appId: 3064040,
    aboutTheGame: "<p>Snap photos, play games from the show, and get tips for real-life creative play!</p><p>Grab a second player and explore Bluey's hometown side-by-side.</p><p>You can decorate pages with photos and stickers that you collect.</p>",
    categories: ids(2, 1),
    tags: tags("Education", "Puzzle", "Exploration", "Relaxing"),
    expected: ["Creativity", "Exploration and discovery", "Cooperation and teamwork", "Imaginative play"],
    restored: ["Learning and education", "Problem-solving", "Relaxing"],
  },
  {
    title: "Terraria", appId: 105600,
    aboutTheGame: "Will you delve deep into cavernous expanses in search of treasure? Maybe you will decide to construct your own city?",
    categories: ids(2, 9, 38, 36),
    tags: tags("Sandbox", "Crafting", "Building", "Exploration", "Online Co-Op"),
    expected: ["Creativity", "Exploration and discovery", "Cooperation and teamwork"],
    restored: ["Sandbox", "Crafting", "Building"],
  },
  {
    title: "Stardew Valley", appId: 413150,
    aboutTheGame: "You'll have plenty of space to create the farm of your dreams. Unlock new areas to explore and customize your skills by choosing from a variety of professions. Players can work together to build a thriving farm, share resources, and improve the local community.",
    categories: ids(9, 24, 38, 39, 48),
    tags: tags("Relaxing", "Sandbox", "Crafting", "Building"),
    expected: ["Creativity", "Customisation", "Exploration and discovery", "Cooperation and teamwork"],
    restored: ["Relaxing", "Sandbox", "Crafting", "Building"],
  },
  {
    title: "Portal 2", appId: 620,
    aboutTheGame: 'Players will explore never-before-seen areas of the Aperture Science Labs. The "Perpetual Testing Initiative" has been expanded to allow you to design co-op puzzles for you and your friends!',
    categories: ids(9, 17, 24, 38, 39),
    tags: tags("Puzzle", "Co-op"),
    expected: ["Creativity", "Problem-solving", "Exploration and discovery", "Cooperation and teamwork"],
  },
  {
    title: "Cities: Skylines", appId: 255710,
    aboutTheGame: "Constructing your city from the ground up is easy to learn. Playing as the mayor of your city you'll be faced with balancing essential requirements such as education, water electricity, police, fire fighting, healthcare and much more.",
    categories: ids(2, 17, 30),
    tags: tags("Building", "Sandbox", "Resource Management", "Strategy"),
    expected: ["Creativity", "Resource management"],
    restored: ["Building", "Sandbox"],
  },
  {
    title: "Disney Dreamlight Valley", appId: 1401590,
    aboutTheGame: "Build the perfect Valley for you, with a fully customizable layout. Customize your own world and express your style. Discover magical Floating Islands high above the Valley. Each Realm contains special challenges with puzzles to solve.",
    categories: ids(1, 2, 35),
    tags: tags("Relaxing", "Exploration", "Sandbox", "Crafting", "Character Customization"),
    expected: ["Creativity", "Problem-solving", "Customisation", "Exploration and discovery"],
    restored: ["Relaxing", "Sandbox", "Crafting"],
  },
  {
    title: "Counter-Strike 2", appId: 730,
    aboutTheGame: "A free upgrade to CS:GO. Classic objective-focused gameplay, with upgraded maps and game-changing dynamic smoke grenades.",
    categories: ids(1, 27, 35, 30),
    tags: tags("Tactical", "Team-Based", "Strategy"),
    expected: [],
    restored: ["Strategic thinking", "Cooperation and teamwork"],
  },
  {
    title: "Absolute Drift", appId: 320140,
    aboutTheGame: "<ul><li>Drive and customize up to 6 drift cars</li><li>5 Free-Roaming areas, each with unique levels and themes</li><li>3+ hours of electronic music</li></ul>",
    categories: ids(2, 22, 23),
    tags: [{ name: "Relaxing" }, { name: "Open World" }],
    expected: ["Customisation", "Exploration and discovery"],
    restored: ["Relaxing"],
  },
  {
    title: "Basic racing game (synthetic)",
    shortDescription: "Race against opponents on ten tracks and try to beat your best lap time.",
    categories: ids(1, 24, 37),
    expected: [],
  },
  { title: "Limited metadata (synthetic)", expected: [] },
];

for (const { title, expected, restored = [], tags, ...metadata } of catalogue) {
  test(title, () => {
    assert.deepEqual(chips({ title, ...metadata }).map(({ label }) => label), expected);
    const features = chips({ title, ...metadata, tags });
    assert.deepEqual(features.map(({ label }) => label), [...expected, ...restored]);
    for (const feature of features) {
      assert.ok(feature.description);
      assert.equal(feature.evidence[0].source === "community_tag", restored.includes(feature.label));
    }
  });
}

test("context distinguishes player actions from genre words, promo copy, lore and negation", () => {
  const descriptions = [
    "A strategic experience with action, puzzles, teamwork and imagination.",
    "A cinematic soundtrack with rhythm and educational benefits for all ages.",
    "This game improves concentration and teaches valuable life skills.",
    "Learn new moves and unlock skills as your character levels up.",
    "There is no way to solve puzzles or upgrade vehicles.",
    "You can’t customise your car. The game lacks any way to design levels.",
    "The trailer shows how to build a city.",
    "Future updates will include the option to explore hidden areas.",
    "Join online races or compete with your friends on split screen.",
    "Experiment with different graphics configurations to optimise frame rates.",
  ];
  for (const shortDescription of descriptions) assert.deepEqual(chips({ shortDescription }), [], shortDescription);
});

test("cosmetic customisation is recognised on its own", () => {
  const features = chips({
    shortDescription: "Customise your car with paint and decals. Experiment with cosmetic builds to find a look you like.",
    tags: tags("Strategy", "Character Customization"),
  });
  assert.deepEqual(features.map(({ label }) => label), ["Customisation"]);
});

test("tag-only results keep their community provenance and exclude mode availability", () => {
  const assessment = assess({
    tags: [{ id: 1664, name: null, weight: 40 }, ...tags("Puzzle", "Education", "Language Learning",
      "Relaxing", "Sandbox", "Crafting", "Building", "Exploration", "Local Co-Op", "Local Multiplayer", "Split Screen")],
    categories: ids(1, 24, 37),
  });
  const features = positiveGameplayFeatures(assessment.categories);
  assert.deepEqual(features.map(({ label }) => label), ["Problem-solving", "Learning and education",
    "Relaxing", "Sandbox", "Crafting", "Building", "Exploration and discovery"]);
  assert.deepEqual(features[0].evidence.map(({ label }) => label), ["Puzzle"]);
  assert.deepEqual(features[1].evidence.map(({ label }) => label), ["Education", "Language Learning"]);
  assert.ok(features.every(({ evidence }) => evidence.every(({ source }) => source === "community_tag")));
  assert.equal(assessment.categories.find(({ category }) => category === "positive").dataCoverage, "community_tags_only");
});

test("context recognises clue use, tactical trade-offs, shared roles and spending decisions", () => {
  const features = chips({
    shortDescription: "Use the clues to figure out who took the keys. Weigh the trade-offs before changing your tactics. Coordinate roles with your teammates. Decide how to spend limited funds.",
    tags: tags("Puzzle", "Tactical", "Co-op", "Resource Management"),
  });
  assert.deepEqual(features.map(({ label }) => label), ["Problem-solving", "Strategic thinking",
    "Cooperation and teamwork", "Resource management"]);
  for (const { evidence } of features) {
    assert.deepEqual(evidence.map(({ source }) => source), ["developer_description", "community_tag"]);
  }
});

test("functional builds, timing and educational exercises require a described activity", () => {
  const features = chips({
    shortDescription: "Experiment with different builds and configurations. Practise multiplication in interactive exercises. Tap to the beat of the music.",
  });
  assert.deepEqual(features.map(({ label }) => label),
    ["Strategic thinking", "Customisation", "Learning and education", "Rhythm and coordination"]);
});

test("description evidence has no effect on safety findings and ineligible apps have no features", () => {
  const metadata = { developerMatureDisclosure: "Strong violence and swearing.", categories: ids(36, 35) };
  const shortDescription = "Solve logic puzzles and work together to complete shared objectives.";
  const before = assess(metadata);
  const after = assess({ ...metadata, shortDescription });
  assert.deepEqual(after.categories.filter(({ category }) => category !== "positive"),
    before.categories.filter(({ category }) => category !== "positive"));
  assert.equal(after.summary, before.summary);
  assert.equal(after.overallGuidance, before.overallGuidance);
  assert.deepEqual(chips({ appType: "dlc", shortDescription }), []);
});

const dawnwalker = {
  appId: 3751260,
  shortDescription: "You play as Coen, fighting to save your family in a story shaped by your actions and the secrets you uncover.",
  aboutTheGame: "<p>Experience and shape the plot the way you want.</p><p>Rush in head first or risk taking time to prepare.</p><p>Every time you take on a quest, time moves forward.</p><p>Venture through the hand-crafted open world.</p>",
  developerMatureDisclosure: "Strong violence, gore and strong language.",
  classifications: [{ authority: "oflc", rating: "R18" }],
};

test("Dawnwalker surfaces described mechanics alongside mature content findings", () => {
  const features = chips(dawnwalker);
  assert.deepEqual(features.map(({ label }) => label), ["Strategic thinking", "Choices and consequences",
    "Time management", "Narrative-driven gameplay", "Exploration and discovery"]);
  assert.ok(features.every(({ evidence }) => evidence[0].source === "developer_description"));
  const stripPositive = ({ categories }) => categories.filter(({ category }) => category !== "positive");
  const baseline = assess({ ...dawnwalker, shortDescription: null, aboutTheGame: null });
  const result = assess(dawnwalker);
  assert.deepEqual(stripPositive(result), stripPositive(baseline));
  assert.equal(result.overallGuidance, baseline.overallGuidance);
  assert.equal(result.summary, baseline.summary);
});

test("Dawnwalker's legacy cached short description is reassessed without the extended field", () => {
  const legacy = JSON.parse(JSON.stringify({ ...dawnwalker, aboutTheGame: undefined }));
  const report = assess(legacy);
  assert.equal(report.rulesVersion, ASSESSMENT_RULES.version);
  assert.deepEqual(positiveGameplayFeatures(report.categories).map(({ label }) => label), ["Choices and consequences"]);
});

test("Disco Elysium and Detroit surface explicit RPG and adventure mechanics", () => {
  assert.deepEqual(chips({
    appId: 632470, shortDescription: "Interrogate unforgettable characters, crack murders or take bribes.",
  }).map(({ label }) => label), ["Problem-solving"]);
  assert.deepEqual(chips({
    appId: 1222140,
    shortDescription: "Every choice you make affects the outcome of the game.",
    aboutTheGame: "Shape an ambitious branching narrative where your decisions not only determine the characters' fates, but affect the entire city.",
  }).map(({ label }) => label), ["Choices and consequences", "Narrative-driven gameplay"]);
});

test("management and detective mechanics rely on actions rather than story setup or genre tags", () => {
  const metadata = {
    tags: tags("RPG", "Open World", "Story Rich", "Choices Matter", "Time Management", "Multiple Endings", "Resource Management"),
    shortDescription: "A hero races against time in a richly detailed open world. You cannot change the ending. Planned update: piece together evidence to solve the murder.",
  };
  assert.deepEqual(chips(metadata), []);
  const features = chips({
    ...metadata,
    aboutTheGame: "Prioritise side quests before nightfall. Conserve medicine for harder encounters. Compare witness testimony to identify the suspect.",
  });
  assert.deepEqual(features.map(({ label }) => label), ["Problem-solving", "Time management", "Resource management"]);
  assert.ok(features.every(({ evidence }) => evidence[0].source === "developer_description"));
});

const camouflagePlay = "Paint your white body to blend into the stage. The Seekers win if they find everyone within the time limit.";

test("MECCHA CHAMELEON finds painting, observation and tactics from complete cached descriptions", () => {
  const metadata = {
    appId: 4704690,
    shortDescription: "Paint your own body! Blend in like a chameleon in this hide-and-seek game!",
    aboutTheGame: "<p>" + camouflagePlay + "</p><p>Split into Hider and Seeker teams.</p>",
    categories: ids(1, 27, 36, 49),
    tags: tags("Party Game", "Multiplayer", "Team-Based", "Co-op"),
  };
  const initial = chips(metadata);
  assert.deepEqual(initial.map(({ label }) => label), ["Creativity", "Visual observation", "Strategic thinking"]);
  assert.ok(initial.every(({ evidence }) => evidence.length === 1 && evidence[0].source === "developer_description"));
  assert.deepEqual(chips({ ...metadata, detailedDescription: camouflagePlay }), initial);
  const before = assess({ ...metadata, shortDescription: null, aboutTheGame: null });
  const after = assess(metadata);
  const safety = ({ categories }) => categories.filter(({ category }) => category !== "positive");
  assert.deepEqual(safety(after), safety(before));
  assert.equal(after.summary, before.summary);
});

test("party, painting and arranging games surface different supported mechanics", () => {
  const examples = [
    [303590, "Blend into the crowd of AI characters and beat the other players before they spot you.",
      ["Strategic thinking"]],
    [5296390, "Splash paint across your character and match the graffiti walls. Splatter suspicious objects to reveal hidden players.",
      ["Creativity", "Visual observation", "Strategic thinking"]],
    [1293180, "Turn your studio into a canvas and do whatever you please with it.",
      ["Creativity"]],
    [1629520, "Sort and organize household objects into just the right spot. Multiple solutions make for satisfying puzzle design.",
      ["Spatial reasoning", "Problem-solving"]],
  ];
  for (const [appId, aboutTheGame, expected] of examples) {
    assert.deepEqual(chips({ appId, aboutTheGame }).map(({ label }) => label), expected);
  }
});

test("explicit deduction, spatial fitting and clue sharing support distinct features", () => {
  const features = chips({
    shortDescription: "Rotate the tiles to fit the outline. Figure out which players are impostors based on their behaviour. Share clues with your teammates to identify the culprit.",
  });
  assert.deepEqual(features.map(({ label }) => label), ["Spatial reasoning", "Problem-solving", "Cooperation and teamwork"]);
});

test("preset cosmetics, hand-painted scenery, generic searching and team membership do not imply these mechanics", () => {
  assert.deepEqual(chips({
    shortDescription: "Choose a preset skin for your character. Explore the hand-painted art style. Search for friends in the lobby and compete as teams. There is no way to paint your own body or find disguised players.",
    tags: tags("Hidden Object", "Party Game", "Team-Based", "Co-op"),
    categories: ids(1, 36, 49),
  }), []);
});

test("objective gameplay alone or team tags alone do not establish tactical teamwork",()=>{
 const metadata={categories:ids(1,36),tags:tags("Tactical","Team-Based","Strategy")};
 assert.deepEqual(chips(metadata),[]);
 assert.deepEqual(chips({...metadata,shortDescription:"No objective-focused gameplay."}),[]);
 assert.deepEqual(chips({...metadata,shortDescription:"Objective-focused gameplay.",tags:tags("Team-Based")}),[]);
 const actual=chips({...metadata,shortDescription:"Objective-focused gameplay."});
 assert.deepEqual(actual.map(f=>f.label),["Strategic thinking","Cooperation and teamwork"]);
 assert.ok(actual.every(f=>f.evidence.every(e=>e.source==="community_tag")));
});
