import assert from "node:assert/strict";
import test from "node:test";
import { registerHooks } from "node:module";

const db = "data:text/javascript," + encodeURIComponent(
  "export const v2DatabaseConfigured = () => { throw new Error('Disabled path must not inspect database'); }; export async function v2Database() { throw new Error('Unexpected database access'); }"
);
registerHooks({resolve(specifier, context, next) {
  if (specifier === "server-only") return next("data:text/javascript,export%20%7B%7D", context);
  if (specifier === "./v2Database") return next(db, context);
  if (/^\.\/[^.]+$/.test(specifier)) return next(specifier + ".ts", context);
  return next(specifier, context);
}});
const {loadIgdbReportContext} = await import("../lib/loadIgdbReportRatings.ts");
const {loadIgdbAlternativeHints} = await import("../lib/loadIgdbAlternativeHints.ts");
const {createIgdbClient} = await import("../lib/igdbClient.ts");

const sample = [1167630,1623730,1211020,620,105600,413150,2078350,2142790,552100,990080,3240220,4000,730,1091500,284160,264710,400,550,1174180,292030];

test("master switch suppresses supplementary report and alternative cache reads for representative Steam IDs", async () => {
  const previous = process.env.IGDB_ENABLED;
  process.env.IGDB_ENABLED = "false";
  try {
    for (const id of sample) {
      assert.deepEqual(await loadIgdbReportContext(id), {ratings: [], gameplay: null});
      assert.deepEqual(await loadIgdbAlternativeHints(id, sample), new Set());
    }
  } finally {
    if (previous === undefined) delete process.env.IGDB_ENABLED;
    else process.env.IGDB_ENABLED = previous;
  }
});

test("master switch blocks even a previously authenticated client", async () => {
  const env = {IGDB_ENABLED:"true", MONETISATION_ENABLED:"false", IGDB_CLIENT_ID:"test-id", IGDB_CLIENT_SECRET:"test-secret"};
  let calls = 0;
  const client = createIgdbClient(env, async url => {
    calls++;
    return url.includes("id.twitch.tv") ? Response.json({access_token:"test-token",expires_in:3600}) : Response.json([]);
  });
  await client.query("games", "fields id;");
  assert.equal(calls, 2);
  env.IGDB_ENABLED = "false";
  await assert.rejects(client.query("games", "fields id;"), {code:"disabled"});
  assert.equal(calls, 2);
});

test("network rejection is sanitised and no private provider error is surfaced", async () => {
  const client = createIgdbClient({IGDB_ENABLED:"true",MONETISATION_ENABLED:"false",IGDB_CLIENT_ID:"id",IGDB_CLIENT_SECRET:"secret"}, async () => {throw new Error("private network detail");});
  await assert.rejects(client.query("games", "fields id;"), {code:"upstream",message:"IGDB: upstream"});
});
