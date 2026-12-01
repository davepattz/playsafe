import type { ReactNode } from "react";
import {
  GameModeIcon, PositiveFeatureChips, ReportEvidence, ReportExplanation, ReportStatus,
} from "@/components/report/ReportSections";
import { comparisonFindingValue, comparisonValuesDiffer } from "@/lib/comparison";
import type { loadReport } from "@/lib/loadReport";
import { reportClassifications } from "@/lib/reportClassifications";
import { ClassificationDetails, RatingTile } from "@/components/report/ClassificationDetails";
import {
  ONLINE_INTERACTION_EXPLANATION, positiveGameplayFeatures, reportCoverage, reportFinding, reportOverviewStatus, steamGameModes,
} from "@/lib/reportPresentation";

type Report = Extract<Awaited<ReturnType<typeof loadReport>>, { status: "ready" }>;
type Finding = Report["assessment"]["categories"][number];
type Classification = ReturnType<typeof reportClassifications>["official"][number];
type Row = { label: string; different: boolean; cells: [ReactNode, ReactNode] };

const hideMatching = "group-data-[differences=true]:hidden";
const missing = (text: string) => <p className="text-sm text-[#514960]">{text}</p>;
const union = <T,>(first: T[], second: T[]) => [...new Set([...first, ...second])];
const pair = <T, U>(first: T, second: T, map: (item: T) => U): [U, U] => [map(first), map(second)];

function prepare({ game, assessment, sources, classificationSourcesAvailable }: Report) {
  const coverage = reportCoverage(game, sources);
  return {
    game, assessment, coverage, classificationSourcesAvailable,
    classifications: reportClassifications(game, classificationSourcesAvailable),
    overview: reportOverviewStatus(assessment.categories, coverage),
    features: positiveGameplayFeatures(assessment.categories),
    modes: steamGameModes(game),
  };
}

function classificationCell(cards: Classification[], item: ReturnType<typeof prepare>) {
  return cards.length ? cards.map((card) => <div key={card.key}>
    <RatingTile card={card} />
    <ClassificationDetails card={card} storeUrl={item.game.storeUrl} />
    {item.classifications.conflicts.filter(({ region }) => region === card.region).map(({ region, explanation }) =>
      <p key={region} className="mt-2 text-sm text-[#514960]">{explanation}</p>)}
  </div>) : missing(item.classificationSourcesAvailable ? "No classification available" : "Classification data temporarily unavailable");
}

