import test from "node:test";
import assert from "node:assert/strict";
import { extractValveBlogArticle, getValveBlogDocument, parseSteamNewsItems, getSteamNewsDocuments, steamNewsWindows, inspectSteamNewsItems, cleanSteamNewsText } from "../lib/aiOfficialNews.ts";
import { validateSourceFirstFindings } from "../lib/aiSourceFirst.ts";

const legacy = "We take feedback about communication abuse seriously, and in the past we've shipped settings that let customers control their exposure to other players' avatars, names, and voice/text chat. (You can find these in Settings->Game->Communication and on the scoreboard). The settings are useful, but they have the downside of squelching communication indiscriminately. Players can choose to manually unmute other users and this default mute system helps manage abusive chat reports. As always, you can send feedback to Valve.";
test("extract publisher article body and reject title-only navigation shells", () => {
  assert.equal(extractValveBlogArticle("<title>Squelching the Noise</title><nav>Store Community Help</nav>"), null);
  const text = extractValveBlogArticle("<html><article><p>" + legacy + "</p></article></html>");
  assert.ok(text?.includes("voice/text chat"));
  assert.ok(!text?.includes("<html>"));
});
test("legacy blog source is clearly historical and exact quote remains unreviewed", async () => {
  const fake = async url => {
    assert.equal(url, "https://blog.counter-strike.net/2020/02/28450/");
    return new Response("<article>" + legacy + "</article>", { headers: { "content-type": "text/html" } });
  };
  const result = await getValveBlogDocument(730, fake);
  assert.equal(result.documents.length, 1);
  assert.equal(result.documents[0].publishedAt, "2020-02-06");
  assert.equal(result.documents[0].applicability, "historical_legacy_game");
  const findings = validateSourceFirstFindings({ findings: [{
    category: "communication_controls", platform: "PC Steam", sourceId: result.documents[0].id,
    claim: "Valve described settings for communication controls in its 2020 CS:GO blog post.",
    quote: "voice/text chat. (You can find these in Settings->Game->Communication and on the scoreboard)"
  }] }, result.documents);
  assert.equal(findings[0].status, "source_quote_matched_unreviewed");
  assert.equal(findings[0].applicability, "historical_legacy_game");
  const unsafe = validateSourceFirstFindings({ findings: [{
    category: "communication_controls", platform: "PC Steam", sourceId: result.documents[0].id,
    claim: "Counter-Strike 2 currently supports these communication muting controls.",
    quote: "voice/text chat. (You can find these in Settings->Game->Communication and on the scoreboard)"
  }] }, result.documents);
  assert.equal(unsafe[0].status, "unverified");
  assert.equal(unsafe[0].check, "historical_source_not_current_evidence");
});
test("published Steam news must match game app and relevant official announcement fields", () => {
  const item = { gid:"1234567890123456789", feedname: "steam_community_announcements", title:"Counter-Strike 2 Update",
    contents:"When players open a Kilowatt case with a key, they may rent the entire collection for one week instead of keeping a weapon from the case. More details about the updated game mechanics are provided in this update.",
    url:"https://store.steampowered.com/news/app/730/view/1234567890123456789", date:1717000000 };
  const payload = {appnews:{appid:730, newsitems:[item]}};
  const docs = parseSteamNewsItems(payload, 730, "2026-12-05");
  assert.equal(docs.length,1);
  assert.equal(docs[0].provenance,"steam_news_api");
  assert.equal(docs[0].applicability,"current_game_news");
  assert.equal(parseSteamNewsItems(payload, 999, "2026-12-05").length,0);
  assert.equal(parseSteamNewsItems({appnews:{appid:730,newsitems:[{...item,feedname:"gaming_news"}]}},730,"2026-12-05").length,0);
  assert.equal(parseSteamNewsItems({appnews:{appid:730,newsitems:[{...item,url:"https://evil.example/news"}]}},730,"2026-12-05").length,0);
});
test("Steam news endpoint is bounded and does not allow model-supplied URLs", async () => {
  let fetched = "";
  const result = await getSteamNewsDocuments(730, async (url, options) => {
    fetched = url;
    assert.equal(options.redirect, "error");
    return new Response(JSON.stringify({appnews:{appid:730,newsitems:[]}}),{headers:{"content-type":"application/json"}});
  });
  assert.ok(fetched.startsWith("https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=730"));
  assert.equal(result.documents.length,0);
  assert.equal(result.sourceChecks[0].reason,"no_relevant_news");
  assert.equal(result.sourceChecks.length, 3);
  assert.equal(steamNewsWindows(1234).length, 1);
  assert.equal((await getValveBlogDocument(999, async () => { throw new Error("unexpected"); })).documents.length,0);
});

