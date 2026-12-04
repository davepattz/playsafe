# PlaySafe V3 — IGDB foundation

V3.1 establishes server-side connectivity only. No report, classification, database or search changes.

Set IGDB_CLIENT_ID and IGDB_CLIENT_SECRET in Netlify functions/runtime scope and .env.local for local tests. Never use NEXT_PUBLIC_ variables. MONETISATION_ENABLED must remain false while non-commercial. The client refuses requests when monetisation is enabled; commercial approval and a code review are required before changing this guard.

Local: run npm run dev and open /dev/igdb. Hosted diagnostics are disabled unless IGDB_DIAGNOSTIC_KEY is set to a private random string of at least 32 characters. Set it only in the environment to test, send POST /api/dev/igdb with Authorization: Bearer <key>, then remove it and redeploy. Never include it in a URL or commit. The response contains only a sample game ID/name or a sanitized error code. No requests are made on build.

The client caches tokens in process, renews before expiration, retries one 401, serializes IGDB requests with a minimum 350 ms spacing, bounds queued calls, and backs off on 429. This is per-instance protection only. Before adding public report requests, implement shared token reuse, distributed rate limiting, persistent mapping and metadata caching. IGDB allows four requests per second and eight concurrent requests across the application. See https://api-docs.igdb.com/.

Next: exact Steam external ID mapping, ambiguity detection, persistent cache and provenance. Never promote ratings to verified official records without edition applicability evidence. Add report-level attribution when IGDB data is displayed.


## V3.2 — mapping and cache

Before deploying V3.2, apply supabase/migrations/20261203000100_v3_igdb_cache.sql in the intended V2 database via the Supabase SQL editor, with a backup and explicit target verification. It adds separate mapping, metadata and budget tables, with RLS and restricted grants. No Steam table is altered. Apply in local/staging separately for local tests. The shared production role is granted access only if already present.

The inspector accepts a Steam App ID, discovers the Steam external source via the current external_game_sources endpoint, and uses exact uid matching. Different IGDB IDs are ambiguous; duplicate references to one ID are deduplicated. Mappings expire in 30 days, missing/ambiguous matches in one day, and metadata in seven days. Upstream errors are not cached as misses. Cached metadata remains separate from Steam. No stale metadata is returned as fresh.

All singleton client IGDB requests require a database reservation. Reservations are spaced 1500 ms apart across instances sharing the database; per-process queue and 5-second fetch timeouts remain. This conservative reservation mechanism is not an atomic concurrency lease and does not guarantee shared cooldown on 429; shared token reuse and stronger distributed concurrency/dispatch control remain prerequisites for public report integration. No public report path uses the new service. An unavailable database causes the IGDB diagnostic to fail closed, leaving Steam untouched.

After migration, use /dev/igdb in development with an isolated configured database or temporarily enable the protected hosted diagnostic again. POST /api/dev/igdb?appId=1167630 with the private bearer key. Repeat to verify cacheHit. Test 552100, 1167630, 1623730, 2078350 and 3240220. Remove the hosted diagnostic key after testing. Check exact IDs, edition metadata, negative results and timestamps. Ratings are IDs only at this stage; no new safety conclusions. No live API, SQL migration or full tests have been executed by the PR author.


## Current V3.4 behavior (supersedes earlier phase limitations)

V3.3 resolves rating IDs, validates organization and descriptor associations, caches the resulting snapshots, and displays them alongside Steam and manually verified records. The 20261204000100_v3_igdb_refresh_guard.sql migration adds shared automatic refresh admission and cooldown. With IGDB_AUTO_REFRESH=true, complete, non-stale interactive reports may attempt one automatic enrichment start per minute across instances after response delivery. No durable queue or strict distributed concurrency lease exists, and OAuth tokens remain per-instance. Reports fall back to Steam when supplementary data is absent. Existing diagnostics remain protected; remove IGDB_DIAGNOSTIC_KEY and redeploy after testing.

V3.4 uses fresh exact-match cached descriptions for supplementary gameplay summaries and chips and maps known rating descriptors to related content advice. Neither affects official rating priority, Steam safety severity, SEO or alternatives. The evidence policy version 1.0.0 defines provider, scope and purpose separately. Its eligibility helper is a future adapter boundary, not a replacement for the existing assessment engine. IGDB evidence remains unconfirmed for Steam editions.

## Cross-platform design constraints

- Preserve existing Steam URLs and cached reports; introduce an internal game identity with optional provider identifiers in a later migration.
- Separate title identity from release/platform/edition identity. Do not infer rating applicability from a game-level match.
- Use provider-specific adapters to normalize evidence with explicit provenance, scope, purpose and original wording.
- Never manufacture Steam IDs or treat missing Steam data on a console game as evidence of safety.
- Establish platform-specific coverage and unknown states before enabling non-Steam reports.
- Maintain non-commercial restrictions until written commercial approval and a corresponding implementation review.
- Validate cross-platform editions, conflicting ratings, negative mappings, cache expiry, provider failures and regression fixtures before expanding public search.


## V3.5b — opt-in candidate discovery pilot

