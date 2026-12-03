import assert from "node:assert/strict";
import test from "node:test";
import { normalizeIgdbRatings } from "../lib/igdbRatings.ts";
const row = { id: 10, organization: { id: 1, name: "ESRB" }, rating_category: { rating: "T", organization: 1 }, rating_content_descriptions: [{ id: 2, description: "Fantasy Violence", organization: 1 }] };
test("rating records retain authority, descriptors and unconfirmed applicability", () => {
  assert.deepEqual(normalizeIgdbRatings([10], [row]), [{ id: 10, authority: "ESRB", organizationId: 1, rating: "T", descriptors: [{id:2,description:"Fantasy Violence"}], source:"IGDB", applicability:"unconfirmed" }]);
});
test("missing references do not become empty successful results", () => {
  assert.throws(() => normalizeIgdbRatings([10,11], [row]));
  assert.deepEqual(normalizeIgdbRatings([], []), []);
});
test("unexpected or cross-authority records are rejected", () => {
  assert.throws(() => normalizeIgdbRatings([11], [row]));
  assert.throws(() => normalizeIgdbRatings([10], [{...row,rating_category:{rating:"T",organization:2}}]));
  assert.throws(() => normalizeIgdbRatings([10], [{...row,rating_content_descriptions:[2]}]));
});
