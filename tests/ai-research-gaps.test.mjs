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

test("unrelated words containing rent do not create purchase leads", () => {
  const docs = [{
    id:"steam:news:1", url:"https://store.steampowered.com/news/app/730/view/1",
    provenance:"steam_news_api", field:"Update", publishedAt:"2026-10-14",
    retrievedAt:"2026-12-05",
    text:"Fixed a case where different keyboard settings affected current player movements and camera controls. Improved the game's rendering performance without changing shop systems."
  }];
  assert.equal(matchEvidenceGaps(docs,detectEvidenceGaps([])).length,0);
});
test("regional X-Ray source evidence explicitly retains Switzerland restriction", () => {
  const docs = [{
    id:"steam:news:2",url:"https://store.steampowered.com/news/app/730/view/2",
    provenance:"steam_news_api",field:"Update",publishedAt:"2026-11-19",retrievedAt:"2026-12-05",
    text:"Players in Switzerland will have an X-Ray Scanner tab in their Inventory. For those players, containers can only be opened via X-Ray Scanner."
  }];
  const leads=matchEvidenceGaps(docs,detectEvidenceGaps([]));
  assert.ok(leads.some(x=>x.category==="purchases"));
  assert.ok(leads.every(x=>x.regionalContext==="Switzerland-only feature described in source"));
});