Apply supabase/migrations/20261204000200_v3_igdb_discovery_guard.sql to the intended database after backup and target verification, then set IGDB_ALTERNATIVE_DISCOVERY=true in the production runtime and redeploy. Leave unset until migration and preview validation are complete. Discovery is disabled by default; disabling the flag stops new discovery without removing cached reports.

Complete, fresh interactive reports with fewer than three alternatives can attempt discovery after response delivery and ordinary rating refresh. A database claim shares the existing global one-start-per-minute refresh budget and limits each source App ID to one discovery attempt per 24 hours. The pilot queries up to ten cached IGDB similar game IDs, checks at most five reverse Steam candidates, validates the selected candidate by exact forward external ID lookup, and attempts at most one Steam metadata refresh through existing rate limits. Newly cached reports may enter the regular candidate pool; all existing recommendation eligibility rules remain unchanged. No guarantee of new recommendations, immediate appearance, or discovery coverage; no durable queue. Cache-only ranking continues if discovery is disabled or fails. Monitor API usage, server execution limits and candidate quality before widening the pilot.


## V3.7a — protected IGDB search pilot

Set IGDB_SEARCH_ENABLED=true in runtime scope for testing. Search is exposed only through the existing authenticated POST /api/dev/igdb?search=Zelda diagnostic (development bypass remains local). Hosted tests require a temporary private IGDB_DIAGNOSTIC_KEY of at least 32 characters; remove after testing and redeploy. No public autocomplete or report routes change. Existing non-commercial guard, shared reservation, queue and cooldown apply. Search adds a five-minute per-process cache (128 entries) and coalesces duplicate requests, with at most two distinct pending searches. No persistent search cache yet.

Use the documented games search query, normalize user input to a restricted grammar, fetch at most 20 records and return up to eight playable title suggestions with platform IDs/names, release year, cover artwork and explicit not_assessed status. Known playable game types only; edition grouping and exact Steam reconciliation are deferred. Validate actual provider field shape and game type values with hosted diagnostics before public rollout. Test Zelda, Mario, Halo, God of War and a nonexistent title; verify platform labels, no duplicate IDs, no DLC/bundles, and missing-cover handling. No game is assessed or added to the report catalogue by search alone.


## V3.7b — combined search diagnostic

Set IGDB_COMBINED_SEARCH=true alongside IGDB_SEARCH_ENABLED=true for the protected POST /api/dev/igdb?combined=Zelda diagnostic. Public autocomplete remains unchanged. Steam and IGDB searches run concurrently; if IGDB is disabled or unavailable, Steam results are retained. Response includes provider availability states. At most twelve combined results. Existing fresh complete cached Steam reports win title-relevance ties; other Steam results are report_on_demand. IGDB-only results remain not_assessed. Only exact, fresh cached mappings that also pass the identity resolver can collapse duplicate rows. Related platform labels do not imply edition-specific assessment. Unresolved matches remain separate. No new provider calls for reconciliation. Report cache reads and resolver calls are bounded by eight Steam suggestions each; latency requires measurement before public rollout.

IGDB search fetches up to fifty candidates and returns eight, preferring exact titles and then review-count popularity and modern platform availability. Review counts are relevance signals only. Verify Zelda and mixed-provider queries against the live API; popular titles outside the provider's candidate pool cannot be ranked. No encoding conversion is applied; check UTF-8 decoding at the client. No migration required. Remove temporary diagnostic credentials after testing.

## V3.7c — Platform discovery pilot

Homepage retains Steam autocomplete and adds a separate submit-based discovery form only when IGDB_PUBLIC_SEARCH=true, IGDB_COMBINED_SEARCH=true, IGDB_SEARCH_ENABLED=true and MONETISATION_ENABLED is not true. GET /api/search/platforms is gated by the same flags, crawler protection and existing search rate limit. Filters apply only to the returned results, not the entire catalogue. Related editions are grouped only with an explicit version_parent and a visible parent. Steam reports never assess console releases. Candidate pool increases to 100; modern platform relevance is strengthened. No migration. Verify live Zelda and Hogwarts results, latency, mobile/keyboard behavior and fallback before enabling the flag. Unresolved identity mappings remain separate; do not bypass reconciliation. Existing comparison and Steam autocomplete are unchanged.

## V3.8a — Platform report data foundation

Apply supabase/migrations/20261204000500_v3_igdb_platform_cache.sql before setting IGDB_PLATFORM_REPORTS=true. Keep IGDB_PUBLIC_SEARCH=false and MONETISATION_ENABLED=false. Authenticated POST /api/dev/igdb?igdbId=119388&platformId=130 returns the exact IGDB game/platform projection and separately attributed age ratings. The seven-day persistent cache is keyed by game ID, validates platform membership at read time, and stores raw rating records for revalidation. It is separate from Steam enrichment. Shared provider budget and bounded in-process pending requests still apply. No release-specific safety findings are inferred: all assessment coverage remains unknown; game modes, descriptions and classifications are game-level, with unconfirmed edition applicability. Invalid platform combinations return 404; provider or database failures return 503. Public report routes are not enabled. Validate cold/warm requests, invalid platform combinations, permissions and regression tests before proceeding. Remove temporary diagnostic key after testing.
