import assert from "node:assert/strict";
import test from "node:test";
import { australianRatingLabel, positiveGameplayFeatures, reportCoverage, reportFinding, reportOverview, reportOverviewStatus, steamGameModes } from "../lib/reportPresentation.ts";
import { assessSteamGame } from "../lib/assessmentEngine.ts";
import { formatSteamDescription } from "../lib/steamDescription.ts";

test("cached Steam descriptions render encoded punctuation as text", () => {
  assert.equal(formatSteamDescription("Paint yourself to blend in! &quot;Meccha Chameleon&quot; rewards &quot;artistic skill&quot;."),
    'Paint yourself to blend in! "Meccha Chameleon" rewards "artistic skill".');
  assert.equal(formatSteamDescription("<p>Rock &#x26; roll</p><p>It&#39;s fun.</p>"), "Rock & roll It's fun.");
  assert.equal(formatSteamDescription("&lt;player&gt; &unknown; &#1114112;"), "<player> &unknown; &#1114112;");
});

const completeSources = { appdetails: true, getItems: true };
const cachedGame = {
  appId: 101, appType: "game", title: "Test Game",
  categories: [{ id: 2, name: "Single-player" }],
  tags: [{ id: 19, name: "Action", weight: 1 }],
  classifications: [{ authority: "esrb", rating: "E", descriptors: "Comic mischief" }],
};

function present(game, sources = completeSources) {
  const { categories } = assessSteamGame(game, "2026-11-27");
  const coverage = reportCoverage(game, sources);
  return {
    categories: Object.fromEntries(categories.map((finding) => [finding.category, reportFinding(finding, coverage)])),
    overall: reportOverviewStatus(categories, coverage),
  };
}

test("game modes use Steam listings and deduplicate category and multiplayer entries", () => {
  const game = {
    ...cachedGame,
    categories: [...cachedGame.categories, { id: 38, name: "Online Co-op" }, { id: 48, name: "LAN Co-op" }, { id: 39, name: "Shared/Split Screen Co-op" }, { id: 35, name: "In-App Purchases" }, { id: 36, name: "Online PvP" }, { id: 27, name: "Cross-Platform Multiplayer" }],
    multiplayer: [{ id: 38, name: "Online Co-Op" }],
    tags: [{ name: "Online Co-Op" }, { name: "Local Co-Op" }, { name: "Puzzle" }],
  };
  const modes = steamGameModes(game);
  assert.deepEqual(modes.map(({ label }) => label),
    ["Single-player", "Online Co-op", "LAN Co-op", "Shared/Split Screen Co-op", "Online PvP", "Cross-Platform Multiplayer"]);
  assert.deepEqual(modes.filter(({ onlineConcern }) => onlineConcern).map(({ label }) => label),
    ["Online Co-op", "Online PvP", "Cross-Platform Multiplayer"]);
});

test("cached Steam data distinguishes unidentified concerns from an empty feature collection", () => {
  const { categories, overall } = present(JSON.parse(JSON.stringify(cachedGame)));
  for (const key of ["violence", "onlineInteraction", "userContent", "purchases"]) {
    assert.equal(categories[key].label, "Not identified");
    assert.equal(categories[key].explanation, "The available game information was assessed for this concern.");
    assert.equal(categories[key].tooltip, "No evidence of this concern was identified in the available game information. This does not confirm its absence.");
    assert.equal(categories[key].evidenceCoverage, "Relevant Steam data reviewed");
  }
  assert.equal(categories.positive.label, "None identified");
  assert.equal(categories.positive.explanation, "No specific positive gameplay features were identified from the available game information.");
  assert.equal(categories.positive.tooltip, undefined);
  assert.equal(overall.label, "No concerns flagged in available data");
});

test("a contradictory Gore tag is visible in Evidence and absent from the report overview", () => {
  const game = {
    ...cachedGame,
    appId: 2078350,
    classifications: [{ authority: "oflc", rating: "G", descriptors: null }],
    tags: [{ id: 4345, name: "Gore", weight: 257 }],
  };
  const { categories, overall } = present(game);
  assert.equal(categories.graphicViolence.label, "Not identified");
  assert.equal(categories.graphicViolence.evidenceCoverage, "Community tag excluded from the assessment");
  assert.equal(overall.label, "No concerns flagged in available data");
  assert.deepEqual(overall.concerns, []);
});

test("missing relevant fields and failed requests display Information unavailable", () => {
  const missing = present({ appId: 101, appType: "game", title: "Test Game" });
  const failed = present(cachedGame, { appdetails: false, getItems: false });
  for (const report of [missing, failed]) {
    assert.equal(report.overall.label, "Information unavailable");
    for (const category of Object.values(report.categories)) {
      assert.equal(category.label, "Information unavailable");
      assert.equal(category.tooltip, undefined);
    }
  }
  const featureOnly = present({ appId: 101, appType: "game", categories: cachedGame.categories });
  assert.equal(featureOnly.categories.violence.label, "Information unavailable");
  assert.equal(featureOnly.categories.purchases.label, "Not identified");
});

