import test from "node:test";
import assert from "node:assert/strict";
import { fetchOfficialResearchDocuments, excludeAlreadyCoveredFindings } from "../lib/aiOfficialDocuments.ts";
import { steamResearchDocuments, validateSourceFirstFindings } from "../lib/aiSourceFirst.ts";

const appId = 730;
const steam = steamResearchDocuments(appId, {
  categories: [{ description: "Multi-player" }, { description: "In-App Purchases" }],
  content_descriptors: { notes: "Includes intense violence and blood." },
  about_the_game: "This game has objective-based competitive gameplay."
}, "2026-12-05T00:00:00.000Z");

test("support adapter only requests fixed CS2 steam support URLs and retains provenance", async () => {
  const visited = [];
  const fake = async url => {
    visited.push(url);
    return new Response("<html><body><h1>CS2 - Communication Penalties</h1><p>Counter-Strike 2 players can be muted by default for communication penalties involving voice and text chat in online matches, and other players may manually unmute them from the scoreboard. More information about Counter-Strike 2 communication and game safety is available here.</p></body></html>", { headers: { "content-type": "text/html" } });
  };
  const result = await fetchOfficialResearchDocuments(730, fake);
  assert.equal(visited.length, 3);
  assert.ok(visited.every(url => url.startsWith("https://help.steampowered.com/en/faqs/view/")));
  assert.equal(result.documents.length, 3);
  assert.ok(result.documents.every(doc => doc.provenance === "steam_support"));
  const finding = {
    category: "communication_controls", claim: "Players may unmute accounts from the match scoreboard.",
    platform: "PC Steam", sourceId: "steam:support:cs2_communication",
    quote: "other players may manually unmute them from the scoreboard"
  };
  const parsed = validateSourceFirstFindings({ findings: [finding] }, [...steam, ...result.documents]);
  assert.equal(parsed[0].status, "source_quote_matched_unreviewed");
  assert.equal(parsed[0].sourceType, "steam_support");
});
test("unsupported games never request external support", async () => {
  const result = await fetchOfficialResearchDocuments(123456, async () => { throw new Error("unexpected"); });
  assert.deepEqual(result, { documents: [], sourceChecks: [] });
});
test("unavailable support pages do not produce evidence", async () => {
  const result = await fetchOfficialResearchDocuments(730, async () => new Response("<html>javascript required</html>", { headers: { "content-type": "text/html" } }));
  assert.equal(result.documents.length, 0);
  assert.ok(result.sourceChecks.every(check => check.status === "unusable"));
});
test("known Steam feature confirmations are excluded while new support claims remain", () => {
  const result = validateSourceFirstFindings({ findings: [
    { category: "purchases", claim: "Purchases are listed as a feature", platform: "PC Steam", sourceId: "steam:appdetails:categories", quote: "In-App Purchases" },
    { category: "violence", claim: "Includes violence and blood", platform: "PC Steam", sourceId: "steam:appdetails:content_descriptors.notes", quote: "Includes intense violence and blood." }
  ]}, steam);
  const filtered = excludeAlreadyCoveredFindings(result, steam);
  assert.equal(filtered.findings.length, 0);
  assert.equal(filtered.alreadyCovered.length, 2);
  const extra = { ...result[0], sourceType: "steam_support", category: "purchases" };
  assert.equal(excludeAlreadyCoveredFindings([extra], steam).findings.length, 1);
});
