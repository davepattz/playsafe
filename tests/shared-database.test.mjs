import assert from "node:assert/strict";
import test from "node:test";
import { sharedDatabaseUrl, sharedStatement } from "../lib/v2SharedDatabase.ts";

const project = "abcdefghijklmnopqrst";
const origin = new URL(`https://${project}.supabase.co`);
const production = {
  NODE_ENV: "production", V2_SUPABASE_MODE: "shared-production",
  V2_SHARED_DATABASE_CA: Buffer.from("-----BEGIN CERTIFICATE-----\nfixture").toString("base64"),
  V2_SHARED_DATABASE_URL: `postgresql://playsafe_v2_app.${project}:fixture@aws-0-ap-northeast-1.pooler.supabase.com:6543/postgres`,
};

test("shared production requires the dedicated role and matching project without a service key", () => {
  assert.equal(sharedDatabaseUrl(origin, production), production.V2_SHARED_DATABASE_URL);
  for (const denied of [
    { NODE_ENV: "development" }, { PLAYSAFE_STAGING: "1" }, { CONTEXT: "branch-deploy" },
    { CONTEXT: "deploy-preview" }, { V2_SUPABASE_MODE: "" }, { V2_SUPABASE_SERVICE_ROLE_KEY: "fixture" },
    { V2_SHARED_DATABASE_CA: "" },
    ...["postgres", "other_app"].map((role) => ({
      V2_SHARED_DATABASE_URL: production.V2_SHARED_DATABASE_URL.replace("playsafe_v2_app", role),
    })),
    { V2_SHARED_DATABASE_URL: production.V2_SHARED_DATABASE_URL.replace(project, "zyxwvutsrqponmlkjihg") },
  ]) assert.equal(sharedDatabaseUrl(origin, { ...production, ...denied }), null);
});

test("shared queries only dispatch V2 operations and bind caller values", () => {
  assert.throws(() => sharedStatement("steam_results_cache", []), /Unsupported shared/);
  assert.throws(() => sharedStatement("rpc/steam_results_cache", {}), /Unsupported shared/);
  assert.throws(() => sharedStatement("rpc/toString", {}), /Unsupported shared/);
  const query = "100% 'Games'";
  const statement = sharedStatement("rpc/v2_find_games", { p_query: query, p_region: "AU", p_language: "english" });
  assert.deepEqual(statement.values, [query, "AU", "english"]);
  assert.equal(statement.text.includes(query), false);
});

test("shared report listings bind and enforce the requested row limit", () => {
  const path = "v2_game_metadata?region=eq.AU&language=eq.english&expires_at=gt.2026-11-26";
  const recentSources = '{"appdetails":true,"getItems":true}';
  const recent = sharedStatement(path + "&limit=18&sources=cs." + encodeURIComponent(recentSources));
  assert.match(recent.text, /sources @> \$4::jsonb/);
  assert.match(recent.text, /order by v2_game_metadata\.retrieved_at desc, app_id asc limit \$5/);
  assert.deepEqual(recent.values, ["AU", "english", "2026-11-26", recentSources, 18]);
  assert.equal(sharedStatement(path + "&limit=500").values.at(-1), 500);
  assert.throws(() => sharedStatement(path + "&limit=501"), /Invalid V2 report list limit/);
});

test("AI source preview and research cache use only fixed, parameterized private RPCs", () => {
  const reserve = sharedStatement("rpc/ai_reserve_source_preview", {});
  assert.match(reserve.text, /public\.ai_reserve_source_preview/);
  const args = { p_app_id: 730, p_model: "gemini-3.5-flash-lite", p_version: "targeted_official_news_v2" };
  const lookup = sharedStatement("rpc/ai_get_cached_research", args);
  assert.deepEqual(lookup.values, [730, "gemini-3.5-flash-lite", "targeted_official_news_v2"]);
  assert.ok(!lookup.text.includes("gemini-3.5-flash-lite"));
  const payload = { findings: [], researchId: 7 };
  const store = sharedStatement("rpc/ai_cache_research", { ...args, p_result: payload });
  assert.deepEqual(store.values, [730, args.p_model, args.p_version, payload]);
  assert.ok(!store.text.includes("researchId"));
});

test("protected quota status is mapped through production shared DB without consuming an allowance", () => {
  const statement = sharedStatement("rpc/ai_diagnostic_quota_status", {});
  assert.match(statement.text, /^select public\.ai_diagnostic_quota_status\(\) as result$/);
  assert.deepEqual(statement.values, []);
  assert.equal(statement.scalar, true);
  assert.throws(() => sharedStatement("rpc/ai_quota_reset", {}), /Unsupported shared/);
});
