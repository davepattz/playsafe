import assert from "node:assert/strict";
import test from "node:test";
import { selectGameAlternatives } from "../lib/gameAlternatives.ts";
const now = Date.parse("2026-12-02T00:00:00Z");
const snapshot = (id, extra = {}) => ({
  metadata: { appId: id, title: "Fixture " + id, appType: "game",
    shortDescription: "Solve logic puzzles. Explore the world.",
    capsuleImage: "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/" + id + "/capsule_616x353.jpg",
    categories: [{ id: 2, name: "Single-player" }],
    classifications: [{ authority: "esrb", rating: "E", descriptors: null }],
    tags: [{ id: 1664, name: "Puzzle", weight: 100 }, { id: 3834, name: "Exploration", weight: 100 }],
    ...extra },
  sources: { appdetails: true, getItems: true, getTagList: true },
  coverage: {}, retrieved_at: "2026-12-01T00:00:00Z", expires_at: "2026-12-08T00:00:00Z"
});
test("comparable low-concern games, no duplicates or self links, at most three", () => {
  const source = snapshot(1001);
  const a = snapshot(1002);
  const result = selectGameAlternatives(source, [source, a, a, snapshot(1003), snapshot(1004), snapshot(1005)], now);
  assert.deepEqual(result.map(item => item.appId), [1002, 1003, 1004]);
  assert.equal(result[0].href, "/games/1002/fixture-1002");
  assert.ok(result[0].features.length <= 3);
});
test("exclude stale, incomplete, non-game, unrelated, missing ratings and new concerns", () => {
  const source = snapshot(1001);
  const incomplete = snapshot(1002);
  incomplete.sources.getItems = false;
  const stale = snapshot(1003);
  stale.expires_at = "2026-12-01";
  assert.deepEqual(selectGameAlternatives(source, [
    incomplete, stale, snapshot(1004, { appType: "dlc" }),
    snapshot(1005, { shortDescription: "Race cars", tags: [{ id: 699, name: "Racing" }] }),
    snapshot(1006, { classifications: null }),
    snapshot(1007, { developerMatureDisclosure: "Strong violence" }),
    snapshot(1008, { classifications: [{ authority: "esrb", rating: "M", descriptors: null }] }),
  ], now), []);
});
test("lower comparable rating and no new concerns support a relevant alternative", () => {
  const source = snapshot(1001, { classifications: [{ authority: "esrb", rating: "M", descriptors: "Strong violence" }] });
  const result = selectGameAlternatives(source, [snapshot(1002)], now);
  assert.equal(result.length, 1);
  assert.match(result[0].explanation, /lower official rating/);
});
test("missing evidence is not a reduction in concerns", () => {
  const source = snapshot(1001, { developerMatureDisclosure: "Strong violence" });
  assert.deepEqual(selectGameAlternatives(source, [snapshot(1002)], now), []);
});
test("conflicting regional ratings exclude candidates", () => {
  const candidate = snapshot(1002, { reportedClassifications: [
    { authority: "esrb", rating: "E", descriptors: null, generated: false },
    { authority: "esrb", rating: "M", descriptors: null, generated: false }
  ] });
  assert.deepEqual(selectGameAlternatives(snapshot(1001), [candidate], now), []);
});

test("IGDB similarity changes ranking only among eligible candidates", () => {
  const source = snapshot(1001);
  const unsafe = snapshot(1004, { developerMatureDisclosure: "Strong violence" });
  const unrelated = snapshot(1005, { shortDescription: "Race cars", tags: [{ id: 699, name: "Racing" }] });
  const result = selectGameAlternatives(source, [snapshot(1002), snapshot(1003), unsafe, unrelated], now, new Set([1003,1004,1005]));
  assert.deepEqual(result.map(item => item.appId), [1003,1002]);
  assert.equal(result[0].relevanceEvidence.igdbSimilar, true);
  assert.equal(result[1].relevanceEvidence.igdbSimilar, false);
});
test("recommendations explain actual regional rating differences", () => {
  const source = snapshot(1001, { classifications: [{ authority: "esrb", rating: "M", descriptors: "Strong violence" }] });
  const result = selectGameAlternatives(source, [snapshot(1002)], now);
  assert.equal(result.length,1);
  assert.match(result[0].explanation,/ESRB .*M → E/);
  assert.match(result[0].explanation,/Fixture 1001/);
  assert.equal(result[0].relevanceEvidence.ratingComparisons.length,1);
});
test("identical ratings do not imply a lower rating", () => {
  const result = selectGameAlternatives(snapshot(1001),[snapshot(1002)],now);
  assert.equal(result.length,1);
  assert.deepEqual(result[0].relevanceEvidence.ratingComparisons,[]);
  assert.match(result[0].explanation,/comparable concerns/);
});

test("IGDB similarity requires a shared specific Steam signal and comparable safety",()=>{
 const source=snapshot(1001);
 const candidate=snapshot(1002,{shortDescription:"A quiet puzzle game.",tags:[{id:1664,name:"Puzzle",weight:100}]});
 const unrelated=snapshot(1003,{shortDescription:"Race cars.",tags:[{id:699,name:"Racing",weight:100}]});
 const unsafe=snapshot(1004,{shortDescription:"A puzzle game.",tags:[{id:1664,name:"Puzzle",weight:100}],developerMatureDisclosure:"Strong violence"});
 assert.deepEqual(selectGameAlternatives(source,[candidate],now),[]);
 const result=selectGameAlternatives(source,[candidate,unrelated,unsafe],now,new Set([1002,1003,1004]));
 assert.deepEqual(result.map(x=>x.appId),[1002]);
 assert.match(result[0].explanation,/IGDB also lists/);
});