test("bounded 2025/2024 announcement windows discover relevant older official posts and deduplicate", async () => {
  const visited = [];
  const voice = { gid:"1234567890123456701", feedname:"steam_announce/1000",
    title:"Counter-Strike 2 Update", date: 1752600000,
    contents:"Added in-game lobby voice chat and voice chat during Premier Pick/Ban phase. This update also included a variety of bug fixes and improvements to the competitive experience.",
    url:"https://store.steampowered.com/news/app/730/view/1234567890123456701" };
  const cases = { gid:"1234567890123456702", feedname:"steam_community_announcements",
    title:"Counter-Strike 2 Update", date: 1717000000,
    contents:"When a player opens a weapon case with a key, the player can rent the complete collection of weapons for one week rather than permanently keeping a random item from the case.",
    url:"https://store.steampowered.com/news/app/730/view/1234567890123456702" };
  const result = await getSteamNewsDocuments(730, async (url) => {
    visited.push(url);
    const date = new URL(url).searchParams.get("enddate");
    const posts = date === String(Math.floor(Date.parse("2025-08-01T00:00:00Z")/1000)) ?
      [voice] : date ? [cases] : [voice];
    return new Response(JSON.stringify({appnews:{appid:730,newsitems:posts}}),
      { headers:{"content-type":"application/json"} });
  });
  assert.equal(visited.length, 3);
  assert.ok(visited.every(url => new URL(url).searchParams.get("count") === "50"));
  assert.deepEqual(result.documents.map(d => d.id).sort(), ["steam:news:"+voice.gid,"steam:news:"+cases.gid]);
  assert.equal(result.sourceChecks.length, 3);
  assert.ok(result.documents.some(d => d.text.includes("Premier Pick/Ban")));
  assert.ok(result.documents.every(d => d.publishedAt));
});
test("reject unrelated app links, fake feed names, and Steam URLs for other games", () => {
  const record = {gid:"1234567890123456701", feedname:"steam_announce/1000", title:"Update",
    date:1752600000, contents:"Added lobby voice chat and voice chat in Premier competitive matches for all players in the PC game.",
    url:"https://store.steampowered.com/news/app/999/view/1234567890123456701"};
  const wrap = item => ({appnews:{appid:730, newsitems:[item]}});
  assert.equal(parseSteamNewsItems(wrap(record),730,"2026-12-05").length,0);
  assert.equal(parseSteamNewsItems(wrap({...record,url:"https://store.steampowered.com/news/app/730/view/1234567890123456701",feedname:"third_party"}),730,"2026-12-05").length,0);
});

test("official CS2 community news permalinks are accepted but unrelated communities are rejected", () => {
  const record = {gid:"1234567890123456701", feedname:"steam_community_announcements",
    title:"Counter-Strike 2 Update", date:1752600000,
    contents:"Added voice chat during the Premier Pick/Ban phase, making voice communication available while teams are preparing for the round. This release included further matchmaking changes.",
    url:"https://steamcommunity.com/games/CSGO/announcements/detail/1234567890123456701"};
  const wrap = item => ({appnews:{appid:730,newsitems:[item]}});
  assert.equal(parseSteamNewsItems(wrap(record),730,"2026-12-05").length,1);
  assert.equal(parseSteamNewsItems(wrap({...record,url:record.url.replace("CSGO","UnrelatedGame")}),730,"2026-12-05").length,0);
});

