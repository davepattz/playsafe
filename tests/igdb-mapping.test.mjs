import test from "node:test";
import assert from "node:assert/strict";
import { matchSteamExternalRows } from "../lib/igdbMapping.ts";
const row = game => ({ uid: "1167630", external_game_source: 1, game });
test("exact Steam match deduplicates same game", () => {
  assert.deepEqual(matchSteamExternalRows(1167630,1,[row(55),row(55)]), {status:"matched",igdbId:55});
});
test("different editions are not guessed", () => {
  assert.deepEqual(matchSteamExternalRows(1167630,1,[row(55),row(56)]), {status:"ambiguous",igdbId:null});
  assert.deepEqual(matchSteamExternalRows(1167630,1,[]), {status:"not_found",igdbId:null});
});
test("wrong source, wrong ID and malformed response cannot map", () => {
  for (const bad of [{...row(55),uid:"1167631"},{...row(55),external_game_source:2},row(null)]) {
    assert.throws(() => matchSteamExternalRows(1167630,1,[bad]));
  }
});
