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
