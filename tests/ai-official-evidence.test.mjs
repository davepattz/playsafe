import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fetchOfficialResearchDocuments, excludeAlreadyCoveredFindings, officialEvidenceLeads } from "../lib/aiOfficialDocuments.ts";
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
    return new Response("<html><body><h1>CS2 - Communication Penalties</h1><p>Accounts with communication penalties cannot communicate with other users via voice or text chat unless manually unmuted; other players may manually unmute them from the scoreboard. More information about Counter-Strike 2 communication and game safety is available here.</p></body></html>", { headers: { "content-type": "text/html" } });
  };
  const result = await fetchOfficialResearchDocuments(730, fake);
  assert.equal(visited.length, 3);
  assert.ok(visited.every(url => url.startsWith("https://help.steampowered.com/en/faqs/view/")));
  assert.equal(result.documents.length, 1);
  assert.equal(result.sourceChecks.filter(check => check.reason === "article_body_missing").length, 2);
  assert.ok(result.documents.every(doc => doc.provenance === "steam_support"));
  assert.equal(result.sourceChecks[0].status, "retrieved");
  assert.ok(result.sourceChecks[0].preview.includes("Communication Penalties"));
  assert.ok(result.sourceChecks[0].length > 180);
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
  assert.ok(result.sourceChecks.every(check => check.reason === "too_short" && check.preview.includes("javascript required")));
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

test("Workshop mention in Steam description is already covered", () => {
  const docs = steamResearchDocuments(730, { about_the_game: "An upgrade to the Community Workshop lets users create content." });
  const input = validateSourceFirstFindings({ findings: [
    { category: "ugc", claim: "The game includes improved community workshop tools", platform: "PC Steam", sourceId: "steam:appdetails:about_the_game", quote: "Community Workshop lets users create content" }
  ] }, docs);
  assert.equal(excludeAlreadyCoveredFindings(input, docs).findings.length, 0);
});
test("exact support evidence leads are held for manual review even when AI misses them", () => {
  const docs = [{
    id: "steam:support:cs2_communication", url: "https://help.steampowered.com/en/faqs/view/example",
    provenance: "steam_support", field: "CS2 - Communication Penalties", retrievedAt: "2026-12-05",
    text: "Counter-Strike 2 accounts with communication penalties are muted by default and cannot communicate via voice or text chat unless they are manually unmuted from the scoreboard."
  }];
  const leads = officialEvidenceLeads(docs);
  assert.equal(leads.length, 2);
  assert.ok(leads.every(lead => lead.reviewStatus === "needs_manual_review"));
  assert.ok(leads[0].excerpt.includes("voice or text chat"));
  assert.equal(officialEvidenceLeads(steam).length, 0);
});

test("Steam Support navigation shell is rejected even when title mentions CS2 communication penalties", async () => {
  const navigation = "<html><title>Steam Support :: CS2 - Communication Penalties</title><body>" +
    "Sign in Store Home Discovery Queue Wishlist Points Shop News Charts Community Home Discussions Workshop Market Broadcasts About Support Change language Get the Steam Mobile App View desktop website. ".repeat(5) +
    "</body></html>";
  const result = await fetchOfficialResearchDocuments(730, async () =>
    new Response(navigation, { headers: { "content-type": "text/html" } }));
  assert.equal(result.documents.length, 0);
  assert.ok(result.sourceChecks.every(check => check.reason === "article_body_missing"));
  assert.ok(result.sourceChecks[0].preview.includes("Steam Support"));
});

test("new Gemini romance from Steam description is classified as already covered by PlaySafe",()=>{
  const docs=steamResearchDocuments(413150,{
    about_the_game:"Court and marry a partner to share your life on the farm with. There are 12 bachelors and bachelorettes to woo."
  });
  const extracted=validateSourceFirstFindings({findings:[{
    category:"romance",claim:"Characters can court and marry on the farm.",
    platform:"PC Steam",sourceId:"steam:appdetails:about_the_game",
    quote:"Court and marry a partner to share your life on the farm with."
  }]},docs);
  const output=excludeAlreadyCoveredFindings(extracted,docs);
  assert.equal(output.findings.length,0);
  assert.deepEqual(output.alreadyCovered,[{category:"romance",sourceId:"steam:appdetails:about_the_game"}]);
});
test("new romance evidence without deterministic description coverage remains reviewable",()=>{
  const docs=steamResearchDocuments(444444,{
    about_the_game:"Discover a beautiful world with characters and adventures. Friendly players can explore a vibrant village."
  });
  const candidate={
    category:"romance",claim:"Romantic relationships can develop.",
    platform:"PC Steam",sourceId:"steam:appdetails:about_the_game",
    quote:"Friendly players can explore a vibrant village."
  };
  const parsed=validateSourceFirstFindings({findings:[candidate]},docs);
  assert.equal(excludeAlreadyCoveredFindings(parsed,docs).findings.length,1);
});

