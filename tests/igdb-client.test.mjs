import assert from "node:assert/strict";
import test from "node:test";
import { registerHooks } from "node:module";
registerHooks({ resolve(specifier, context, next) {
  if (specifier === "./v2Database" && context.parentURL?.endsWith("/igdbClient.ts")) return next("data:text/javascript,export%20async%20function%20v2Database()%7Bthrow%20new%20Error(%27unexpected%20database%27)%7D", context);
  return next(specifier === "server-only" ? "data:text/javascript,export%20%7B%7D" : specifier, context);
}});
const { createIgdbClient } = await import("../lib/igdbClient.ts");
const env = { IGDB_CLIENT_ID: "fake-id", IGDB_CLIENT_SECRET: "fake-secret", MONETISATION_ENABLED: "false" };
const token = () => Response.json({ access_token: "fake-token", expires_in: 3600 });
test("credentials stay in server request and tokens are reused", async () => {
  let auth = 0, queries = 0;
  const client = createIgdbClient(env, async (url, init) => {
    assert.equal(init.redirect, "error");
    assert.equal(init.cache, "no-store");
    if (url === "https://id.twitch.tv/oauth2/token") {
      auth++;
      assert.equal(init.body.get("client_secret"), "fake-secret");
      assert.equal(init.body.get("grant_type"), "client_credentials");
      return token();
    }
    queries++;
    assert.equal(url, "https://api.igdb.com/v4/games");
    assert.equal(init.headers.Authorization, "Bearer fake-token");
    return Response.json([{ id: 1, name: "Example" }]);
  });
  await Promise.all([client.query("games", "fields id,name;"), client.query("games", "fields id,name;")]);
  assert.equal(auth, 1);
  assert.equal(queries, 2);
});
test("commercial mode and absent credentials fail without network", async () => {
  const unexpected = async () => { throw new Error("Unexpected request"); };
  await assert.rejects(createIgdbClient({...env, MONETISATION_ENABLED: "true"}, unexpected).query("games", ""), { code: "disabled" });
  await assert.rejects(createIgdbClient({}, unexpected).query("games", ""), { code: "configuration" });
});
test("401 renews once; 429 prevents immediate further calls", async () => {
  let auth = 0, calls = 0;
  const client = createIgdbClient(env, async url => {
    if (url.includes("id.twitch.tv")) { auth++; return token(); }
    calls++;
    return new Response(null, { status: calls === 1 ? 401 : 429 });
  });
  await assert.rejects(client.query("games", ""), { code: "rate_limit" });
  await assert.rejects(client.query("games", ""), { code: "rate_limit" });
  assert.equal(auth, 2);
  assert.equal(calls, 2);
});
test("malformed response returns safe error", async () => {
  const client = createIgdbClient(env, async url => url.includes("id.twitch.tv") ? token() : Response.json({ error: "private detail" }));
  await assert.rejects(client.query("games", ""), { code: "invalid_response", message: "IGDB: invalid_response" });
});

test("shared reservation failure prevents upstream game queries", async () => {
  let calls = 0;
  const client = createIgdbClient(env, async url => {
    if (url.includes("id.twitch.tv")) return token();
    calls++; return Response.json([]);
  }, async () => { throw new Error("Database unavailable"); });
  await assert.rejects(client.query("games", ""), { code: "configuration" });
  assert.equal(calls, 0);
});
