import assert from "node:assert/strict";
import test from "node:test";
import { assessSteamGame } from "../lib/assessmentEngine.ts";
import { parentalSummary } from "../lib/parentalSummary.ts";
import { reportSearchDescription } from "../lib/reportSeo.ts";

const sources = { appdetails: true, getItems: true, getTagList: true };
const date = "2026-12-02";
function summary(game, options = {}, coverage = sources) {
  const assessment = assessSteamGame(game, date);
  const result = parentalSummary(game, assessment, coverage, options);
  assert.equal(result.description, reportSearchDescription(game, assessment, coverage, options));
  assert.equal(result, result);
  return result;
}
test("Brick Rigs reconstructed from supplied report: potential concerns retain uncertainty", () => {
  const game = { appId: 552100, title: "Brick Rigs", appType: "game",
    genres: [{ name: "Simulation" }],
    shortDescription: "Do whatever you want in a physics sandbox full of chaotic destruction, endless player-made creations and unpredictable adventures. Build, destroy, roleplay and mess around solo or with friends!",
    reportedClassifications: [
      { authority: "dejus", rating: "10", descriptors: "Atos criminosos, Violência", generated: false },
      { authority: "steam_germany", rating: "12", descriptors: "Gewalt", generated: true }
    ],
    categories: [{ id: 2, name: "Single-player" }, { id: 36, name: "Online PvP" }, { id: 30, name: "Steam Workshop" }],
    tags: [{ id: 3810, name: "Sandbox", weight: 100 }]
  };
  const result = summary(game);
  assert.match(result.gameplay, /Brick Rigs/);
  assert.match(result.parental, /potential concerns.*violence/i);
  assert.match(result.parental, /mature themes/);
  assert.match(result.parental, /online interaction/);
  assert.match(result.parental, /player-created content/);
  assert.deepEqual(result, summary(JSON.parse(JSON.stringify(game))));
  assert.ok(result.description.length <= 160);
});
test("local cooperation and excluded tag do not become safety claims", () => {
  const result = summary({ appId: 2078350, title: "Bluey: The Videogame", appType: "game",
    categories: [{ id: 39, name: "Shared/Split Screen Co-op" }],
    classifications: [{ authority: "oflc", rating: "G", descriptors: null }],
    tags: [{ id: 4345, name: "Gore", weight: 257 }]
  });
  assert.match(result.gameplay, /Local cooperative play/);
  assert.doesNotMatch(result.parental, /graphic violence|gore/i);
  assert.match(result.parental, /available|limited/i);
});
test("limited evidence, missing positive features and stale cache have honest fallbacks", () => {
  const result = summary({ appId: 1, title: "Unknown Game", appType: "game" }, { incomplete: true, stale: true }, { appdetails: false, getItems: false });
  assert.match(result.gameplay, /could not be established/);
  assert.match(result.parental, /too limited/);
  assert.match(result.parental, /outdated/);
  assert.match(result.description, /outdated/);
  assert.doesNotMatch(result.parental, /safe for|suitable for all/i);
});
test("strong disclosed concerns and potential spending remain separate", () => {
  const result = summary({ appId: 1, title: "Example Action Game", appType: "game",
    developerMatureDisclosure: "Strong violence",
    categories: [{ id: 35, name: "In-App Purchases" }]
  });
  assert.match(result.parental, /Significant concerns include violence/);
  assert.match(result.parental, /potential concerns around in-game purchases/);
  assert.match(result.description, /Significant concerns/);
});
test("developer puzzle evidence supports gameplay without educational claims", () => {
  const result = summary({ appId: 1, title: "Example Puzzle Game", appType: "game",
    shortDescription: "Solve logic puzzles with friends. Work together to solve the challenges.",
    categories: [{ id: 39, name: "Shared/Split Screen Co-op" }]
  });
  assert.match(result.gameplay, /puzzle-solving|solving puzzles or challenges/);
  assert.doesNotMatch(result.gameplay, /education|learning|development/i);
});

test("Brick Rigs developer description supports natural gameplay summary independently of positive tags", () => {
  const result = summary({ appId: 552100, title: "Brick Rigs", appType: "game",
    shortDescription: "Do whatever you want in a physics sandbox full of chaotic destruction, endless player-made creations and unpredictable adventures. Build, destroy, roleplay and mess around solo or with friends!",
    categories: [{ id: 2, name: "Single-player" }, { id: 36, name: "Online PvP" }],
    tags: [{ id: 3810, name: "Sandbox", weight: 100 }]
  });
  assert.equal(result.gameplay, "Brick Rigs is a physics-based sandbox game featuring building, destruction and open-ended experimentation. Players can play independently or with others.");
});
test("negated descriptions do not establish gameplay characteristics", () => {
  const result = summary({ appId: 1, title: "Example", appType: "game", shortDescription: "This is not an open-world game. No farming or destruction." });
  assert.doesNotMatch(result.gameplay, /open-world|farming|destruction/);
});
test("community content alone receives practical parental context", () => {
  const result = summary({ appId: 1, title: "Example", appType: "game", categories: [{ id: 30, name: "Steam Workshop" }] });
  assert.match(result.parental, /Player-created content is a potential concern. Community content may differ from the base game/);
});

test("related IGDB evidence enriches summary without altering Steam SEO",()=>{
 const game={appId:1,title:"Example",appType:"game",shortDescription:"An adventure game."};
 const context={summary:"Build your own bases. Online multiplayer servers host player-created maps. The game includes in-game purchases.",sourceUrl:"https://www.igdb.com/games/example",retrievedAt:"2026-12-04"};
 const result=summary(game,{igdbGameplay:context});
 assert.match(result.gameplay,/IGDB also describes/);
 assert.doesNotMatch(result.gameplay,/could not be established/);
 assert.match(result.parental,/Related IGDB information.*online interaction.*player-created content/);
 assert.match(result.parental,/Check applicability to the Steam edition/);
 assert.equal(result.description,summary(game).description);
 assert.equal(summary(game,{igdbGameplay:context,stale:true}).igdbGameplayUsed,false);
});
test("related DLC listings do not imply in-game purchases",()=>{
 const game={appId:1,title:"Example",appType:"game",shortDescription:"An adventure game."};
 const context={summary:"An adventure game.",sourceUrl:"https://www.igdb.com/games/example",retrievedAt:"2026-12-04",additionalContent:{dlcCount:2,expansionCount:1}};
 assert.match(summary(game,{igdbGameplay:context}).parental,/IGDB lists additional content; check Steam for availability and cost/);
});
