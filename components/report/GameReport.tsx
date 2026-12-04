import { REPORT_EVIDENCE_POLICY_VERSION, SUPPLEMENTARY_IGDB_NOTICE } from "@/lib/reportEvidencePolicy";
import { steamContextEvidence } from "@/lib/igdbSteamContextEvidence";
import { supplementaryContentEvidence } from "@/lib/igdbContentEvidence";
import { enrichedPositiveGameplay } from "@/lib/igdbPositiveGameplay";
import type { IgdbGameplayContext } from "@/lib/igdbGameplayContext";
import type { IgdbReportRating } from "@/lib/igdbReportRatings";
import GameAlternatives from "./GameAlternatives";
import type { selectGameAlternatives } from "@/lib/gameAlternatives";
import { parentalSummary } from "@/lib/parentalSummary";
import { steamArtworkUrl } from "@/lib/gameSearch";
import Image from "next/image";
import Link from "next/link";
import type { SteamAssessment } from "@/lib/assessmentEngine";
import type { SteamGameMetadata } from "@/lib/steamMetadata";
import type { Category } from "@/lib/assessmentRules";
import { gameReportPath } from "@/lib/gameSearch";
import { ONLINE_INTERACTION_EXPLANATION, reportCoverage, reportFinding, reportOverviewStatus, steamGameModes } from "@/lib/reportPresentation";
import type { AssessmentSources } from "@/lib/reportPresentation";
import { reportClassifications } from "@/lib/reportClassifications";
import { ClassificationDetails, RatingTile } from "./ClassificationDetails";
import { retailerSearchLinks } from "@/lib/retailers";
import ReportActions, { ReportShare } from "./ReportActions";
import { SITE_URL } from "@/lib/siteUrl";
import { FEEDBACK_MAILTO } from "@/lib/siteContact";
import { formatSteamDescription } from "@/lib/steamDescription";
import { GameModeIcon, PositiveFeatureChips, ReportEvidence, ReportFinding, ReportInfoIcon, ReportSection, ReportStatus } from "./ReportSections";

const content: Category[] = ["violence", "graphicViolence", "strongLanguage", "sexualContent", "substances", "horror", "gambling", "matureThemes"];
const sections = [
  ["classifications", "Age classifications"], ["game-modes", "Game modes"], ["positive", "Positive gameplay"], ["content", "Content suitability"],
  ["online", "Online safety"], ["spending", "Spending"], ["transparency", "How this report works"],
];

function Classifications({ game, sourcesAvailable, igdbRatings }: { game: SteamGameMetadata; sourcesAvailable: boolean; igdbRatings: IgdbReportRating[] }) {
  const { official, generated, unverified, related, conflicts, state } = reportClassifications(game, sourcesAvailable, undefined, undefined, igdbRatings);
  const groups = [
    { title: "Official classifications", description: "Decisions from a classification authority or an approved IARC process. PlaySafe checks original records where verified evidence is available.", cards: official },
    { title: "Steam-generated ratings", description: "Steam produces these ratings for its store.", cards: generated },
    { title: "Ratings with unverified sources", description: "Steam supplied these ratings, but their origin could not be confirmed.", cards: unverified },
    { title: "Related classifications", description: "These records may cover another platform or edition. Check each source and its applicability to the Steam edition.", cards: related },
  ];
  return <ReportSection id="classifications" title="Age classifications">
    <p className="text-sm text-ps-muted">Age classifications vary by country, region and edition.</p>
    <details className="mt-2 text-sm text-ps-muted">
      <summary className="w-fit cursor-pointer rounded-md font-semibold focus-visible:outline-2 focus-visible:outline-offset-2">
        <span className="inline-flex items-center gap-1"><ReportInfoIcon /> How to read these ratings</span>
      </summary>
      <p className="mt-2">A classification can come from a regional authority, an approved IARC questionnaire or Steam’s own rating process. PlaySafe gives verified classifications priority for the editions they cover and keeps other source evidence visible. Tile colours follow regional markings where verified. Read the rating and consumer advice for each region.</p>
    </details>
    {igdbRatings.length > 0 && <p className="mt-3 text-sm text-ps-muted">Supplementary classification data provided by <a href="https://www.igdb.com/" className="underline underline-offset-2">IGDB</a>. These ratings are not independently verified for this Steam edition. Relevant descriptors are shown as supplementary evidence without changing the Steam safety findings.</p>}
    {conflicts.length > 0 && <ul className="mt-3 space-y-1 rounded-xl border border-ps-border bg-ps-canvas p-3 text-sm text-ps-muted">
      {conflicts.map(({ region, explanation }) => <li key={region}><strong>{region}.</strong> {explanation}</li>)}
    </ul>}
    {groups.filter(({ cards }) => cards.length > 0).map(({ title, description, cards }) =>
      <div key={title} className="mt-5">
        <h3 className="font-bold">{title}</h3>
        <p className="mb-3 mt-1 text-sm text-ps-muted">{description}</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((card) =>
            <article key={card.key} className="min-w-0 break-words rounded-xl border border-ps-border bg-ps-canvas p-4">
              <h4 className="font-bold">{card.region}</h4>
              {card.authority && <p className="text-sm text-ps-muted">{card.authority}</p>}
              <RatingTile card={card} />
              <ClassificationDetails card={card} storeUrl={game.storeUrl} />
            </article>)}
        </div>
      </div>)}
    {state !== "available" && <div className="mt-4 rounded-xl border border-ps-border bg-ps-canvas p-4">
      {state === "missing" ? <>
        <h3 className="font-bold">No age classifications available</h3>
        <p className="mt-1 text-sm text-ps-muted">{"We couldn't find an age classification for this game in the Steam data currently available. This doesn't mean the game is suitable for all ages. Review the content suitability findings below to help decide whether it's appropriate for your child."}</p>
      </> : <>
        <h3 className="font-bold">Age classification data temporarily unavailable</h3>
        <p className="mt-1 text-sm text-ps-muted">We could not confirm the current age classifications from Steam. Check the Steam listing or try again later.</p>
      </>}
    </div>}
  </ReportSection>;
}

