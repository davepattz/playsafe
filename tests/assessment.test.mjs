import assert from "node:assert/strict";
import test from "node:test";
import { assessSteamGame } from "../lib/assessmentEngine.ts";
import { ASSESSMENT_CATEGORIES, ASSESSMENT_RULES } from "../lib/assessmentRules.ts";
import { reportCoverage, reportFinding, reportOverviewStatus } from "../lib/reportPresentation.ts";

const date = "2026-11-25T00:00:00.000Z";
const base = {
  appId: 1, appType: "game", title: "Test game",
  tags: null, categories: null, classifications: null, australianClassification: null,
  steamAustralianRating: null, contentDescriptors: null, developerMatureDisclosure: null,
  multiplayer: null, workshop: null, inAppPurchases: null,
};
const tag = (id, weight = 100) => ({ id, name: null, weight });
const feature = (id, name) => ({ id, name });
const rating = (authority, value, descriptors = null) => ({ authority, rating: value, descriptors });
const assess = (patch, rules) => assessSteamGame({ ...base, ...patch }, date, rules);
const category = (result, name) => result.categories.find((item) => item.category === name);

test("a generic rating-band explanation cannot supply game-specific concerns", () => {
  const result = assess({ classifications: [
    rating("usk", "16", "Games in this category may contain intense violence. The game might have horror or stronger language."),
    rating("esrb", "T", "Violence, Blood, Users Interact"),
  ] });
  assert.equal(category(result, "violence").state, "potential_concern");
  assert.equal(category(result, "horror").state, "insufficient_information");
  assert.equal(category(result, "strongLanguage").state, "insufficient_information");
  assert.equal(category(result, "onlineInteraction").state, "potential_concern");
  assert.equal(result.officialClassifications.length, 2);
  assert.equal(result.officialClassifications[0].descriptors, null);
});

test("frequent nudity in developer advice remains significant without a descriptor ID", () => {
  const result = assess({
    tags: [tag(1664)],
    developerMatureDisclosure: "The game includes frequent nudity and sexual themes.",
  });
  assert.equal(category(result, "sexualContent").state, "significant_concern");
  assert.equal(category(result, "positive").state, "no_concerns_identified");
});

test("documented PC classification covers missing interaction and misspelled horror advice", () => {
  const disney = assess({ appId: 1401590 });
  const horror = assess({ appId: 2124490, classifications: [rating("oflc", "ma15", "Storong horror themes")] });
  assert.equal(category(disney, "onlineInteraction").state, "potential_concern");
  assert.equal(category(disney, "onlineInteraction").evidence[0].source, "manual_review");
  assert.equal(category(horror, "horror").state, "significant_concern");
});

test("missing and empty fields stay insufficient across all categories", () => {
  const result = assess({ tags: [], categories: [], contentDescriptors: { ids: [], notes: null } });
  assert.equal(result.categories.length, Object.keys(ASSESSMENT_CATEGORIES).length);
  assert.ok(result.categories.every(({ state, dataCoverage }) =>
    state === "insufficient_information" && dataCoverage === "no_matching_evidence"));
  assert.equal(result.officialClassifications.length, 0);
  assert.equal(result.australianOfficialClassification, null);
  assert.equal(result.assessmentDate, date);
  assert.equal(result.rulesVersion, ASSESSMENT_RULES.version);
});

test("Fields of Mistria and Stardew Valley identify romance from cached store descriptions", () => {
  for (const [appId, title, aboutTheGame] of [
    [2142790, "Fields of Mistria", "<p>Find your ideal match and start a family with one of 12 marriage candidates</p>"],
    [413150, "Stardew Valley", "Court and marry a partner to share your life on the farm with."],
  ]) {
    const game = { ...base, appId, title, aboutTheGame, tags: [tag(9551)] };
    const baseline = assess({ appId, title });
    const result = assessSteamGame(JSON.parse(JSON.stringify(game)), date);
    const romance = category(result, "romance");
    assert.equal(romance.state, "informational", title);
    assert.equal(romance.dataCoverage, "direct_evidence", title);
    assert.equal(romance.evidence[0].source, "developer_description", title);
    assert.equal(romance.evidence[0].label.includes("<p>"), false, title);
    assert.equal(result.categories[result.categories.indexOf(romance) + 1].category, "sexualContent");
    assert.equal(result.summary, baseline.summary);
    assert.equal(result.overallGuidance, baseline.overallGuidance);
    const noSafetyData = reportCoverage(game, { appdetails: false, getItems: false });
    assert.equal(reportOverviewStatus(result.categories, noSafetyData).status, "information_unavailable");
    const presentation = reportFinding(romance, noSafetyData);
    assert.equal(presentation.label, "Romance identified");
    assert.match(presentation.tooltip, /assessed separately/);
  }
});