test("Fields of Mistria research #11: existing customisation and exploration gameplay are already covered",()=>{
 const docs=steamResearchDocuments(2142790,{
   about_the_game:"Customize your character , home and farm to suit your style! Battle foes and discover treasures as you explore ancient ruins. Find your ideal match and start a family with one of 12 marriage candidates"
 });
 const findings=validateSourceFirstFindings({findings:[
   { category:"positive_gameplay",
     claim:"Players can customize their character, home, and farm.",
     platform:"PC Steam",sourceId:"steam:appdetails:about_the_game",
     quote:"Customize your character , home and farm to suit your style!" },
   { category:"positive_gameplay",
     claim:"Players can battle foes and discover treasures as they explore ancient ruins.",
     platform:"PC Steam",sourceId:"steam:appdetails:about_the_game",
     quote:"Battle foes and discover treasures as you explore ancient ruins" },
   { category:"romance",claim:"Players can start a family with marriage candidates.",
     platform:"PC Steam",sourceId:"steam:appdetails:about_the_game",
     quote:"Find your ideal match and start a family with one of 12 marriage candidates" }
 ]},docs);
 assert.equal(findings.length,3);
 assert.ok(findings.every(item=>item.status==="source_quote_matched_unreviewed"));
 const result=excludeAlreadyCoveredFindings(findings,docs);
 assert.equal(result.findings.length,0);
 assert.deepEqual(result.alreadyCovered.map(({category})=>category),[
   "positive_gameplay","positive_gameplay","romance"
 ]);
});
test("unmatched positive-feature wording still enters manual review instead of broad keyword suppression",()=>{
 const docs=steamResearchDocuments(123456,{
   about_the_game:"Visit a quiet town and spend time with its residents. Learn the history of the village by speaking with the local baker."
 });
 const findings=validateSourceFirstFindings({findings:[{
   category:"positive_gameplay",claim:"Players learn about a village by speaking with its local baker.",
   platform:"PC Steam",sourceId:"steam:appdetails:about_the_game",
   quote:"Learn the history of the village by speaking with the local baker."
 }]},docs);
 assert.equal(findings[0].status,"source_quote_matched_unreviewed");
 assert.equal(excludeAlreadyCoveredFindings(findings,docs).findings.length,1);
});
test("positive findings from official news aren't dismissed based on Steam's unrelated gameplay chips",()=>{
 const docs=steamResearchDocuments(2142790,{about_the_game:"Customize your character to suit your style."});
 const item={
   category:"positive_gameplay",sourceType:"steam_news_api",sourceField:"Update",
   supportingQuote:"New customisation options were added.",status:"source_quote_matched_unreviewed",
   claim:"New customisation options were added.",sourceId:"steam:news:123"
 };
 assert.equal(excludeAlreadyCoveredFindings([item],docs).findings.length,1);
});
test("unverified AI positive gameplay claims stay out of review while remaining visible in diagnostics",()=>{
 const docs=steamResearchDocuments(2142790,{about_the_game:"Customize your character to suit your style."});
 const item={
   category:"positive_gameplay",sourceType:"steam_appdetails",sourceField:"about_the_game",
   supportingQuote:"Customize your character to suit your style.",
   status:"unverified",sourceId:"steam:appdetails:about_the_game"
 };
 const result=excludeAlreadyCoveredFindings([item],docs);
 assert.equal(result.findings.length,0);
 assert.equal(result.alreadyCovered.length,0);
 assert.equal(result.coverageDecisions[0].coverage,"unverified");
});

