import type { IgdbContentEvidence } from "@/lib/igdbContentEvidence";
import type { enrichedPositiveGameplay } from "@/lib/igdbPositiveGameplay";
import type { ReactNode } from "react";
import { NONE_IDENTIFIED, REPORT_STATE_LABELS } from "@/lib/reportPresentation";
import type { ReportState, reportFinding } from "@/lib/reportPresentation";
import type { SteamAssessment } from "@/lib/assessmentEngine";
import type { ApprovedPreviewEvidence } from "@/lib/aiApprovedReportPreview";
import { conciseApprovedEvidence, type PublicOfficialEvidence } from "@/lib/aiPublicEvidenceSummary";

type Category = SteamAssessment["categories"][number];
const neutral = "bg-ps-neutral-bg text-ps-muted";
const styles: Record<ReportState, string> = {
  significant_concern: "bg-ps-danger-bg text-ps-danger-text",
  potential_concern: "bg-ps-warning-bg text-ps-warning-text",
  insufficient_information: neutral,
  not_mentioned: neutral,
  information_unavailable: neutral,
  informational: neutral,
  no_concerns_identified: "bg-ps-positive-bg text-ps-positive-text",
};
const informationIcon = "M12 11v5m0-8h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z";
export function ReportInfoIcon() {
  return <StatusIcon path={informationIcon} />;
}

const gameModeIcons = {
  solo: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  group: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m16 0v-2a4 4 0 0 0-3-4m-1-12a4 4 0 0 1 0 8M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  competition: "m3 3 4 1 10 10-3 3L4 7 3 3Zm14 11 3-3m-6 6-3 3m6-3 4 4m0-18-4 1-4 4m-5 5-4 4m0-3 6 6m-3-3-4 4",
  online: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM2 12h20m-10-10c5 5 5 15 0 20-5-5-5-15 0-20Z",
  screen: "M3 4h18v13H3zM12 4v13m-4 4h8m-4-4v4",
  network: "M9 3h6v6H9zM2 15h6v6H2zm14 0h6v6h-6zM12 9v3m-7 3v-3h14v3",
  remote: "M3 4h13v11H3zm5 15h4m-2-4v4m9-9h3v10h-6v-3",
};

export function GameModeIcon({ mode, compact = false }: { mode: string; compact?: boolean }) {
  const path = mode === "singleplayer" ? gameModeIcons.solo
    : mode.startsWith("shared/") ? gameModeIcons.screen
    : mode.startsWith("lan") ? gameModeIcons.network
    : mode === "remoteplaytogether" || mode === "crossplatformmultiplayer" ? gameModeIcons.remote
    : mode.endsWith("pvp") ? gameModeIcons.competition
    : mode.startsWith("online") || mode === "mmo" || mode === "massivelymultiplayer" ? gameModeIcons.online
    : gameModeIcons.group;
  return <span className={compact ? "inline-flex shrink-0 text-ps-accent" : "grid size-10 shrink-0 place-items-center rounded-lg bg-ps-chip text-ps-accent"}>
    <StatusIcon path={path} />
  </span>;
}

function StatusIcon({ path }: { path: string }) {
  return <svg aria-hidden="true" className="size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d={path} />
  </svg>;
}

const icons: Record<ReportState, string> = {
  significant_concern: "M12 8v5m0 3h.01M10.3 4.7l-7.6 13A1.5 1.5 0 0 0 4 20h16a1.5 1.5 0 0 0 1.3-2.3l-7.6-13a2 2 0 0 0-3.4 0Z",
  potential_concern: "M12 8v5m0 3h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z",
  insufficient_information: "M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 1-1 1.7m0 3h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z",
  not_mentioned: informationIcon,
  information_unavailable: informationIcon,
  informational: informationIcon,
  no_concerns_identified: "m8 12 3 3 5-6m6 3a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z",
};
const sourceLabels: Record<Category["evidence"][number]["source"], string> = {
  official_classification: "Classification board",
  developer_disclosure: "Developer disclosure",
  manual_review: "Documented game-specific review",
  steam_descriptor: "Steam content descriptor",
  steam_generated_rating: "Steam-generated rating",
  unverified_rating: "Steam rating · origin unverified",
  steam_feature: "Steam feature",
  developer_description: "Steam developer description",
  community_tag: "Steam community tag",
};

