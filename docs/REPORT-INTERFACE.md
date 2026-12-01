# PlaySafe V2 report interface

The report at `/games/<appId>/<title-slug>` uses the Steam App ID as its identity and redirects stale title slugs to the current title. Page metadata includes a title, description, canonical URL and Open Graph metadata. Set `NEXT_PUBLIC_SITE_URL` to the canonical site origin when running a separate hosted environment.

## Report structure

- [GameReport](../components/report/GameReport.tsx) lays out the Steam header, description, genres, platforms and release date, then puts the engine's overall guidance and summary before detailed findings.
- [ReportSections](../components/report/ReportSections.tsx) presents safety findings in content, online safety and spending groups. Each status pairs a text label with an icon and colour. Expandable evidence shows coverage, source, label, and the reason and reference for game-specific manual reviews.
- Positive gameplay features appear as interactive chips directly in the section. Each chip opens its own explanation. Supporting assessment evidence is expandable when present. An empty collection shows a single neutral **None identified** chip.
- **Not identified** means the available game information was assessed and no evidence of the specific concern was identified. The tooltip reads “No evidence of this concern was identified in the available game information. This does not confirm its absence.” **None identified** describes an empty collection of features. **Insufficient information** means the available source information is missing or inadequate to assess a concern.
- Age classification cards retain source attribution. Matching regional ratings share a card, and differing ratings remain visible with an explanation. Official tiles follow the authority's published marking colours, and Steam-generated ratings and unknown codes use neutral tiles. [Australian Classification](https://www.classification.gov.au/for-industry/classification-markings/display-classification-markings) · [PEGI](https://www.parlament.gv.at/dokument/XXVII/EU/197172/imfname_11410697.pdf#page=33) · [USK](https://usk.de/wp-content/uploads/2019/05/2025-02-28-Advertising-Guidelines-USK-IARC.pdf#page=1) · [ClassInd](https://www.gov.br/mj/pt-br/assuntos/seus-direitos/classificacao-1/cartilh_informacaoliberdadeescolha.pdf/%40%40download/file#page=3) · [New Zealand Classification Office](https://www.classificationoffice.govt.nz/media/documents/Censor_for_a_Day_-_Information_Sheet.pdf#page=2) · [ESRB](https://www.esrb.org/ratings-guide/)
- Steam platform flags, multiplayer modes, Workshop availability and listed downloadable add-ons provide context. An add-on listing does not establish its price or type of monetisation. Positive community tags are shown as descriptive gameplay signals, separate from the rules engine findings.
- [ReportActions](../components/report/ReportActions.tsx) uses native sharing where available and clipboard copy as a fallback. If clipboard access fails, the address becomes selectable. Both actions use the canonical report path on the current origin. Steam and another-game search are direct links.
- The report displays the assessment date and rules version and links to the public `/methodology` page. The [assessment engine](ASSESSMENT-ENGINE.md) determines all findings. The overview highlights significant concerns first and describes the scope of available data when no concerns are flagged.

## Data and route states

Server-side rendering and page metadata share one inspection per request. The [Steam service](STEAM-API.md) retains its existing timeout and cache. Search displays a loading notice while the report navigation is pending. The report waits to verify the game before sending the page so unavailable listings and stale slugs can return the appropriate HTTP status. A verified base game can still render with incomplete Steam sources, with a partial-data notice and inline placeholders. Invalid IDs, non-games and listings Steam cannot identify resolve to the unavailable-game screen. When upstream requests fail and no usable base-game record remains, the report offers retry and search. The route also has an error boundary for unexpected failures.

No report operation writes to a database. The development inspector and original catalogue are still available at their earlier routes.

## Verification

Run `npm test`, `npx tsc --noEmit`, `npm run lint` and `npm run build` with production credentials absent. Report tests cover concern ordering, insufficient evidence, positive tag presentation and rating display.

## Adding a verified classification

Add a reviewed entry to [the verified classifications registry](../lib/verifiedClassifications.ts). Review the original record, record its reference and advice, and identify the Steam App ID using evidence about the product, such as the publisher and official product listings. Set the kind to `authority` for an authority decision or `iarc` for an IARC decision. Use the authority ID from [the report's authority mappings](../lib/reportClassifications.ts) where available.

Record the source platform and version as published. Confirm Steam applicability only when the linked evidence establishes that the classified edition covers the Steam app. Leave applicability unconfirmed with a reason when the record's scope cannot be determined. For evidence limited to a specific platform or version, record that scope in `applicability.edition`. The app-wide report has no confirmed build or platform context, so a narrowed classification appears as a related record there.

The registry is versioned with the application and is loaded in the report presentation layer. It persists independently of the Supabase Steam snapshots and assessment rules. Updating it follows the normal code review and release process and adds no live source requests.

Live Steam checks covered Wobbly Life, BeamNG.drive, Disney Dreamlight Valley, Garry's Mod, Counter-Strike 2, Cyberpunk 2077, Stardew Valley, Terraria, Subnautica, The Binding of Isaac: Rebirth, Balatro and Kerbal Space Program. The comparison included absent Australian classifications, significant findings, and the sourced Cyberpunk 2077 manual review.

Edge checks exercised desktop and 360-pixel touch layouts, expandable evidence, native share and clipboard integration with test doubles, a denied clipboard fallback, navigation to methodology, and a delayed report load. Synthetic Steam responses exercised the partial-data and upstream-error paths.