test("partial retrieval and unresolved mentions retain Insufficient information", () => {
  const partial = present(cachedGame, { appdetails: true, getItems: false });
  assert.equal(partial.categories.violence.label, "Insufficient information");
  assert.equal(partial.categories.violence.tooltip, undefined);
  assert.equal(partial.overall.label, "Insufficient information");
  const ambiguous = present({ ...cachedGame, developerMatureDisclosure: "No violence or gambling" });
  assert.equal(ambiguous.categories.violence.label, "Insufficient information");
  assert.equal(ambiguous.categories.gambling.label, "Insufficient information");
  assert.equal(ambiguous.categories.horror.label, "Not identified");
});

test("supported concerns and positive findings keep their existing status even with partial coverage", () => {
  const { categories, overall } = present({
    ...cachedGame, developerMatureDisclosure: "Strong violence",
    categories: [...cachedGame.categories, { id: 35, name: "In-App Purchases" }, { id: 39, name: "Shared/Split Screen Co-op" }],
  }, { appdetails: true, getItems: false });
  assert.equal(categories.violence.label, "Significant concern");
  assert.equal(categories.purchases.label, "Potential concern");
  assert.equal(categories.positive.label, "Positive features identified");
  assert.equal(categories.positive.tooltip, undefined);
  assert.deepEqual(categories.positive.explanationEvidence, {
    start: "Available evidence highlights ".length,
    label: "Shared/Split Screen Co-op",
  });
  assert.equal(overall.label, "Significant concerns identified");
});

test("potential online safety concerns explain online interaction and player-made content separately", () => {
  const { categories } = present({
    ...cachedGame, categories: [
      { id: 38, name: "Online Co-op" }, { id: 30, name: "Steam Workshop" }, { id: 35, name: "In-App Purchases" },
    ],
  });
  assert.equal(categories.onlineInteraction.label, "Potential concern");
  assert.match(categories.onlineInteraction.tooltip, /interact with other people online/);
  assert.deepEqual(categories.onlineInteraction.explanationEvidence, {
    start: "Steam lists the feature “".length,
    label: "Online Co-op",
  });
  assert.equal(categories.userContent.label, "Potential concern");
  assert.match(categories.userContent.tooltip, /content made by other players/);
  assert.equal(categories.purchases.tooltip, undefined);
});

test("report highlights significant concerns first without including positive or unknown findings", () => {
  const categories = [
    { category: "violence", state: "potential_concern" },
    { category: "graphicViolence", state: "significant_concern" },
    { category: "gambling", state: "insufficient_information" },
    { category: "positive", state: "no_concerns_identified" },
  ];
  const result = reportOverview(categories);
  assert.equal(result.status, "significant_concern");
  assert.deepEqual(result.concerns.map(({ category }) => category), ["graphicViolence", "violence"]);
  assert.equal(reportOverview([categories[0]]).status, "potential_concern");
});

test("positive or missing evidence cannot produce an overall clearance", () => {
  assert.deepEqual(reportOverview([{ category: "positive", state: "no_concerns_identified" }]), {
    status: "insufficient_information", concerns: [],
  });
});

test("gameplay chips group evidence by feature and put the developer description first", () => {
  const game = {
    ...cachedGame,
    shortDescription: "Solve logic puzzles with friends. Work together to solve the challenges.",
    tags: [{ id: 1664, name: "Puzzle" }, { id: 3810, name: "Sandbox" }],
    categories: [{ id: 39, name: "Shared/Split Screen Co-op" }],
  };
  const assessment = assessSteamGame(game, "2026-11-27");
  const features = positiveGameplayFeatures(assessment.categories);
  assert.deepEqual(features.map(({ label }) => label), ["Problem-solving", "Cooperation and teamwork", "Sandbox"]);
  assert.match(features[0].description, /solve puzzles/);
  assert.deepEqual(features[0].evidence.map(({ source }) => source), ["developer_description", "community_tag"]);
  assert.deepEqual(features[1].evidence.map(({ source }) => source), ["developer_description", "steam_feature"]);
  assert.deepEqual(positiveGameplayFeatures([]), []);
});

test("Australian rating formatting preserves unknown codes", () => {
  assert.equal(australianRatingLabel("ma15"), "MA 15+");
  assert.equal(australianRatingLabel("R18+"), "R 18+");
  assert.equal(australianRatingLabel("pg"), "PG");
  assert.equal(australianRatingLabel("unrecognised"), "UNRECOGNISED");
});
