import type { GameIdentity, GamePlatform, ProviderIdentifier } from "./gameIdentity";
import type { EvidenceProvenance } from "./reportEvidencePolicy";
import type { Category } from "./assessmentRules";

export type CoverageState = "available" | "unavailable" | "unknown" | "stale";
export type PlatformReportSubject = {
  identity: GameIdentity | null;
  identifier: ProviderIdentifier;
  title: string;
  platform: GamePlatform;
  editionTitle: string;
};
export type PlatformEvidence = {
  category: Category;
  label: string;
  provenance: EvidenceProvenance;
  // Related title evidence must not establish release-specific findings.
  applicability: "release" | "unconfirmed";
};
export type PlatformFinding = {
  category: Category;
  label: string;
  state: "potential_concern" | "significant_concern" | "no_concerns_identified" | "informational" | "insufficient_information" | "information_unavailable" | "not_mentioned";
  explanation: string;
  coverage: CoverageState;
  evidence: PlatformEvidence[];
};
export type PlatformReport = {
  schemaVersion: 1;
  subject: PlatformReportSubject;
  coverage: { content: CoverageState; classification: CoverageState; gameplay: CoverageState; online: CoverageState; spending: CoverageState };
  assessment: { status: "assessed"; rulesVersion: string; assessedAt: string; findings: PlatformFinding[] } |
    { status: "not_assessed"; reason: string; findings: [] };
  supplementaryEvidence: PlatformEvidence[];
};
export function unassessedPlatformReport(subject: PlatformReportSubject): PlatformReport {
  return {
    schemaVersion: 1, subject,
    coverage: { content: "unknown", classification: "unknown", gameplay: "unknown", online: "unknown", spending: "unknown" },
    assessment: { status: "not_assessed", reason: "Release-specific assessment evidence is not available.", findings: [] },
    supplementaryEvidence: [],
  };
}
