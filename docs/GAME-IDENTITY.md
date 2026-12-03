# V3.6 — Universal game identity

## V3.6a: additive foundation

Three tables separate a PlaySafe-owned UUID game identity, a platform/edition release UUID and provider identifiers. Existing Steam App IDs, report URLs, metadata tables, comparisons, classifications, recommendations and SEO remain authoritative and unchanged. Each Steam App ID initially receives its own game and PC release; no grouping or IGDB identifier assignment is inferred. Platform values are broad families, not exact console generations; these will be refined before console reports.

Apply supabase/migrations/20261204000300_v3_game_identity.sql only after backup and verifying the intended database. The migration adds tables, RLS, limited grants and a transactional registration RPC, with no edits to existing rows or tables. Set PLAYSAFE_GAME_IDENTITY=true in runtime scope after migration and preview validation. Default off; the flag can be removed to stop registration. Interactive complete fresh released Steam reports register an identity after serving the report. Crawler requests do not register. The function is idempotent under concurrent calls for the same Steam App ID; failures do not block reports. No backfill or provider API requests occur.

Verify in SQL editor:
```sql
select i.external_id, g.id as game_id, r.id as release_id, g.title, r.platform
from public.v3_game_identifiers i
join public.v3_games g on g.id=i.game_id
join public.v3_game_releases r on r.id=i.release_id
where i.provider='steam'
order by i.created_at desc limit 20;
```
After visiting a complete released Steam report twice, confirm exactly one identifier and stable UUIDs. Verify existing canonical URLs and reports. Run SQL concurrency and permission checks on staging before wider rollout.

## Subsequent stages

- V3.6b: validate existing Steam identities and exact IGDB relationships, design explicit reconciliation; never merge solely on titles or game-level similarity. Preserve edition distinctions and resolve provider conflicts before assigning links.
- V3.6c: platform-neutral read model and provider adapters, with release-specific evidence and explicit coverage; keep existing routes.
- V3.7+: search other platforms only after identity resolution and evidence safeguards are tested. No non-Steam safety reports are enabled by this migration.


## V3.6b: reconciliation observations

Apply 20261204000400_v3_identity_reconciliation.sql after backup and target verification. Enable PLAYSAFE_IDENTITY_RECONCILIATION=true in runtime scope alongside PLAYSAFE_GAME_IDENTITY=true after preview validation. Default off. The registration hook reconciles existing cached exact mappings after response; it makes no provider API calls. A fresh mapping is a relationship observation only, not verified edition applicability or a permanent IGDB identifier assignment. No games or releases are merged. No safety findings or URLs change.

States: matched (unique among currently cached fresh Steam mappings), ambiguous, not_found, conflict, expired, unavailable. Conflicts include another fresh Steam mapping to the same IGDB ID, an existing IGDB identifier assigned to another internal game, or a changed observed IGDB ID. The first observed ID is retained for review; current mapping details are available via the resolver. This is deliberately conservative and does not establish global uniqueness outside the cache. Stored observations can become stale; always call v3_resolve_igdb_identity before using one. No consumer uses these links for report routing or assessments yet.

Verification after visiting complete fresh Steam reports:
```sql
select app_id, game_id, release_id, igdb_id, status, checked_at
from public.v3_game_identity_links order by checked_at desc limit 20;
select public.v3_resolve_igdb_identity(552100);
```
On an isolated database, exercise missing, expired, ambiguous, duplicate and changed mappings. Confirm resolver returns conflicts for both sides of a duplicate and that UUIDs remain unchanged. Confirm anonymous/authenticated roles cannot access the table or RPCs. SQL execution and concurrency validation are not performed by the PR author.


## V3.6c: platform-neutral report read model

The versioned PlatformReport contract separates subject identity, provider reference, platform/edition, coverage, findings and supplementary evidence. Steam adapter projects existing findings without reassessing or changing severity. loadReport exposes the projection alongside legacy fields; current rendering, routing, comparisons and SEO still use the existing fields. No additional database lookups or provider requests. Internal UUIDs remain optional until a later identity-aware reader; no fabricated IDs. IGDB descriptors can be represented separately by the adapter but are not passed to the new projection by the existing loader yet. The existing public enrichment path remains unchanged.

Unassessed non-Steam subjects have explicit unknown coverage and zero findings. This is a foundation, not a complete console assessment engine. Platform families require more granular release information before public console reports. No migration or feature flag needed. Validate regression tests and Steam parity before expanding search.
