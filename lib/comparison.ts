import { parseSteamAppId } from "./gameSearch.ts";
import type { SteamAssessment } from "./assessmentEngine";
import type { ReportState } from "./reportPresentation";

export type ComparisonSelection = [number | null, number | null];
export type ComparisonQuery = Record<string, string | string[] | undefined>;

export function comparisonSelection(query: ComparisonQuery): ComparisonSelection {
  const id = (value: ComparisonQuery[string]) => typeof value === "string" ? parseSteamAppId(value) : null;
  const first = id(query.game1);
  const second = id(query.game2);
  return [first, first === second ? null : second];
}

export function comparisonPath([first, second]: ComparisonSelection, fromReport = false) {
  const query = new URLSearchParams();
  if (first !== null) query.set("game1", String(first));
  if (second !== null) query.set("game2", String(second));
  if (fromReport) query.set("from", "report");
  return query.size ? `/compare?${query}` : "/compare";
}

export function comparisonMetadata(query: ComparisonQuery, staging: boolean) {
  return {
    title: "Compare Video Game Safety for Kids | PlaySafe",
    description: "Compare Steam games side by side, including age ratings, safety concerns, multiplayer options and positive gameplay features.",
    alternates: { canonical: "/compare" },
    robots: { index: !staging && !Object.keys(query).length, follow: true },
  };
}

export function selectComparisonGame(selection: ComparisonSelection, slot: 0 | 1, id: number | null): ComparisonSelection {
  if (id !== null && selection[1 - slot] === id) return selection;
  return slot === 0 ? [id, selection[1]] : [selection[0], id];
}

export function comparisonValuesDiffer(first: unknown, second: unknown) {
  return JSON.stringify(first) !== JSON.stringify(second);
}

export function comparisonFindingValue(finding: SteamAssessment["categories"][number], reportState: ReportState) {
  const evidence = finding.evidence.map(({ source, authority, label, state, id, positiveFeature, exclusionReason }) =>
    JSON.stringify([source, authority, id ?? label.trim().toLowerCase(), state, positiveFeature, Boolean(exclusionReason)]));
  return [finding.state, reportState, finding.dataCoverage, Boolean(finding.unresolvedMention), [...new Set(evidence)].sort()];
}
