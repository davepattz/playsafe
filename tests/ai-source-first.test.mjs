import test from "node:test";
import assert from "node:assert/strict";
import { steamResearchDocuments, validateSourceFirstFindings } from "../lib/aiSourceFirst.ts";

const data = {
  name: "Example",
  short_description: "Compete with friends in online matches and cooperate as a team.",
  categories: [{ id: 9, description: "Co-op" }, { id: 49, description: "PvP" }, { id: 51, description: "In-Game Voice Chat" }],
  detailed_description: "<p>Teamwork and cooperation are essential for winning rounds.</p>"
};
const docs = steamResearchDocuments(730, data, "2026-12-05T00:00:00.000Z");
const base = {
  category: "voice_chat", claim: "In-game voice chat is listed among Steam's features for this game.",
  platform: "PC Steam", sourceId: "steam:appdetails:categories", quote: "In-Game Voice Chat"
};
test("source documents contain only known Steam fields with fixed provenance", () => {
  assert.ok(docs.length >= 2);
  assert.ok(docs.every(doc => doc.url.includes("/api/appdetails?appids=730&")));
  assert.ok(docs.every(doc => doc.provenance === "steam_appdetails"));
  assert.ok(!docs.some(doc => doc.text.includes("<p>")));
});
test("source-first findings must reference a real supplied field and exact quote", () => {
  const valid = validateSourceFirstFindings({ findings: [base] }, docs);
  assert.equal(valid[0].status, "source_quote_matched_unreviewed");
  assert.equal(valid[0].sourceField, "categories");
  assert.equal(valid[0].sourceUrl, docs[0].url);
  const fabricated = validateSourceFirstFindings({ findings: [{ ...base, quote: "Supports proximity chat at all times" }] }, docs);
  assert.equal(fabricated[0].status, "unverified");
  assert.equal(fabricated[0].check, "quote_not_in_supplied_source");
  const unknown = validateSourceFirstFindings({ findings: [{ ...base, sourceId: "steam:external:fake" }] }, docs);
  assert.equal(unknown[0].status, "unverified");
  assert.equal(unknown[0].sourceUrl, "");
});
test("do not allow invented categories, user URLs or different platforms", () => {
  assert.equal(validateSourceFirstFindings({findings:[{ ...base, category: "age_rating" }]}, docs).length, 0);
  assert.equal(validateSourceFirstFindings({findings:[{ ...base, platform: "Xbox" }]}, docs).length, 0);
  assert.equal(validateSourceFirstFindings({findings:[{ ...base, sourceUrl:"https://evil.test/" }]},docs)[0].sourceUrl, docs[0].url);
});
test("no source documents means no validated candidate matches", () => {
  const result = validateSourceFirstFindings([base], []);
  assert.equal(result[0].status, "unverified");
});