test("dating and romance tags stay informational alongside independently detected adult content", () => {
  const tags = [tag(4947), tag(9551)];
  const tagged = assess({ tags });
  assert.equal(category(tagged, "romance").dataCoverage, "community_tags_only");
  assert.equal(category(tagged, "romance").state, "informational");
  for (const key of ["sexualContent", "matureThemes"]) {
    assert.equal(category(tagged, key).state, "insufficient_information");
  }

  for (const input of [
    { appId: 339800, title: "HuniePop", developerMatureDisclosure: "Contains frequent nudity." },
    { appId: 930210, title: "HuniePop 2: Double Date", developerMatureDisclosure: "Contains frequent nudity." },
    { appId: 9999999, title: "Adult dating sim fixture", contentDescriptors: { ids: [3, 5], notes: null } },
  ]) {
    const result = assess({ ...input, tags });
    const baseline = assess(input);
    assert.equal(category(result, "romance").state, "informational");
    assert.equal(category(result, "sexualContent").state, "significant_concern");
    assert.deepEqual(category(result, "matureThemes"), category(baseline, "matureThemes"));
    assert.equal(result.overallGuidance, baseline.overallGuidance);
    assert.equal(result.summary, baseline.summary);
  }
});

test("friendship, calendar dates and negated romance claims do not establish romance", () => {
  const friendship = assess({ shortDescription: "Befriend villagers and build relationships. Save the date for the festival. Fall in love with farm life." });
  assert.equal(category(friendship, "romance").state, "insufficient_information");
  const negated = assess({ detailedDescription: "There are no romantic relationships or marriage candidates." });
  assert.equal(category(negated, "romance").unresolvedMention, true);
  assert.deepEqual(category(negated, "romance").evidence, []);
});

test("confirmed positive features and community tag weights cannot cancel a mature disclosure", () => {
  const inputs = {
    tags: [{ ...tag(1036, 10000), name: "Education" }, tag(4345, 1)],
    shortDescription: "Practise spelling in interactive exercises.",
    developerMatureDisclosure: "Includes intense violence and blood, strong language, and gore.",
  };
  const result = assess(inputs);
  assert.equal(category(result, "positive").state, "no_concerns_identified");
  assert.equal(category(result, "graphicViolence").state, "significant_concern");
  assert.equal(category(result, "strongLanguage").state, "significant_concern");
  assert.equal(category(result, "violence").state, "significant_concern");
  assert.match(result.summary, /significant concerns/);
  assert.deepEqual(result, assess(inputs));
});

test("weights are metadata and even configured severe community tags stay potential", () => {
  const rules = {
    ...ASSESSMENT_RULES,
    tags: { ...ASSESSMENT_RULES.tags, 4345: { ...ASSESSMENT_RULES.tags[4345], state: "significant_concern" } },
  };
  for (const weight of [0, 99999]) {
    const finding = category(assess({ tags: [tag(4345, weight)] }, rules), "graphicViolence");
    assert.equal(finding.state, "potential_concern");
    assert.equal(finding.evidence[0].weight, weight);
    assert.equal(finding.dataCoverage, "community_tags_only");
  }
});

test("board advice leads over equally severe tags and disclosures and rating systems remain separate", () => {
  const result = assess({
    classifications: [
      rating("steam_australia", "MA15", "Strong violence"),
      rating("oflc", "r18", "Strong violence"),
      rating("esrb", "m"),
      rating("unrecognised", "18", "Gore"),
    ],
    developerMatureDisclosure: "Strong violence.",
    tags: [tag(4667)],
  });
  const violence = category(result, "violence");
  assert.equal(violence.state, "significant_concern");
  assert.match(violence.explanation, /Classification board/);
  assert.deepEqual(violence.evidence.map(({ source }) => source), [
    "official_classification", "developer_disclosure", "steam_generated_rating", "community_tag",
  ]);
  assert.deepEqual(result.officialClassifications.map(({ authority }) => authority), ["oflc", "esrb"]);
  assert.equal(result.steamAustralianRating.rating, "MA15");
  assert.equal(result.australianOfficialClassification.rating, "r18");
  assert.equal(category(result, "graphicViolence").state, "insufficient_information");
});

