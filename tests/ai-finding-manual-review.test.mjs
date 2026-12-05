import test from "node:test";
import assert from "node:assert/strict";
import { reviewDraft, validateReviewDecision, isRandomPaidRewardEvidence } from "../lib/aiFindingReview.ts";
import { sharedStatement } from "../lib/v2SharedDatabase.ts";

const finding = {
  category:"voice_chat",
  claim:"In-game lobby voice chat was added.",
  platform:"PC Steam",sourceId:"steam:news:1",
  sourceUrl:"https://store.steampowered.com/news/app/730/view/1",
  sourceType:"steam_news_api",sourceField:"Counter-Strike 2 Update",
  retrievedAt:"2026-12-05", publishedAt:"2025-07-02",
  supportingQuote:"Added in-game lobby voice chat and voice chat during Premier Pick/Ban phase.",
  status:"source_quote_matched_unreviewed",check:"quote_matched_supplied_source_not_claim_verified"
};
test("dated official-news claims must retain their publication year",()=>{
  const draft=reviewDraft(finding);
  assert.match(draft.claim,/2025/);
  assert.equal(validateReviewDecision(finding,"approved",draft.category,draft.claim),null);
  assert.equal(validateReviewDecision(finding,"approved","voice_chat",finding.claim),"missing_announcement_date");
});
test("loot box approval requires explicit randomized reward evidence",()=>{
  const regional={...finding,category:"loot_boxes",publishedAt:"2026-11-19",
    claim:"Players in Switzerland use an X-Ray Scanner.",
    supportingQuote:"Players in Switzerland will have an X-Ray Scanner tab in their Inventory. For those players, containers can only be opened via X-Ray Scanner."};
  const draft=reviewDraft(regional);
  assert.equal(draft.category,"purchases");
  assert.equal(validateReviewDecision(regional,"approved","loot_boxes",draft.claim),"random_reward_not_established");
  assert.equal(validateReviewDecision(regional,"approved","purchases",draft.claim),null);
  assert.equal(validateReviewDecision(regional,"approved","purchases",draft.claim.replace("Switzerland","another region")),"missing_region");
  assert.equal(isRandomPaidRewardEvidence("Opening a case grants a random reward."),true);
  assert.equal(isRandomPaidRewardEvidence("Opened container door on train map."),false);
});
test("unverified source cannot be approved, but can be rejected",()=>{
  const unsafe={...finding,status:"unverified"};
  assert.equal(validateReviewDecision(unsafe,"approved","voice_chat",reviewDraft(unsafe).claim),"unverified_source");
  assert.equal(validateReviewDecision(unsafe,"rejected",null,null),null);
  assert.equal(validateReviewDecision(finding,"approved","violence",reviewDraft(finding).claim),"unsupported_category_change");
});
test("review RPC is locked to fixed parameterized functions",()=>{
  const query=sharedStatement("rpc/ai_get_research_for_review",{p_run_id:8});
  assert.deepEqual(query.values,[8]);
  const decision=sharedStatement("rpc/ai_review_research_finding",{
    p_run_id:8,p_index:0,p_decision:"rejected",p_category:null,p_claim:null
  });
  assert.deepEqual(decision.values,[8,0,"rejected",null,null]);
  assert.match(decision.text,/public\.ai_review_research_finding/);
});

test("Stardew marriage description can be reclassified from mature themes to informational romance",()=>{
 const original={...finding,category:"mature_themes",sourceType:"steam_appdetails",
  sourceField:"about_the_game",sourceId:"steam:appdetails:about_the_game",
  publishedAt:undefined,
  supportingQuote:"Court and marry a partner to share your life on the farm with. There are 12 available bachelors and bachelorettes to woo."};
 const draft=reviewDraft(original);
 assert.equal(draft.category,"romance");
 assert.equal(validateReviewDecision(original,"approved","romance",draft.claim),null);
 assert.equal(validateReviewDecision(original,"approved","purchases",draft.claim),"unsupported_category_change");
 const sensitive={...original,supportingQuote:"This relationship includes coercion, abuse and sexual violence."};
 assert.equal(validateReviewDecision(sensitive,"approved","romance",draft.claim),"unsupported_category_change");
});
