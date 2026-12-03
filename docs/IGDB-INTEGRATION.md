# PlaySafe V3 — IGDB foundation

V3.1 establishes server-side connectivity only. No report, classification, database or search changes.

Set IGDB_CLIENT_ID and IGDB_CLIENT_SECRET in Netlify functions/runtime scope and .env.local for local tests. Never use NEXT_PUBLIC_ variables. MONETISATION_ENABLED must remain false while non-commercial. The client refuses requests when monetisation is enabled; commercial approval and a code review are required before changing this guard.

Local: run npm run dev and open /dev/igdb. Hosted diagnostics are disabled unless IGDB_DIAGNOSTIC_KEY is set to a private random string of at least 32 characters. Set it only in the environment to test, send POST /api/dev/igdb with Authorization: Bearer <key>, then remove it and redeploy. Never include it in a URL or commit. The response contains only a sample game ID/name or a sanitized error code. No requests are made on build.

The client caches tokens in process, renews before expiration, retries one 401, serializes IGDB requests with a minimum 350 ms spacing, bounds queued calls, and backs off on 429. This is per-instance protection only. Before adding public report requests, implement shared token reuse, distributed rate limiting, persistent mapping and metadata caching. IGDB allows four requests per second and eight concurrent requests across the application. See https://api-docs.igdb.com/.

Next: exact Steam external ID mapping, ambiguity detection, persistent cache and provenance. Never promote ratings to verified official records without edition applicability evidence. Add report-level attribution when IGDB data is displayed.
