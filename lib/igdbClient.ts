import "server-only";
import { v2Database } from "./v2Database";
import { monetisationEnabled } from "./monetisation.ts";

type Endpoint = "games" | "external_games" | "external_game_sources" | "age_ratings";
type Token = { value: string; expiresAt: number };
export class IgdbError extends Error {
  readonly code: "disabled" | "configuration" | "authentication" | "rate_limit" | "upstream" | "invalid_response" | "busy";
  constructor(code: IgdbError["code"]) {
    super("IGDB: " + code);
    this.code = code;
  }
}

export function createIgdbClient(env: NodeJS.ProcessEnv = process.env, request: typeof fetch = fetch, reserve?: () => Promise<boolean>, cooldown?: () => Promise<unknown>) {
  let token: Token | undefined;
  let pending: Promise<Token> | undefined;
  let tail = Promise.resolve();
  let queued = 0;
  let nextRequest = 0;
  let blockedUntil = 0;
  const pause = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

  function credentials() {
    // Fail closed on the raw flag, including previews, while non-commercial.
    if (env.IGDB_ENABLED === "false" || env.MONETISATION_ENABLED === "true" || monetisationEnabled(env)) throw new IgdbError("disabled");
    const id = env.IGDB_CLIENT_ID?.trim();
    const secret = env.IGDB_CLIENT_SECRET?.trim();
    if (!id || !secret) throw new IgdbError("configuration");
    return { id, secret };
  }

  async function post(url: string, init: RequestInit) {
    try {
      return await request(url, { ...init, method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000) });
    } catch {
      throw new IgdbError("upstream");
    }
  }

  async function json(response: Response): Promise<unknown> {
    try { return await response.json(); } catch { throw new IgdbError("invalid_response"); }
  }

  async function accessToken(): Promise<Token> {
    const { id, secret } = credentials();
    if (token && token.expiresAt > Date.now()) return token;
    if (!pending) {
      pending = (async () => {
        const response = await post("https://id.twitch.tv/oauth2/token", {
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ client_id: id, client_secret: secret, grant_type: "client_credentials" }),
        });
        if (response.status === 429) {
          blockedUntil = Date.now() + 60000;
          if (cooldown) await cooldown().catch(() => undefined);
        }
        if (!response.ok) throw new IgdbError(response.status === 429 ? "rate_limit" : "authentication");
        const data = await json(response) as { access_token?: unknown; expires_in?: unknown } | null;
        if (!data || typeof data.access_token !== "string" || !data.access_token || typeof data.expires_in !== "number" || !Number.isFinite(data.expires_in) || data.expires_in <= 0) throw new IgdbError("invalid_response");
        const lifetime = data.expires_in * 1000;
        token = { value: data.access_token, expiresAt: Date.now() + lifetime - Math.min(60000, lifetime / 2) };
        return token;
      })().finally(() => { pending = undefined; });
    }
    return pending;
  }

  async function query(endpoint: Endpoint, body: string): Promise<unknown[]> {
    credentials();
    if (!["games", "external_games", "external_game_sources", "age_ratings"].includes(endpoint)) throw new IgdbError("configuration");
    if (queued >= 4) throw new IgdbError("busy");
    queued++;
    const run = tail.then(async () => {
      for (let attempt = 0; attempt < 2; attempt++) {
        if (Date.now() < blockedUntil) throw new IgdbError("rate_limit");
        await pause(Math.max(0, nextRequest - Date.now()));
        if (reserve) {
          let allowed = false;
          for (let i = 0; i < 5; i++) {
            try { allowed = await reserve(); } catch { throw new IgdbError("configuration"); }
            if (allowed) break;
            if (i < 4) await pause(1500);
          }
          if (!allowed) throw new IgdbError("rate_limit");
        }
        const auth = await accessToken();
        nextRequest = Date.now() + 350;
        const response = await post("https://api.igdb.com/v4/" + endpoint, {
          headers: { "Client-ID": credentials().id, Authorization: "Bearer " + auth.value, Accept: "application/json", "Content-Type": "text/plain" },
          body,
        });
        if (response.status === 401 && attempt === 0) {
          if (token === auth) token = undefined;
          continue;
        }
        if (response.status === 429) {
          blockedUntil = Date.now() + 60000;
          if (cooldown) await cooldown().catch(() => undefined);
          throw new IgdbError("rate_limit");
        }
        if (!response.ok) throw new IgdbError(response.status === 401 || response.status === 403 ? "authentication" : "upstream");
        const data = await json(response);
        if (!Array.isArray(data)) throw new IgdbError("invalid_response");
        return data;
      }
      throw new IgdbError("authentication");
    });
    tail = run.then(() => undefined, () => undefined);
    try { return await run; } finally { queued--; }
  }
  return { query };
}

export const igdb = createIgdbClient(process.env, fetch, () => v2Database<boolean>("rpc/v3_igdb_reserve_request", { body: {} }), () => v2Database<boolean>("rpc/v3_igdb_cooldown", { body: {} }));
