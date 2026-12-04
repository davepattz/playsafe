# PlaySafe.games

[PlaySafe.games](https://playsafe.games/) helps parents and caregivers worldwide check what is known about a Steam game before deciding whether it suits their child. PlaySafe is independent of Valve and Steam.

PlaySafe V2 applies versioned rules to available Steam data to highlight content concerns, online interaction, purchases and gameplay features. Reports combine Steam-supplied international age ratings with selected official records checked manually against their original sources. Official authority and IARC decisions, Steam-generated ratings, ratings of uncertain origin and related records with unconfirmed edition applicability are distinguished. Verified decisions take priority in their region where they apply to the Steam edition; matching ratings share a card and conflicting ratings remain visible. Rules 1.8.1 share classification evidence between rating cards and safety findings, including selected translated descriptors and applicable verified records. Unconfirmed related records are display-only. PlaySafe reports do not provide official classifications, comprehensive content reviews or guarantees of suitability.

PlaySafe serves families internationally and requests English-language Steam data using the Australian storefront as its retrieval context. Regional ratings are displayed where available; the storefront context does not restrict the intended audience to Australia. Steam’s data can vary by game, edition and storefront. Manual verification is selective, not universal. The [verified classification registry](lib/verifiedClassifications.ts) is keyed by Steam App ID with edition scope and source evidence, and is maintained independently of the Steam cache. See the [assessment engine documentation](docs/ASSESSMENT-ENGINE.md#verified-classification-records).

The [blog](https://playsafe.games/blog) offers editorial guides and colour-coded recommendations distinct from automated assessments and official classifications. Game guides use Steam main capsule artwork with local display fallbacks; article-specific Open Graph and large Twitter cards use the primary artwork and SEO description. General guides retain their custom artwork.

## Steam and IGDB integration

Steam remains the primary public search and assessment source. The [Internet Games Database (IGDB)](https://www.igdb.com/) supplies supplementary gameplay descriptions, perspectives, international rating records and related game information when a fresh, exact Steam App ID match is available. Cached IGDB information can enrich gameplay summaries, positive gameplay features, related evidence and alternative-game discovery. It does not independently determine Steam safety severity or establish edition-specific applicability. Applicable manually verified classifications retain priority. Reports retain source attribution and fall back to Steam-only information when IGDB is unavailable or disabled.

IGDB credentials (`IGDB_CLIENT_ID` and `IGDB_CLIENT_SECRET`) are server-side only. Set `IGDB_ENABLED=false` to disable IGDB integration. Keep `MONETISATION_ENABLED=false` under the current non-commercial arrangement; commercial approval and an implementation review are required before enabling monetisation with IGDB. Public reports remain Steam-focused; experimental platform discovery and reporting are separate from the public Steam assessment workflow.

See [IGDB integration documentation](docs/IGDB-INTEGRATION.md) for configuration, caching, migrations and development diagnostics, and the [assessment methodology](https://playsafe.games/methodology) for evidence limitations.

## Local development

Use Node.js 24 and npm. The app uses Next.js App Router, TypeScript and Tailwind CSS.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. Local development works with live Steam search and on-demand reports without Supabase or a Steam Web API key. Use `/dev/steam` to inspect Steam evidence in development. The retired V1 `/catalogue` route redirects permanently to the homepage.

```sh
npm test
npm run lint
npx tsc --noEmit
npm run build
```

Optional Google Analytics is disabled until visitors opt in using the site consent banner or Privacy Policy. Preferences are browser-local and reversible; staging does not load analytics.

## Monetisation

`MONETISATION_ENABLED` defaults to disabled and accepts only the exact value `true` to enable donation links. Preview/staging stays disabled. Keep it `false` while using IGDB under non-commercial terms; enable only after commercial approval and a fresh deploy. Standard retailer search links remain non-affiliate in both modes.

## Appearance

PlaySafe supports Light, Dark and System appearance preferences in the shared header. System follows the device preference by default; explicit selections are saved in local browser storage independently of analytics consent. `lib/theme.ts` provides the pre-paint theme bootstrap and resolution logic. `app/globals.css` defines the shared Tailwind theme tokens; retain fixed official classification colours and artwork when styling new components.

## Database and hosting

Production runs on Netlify and uses the existing PlaySafe Supabase project. V2 stores game evidence, catalogue titles, report view counts and rate-limit counters in dedicated tables. V3 adds separate IGDB mapping, metadata and rate-limit caches, game identity and release mappings, and platform metadata storage through versioned Supabase migrations. The shared-production connection uses a restricted database role with no access to the V1 cache. A separate Supabase project can optionally provide persistence for local development. Keep privileged credentials in server-side environment settings and out of Git.

The legacy `/api/games` endpoint and V1 result-cache adapter have been retired. The original database table is retained untouched for backup; historical details are in the [V1 archive](docs/V1-ARCHIVE.md). V2 catalogue search and report caches are unchanged.

- [Production deployment, shared database settings and rollback](docs/PRODUCTION-DEPLOYMENT.md)
- [Database, caching and search](docs/DATABASE-AND-CACHING.md)
- [Steam catalogue export and import](docs/HOSTED-INFRASTRUCTURE.md#steam-catalogue-import-and-synchronisation)
- [Assessment engine](docs/ASSESSMENT-ENGINE.md) and [game validation results](docs/GAME-ASSESSMENT-VALIDATION.md)
- [SEO, analytics and public information](docs/SEO-AND-LAUNCH.md)
- [Retailer search links and future affiliate integration](docs/RETAILER-INTEGRATION.md)

## License

TBD.