export function ReportStatus({ state, label = REPORT_STATE_LABELS[state], tooltip }: {
  state: ReportState; label?: string; tooltip?: string;
}) {
  const badge = <span className={`inline-flex w-fit max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${styles[state]}`}>
    {tooltip ? <ReportInfoIcon /> : <StatusIcon path={icons[state]} />}
    {label}
  </span>;
  return tooltip ? <details>
    <summary className="inline-flex min-h-6 cursor-pointer items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ps-accent">
      {badge}<span className="sr-only">. Show status explanation</span>
    </summary>
    <p className={`mt-1 rounded-lg px-3 py-2 text-sm ${styles[state]}`}>{tooltip}</p>
  </details> : badge;
}

export function ReportSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <section id={id} aria-labelledby={`${id}-heading`} className="scroll-mt-6 rounded-2xl border border-ps-border bg-ps-panel p-4 sm:p-6">
    <h2 id={`${id}-heading`} className="mb-4 text-2xl font-bold tracking-tight">{title}</h2>
    {children}
  </section>;
}

export function PositiveFeatureChips({ features }: { features: ReturnType<typeof enrichedPositiveGameplay> }) {
  const empty = features.length === 0;
  return <ul aria-label="Gameplay feature explanations" className="flex flex-wrap items-start gap-2">
    {(empty ? [{ ...NONE_IDENTIFIED, supplementary: undefined }] : features).map(({ label, description, supplementary }) => <li key={label} className="max-w-full">
      <details>
        <summary className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-3 py-1 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ps-accent ${empty || supplementary ? neutral : styles.no_concerns_identified}`}>
          <StatusIcon path={empty || supplementary ? informationIcon : icons.no_concerns_identified} />
          {label}{supplementary && <span className="text-xs font-medium">· IGDB</span>}
          <span className="sr-only">. Show feature explanation</span>
        </summary>
        <div className="mt-1 max-w-72 rounded-lg border border-ps-border bg-ps-canvas px-3 py-2 text-sm text-ps-muted"><p>{description}</p>{supplementary && <div className="mt-2 space-y-1 border-t border-ps-border pt-2"><p>IGDB summary: {supplementary.excerpt}</p><p><a className="font-semibold underline" href={supplementary.sourceUrl}>IGDB source</a> · Retrieved <time dateTime={supplementary.retrievedAt}>{supplementary.retrievedAt.slice(0, 10)} UTC</time></p><p>Steam edition applicability unconfirmed.</p></div>}</div>
      </details>
    </li>)}
  </ul>;
}

export function ReportExplanation({ explanation, explanationEvidence }: ReturnType<typeof reportFinding>) {
  if (!explanationEvidence) return explanation;
  const { start, label } = explanationEvidence;
  return <>{explanation.slice(0, start)}<strong>{label}</strong>{explanation.slice(start + label.length)}</>;
}

export function ReviewedOfficialEvidence({ evidence }: { evidence: PublicOfficialEvidence | undefined }) {
  if (!evidence) return null;
  return <span className="block mt-1 text-ps-muted">
    {evidence.summary}. <span className="text-xs">{evidence.sources.some(source=>source.publishedAt) ? "Dated announcement evidence; current settings may differ." : "Steam developer information; not an independent safety classification."}</span>
    {" "} {evidence.sources.map((source,index) => <span key={source.url}>
      {index>0 && " · "}
      <a href={source.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-ps-accent underline">
        {source.publishedAt ? `Valve ${source.publishedAt}` : "Steam description"}
      </a>
    </span>)}
    {evidence.regional && <span className="block text-xs">Region-specific; not evidence of worldwide availability.</span>}
  </span>;
}
export function ReportFinding({ finding, presentation, supplementary = [], reviewedEvidence = [] }: {
  finding: Category; presentation: ReturnType<typeof reportFinding>;
  supplementary?: IgdbContentEvidence[]; reviewedEvidence?: ApprovedPreviewEvidence[];
}) {
  return <article id={`finding-${finding.category}`} className="min-w-0 scroll-mt-6 rounded-xl border border-ps-border px-3 py-4 sm:px-4">
    <h3 className="mb-2 text-lg font-bold leading-tight">{finding.label}</h3>
    <ReportStatus state={presentation.state} label={presentation.label} tooltip={presentation.tooltip} />
    <p className="mt-2 text-sm leading-relaxed text-ps-muted"><ReportExplanation {...presentation} /></p>
    <ReportEvidence evidence={finding.evidence} coverage={presentation.evidenceCoverage} supplementary={supplementary} reviewedEvidence={reviewedEvidence}/>
  </article>;
}

export function ReportEvidence({ evidence, coverage, supplementary = [], reviewedEvidence = [] }: { evidence: Category["evidence"]; coverage: string; supplementary?: IgdbContentEvidence[]; reviewedEvidence?: ApprovedPreviewEvidence[] }) {
  const publicEvidence = conciseApprovedEvidence(reviewedEvidence);
  return <details className="mt-2 border-t border-ps-divider pt-1 text-sm">
    <summary className="min-h-11 cursor-pointer py-3 font-bold text-ps-accent">Evidence</summary>
    <p className="mb-2 text-ps-muted">{coverage}</p>
    {evidence.length > 0 && <ul className="list-disc space-y-2 pl-5">
      {evidence.map((item, index) => <li key={index} className="break-words">
        <span className="font-bold">{sourceLabels[item.source]}{item.authority && ` (${item.authority.toUpperCase()}${item.rating ? ` · ${item.rating.toUpperCase()}` : ""})`}</span>
        <span> · <strong>{item.label}</strong>{item.weight != null && ` (tag weight ${item.weight})`}</span>
        {item.sourceUrl && <a className="ml-1 font-bold text-ps-accent underline" href={item.sourceUrl}>{item.sourceName}</a>}
        {item.originalAdvice && <p className="mt-1 whitespace-pre-line text-ps-muted">Original rating advice: {item.originalAdvice}</p>}
        {item.exclusionReason && <p className="mt-1 text-ps-muted">Excluded from this finding. {item.exclusionReason}</p>}
        {index===0 && publicEvidence.map(reviewed=><ReviewedOfficialEvidence key={reviewed.category} evidence={reviewed}/>)}
      </li>)}
    </ul>}
    {supplementary.length > 0 && <div className="mt-3 space-y-2 border-t border-ps-border pt-3 text-ps-muted">
      <p className="font-semibold">IGDB classification advice</p>
      <p>Steam edition applicability unconfirmed. This supplementary evidence does not change the finding above.</p>
      <ul className="space-y-2">
        {[...new Map(supplementary.map(item => [item.rating.id, item.rating])).values()].map(rating => {
          const descriptors = [...new Map(supplementary.filter(item => item.rating.id === rating.id).map(item => [item.descriptor.trim().toLowerCase(), item.descriptor])).values()];
          return <li key={rating.id} className="break-words">
            <p className="font-semibold">{rating.authority} · {rating.rating.toUpperCase()}</p>
            <p>{descriptors.join(", ")}</p>
            <p><a className="underline" href={rating.sourceUrl}>IGDB source</a> · Retrieved <time dateTime={rating.retrievedAt}>{rating.retrievedAt.slice(0,10)} UTC</time></p>
          </li>;
        })}
      </ul>
    </div>}
    {evidence.length === 0 && publicEvidence.length > 0 && <ul className="list-disc space-y-2 pl-5 text-sm">
      {publicEvidence.map(item=><li key={item.category}><ReviewedOfficialEvidence evidence={item}/></li>)}
    </ul>}
  </details>;
}