test("Baldur's Gate 3 research #12 does not relabel content-display settings and Twitch integrations as positive gameplay", () => {
 const docs = steamResearchDocuments(1086940, {
  about_the_game:"Baldur’s Gate 3 has 3 different levels of streamer-friendly customisation. You can disable nudity and explicit content separately (or together). and you can enable Twitch integration to interact directly with your audience, just as we do at our Panel From Hell showcases! Whoever you choose to be, adventure, loot, battle and romance your way across the Forgotten Realms and beyond.",
  content_descriptors:{notes:"It contains General Mature Content, and may include Nudity or Sexual Content."}
 });
 const findings = validateSourceFirstFindings({findings:[
  {category:"positive_gameplay",claim:"Three streamer settings allow nudity and explicit content to be hidden.",
   platform:"PC Steam",sourceId:"steam:appdetails:about_the_game",
   quote:"Baldur’s Gate 3 has 3 different levels of streamer-friendly customisation. You can disable nudity and explicit content separately (or together)"},
  {category:"positive_gameplay",claim:"Players can enable Twitch integration to interact with an audience.",
   platform:"PC Steam",sourceId:"steam:appdetails:about_the_game",
   quote:"and you can enable Twitch integration to interact directly with your audience, just as we do at our Panel From Hell showcases!"},
  {category:"mature_themes",claim:"The game contains general mature content, nudity, or sexual content.",
   platform:"PC Steam",sourceId:"steam:appdetails:content_descriptors.notes",
   quote:"It contains General Mature Content, and may include Nudity or Sexual Content."},
  {category:"romance",claim:"Baldur's Gate 3 includes romance in its adventure.",
   platform:"PC Steam",sourceId:"steam:appdetails:about_the_game",
   quote:"Whoever you choose to be, adventure, loot, battle and romance your way across the Forgotten Realms and beyond."}
 ]},docs);
 assert.ok(findings.every(f=>f.status==="source_quote_matched_unreviewed"));
 const result=excludeAlreadyCoveredFindings(findings,docs);
 assert.deepEqual(result.notPositiveGameplay,[
  {category:"positive_gameplay",sourceId:"steam:appdetails:about_the_game",reason:"content_display_settings"},
  {category:"positive_gameplay",sourceId:"steam:appdetails:about_the_game",reason:"streaming_audience_integration"}
 ]);
 assert.deepEqual(result.alreadyCovered,[
  {category:"mature_themes",sourceId:"steam:appdetails:content_descriptors.notes"},
  {category:"romance",sourceId:"steam:appdetails:about_the_game"}
 ]);
 assert.equal(result.findings.length,0);
});
test("Steam mature-content note is only deduplicated for source-matched content-descriptor evidence",()=>{
 const docs=steamResearchDocuments(1086940,{content_descriptors:{notes:"It contains General Mature Content, and may include Nudity or Sexual Content."}});
 const note=validateSourceFirstFindings({findings:[{
  category:"mature_themes",claim:"The developer discloses general mature content.",platform:"PC Steam",
  sourceId:"steam:appdetails:content_descriptors.notes",
  quote:"It contains General Mature Content, and may include Nudity or Sexual Content."
 }]},docs)[0];
 assert.deepEqual(excludeAlreadyCoveredFindings([note],docs).alreadyCovered,[{
  category:"mature_themes",sourceId:"steam:appdetails:content_descriptors.notes"
 }]);
 assert.equal(excludeAlreadyCoveredFindings([{...note,sourceType:"steam_news_api",sourceField:"Update"}],docs).findings.length,1);
 assert.equal(excludeAlreadyCoveredFindings([{...note,status:"unverified"}],docs).findings.length,0);
 assert.equal(excludeAlreadyCoveredFindings([{...note,sourceField:"about_the_game"}],docs).findings.length,1);
});
test("genuine positive gameplay, ambiguous quotes and official update notes remain eligible for review",()=>{
 const docs=steamResearchDocuments(2142790,{about_the_game:"Work together to solve puzzles. The streamer settings are only available during a live Twitch broadcast."});
 const good=validateSourceFirstFindings({findings:[{
  category:"positive_gameplay",claim:"Players can cooperate to solve puzzles.",
  platform:"PC Steam",sourceId:"steam:appdetails:about_the_game",quote:"Work together to solve puzzles."
 }]},docs)[0];
 const streaming={...good,supportingQuote:"The streamer settings are only available during a live Twitch broadcast."};
 const news={...good,sourceType:"steam_news_api",supportingQuote:"Twitch integration lets the audience vote in real time."};
 const unmatched={...good,status:"unverified",supportingQuote:"Twitch integration lets the audience vote in real time."};
 const result=excludeAlreadyCoveredFindings([good,streaming,news,unmatched],docs);
 assert.equal(result.notPositiveGameplay.length,0);
 assert.equal(result.findings.some(item=>item===news),true);
 assert.equal(result.findings.some(item=>item===unmatched),false);
 assert.equal(result.coverageDecisions.find(item=>item.finding===unmatched)?.coverage,"unverified");
 assert.equal(result.alreadyCovered.length,1);
});

