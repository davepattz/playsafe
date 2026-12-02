import assert from "node:assert/strict";
import test from "node:test";
import { verifiedClassifications, appliesToSteam } from "../lib/verifiedClassifications.ts";
import { assessSteamGame } from "../lib/assessmentEngine.ts";
import { reportClassifications } from "../lib/reportClassifications.ts";

test("Teardown ESRB console record is related evidence, not an official Steam finding", () => {
  const record = verifiedClassifications.find(row => row.appId === 1167630 && row.authorityId === "esrb");
  assert.ok(record);
  assert.equal(record.rating, "T");
  assert.equal(record.platform, "PlayStation 5, Xbox Series");
  assert.equal(appliesToSteam(record, { platform: "PC" }), false);
  const game = { appId: 1167630, appType: "game", reportedClassifications: [
    { authority: "steam_germany", rating: "12", descriptors: "Gewalt", generated: true },
    { authority: "dejus", rating: "10", descriptors: "Atos criminosos" },
  ] };
  const cards = reportClassifications(game, true);
  assert.equal(cards.related.find(card => card.authorityId === "esrb").rating, "T");
  const result = assessSteamGame(game, "2026-12-02T00:00:00Z");
  const finding = key => result.categories.find(item => item.category === key);
  assert.equal(finding("violence").state, "potential_concern");
  assert.equal(finding("matureThemes").state, "potential_concern");
  assert.equal(finding("substances").state, "insufficient_information");
  assert.equal(finding("strongLanguage").state, "insufficient_information");
  assert.equal(result.officialClassifications.length, 0);
});
