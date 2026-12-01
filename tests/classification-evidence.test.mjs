import assert from "node:assert/strict";
import test from "node:test";
import { assessSteamGame } from "../lib/assessmentEngine.ts";
import { ASSESSMENT_RULES } from "../lib/assessmentRules.ts";
import { reportClassifications } from "../lib/reportClassifications.ts";
import { isIndexableReport } from "../lib/reportSeo.ts";

const date = "2026-12-02T00:00:00Z";
const base = { appId: 1167630, appType: "game", title: "Teardown",
  classifications: null, australianClassification: null, steamAustralianRating: null,
  tags: null, categories: null, multiplayer: null, contentDescriptors: null };
const rating = (authority, rating, descriptors, generated) => ({ authority, rating, descriptors, generated });
const assess = (patch, records = [], edition = {}) =>
  assessSteamGame({ ...base, ...patch }, date, ASSESSMENT_RULES, records, edition);
const category = (result, name) => result.categories.find(item => item.category === name);

test("Teardown-style multilingual classification fixture uses shared evidence, without implying a live snapshot", () => {
  const game = { ...base, reportedClassifications: [
    rating("dejus", "10", "Violência", false),
    rating("cero", "B", "暴力", false),
    rating("esrb", "T", "Fantasy Violence, Drug Reference, Mild Language", false),
  ] };
  const result = assess(game);
  assert.equal(result.rulesVersion, ASSESSMENT_RULES.version);
  const cards = reportClassifications(game, true, []);
  assert.equal(cards.official.length, 3);
  assert.equal(cards.official.find(card => card.authorityId === "dejus").englishDescriptors, "Violence");
  const violence = category(result, "violence");
  assert.equal(violence.state, "potential_concern");
  assert.equal(violence.evidence.length, 3);
  assert.equal(violence.evidence.find(item => item.authority === "cero").originalAdvice, "暴力");
  assert.equal(category(result, "substances").state, "potential_concern");
  assert.equal(category(result, "strongLanguage").state, "insufficient_information");
});

test("separate records from one authority retain different advice and deduplicate exact repeats", () => {
  const entries = [
    rating("esrb", "T", "Fantasy Violence", false),
    rating("esrb", "T", "Drug Reference", false),
    rating("esrb", "T", "Fantasy Violence", false),
    rating("esrb", "E", null, false),
  ];
  const game = { ...base, reportedClassifications: entries, tags: [{ id: 4345, weight: 100 }] };
  const result = assess(game);
  assert.equal(result.officialClassifications.length, 3);
  assert.equal(category(result, "violence").evidence.length, 1);
  assert.equal(category(result, "substances").state, "potential_concern");
  assert.equal(category(result, "graphicViolence").state, "potential_concern");
  assert.equal(reportClassifications(game, true, []).conflicts.length, 1);
});

test("unknown origin advice is cautious and cannot supply official limits or indexability", () => {
  const game = { ...base, reportedClassifications: [
    rating("dejus", "18", "Violência extrema, Drogas", undefined),
    rating("unrecognized", "18", "Gore", undefined),
  ] };
  const result = assess(game);
  assert.equal(result.officialClassifications.length, 0);
  assert.equal(category(result, "violence").state, "potential_concern");
  assert.equal(category(result, "violence").evidence[0].source, "unverified_rating");
  assert.equal(category(result, "substances").state, "potential_concern");
  assert.equal(category(result, "graphicViolence").state, "insufficient_information");
  assert.equal(isIndexableReport({ metadata: game, sources: { appdetails: true, getItems: true, getTagList: true },
    expires_at: "2026-12-03T00:00:00Z" }, result, Date.parse(date)), false);
  assert.equal(category(assess({ reportedClassifications: [rating("esrb", "E", null, undefined)], tags: [{ id: 4345 }] }), "graphicViolence").state, "potential_concern");
});

test("verified records require confirmed edition applicability and carry their original source", () => {
  const record = { appId: base.appId, region: "North America", authority: "ESRB", authorityId: "esrb",
    rating: "T", consumerAdvice: "Fantasy Violence, Drug Reference",
    sourceUrl: "https://example.com/test-fixture", kind: "authority", method: "Test fixture",
    verifiedAt: "2026-12-02", applicability: { status: "unconfirmed", reason: "Console edition" } };
  assert.equal(category(assess({}, [record]), "violence").state, "insufficient_information");
  const confirmed = { ...record, applicability: { status: "confirmed", evidenceUrl: "https://example.com/edition", edition: { platform: "PC" } } };
  assert.equal(category(assess({}, [confirmed]), "violence").state, "insufficient_information");
  const applicable = assess({}, [confirmed], { platform: "PC" });
  assert.equal(category(applicable, "violence").state, "potential_concern");
  assert.equal(category(applicable, "violence").evidence[0].sourceUrl, record.sourceUrl);
  assert.equal(category(applicable, "substances").state, "potential_concern");
});

test("generic rating-band prose, age codes and negated descriptors do not create findings", () => {
  const result = assess({ reportedClassifications: [
    rating("usk", "18", "Games in this category may contain intense violence, gore and strong language.", false),
    rating("steam_australia", "R18", null, true),
    rating("pegi", "18", "No violence", false),
  ] });
  for (const key of ["violence", "graphicViolence", "strongLanguage"]) {
    assert.equal(category(result, key).state, "insufficient_information");
  }
});

test("Teardown screenshot descriptors establish cautious violence and mature-theme findings", () => {
  const game = { ...base, reportedClassifications: [
    rating("steam_germany", "12", "Gewalt", true),
    rating("dejus", "10", "Atos criminosos", undefined),
  ] };
  const cards = reportClassifications(game, true, []);
  assert.equal(cards.generated[0].englishDescriptors, "Violence");
  assert.equal(cards.unverified[0].englishDescriptors, "Criminal acts");
  const result = assess(game);
  const violence = category(result, "violence");
  assert.equal(violence.state, "potential_concern");
  assert.equal(violence.evidence[0].source, "steam_generated_rating");
  assert.equal(violence.evidence[0].originalAdvice, "Gewalt");
  const themes = category(result, "matureThemes");
  assert.equal(themes.state, "potential_concern");
  assert.equal(themes.evidence[0].source, "unverified_rating");
  assert.equal(themes.evidence[0].originalAdvice, "Atos criminosos");
  for (const key of ["graphicViolence", "strongLanguage", "sexualContent", "substances", "horror", "gambling"]) {
    assert.equal(category(result, key).state, "insufficient_information", key);
  }
  assert.equal(category(assess({ reportedClassifications: [
    rating("steam_germany", "12", "Keine Gewalt", true),
    rating("dejus", "10", "Sem atos criminosos", undefined),
  ] }), "violence").state, "insufficient_information");
  assert.equal(category(assess({ reportedClassifications: [
    rating("dejus", "10", "No criminal acts", undefined),
  ] }), "matureThemes").state, "insufficient_information");
  assert.equal(category(assess({ developerMatureDisclosure: "Criminal acts" }), "matureThemes").state, "insufficient_information");
});
