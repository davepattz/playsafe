import assert from "node:assert/strict";
import test from "node:test";
import { assessSteamGame } from "../lib/assessmentEngine.ts";
import {
  comparisonFindingValue, comparisonMetadata, comparisonPath, comparisonSelection,
  comparisonValuesDiffer, selectComparisonGame,
} from "../lib/comparison.ts";
import { reportCoverage, reportFinding } from "../lib/reportPresentation.ts";

const restore = (path) => comparisonSelection(Object.fromEntries(new URL(path, "https://playsafe.games").searchParams));

test("comparison entry points open with empty slots or preload the report game", () => {
  assert.deepEqual(restore("/compare"), [null, null]);
  assert.deepEqual(restore(comparisonPath([620, null], true)), [620, null]);
});

test("URL state restores independently replaced, removed and swapped game slots", () => {
  const first = selectComparisonGame([null, null], 0, 620);
  const pair = selectComparisonGame(first, 1, 1211020);
  assert.deepEqual(restore(comparisonPath(pair)), [620, 1211020]);
  assert.deepEqual(restore(comparisonPath([pair[1], pair[0]])), [1211020, 620]);
  assert.deepEqual(restore(comparisonPath(selectComparisonGame(pair, 0, null))), [null, 1211020]);
  assert.deepEqual(restore(comparisonPath(selectComparisonGame(pair, 1, 440))), [620, 440]);
});

test("duplicate and invalid App IDs cannot fill comparison slots", () => {
  assert.deepEqual(restore("/compare?game1=620&game2=620"), [620, null]);
  assert.deepEqual(restore("/compare?game1=-620&game2=1211020"), [null, 1211020]);
  assert.deepEqual(comparisonSelection({ game1: ["620", "440"] }), [null, null]);
  assert.deepEqual(selectComparisonGame([620, 440], 0, 440), [620, 440]);
});

test("only the comparison landing page is indexable outside staging", () => {
  assert.equal(comparisonMetadata({}, false).robots.index, true);
  assert.equal(comparisonMetadata({}, true).robots.index, false);
  for (const query of [{ game1: "620" }, { game1: "620", game2: "440" }, { from: "report" }]) {
    const metadata = comparisonMetadata(query, false);
    assert.deepEqual(metadata.robots, { index: false, follow: true });
    assert.equal(metadata.alternates.canonical, "/compare");
  }
});

test("differences use the report finding and preserve missing source distinctions", () => {
  const game = { appId: 620, appType: "game", title: "Portal 2", tags: [] };
  const assessment = assessSteamGame(game, "2026-01-01T00:00:00.000Z");
  const finding = assessment.categories.find(({ category }) => category === "violence");
  const reviewed = reportFinding(finding, reportCoverage(game, { appdetails: true, getItems: true }));
  const incomplete = reportFinding(finding, reportCoverage(game, { appdetails: true, getItems: false }));
  const unavailable = reportFinding(finding, reportCoverage(game, { appdetails: false, getItems: false }));
  assert.deepEqual([reviewed.state, incomplete.state, unavailable.state], ["not_mentioned", "insufficient_information", "information_unavailable"]);
  const value = comparisonFindingValue(finding, reviewed.state);
  assert.equal(comparisonValuesDiffer(value, comparisonFindingValue(finding, incomplete.state)), true);
  assert.equal(comparisonValuesDiffer(value, comparisonFindingValue(finding, unavailable.state)), true);
  assert.equal(comparisonValuesDiffer(value, comparisonFindingValue({ ...finding, explanation: "Different display wording." }, reviewed.state)), false);
});