test("audit preserves individually classified claims sharing the same Steam source ID",()=>{
 const docs=steamResearchDocuments(1086940,{
  about_the_game:"Baldur’s Gate 3 has 3 different levels of streamer-friendly customisation. You can disable nudity and explicit content separately (or together). and you can enable Twitch integration to interact directly with your audience, just as we do at our Panel From Hell showcases! Whoever you choose to be, adventure, loot, battle and romance your way across the Forgotten Realms and beyond.",
  content_descriptors:{notes:"It contains General Mature Content, and may include Nudity or Sexual Content."}
 });
 const extracted=validateSourceFirstFindings({findings:[
   {category:"romance",claim:"The game features romance as part of its adventure.",
    platform:"PC Steam",sourceId:"steam:appdetails:about_the_game",
    quote:"Whoever you choose to be, adventure, loot, battle and romance your way across the Forgotten Realms and beyond."},
   {category:"positive_gameplay",claim:"Streamers can control the display of explicit content.",
    platform:"PC Steam",sourceId:"steam:appdetails:about_the_game",
    quote:"Baldur’s Gate 3 has 3 different levels of streamer-friendly customisation. You can disable nudity and explicit content separately (or together)"},
   {category:"positive_gameplay",claim:"Twitch audience integration is available.",
    platform:"PC Steam",sourceId:"steam:appdetails:about_the_game",
    quote:"and you can enable Twitch integration to interact directly with your audience, just as we do at our Panel From Hell showcases!"},
   {category:"mature_themes",claim:"The Steam developer notes general mature content.",
    platform:"PC Steam",sourceId:"steam:appdetails:content_descriptors.notes",
    quote:"It contains General Mature Content, and may include Nudity or Sexual Content."}
 ]},docs);
 const audit=excludeAlreadyCoveredFindings(extracted,docs);
 assert.equal(extracted.length,4);
 assert.deepEqual(audit.coverageDecisions.map(({coverage})=>coverage),[
   "already_covered","misclassified","misclassified","already_covered"
 ]);
 assert.equal(audit.findings.length,0);
 assert.equal(audit.notPositiveGameplay.length,2);
 assert.equal(audit.alreadyCovered.length,2);
 assert.ok(audit.coverageDecisions.every((decision,i)=>decision.finding===extracted[i]));
});
test("audit keeps unmatched quotes unverified rather than calling them already covered",()=>{
 const docs=steamResearchDocuments(413150,{about_the_game:"Court and marry a partner to share your life on the farm."});
 const extracted=validateSourceFirstFindings({findings:[{
   category:"romance",claim:"Court and marry a partner in Stardew Valley.",
   platform:"PC Steam",sourceId:"steam:appdetails:about_the_game",
   quote:"This is a made-up phrase that does not appear in the source."
 }]},docs);
 const audit=excludeAlreadyCoveredFindings(extracted,docs);
 assert.equal(audit.coverageDecisions[0].coverage,"unverified");
 assert.equal(audit.alreadyCovered.length,0);
 assert.equal(audit.findings.length,0);
 assert.deepEqual(excludeAlreadyCoveredFindings([],docs).coverageDecisions,[]);
});
test("research v5 separates extraction and comparison, retains existing approved-only review write path",()=>{
 const fs=readFileSync(new URL("../lib/geminiResearch.ts",import.meta.url),"utf8");
 const api=readFileSync(new URL("../app/api/dev/ai/route.ts",import.meta.url),"utf8");
 const inspector=readFileSync(new URL("../app/dev/ai/AiInspector.tsx",import.meta.url),"utf8");
 assert.match(fs,/Extract up to 12 relevant safety and positive-gameplay evidence/);
 assert.match(fs,/identifiedEvidence: validated/);
 assert.match(fs,/coverageComparison: \{/);
 assert.match(fs,/findings, alreadyCovered, notPositiveGameplay, parseStatus/);
 assert.match(api,/p_findings: research\.findings/);
 assert.match(api,/source_extraction_coverage_comparison_v6/);
 assert.match(inspector,/Extraction and coverage comparison/);
 assert.match(inspector,/No evidence was extracted by Gemini/);
});

test("short Steam categories verify by full discrete label, never by partial text or invented label",()=>{
 const docs=steamResearchDocuments(1086940,{
   categories:[{description:"Online Co-op"},{description:"Single-player"},{description:"Steam Achievements"}]
 });
 const entries=[
   ["Online Co-op","source_quote_matched_unreviewed"],
   ["online co-op","source_quote_matched_unreviewed"],
   ["Co-op","unverified"],
   ["Online Co-op Extra","unverified"],
   ["Online Co-op; Single-player","unverified"],
   ["Invented Label","unverified"]
 ];
 for(const [quote,status] of entries){
   const result=validateSourceFirstFindings({findings:[{
     category:"online",claim:"Online cooperative play is available.",platform:"PC Steam",
     sourceId:"steam:appdetails:categories",quote
   }]},docs);
   assert.equal(result[0].status,status,quote);
 }
 const short=validateSourceFirstFindings({findings:[{
   category:"online",claim:"Online cooperative play is available.",platform:"PC Steam",
   sourceId:"steam:appdetails:about_the_game",quote:"Online Co-op"
 }]},[{...docs[0],id:"steam:appdetails:about_the_game",field:"about_the_game"}]);
 assert.equal(short[0].status,"unverified");
});
test("BG3 identified evidence separates covered romance, mature themes and online co-op from unverified claims",()=>{
 const docs=steamResearchDocuments(1086940,{
   about_the_game:"Whoever you choose to be, adventure, loot, battle and romance your way across the Forgotten Realms and beyond. What becomes of them is up to you, as you enter real, vibrant relationships with those you meet along the way. Will you allow love to shape your actions?",
   categories:[{description:"Online Co-op"},{description:"Single-player"}],
   content_descriptors:{notes:"It contains General Mature Content, and may include Nudity or Sexual Content."}
 });
 const extracted=validateSourceFirstFindings({findings:[
   {category:"online",claim:"The game features online co-op multiplayer support.",platform:"PC Steam",
    sourceId:"steam:appdetails:categories",quote:"Online Co-op"},
   {category:"romance",claim:"The game describes romance across the Forgotten Realms.",platform:"PC Steam",
    sourceId:"steam:appdetails:about_the_game",quote:"Whoever you choose to be, adventure, loot, battle and romance your way across the Forgotten Realms and beyond."},
   {category:"romance",claim:"Players can form relationships and love can influence their decisions.",platform:"PC Steam",
    sourceId:"steam:appdetails:about_the_game",quote:"What becomes of them is up to you, as you enter real, vibrant relationships with those you meet along the way. Will you allow love to shape your actions?"},
   {category:"mature_themes",claim:"General mature content is disclosed.",platform:"PC Steam",
    sourceId:"steam:appdetails:content_descriptors.notes",quote:"It contains General Mature Content, and may include Nudity or Sexual Content."},
   {category:"online",claim:"A fabricated online chat option exists.",platform:"PC Steam",
    sourceId:"steam:appdetails:categories",quote:"Online voice chat enabled"}
 ]},docs);
 assert.equal(extracted.length,5);
 assert.deepEqual(extracted.map(f=>f.status),[
   "source_quote_matched_unreviewed","source_quote_matched_unreviewed","source_quote_matched_unreviewed","source_quote_matched_unreviewed","unverified"
 ]);
 const audit=excludeAlreadyCoveredFindings(extracted,docs);
 assert.deepEqual(audit.coverageDecisions.map(x=>x.coverage),[
   "already_covered","already_covered","already_covered","already_covered","unverified"
 ]);
 assert.equal(audit.findings.length,0);
 assert.equal(audit.alreadyCovered.length,4);
});
test("new verified source claims remain reviewable and unverified ones stay diagnostic-only",()=>{
 const docs=steamResearchDocuments(123456,{about_the_game:"Players can inspect and annotate a map of the harbour."});
 const extracted=validateSourceFirstFindings({findings:[
   {category:"positive_gameplay",claim:"Players can inspect and annotate a map of the harbour.",platform:"PC Steam",
    sourceId:"steam:appdetails:about_the_game",quote:"Players can inspect and annotate a map of the harbour."},
   {category:"romance",claim:"An unsupported relationship mechanic was inferred.",platform:"PC Steam",
    sourceId:"steam:appdetails:about_the_game",quote:"Romance with every character is possible"}
 ]},docs);
 const audit=excludeAlreadyCoveredFindings(extracted,docs);
 assert.equal(audit.findings.length,1);
 assert.equal(audit.findings[0].status,"source_quote_matched_unreviewed");
 assert.equal(audit.coverageDecisions[1].coverage,"unverified");
});
