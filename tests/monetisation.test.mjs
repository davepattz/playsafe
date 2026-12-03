import assert from "node:assert/strict";
import test from "node:test";
import { monetisationEnabled } from "../lib/monetisation.ts";
import { retailerSearchLinks } from "../lib/retailers.ts";

test("monetisation defaults to off and requires explicit true", () => {
  for (const value of [undefined, "", "false", "1", "TRUE", " true "]) {
    assert.equal(monetisationEnabled({ MONETISATION_ENABLED: value }), false);
  }
  assert.equal(monetisationEnabled({ MONETISATION_ENABLED: "true" }), true);
});
test("preview and staging cannot enable monetisation", () => {
  for (const env of [{ CONTEXT: "deploy-preview" }, { CONTEXT: "branch-deploy" }, { PLAYSAFE_STAGING: "1" }]) {
    assert.equal(monetisationEnabled({ MONETISATION_ENABLED: "true", ...env }), false);
  }
});
test("ordinary retailer search links remain non-affiliate", () => {
  const links = retailerSearchLinks({ title: "Brick Rigs", isFree: false, genres: null });
  assert.equal(links.length, 3);
  for (const link of links) {
    assert.equal(link.affiliate, false);
    assert.equal([...new URL(link.href).searchParams].length, 1);
  }
});