test("a Steam-generated rating or a low board rating alone establishes no categories", () => {
  const result = assess({ classifications: [rating("steam_australia", "R18"), rating("esrb", "e")] });
  assert.equal(result.steamAustralianRating.rating, "R18");
  assert.equal(result.australianOfficialClassification, null);
  assert.ok(result.categories.every(({ state }) => state === "insufficient_information"));
});

test("local, LAN and generic multiplayer do not establish online interaction", () => {
  const local = assess({
    categories: [feature(1, "Multi-player"), feature(39, "Shared/Split Screen Co-op"), feature(47, "LAN PvP")],
  });
  assert.equal(category(local, "onlineInteraction").state, "insufficient_information");
  assert.equal(category(local, "positive").state, "no_concerns_identified");
  const online = assess({ multiplayer: [feature(38, "Online Co-op")], workshop: true, inAppPurchases: true });
  for (const key of ["onlineInteraction", "userContent", "purchases"]) {
    assert.equal(category(online, key).state, "potential_concern");
    assert.equal(category(online, key).evidence[0].source, "steam_feature");
  }
});

test("Steam descriptor IDs distinguish general mature content and explicit sexual material", () => {
  const result = assess({ contentDescriptors: { ids: [3, 5, 999], notes: null } });
  assert.equal(category(result, "sexualContent").state, "significant_concern");
  assert.equal(category(result, "matureThemes").state, "potential_concern");
  assert.equal(category(result, "violence").state, "insufficient_information");
  assert.equal(category(result, "sexualContent").evidence[0].source, "steam_descriptor");
  const frequent = assess({ contentDescriptors: { ids: [4], notes: null } });
  assert.equal(category(frequent, "sexualContent").state, "significant_concern");
});

test("sparse board advice, genre labels and negative phrases avoid broad false positives", () => {
  const result = assess({
    tags: [tag(5350), tag(1663), tag(1685), tag(5228)],
    classifications: [rating("esrb", "e10", "Mild Blood\nMild Language\nSimulated Gambling\nUse of Alcohol and Tobacco")],
    developerMatureDisclosure: "No nudity or sexual content. This is a language learning game without gore.",
    shortDescription: "A casino card game with puzzles and shooting.",
  });
  for (const key of ["graphicViolence", "strongLanguage", "sexualContent", "violence", "onlineInteraction", "positive"]) {
    assert.equal(category(result, key).state, "insufficient_information", key);
  }
  assert.equal(category(result, "gambling").state, "potential_concern");
  assert.equal(category(result, "substances").state, "potential_concern");
});

test("manual findings retain a reason and source and cannot suppress contrary evidence", () => {
  const rules = {
    ...ASSESSMENT_RULES,
    overrides: [{
      appId: 1, category: "gambling", state: "no_concerns_identified",
      reason: "Reviewed the specified release.", sourceName: "Test source", sourceUrl: "https://example.com/review",
    }],
  };
  const cleared = category(assess({}, rules), "gambling");
  assert.equal(cleared.state, "no_concerns_identified");
  assert.equal(cleared.evidence[0].sourceUrl, "https://example.com/review");
  assert.equal(category(assess({ appId: 2 }, rules), "gambling").state, "insufficient_information");
  const conflicting = category(assess({ tags: [tag(16250)] }, rules), "gambling");
  assert.equal(conflicting.state, "potential_concern");
  assert.equal(conflicting.evidence.length, 2);
});

test("explicit DLC is outside the assessment scope", () => {
  const result = assess({ appType: "dlc", developerMatureDisclosure: "Intense violence." });
  assert.match(result.summary, /outside the game assessment scope/);
  assert.equal(category(result, "violence").state, "insufficient_information");
});

test("Bluey’s official G, E and PEGI 3 ratings rule out a community-only Gore warning", () => {
  const inputs = {
    appId: 2078350,
    classifications: [rating("oflc", "G"), rating("esrb", "E"), rating("pegi", "3"), rating("steam_germany", "12")],
  };
  const baseline = assess(inputs);
  const result = assess({ ...inputs, tags: [tag(4345, 257)] });
  const gore = category(result, "graphicViolence");
  assert.equal(gore.state, "insufficient_information");
  assert.equal(gore.dataCoverage, "no_matching_evidence");
  assert.equal(gore.evidence[0].weight, 257);
  assert.match(gore.evidence[0].exclusionReason, /Australian Classification G.*ESRB Everyone.*PEGI 3/);
  assert.equal(result.summary, baseline.summary);
  assert.equal(result.overallGuidance, baseline.overallGuidance);
});

