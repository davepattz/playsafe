export type SteamEdition = { platform?: string; version?: string };

export type VerifiedClassification = {
  appId: number;
  region: string;
  authority: string;
  authorityId: string;
  rating: string;
  consumerAdvice?: string;
  sourceUrl: `https://${string}`;
  kind: "authority" | "iarc";
  method: string;
  classificationDate?: string;
  verifiedAt: string;
  reference?: string;
  productionCompany?: string;
  platform?: string;
  version?: string;
  note?: string;
  applicability:
    | { status: "unconfirmed"; reason: string }
    | { status: "confirmed"; evidenceUrl: `https://${string}`; edition?: SteamEdition };
};

// Curated independently of the Steam cache. Each App ID and edition scope is reviewed by hand.
export const verifiedClassifications: readonly VerifiedClassification[] = [
  {
    appId: 1167630,
    region: "North America",
    authority: "ESRB",
    authorityId: "esrb",
    rating: "T",
    consumerAdvice: "Drug Reference, Fantasy Violence, Mild Language",
    sourceUrl: "https://www.esrb.org/ratings/39588/teardown/",
    kind: "authority",
    method: "ESRB published rating record",
    verifiedAt: "2026-12-02",
    reference: "39588",
    platform: "PlayStation 5, Xbox Series",
    applicability: {
      status: "unconfirmed",
      reason: "The ESRB record explicitly lists PlayStation 5 and Xbox Series; applicability to the Steam PC edition is unconfirmed.",
    },
  },
  {
    appId: 1623730,
    region: "Australia",
    authority: "Australian Classification",
    authorityId: "acb",
    rating: "PG",
    consumerAdvice: "Mild Violence",
    sourceUrl: "https://www.classification.gov.au/titles/palworld",
    kind: "iarc",
    method: "IARC Global Rating Tool",
    classificationDate: "2026-09-28",
    verifiedAt: "2026-12-01",
    reference: "CLAS-377190",
    productionCompany: "Pocketpair, Inc.",
    platform: "Not specified",
    version: "Original",
    note: "The current register lists 28 September 2026. An older indexed copy listed 25 September 2024 under the same reference.",
    applicability: {
      status: "unconfirmed",
      reason: "The register leaves the platform unspecified. PlaySafe could not confirm that the classified version applies to the Steam edition.",
    },
  },
];

export function appliesToSteam(record: VerifiedClassification, edition: SteamEdition) {
  const { applicability } = record;
  if (applicability.status !== "confirmed") return false;
  const scope = applicability.edition;
  return (!scope?.platform || scope.platform === edition.platform)
    && (!scope?.version || scope.version === edition.version);
}
