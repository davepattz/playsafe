import test from "node:test";
import assert from "node:assert/strict";
import { groundedCandidates } from "../lib/aiResearch.ts";
test("missing grounding produces no evidence", () => {
  assert.deepEqual(groundedCandidates({}), []);
});
test("only linked HTTPS grounding is retained and remains pending", () => {
  const result = groundedCandidates({ groundingMetadata: {
    groundingChunks: [{web:{uri:"https://example.com",title:"Example"}},{web:{uri:"http://example.com"}}],
    groundingSupports: [{segment:{text:"Example claim"},groundingChunkIndices:[0,1,9]}]
  }});
  assert.deepEqual(result,[{excerpt:"Example claim",url:"https://example.com",title:"Example",validation:"pending"}]);
});