test("specific family-rating limits reconcile mature tags but allow compatible content", () => {
  const findings = assess({
    classifications: [rating("pegi", "3")],
    tags: [tag(12095), tag(40500), tag(1667), tag(16250), tag(4667), tag(3843), tag(1669)],
  });
  for (const key of ["sexualContent", "horror", "gambling"]) {
    const finding = category(findings, key);
    assert.equal(finding.state, "insufficient_information");
    assert.ok(finding.evidence.every(({ exclusionReason }) => exclusionReason?.includes("PEGI 3")));
  }
  for (const key of ["violence", "onlineInteraction", "userContent"]) {
    assert.equal(category(findings, key).state, "potential_concern");
  }
  const partial = assess({ classifications: [rating("esrb", "M")], tags: [tag(4345)] });
  assert.equal(category(partial, "graphicViolence").state, "potential_concern");
});

test("Steam-generated and provenance-unknown ratings cannot exclude community evidence", () => {
  const esrb = rating("esrb", "E");
  for (const generated of [true, undefined]) {
    const result = assess({
      classifications: [esrb, rating("steam_australia", "G")],
      reportedClassifications: [{ ...esrb, generated }],
      tags: [tag(4345, 257)],
    });
    assert.equal(category(result, "graphicViolence").state, "potential_concern");
    assert.equal(result.officialClassifications.length, 0);
    assert.equal(result.steamGeneratedRatings.some(({ authority }) => authority === "esrb"), generated === true);
  }
});

test("official advice, developer disclosures and Steam descriptors still establish direct concerns", () => {
  const board = assess({ classifications: [rating("esrb", "M", "Blood and gore")], tags: [tag(4345)] });
  assert.equal(category(board, "graphicViolence").state, "significant_concern");
  const similarEdition = { classifications: [rating("esrb", "E"), rating("oflc", "G")], tags: [tag(4345)] };
  const disclosed = category(assess({ ...similarEdition, developerMatureDisclosure: "Contains graphic violence and gore." }), "graphicViolence");
  assert.equal(disclosed.state, "significant_concern");
  assert.equal(disclosed.evidence[0].source, "developer_disclosure");
  assert.ok(disclosed.evidence.at(-1).exclusionReason);
  const descriptor = category(assess({ ...similarEdition, contentDescriptors: { ids: [2], notes: null } }), "graphicViolence");
  assert.equal(descriptor.state, "potential_concern");
  assert.equal(descriptor.evidence[0].source, "steam_descriptor");
});

test("explicit denials can exclude tags without relying on age limits", () => {
  const result = assess({
    developerMatureDisclosure: "This game does not contain gore. No nudity or sexual content. No online interactivity.",
    classifications: [rating("oflc", "M", "No gambling")],
    tags: [tag(4345), tag(6650), tag(12095), tag(3843), tag(16250)],
    categories: [feature(38, "Online Co-op")],
  });
  for (const key of ["graphicViolence", "sexualContent", "gambling"]) {
    assert.equal(category(result, key).state, "insufficient_information");
    assert.ok(category(result, key).evidence.every(({ exclusionReason }) => exclusionReason));
  }
  const online = category(result, "onlineInteraction");
  assert.equal(online.state, "potential_concern");
  assert.equal(online.evidence[0].source, "steam_feature");
  assert.match(online.evidence[1].exclusionReason, /developer/);
  const qualified = assess({ tags: [tag(4345)], developerMatureDisclosure: "No gore except in the optional mode." });
  assert.equal(category(qualified, "graphicViolence").state, "potential_concern");
});

test("Baldur's Gate 3 developer description establishes informational romance without inferring mature content", () => {
  const result=assess({
    appId:1086940,
    aboutTheGame:"Whoever you choose to be, adventure, loot, battle and romance your way across the Forgotten Realms and beyond. What becomes of them is up to you, as you enter real, vibrant relationships with those you meet along the way. Will you allow love to shape your actions?"
  });
  const romance=category(result,"romance");
  assert.equal(romance.state,"informational");
  assert.ok(romance.evidence.some(item=>item.label.includes("romance your way")));
  assert.ok(romance.evidence.some(item=>item.label.includes("love to shape your actions")));
  assert.notEqual(category(result,"sexualContent").state,"significant_concern");
  const negated=category(assess({aboutTheGame:"You cannot romance your way across the world."}),"romance");
  assert.notEqual(negated.state,"informational");
});
