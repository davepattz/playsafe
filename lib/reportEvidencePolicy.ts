// Shared vocabulary for future platform-independent reports.
// Provider identity, edition applicability, and evidence strength are distinct.
export type EvidenceProvider = "steam" | "igdb" | "classification_authority" | "documented_review";
export type EvidenceScope = "edition_confirmed" | "storefront_reported" | "unconfirmed";
export type EvidencePurpose = "classification" | "content" | "gameplay";
export type EvidenceProvenance = {
  provider: EvidenceProvider;
  scope: EvidenceScope;
  purpose: EvidencePurpose;
  sourceUrl?: string;
  retrievedAt?: string;
};
export const REPORT_EVIDENCE_POLICY_VERSION = "1.0.0";
export const SUPPLEMENTARY_IGDB_NOTICE = "IGDB information supplements the Steam report. Its applicability to this edition is unconfirmed; it does not change safety findings.";
export function canInfluenceSafetyFinding(evidence: EvidenceProvenance): boolean {
  // Conservative eligibility gate, not a severity decision. Existing Steam
  // rules still determine which specific claims can establish a finding.
  return evidence.purpose === "content" &&
    evidence.provider !== "igdb" &&
    evidence.scope !== "unconfirmed";
}
export function igdbProvenance(purpose: EvidencePurpose, sourceUrl?: string, retrievedAt?: string): EvidenceProvenance {
  return { provider: "igdb", scope: "unconfirmed", purpose, sourceUrl, retrievedAt };
}
