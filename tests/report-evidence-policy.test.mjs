import assert from "node:assert/strict";
import test from "node:test";
import { canInfluenceSafetyFinding, igdbProvenance } from "../lib/reportEvidencePolicy.ts";
test("IGDB provenance never grants safety authority",()=>{
 for(const purpose of ["classification","content","gameplay"]){
  const evidence=igdbProvenance(purpose,"https://www.igdb.com/games/example","2026-12-04");
  assert.equal(evidence.scope,"unconfirmed");
  assert.equal(canInfluenceSafetyFinding(evidence),false);
  assert.equal(canInfluenceSafetyFinding({...evidence,scope:"edition_confirmed"}),false);
 }
});
test("eligibility requires content purpose and applicable scope",()=>{
 assert.equal(canInfluenceSafetyFinding({provider:"classification_authority",scope:"edition_confirmed",purpose:"content"}),true);
 assert.equal(canInfluenceSafetyFinding({provider:"classification_authority",scope:"unconfirmed",purpose:"content"}),false);
 assert.equal(canInfluenceSafetyFinding({provider:"steam",scope:"storefront_reported",purpose:"gameplay"}),false);
});
