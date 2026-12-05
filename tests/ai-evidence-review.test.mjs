import test from "node:test";
import assert from "node:assert/strict";
import { parseResearchFindings, safeResearchSource, checkResearchSource } from "../lib/aiEvidenceReview.ts";
const item = { category: "voice_chat", claim: "Voice chat is enabled for team communication", platform: "PC Steam", sourceUrl: "https://store.steampowered.com/app/730/CounterStrike_2/", supportingQuote: "Voice communication between teammates is supported during gameplay." };
test("structured research rejects malformed categories and claims", () => {
  assert.equal(parseResearchFindings({findings:[item]}).length,1);
  assert.equal(parseResearchFindings([item]).length,1);
  assert.equal(parseResearchFindings({findings:[{...item,category:"official_age_rating"}]}).length,0);
  assert.equal(parseResearchFindings({findings:"oops"}).length,0);
});
test("source allowlist blocks redirects and untrusted domains", () => {
  assert.equal(safeResearchSource("https://127.0.0.1/"),null);
  assert.equal(safeResearchSource("https://evil.example/"),null);
  assert.equal(safeResearchSource("http://store.steampowered.com/app/730"),null);
  assert.equal(safeResearchSource("https://store.steampowered.com.evil.example/app/730"),null);
  assert.ok(safeResearchSource(item.sourceUrl));
});
test("quote match is not automatically treated as a verified claim", async () => {
  const fake = async () => new Response("<p>Voice communication between teammates is supported during gameplay.</p>",{headers:{"content-type":"text/html"}});
  const result = await checkResearchSource(item, fake);
  assert.equal(result.status,"source_quote_matched_unreviewed");
});
test("generic sources and unmatched quotations remain unverified", async () => {
  const fake = async () => new Response("<p>Store home page</p>",{headers:{"content-type":"text/html"}});
  const result = await checkResearchSource(item, fake);
  assert.equal(result.status,"unverified");
  assert.equal(result.check,"quote_not_found");
});