export default function ComparisonResults({ first, second }: { first: Report; second: Report }) {
  const [a, b] = pair(first, second, prepare);
  const classificationRows: Row[] = [];
  for (const [group, title] of [
    ["official", "Official classifications"], ["generated", "Steam-generated ratings"], ["unverified", "Ratings with unverified sources"],
    ["related", "Related official records"],
  ] as const) {
    const cards = [...a.classifications[group], ...b.classifications[group]].sort((left, right) =>
      left.region.localeCompare(right.region, "en") || left.key.localeCompare(right.key, "en"));
    const bySystem = (card: Classification) => JSON.stringify([card.region, card.system]);
    for (const system of new Set(cards.map(bySystem))) {
      const card = cards.find((entry) => bySystem(entry) === system)!;
      const groups = pair(a, b, (item) => item.classifications[group].filter((entry) => bySystem(entry) === system));
      const value = (item: typeof a, entries: Classification[]) => [
        item.classificationSourcesAvailable,
        entries.map(({ key, descriptors, external, steam }) => [
          key, descriptors?.toLowerCase().split("\n").map((descriptor) => descriptor.trim()).sort(),
          external.map(({ record, applies }) => [record.kind, record.reference ?? record.sourceUrl, applies]),
          [...new Set(steam.map(({ group }) => group))].sort(),
        ]),
        item.classifications.conflicts.find(({ region }) => region === card.region)?.explanation,
      ];
      classificationRows.push({
        label: [card.region, card.authority ?? card.sourceIdentifier, title].filter(Boolean).join(" · "),
        different: comparisonValuesDiffer(value(a, groups[0]), value(b, groups[1])),
        cells: [classificationCell(groups[0], a), classificationCell(groups[1], b)],
      });
    }
  }
  if (!classificationRows.length) classificationRows.push({
    label: "Age classification data",
    different: a.classificationSourcesAvailable !== b.classificationSourcesAvailable,
    cells: pair(a, b, (item) => classificationCell([], item)),
  });

  const guidance: Row = {
    label: "Overall assessment",
    different: comparisonValuesDiffer(...pair(a, b, ({ overview }) =>
      [overview.status, overview.concerns.map(({ category, state }) => [category, state])])),
    cells: pair(a, b, ({ assessment, overview }) => <>
      <ReportStatus state={overview.status} label={overview.label} />
      <p className="mt-2 text-sm font-bold">{assessment.overallGuidance}</p>
      <p className="mt-2 text-sm text-[#514960]">{assessment.summary}</p>
      {overview.concerns.length > 0 && <ul className="mt-2 space-y-1" aria-label="Key concerns">
        {overview.concerns.map(({ category, state, label }) => <li key={category}><ReportStatus state={state} label={label} /></li>)}
      </ul>}
    </>),
  };

  const safetyRows: Row[] = a.assessment.categories.filter(({ category }) => category !== "positive").flatMap((left) => {
    const right = b.assessment.categories.find(({ category }) => category === left.category);
    if (!right) return [];
    const presentations = [reportFinding(left, a.coverage), reportFinding(right, b.coverage)] as const;
    const render = (finding: Finding, presentation: typeof presentations[number]) => <>
      <ReportStatus {...presentation} />
      <p className="mt-2 text-sm text-[#514960]"><ReportExplanation {...presentation} /></p>
      <ReportEvidence evidence={finding.evidence} coverage={presentation.evidenceCoverage} />
    </>;
    return [{
      label: left.label,
      different: comparisonValuesDiffer(comparisonFindingValue(left, presentations[0].state), comparisonFindingValue(right, presentations[1].state)),
      cells: [render(left, presentations[0]), render(right, presentations[1])],
    }];
  });

  const positiveRows: Row[] = union(a.features.map(({ id }) => id), b.features.map(({ id }) => id)).map((id) => {
    const [left, right] = pair(a, b, (item) => item.features.find((feature) => feature.id === id));
    return {
      label: (left ?? right)!.label,
      different: Boolean(left) !== Boolean(right),
      cells: pair(left, right, (feature) => feature ? <PositiveFeatureChips features={[feature]} />
        : missing("Feature not identified in available data")),
    };
  });
  const positive = pair(a, b, (item) => {
    const finding = item.assessment.categories.find(({ category }) => category === "positive")!;
    return { finding, presentation: reportFinding(finding, item.coverage) };
  });
  positiveRows.unshift({
    label: "Positive gameplay assessment",
    different: comparisonValuesDiffer(...pair(...positive, ({ finding, presentation }) => comparisonFindingValue(finding, presentation.state))),
    cells: pair(...positive, ({ finding, presentation }) => <>
      <ReportStatus {...presentation} />
      <ReportEvidence evidence={finding.evidence} coverage={presentation.evidenceCoverage} />
    </>),
  });

  const modeRows: Row[] = union(a.modes.map(({ id }) => id), b.modes.map(({ id }) => id)).map((id) => {
    const [left, right] = pair(a, b, (item) => item.modes.find((mode) => mode.id === id));
    return {
      label: (left ?? right)!.label,
      different: left?.onlineConcern !== right?.onlineConcern,
      cells: pair(left, right, (mode) => mode ? <>
        <GameModeIcon mode={mode.id} />
        <p className="my-2 text-sm">{mode.description}</p>
        {mode.onlineConcern && <ReportStatus state="potential_concern" tooltip={ONLINE_INTERACTION_EXPLANATION} />}
      </> : missing("Mode not listed in available Steam data")),
    };
  });
  if (!modeRows.length) modeRows.push({
    label: "Steam game modes",
    different: Boolean(a.game.categories || a.game.multiplayer) !== Boolean(b.game.categories || b.game.multiplayer),
    cells: pair(a, b, () => missing("No game modes listed in available Steam data")),
  });
  const platforms: Row = {
    label: "Supported platforms",
    different: comparisonValuesDiffer(...pair(a, b, ({ game }) => game.platforms?.map((platform) => platform.toLowerCase()).sort() ?? null)),
    cells: pair(a, b, ({ game }) => missing(game.platforms?.join(", ") || "Platform information unavailable")),
  };

  const sections = [
    { title: "Age classifications", rows: classificationRows },
    { title: "Parent guidance and key concerns", rows: [guidance] },
    { title: "Safety findings", rows: safetyRows },
    { title: "Positive gameplay features", rows: positiveRows },
    { title: "Game modes", rows: modeRows },
    { title: "Platforms", rows: [platforms] },
  ];
  return <div className="space-y-4">
    <div className="sticky top-0 z-[5] grid grid-cols-2 gap-2 rounded-xl border border-[#e8ddee] bg-[#f3eaf8] p-2 text-sm font-bold sm:gap-4 sm:px-4">
      {[first, second].map(({ game }, index) => <a key={game.appId} href={`#compare-slot-${index}`}
        title={game.title} className="min-w-0 truncate hover:underline">{game.title}</a>)}
    </div>
    {sections.map(({ title, rows }) => <section key={title} aria-label={title}
      className={`space-y-3 rounded-2xl border border-[#e8ddee] bg-white p-2 sm:p-4 ${rows.some(({ different }) => different) ? "" : hideMatching}`}>
      <h2 className="text-xl font-bold">{title}</h2>
      {rows.map(({ label, cells, different }) => <div key={label} className={different ? "" : hideMatching}>
        <h3 className="mb-1 text-sm font-bold text-[#563569]">{label}</h3>
        <div className="grid grid-cols-2 gap-2 sm:gap-4">
          {cells.map((cell, index) => <div key={index} role="group" aria-label={index === 0 ? first.game.title : second.game.title}
            className="min-w-0 rounded-xl border border-[#e8ddee] bg-[#fcfaff] p-2 [overflow-wrap:anywhere] sm:p-3">{cell}</div>)}
        </div>
      </div>)}
    </section>)}
    {!sections.some(({ rows }) => rows.some(({ different }) => different)) &&
      <p className="hidden rounded-xl border border-[#e8ddee] p-4 group-data-[differences=true]:block" role="status">No differences to show in the available assessment data.</p>}
  </div>;
}