test("source preview diagnoses feed and URL rejection instead of silently reporting no news", async () => {
  const shared = {
    gid: "1234567890123456701", title: "CS2 Update", date: 1752600000,
    contents: "Players can use voice chat during Premier selection. Voice chat is also available in lobby. The feature was introduced in the announced version.",
    url: "https://store.steampowered.com/news/app/730/view/1234567890123456701"
  };
  const payload = { appnews: { appid: 730, newsitems: [
    {...shared, feedname:"random_feed"},
    {...shared, feedname:"steam_community_announcements", url:"https://evil.example/news"},
    {...shared, feedname:"steam_community_announcements"}
  ]}};
  const result = inspectSteamNewsItems(payload, 730, "2026-12-05");
  assert.equal(result.documents.length, 1);
  assert.deepEqual({returned:result.summary.returned, inspected:result.summary.inspected, accepted:result.summary.accepted}, {returned:3, inspected:3, accepted:1});
  assert.equal(result.summary.skipped.feed,1);
  assert.equal(result.summary.skipped.url,1);
  assert.ok(result.summary.feedSamples.includes("random_feed"));
  assert.ok(result.summary.urlHostSamples.includes("evil.example"));
  const fetchResult = await getSteamNewsDocuments(730, async () =>
    new Response(JSON.stringify(payload),{headers:{"content-type":"application/json"}}));
  assert.equal(fetchResult.sourceChecks[0].newsFilter.returned,3);
  assert.equal(fetchResult.sourceChecks[0].newsFilter.skipped.feed,1);
  assert.equal(fetchResult.documents.length,1);
});
test("source preview distinguishes empty API responses from filtered valid-looking posts", () => {
  const result = inspectSteamNewsItems({ appnews: { appid:730, newsitems:[] } },730,"2026-12-05");
  assert.equal(result.summary.returned,0);
  assert.equal(result.summary.accepted,0);
  assert.deepEqual(result.summary.feedSamples,[]);
});

test("Steam CDN developer announcement URLs match the feed and gid exactly", () => {
  const item = {
    gid:"1234567890123456701", feedname:"steam_community_announcements",
    title:"Counter-Strike 2 Update", date:1752600000,
    contents:"Added in-game lobby voice chat and voice chat during Premier Pick/Ban phase. The communication feature was announced in this update for the PC game.",
    url:"https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1234567890123456701"
  };
  const wrap = entry => ({appnews:{appid:730,newsitems:[entry]}});
  const parsed = inspectSteamNewsItems(wrap(item), 730, "2026-12-05");
  assert.equal(parsed.documents.length,1);
  assert.equal(parsed.summary.skipped.url,0);
  assert.equal(parsed.summary.accepted,1);
  for (const unsafe of [
    {...item, feedname:"GamingOnLinux"},
    {...item, url:item.url.replace("steam_community_announcements","PCGamer")},
    {...item, url:item.url.replace("1234567890123456701","1234567890123456702")},
    {...item, url:item.url.replace("steamstore-a.akamaihd.net","evil.akamaihd.net")},
    {...item, url:item.url + "?redirect=https://example.com"},
    {...item, url:item.url.replace("https:","http:")}
  ]) {
    assert.equal(parseSteamNewsItems(wrap(unsafe),730,"2026-12-05").length,0);
  }
});

test("Steam BBCode is removed while retaining readable official announcement text", () => {
  const text = cleanSteamNewsText("[p]\\\\[ MISC ][/p][list][*][p]Added in-game lobby voice chat and voice chat during Premier Pick/Ban phase.[/p][/*][/list]");
  assert.ok(text.includes("Added in-game lobby voice chat"));
  assert.ok(!text.includes("[p]"));
  assert.ok(!text.includes("[list]"));
  assert.ok(!text.includes("[*]"));
  assert.equal(cleanSteamNewsText("Players&#8217; items"),"Players’ items");
});
