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
