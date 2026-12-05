import test from "node:test";
import assert from "node:assert/strict";
import { detectEvidenceGaps, matchEvidenceGaps } from "../lib/aiResearchGaps.ts";
import { steamResearchDocuments } from "../lib/aiSourceFirst.ts";

test("questions describe gaps rather than asserting absent features", () => {
  const docs = steamResearchDocuments(730,{ categories:[{description:"Multi-player"},{description:"In-App Purchases"}] });
  const gaps = detectEvidenceGaps(docs);
  assert.ok(gaps.some(g => g.category === "voice_chat"));
  assert.ok(gaps.some(g => g.category === "communication_controls"));
  assert.equal(gaps.find(g => g.category === "purchases")?.sourceSignal,"basic_feature_only");
  assert.ok(gaps.every(g => !g.question.toLowerCase().includes("does not support")));
});
test("explicit voice chat category avoids repeating basic availability, but still checks controls", () => {
  const docs = steamResearchDocuments(730, { categories:[{description:"In-Game Voice Chat"}] });
  const gaps = detectEvidenceGaps(docs);
  assert.ok(!gaps.some(g => g.category === "voice_chat"));
  assert.ok(gaps.some(g => g.category === "communication_controls"));
});
test("dated news evidence leads are exact excerpts and remain manual-review-only", () => {
  const docs = [{
    id:"steam:news:1234567890123456701",
    url:"https://store.steampowered.com/news/app/730/view/1234567890123456701",
    provenance:"steam_news_api", field:"CS2 update", publishedAt:"2025-07-15", retrievedAt:"2026-12-05",
    text:"Counter-Strike 2 received an update. Added in-game lobby voice chat and voice chat during Premier Pick/Ban phase. This information describes the game as of the announcement date."
  }];
  const gaps=detectEvidenceGaps([]);
  const leads=matchEvidenceGaps(docs,gaps);
  assert.ok(leads.some(x=>x.category==="voice_chat" && x.excerpt.includes("voice chat")));
  assert.ok(leads.every(x=>x.status==="needs_manual_review" && x.publishedAt==="2025-07-15"));
  assert.equal(matchEvidenceGaps([{...docs[0],provenance:"steam_appdetails"}],gaps).length,0);
});