export default function GameReport({ game, assessment, sources, incomplete, classificationSourcesAvailable, staleRetrievedAt, alternatives = [], igdbRatings = [], igdbGameplay = null }: {
  game: SteamGameMetadata & { title: string }; assessment: SteamAssessment; incomplete: boolean;
  alternatives?: ReturnType<typeof selectGameAlternatives>;
  igdbRatings?: IgdbReportRating[];
  igdbGameplay?: IgdbGameplayContext | null;
  sources: AssessmentSources; classificationSourcesAvailable: boolean; staleRetrievedAt?: string;
}) {
  const summary = parentalSummary(game, assessment, sources, { incomplete, stale: Boolean(staleRetrievedAt), igdbGameplay, igdbRatings });
  const coverage = reportCoverage(game, sources);
  const overview = reportOverviewStatus(assessment.categories, coverage);
  const features = enrichedPositiveGameplay(game, assessment, igdbGameplay, Boolean(staleRetrievedAt));
  const positiveFinding = assessment.categories.find(({ category }) => category === "positive");
  const modes = steamGameModes(game);
  const related=steamContextEvidence(igdbGameplay,[game.shortDescription,game.aboutTheGame,game.detailedDescription,game.developerMatureDisclosure],Boolean(staleRetrievedAt)||game.comingSoon||game.appType!=="game");
  const relatedUsed=Object.values(related).some(items=>items.length>0);
  const relatedEvidence=(items:string[],heading:string)=>items.length>0&&igdbGameplay?<details className="mt-3 rounded-xl border border-ps-border bg-ps-canvas p-3 text-sm text-ps-muted"><summary className="cursor-pointer font-bold text-ps-accent">{heading} · IGDB</summary><ul className="mt-2 list-disc space-y-1 pl-5">{items.map(item=><li key={item}>{item}</li>)}</ul><p className="mt-2">Related information only. Steam edition applicability unconfirmed; the Steam safety assessment is unchanged. <a href={igdbGameplay.sourceUrl} className="underline">IGDB source</a> · Retrieved <time dateTime={igdbGameplay.retrievedAt}>{igdbGameplay.retrievedAt.slice(0,10)} UTC</time></p></details>:null;
  const multiplayer = [...new Set(game.multiplayer?.map(({ name }) => name))];
  const headerImage = steamArtworkUrl(game.headerImage);
  const findings = (categories: Category[]) => <div className="grid gap-3 sm:grid-cols-2">
    {assessment.categories.filter(({ category }) => categories.includes(category)).map((finding) =>
      <ReportFinding key={finding.category} finding={finding} presentation={reportFinding(finding, coverage)} supplementary={supplementaryContentEvidence(igdbRatings, finding.category)} />)}
  </div>;

  return (
    <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-5xl flex-1 space-y-5 px-4 pb-14 pt-6 sm:space-y-6 sm:px-8 sm:pt-10">
      <Link href="/" className="inline-flex min-h-11 items-center font-bold text-ps-accent underline underline-offset-4">← Search for another game</Link>
      <header className="grid overflow-hidden rounded-3xl border border-ps-border bg-ps-panel md:grid-cols-[1fr_0.85fr] md:items-start">
        <div className="bg-ps-placeholder-art md:order-2 md:m-5 md:overflow-hidden md:rounded-2xl">
          {headerImage ? <Image src={headerImage} alt="" width={460} height={215} unoptimized preload
            referrerPolicy="no-referrer" className="aspect-[460/215] h-auto w-full object-cover" />
            : <div className="grid min-h-20 place-items-center px-4 text-center text-sm text-ps-muted">Steam header image unavailable</div>}
        </div>
        <div className="min-w-0 p-5 sm:p-7 md:order-1 md:pr-0">
          <h1 className="break-words text-4xl font-bold leading-tight tracking-tight sm:text-5xl">{game.title}</h1>
          <p className="mt-3 text-base leading-relaxed text-ps-muted">{formatSteamDescription(game.shortDescription) || "Steam did not provide a short description."}</p>
          <dl className="mt-4 grid gap-2 text-sm">
            <div><dt className="inline font-bold">Genres </dt><dd className="inline text-ps-muted">{game.genres?.map(({ name }) => name).join(", ") || "Unavailable"}</dd></div>
            <div><dt className="inline font-bold">Platforms </dt><dd className="inline text-ps-muted">{game.platforms?.join(", ") || "Unavailable"}</dd></div>
            <div><dt className="inline font-bold">Release </dt><dd className="inline text-ps-muted">{game.releaseDate ?? (game.comingSoon ? "Coming soon" : "Date unavailable")}</dd></div>
          </dl>
        </div>
      </header>
      {staleRetrievedAt && <p role="status" className="rounded-xl border border-ps-warning-border bg-ps-warning-bg px-4 py-3 text-sm text-ps-warning-text">
        <strong>Outdated Steam information.</strong> The last usable data was retrieved on{" "}
        <time dateTime={staleRetrievedAt}>{new Intl.DateTimeFormat("en-AU", { dateStyle: "long", timeZone: "Australia/Brisbane" }).format(new Date(staleRetrievedAt))}</time>.
        Check Steam and the official classification for current information.
      </p>}
      {incomplete && <p role="status" className="rounded-xl border border-ps-soft-border bg-ps-tint px-4 py-3 text-sm">
        Some Steam sources did not return data. The report uses the evidence available, and missing information remains unknown.
      </p>}
      <section aria-labelledby="overall-heading" className="rounded-3xl bg-[#352145] p-5 text-white sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="overall-heading" className="text-2xl font-bold tracking-tight sm:text-3xl">Overall assessment</h2>
          <ReportStatus state={overview.status} label={overview.label} />
        </div>
        <p className="mt-4 max-w-3xl text-lg font-bold">{summary.gameplay}</p>
        {summary.igdbGameplayUsed && igdbGameplay && <p className="mt-2 text-xs text-[#f1e6f6]">Supplementary gameplay information: <a href={igdbGameplay.sourceUrl} className="underline underline-offset-2">IGDB</a>. Not independently verified for the Steam edition.</p>}
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#f1e6f6] sm:text-base">{summary.parental}</p>
        <div className={`flex flex-col gap-4 md:flex-row md:items-end ${overview.concerns.length > 0 ? "mt-5 border-t border-white/20 pt-4" : "mt-4"}`}>
          {overview.concerns.length > 0 && <div className="min-w-0">
            <h3 className="mb-2 text-sm font-bold">Key concerns</h3>
            <ul className="flex flex-wrap gap-2">{overview.concerns.map((item) =>
              <li key={item.category}><a href={`#finding-${item.category}`} className="inline-flex min-h-11 items-center underline decoration-white/60 underline-offset-4 [[data-theme=dark]_&]:no-underline">
                <ReportStatus state={item.state} label={item.label} />
              </a></li>)}</ul>
          </div>}
          <ReportShare key={game.appId} appId={game.appId} title={game.title}
            url={SITE_URL + gameReportPath(game.appId, game.title)} />
        </div>
      </section>
      <ReportActions key={game.appId} appId={game.appId} retailers={retailerSearchLinks(game)} />
      <nav aria-label="In this report" className="flex flex-wrap gap-x-4 gap-y-1 px-1 text-sm font-bold text-ps-accent">
        {sections.flatMap(([id, title]) => id === "transparency" && alternatives.length ? [["alternatives", "Game alternatives"], [id, title]] : [[id, title]]).map(([id, title]) => <a key={id} href={`#${id}`} className="inline-flex min-h-11 items-center underline underline-offset-4">{title}</a>)}
      </nav>
      <Classifications game={game} sourcesAvailable={classificationSourcesAvailable} igdbRatings={igdbRatings} />
      <ReportSection id="game-modes" title="Game modes">
        {modes.length ? <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {modes.map(({ id, label, description, onlineConcern }) => <li key={id} className="flex items-start gap-3 rounded-xl border border-ps-border bg-ps-canvas p-3">
            <GameModeIcon mode={id} />
            <div>
              <h3 className="text-sm font-bold">{label}</h3>
              {onlineConcern && <div className="mt-1">
                <ReportStatus state="potential_concern" tooltip={ONLINE_INTERACTION_EXPLANATION} />
              </div>}
              <p className="mt-1 text-sm text-ps-muted">{description}</p>
            </div>
          </li>)}
        </ul> : <p className="text-sm text-ps-muted">No game modes are listed in the available Steam data.</p>}
        {relatedEvidence(related.modes,"Related Windows PC game modes")}
      </ReportSection>
      <ReportSection id="positive" title="Positive gameplay features">
        <p className="mb-4 text-sm text-ps-muted">Select a feature for a brief explanation.</p>
        <PositiveFeatureChips features={features} />
        {features.some(feature => feature.supplementary) && <p className="mt-3 text-sm text-ps-muted">Features marked IGDB are supplementary gameplay information, not independently verified for this Steam edition. Positive gameplay features can coexist with content concerns.</p>}
        {!!positiveFinding?.evidence.length && <ReportEvidence evidence={positiveFinding.evidence}
          coverage={reportFinding(positiveFinding, coverage).evidenceCoverage} />}
      </ReportSection>
      <ReportSection id="content" title="Content suitability">{findings(content)}</ReportSection>
      <ReportSection id="online" title="Online safety">
        <h3 className="font-bold">Multiplayer features listed by Steam</h3>
        <p className="mb-3 mt-1 text-sm text-ps-muted">{multiplayer.length ? multiplayer.map((name, index) =>
          <span key={name}>{index > 0 && " · "}<strong>{name}</strong></span>)
          : "Multiplayer features are unknown in the available data."}</p>
        <p className="mb-4 text-sm text-ps-muted">{game.workshop
          ? <><strong>Steam Workshop</strong> is listed. Community content and modifications can differ from the base game.</>
          : "Steam Workshop availability and other ways to install modifications are unknown."}</p>
        {findings(["onlineInteraction", "userContent"])}
        {relatedEvidence(related.online,"Related online interaction evidence")}
        {relatedEvidence(related.ugc,"Related community content evidence")}
      </ReportSection>
      <ReportSection id="spending" title="Spending considerations">
        <p className="mb-4 text-sm text-ps-muted">{game.downloadableContent
          ? "Steam lists downloadable add-ons. This report does not establish whether they are free, paid, or included in a particular edition."
          : "Additional paid content is unknown in the available data."}</p>
        {findings(["purchases"])}
        {relatedEvidence(related.spending,"Related additional content and purchase evidence")}
      </ReportSection>
      <GameAlternatives appId={game.appId} alternatives={alternatives} />
      <ReportSection id="transparency" title="How this report works">
        <p className="mb-2 text-sm text-ps-muted">Assessed <time dateTime={assessment.assessmentDate}>{assessment.assessmentDate.slice(0, 10)} UTC</time> · Rules version {assessment.rulesVersion}</p>
        <p className="mb-2 text-sm text-ps-muted">PlaySafe uses a versioned assessment engine to analyse Australian English Steam data, including classification advice, developer disclosures, listed features and community tags. Supplementary information from IGDB may be available for matched games. Community tags may support a finding but do not establish its severity.</p>
        {(relatedUsed || igdbRatings.length > 0 || summary.igdbGameplayUsed || features.some(feature => feature.supplementary)) && <p className="mb-2 text-sm text-ps-muted">{SUPPLEMENTARY_IGDB_NOTICE} Evidence policy {REPORT_EVIDENCE_POLICY_VERSION}. Data provided by <a href="https://www.igdb.com/" className="underline underline-offset-2">IGDB</a>.</p>}
        <p className="mb-3 text-sm text-ps-muted">This report is informational. Game information may be incomplete or change by edition or region. Unknown evidence does not establish that a game is suitable. Check the official classification and consider your child and how they would play.</p>
        <Link href="/methodology" className="font-bold text-ps-accent underline underline-offset-4">Read the assessment methodology</Link>
      </ReportSection>
      <p className="px-1 text-sm text-ps-muted">
        Have feedback or spotted something we&apos;ve missed?{" "}
        <a href={FEEDBACK_MAILTO} className="font-bold text-ps-accent underline underline-offset-4">Contact us</a>.
      </p>
      <div className="flex justify-end">
        <a href="#main-content" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-ps-border bg-ps-panel px-4 text-sm font-bold text-ps-accent hover:bg-ps-chip focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ps-accent">
          <span aria-hidden="true">↑</span>
          Back to top
        </a>
      </div>
    </main>
  );
}
