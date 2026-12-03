import type { IgdbReportRating } from "./igdbReportRatings";
import type { SteamClassification, SteamGameMetadata } from "./steamMetadata";
import { australianRatingLabel } from "./reportPresentation.ts";
import { verifiedClassifications } from "./verifiedClassifications.ts";
import { classificationEvidence, translateClassificationAdvice, type ClassificationGroup } from "./classificationEvidence.ts";
import type { SteamEdition, VerifiedClassification } from "./verifiedClassifications";

type Group = ClassificationGroup;
type ExternalEvidence = { record: VerifiedClassification; applies: boolean };
type SteamEvidence = { entry: SteamClassification; group: Exclude<Group, "related"> };
export type ClassificationCard = {
  key: string;
  system: string;
  region: string;
  authority: string | null;
  authorityId: string;
  sourceIdentifier: string | null;
  rating: string;
  descriptors: string | null;
  englishDescriptors: string | null;
  group: Group;
  steam: SteamEvidence[];
  external: ExternalEvidence[];
  preferred: boolean;
  igdb?: IgdbReportRating[];
};

const unspecifiedRegion = "Country or region unspecified";
const ratingKey = (rating: string) => rating.toLowerCase().replace(/\s/g, "");
const priority: Record<Group, number> = { official: 1, generated: 2, unverified: 3, related: 4 };

export function reportClassifications(
  game: SteamGameMetadata,
  sourcesAvailable: boolean,
  records: readonly VerifiedClassification[] = verifiedClassifications,
  edition: SteamEdition = {},
  igdbRatings: readonly IgdbReportRating[] = [],
) {
  const { steam, external } = classificationEvidence(game, records, edition);
  const cards = new Map<string, ClassificationCard>();
  function add(card: ClassificationCard) {
    const australian = card.region === "Australia" && ["acb", "steam_australia"].includes(card.authorityId);
    const label = australian ? australianRatingLabel(card.rating.trim()) : card.rating;
    const key = JSON.stringify([card.region === unspecifiedRegion ? card.system : card.region, ratingKey(label)]);
    if (australian && card.authorityId === "acb" && (card.group === "official" || card.group === "related")) {
      card = { ...card, rating: label };
    }
    const previous = cards.get(key);
    if (!previous) {
      cards.set(key, { ...card, key });
      return;
    }
    const first = (card.preferred ? 0 : priority[card.group]) < (previous.preferred ? 0 : priority[previous.group])
      ? card : previous;
    const steam = [...previous.steam, ...card.steam];
    // Merge display advice within the same Steam source type. Keep all evidence separately.
    const descriptors = mergeAdvice(previous.group === card.group && !first.external.length
      ? [previous.descriptors, card.descriptors] : [first.descriptors]);
    const englishDescriptors = mergeAdvice(previous.group === card.group && !first.external.length
      ? [previous.englishDescriptors, card.englishDescriptors] : [first.englishDescriptors]);
    cards.set(key, { ...first, key, descriptors, englishDescriptors, steam, external: [...previous.external, ...card.external] });
  }
  for (const { entry, group, authorityId, region, authority, sourceIdentifier, englishDescriptors } of steam) {
    add({
      key: "", system: group === "generated" ? entry.authority.trim().toLowerCase() : authorityId,
      region, authority, authorityId, group, rating: entry.rating, descriptors: entry.descriptors,
      englishDescriptors, steam: [{ entry, group }], external: [], preferred: false, sourceIdentifier,
    });
  }
  for (const { record, applies } of external) {
    add({
      key: "", system: record.authorityId, region: record.region, authority: record.authority,
      authorityId: record.authorityId, sourceIdentifier: null, rating: record.rating,
      descriptors: record.consumerAdvice ?? null, englishDescriptors: translateClassificationAdvice(record.authorityId, record.consumerAdvice ?? null),
      group: applies ? "official" : "related", steam: [], external: [{ record, applies }], preferred: applies,
    });
  }

  // Only merge matching region/rating tiles; preserve all IGDB provenance separately.
  for (const rating of igdbRatings) {
    const label = rating.authorityId === "acb" ? australianRatingLabel(rating.rating) : rating.rating;
    const key = JSON.stringify([rating.region, ratingKey(label)]);
    const existing = cards.get(key);
    if (existing) {
      cards.set(key, { ...existing, igdb: [...(existing.igdb ?? []), rating] });
    } else {
      cards.set(key, { key, system: rating.authorityId, authorityId: rating.authorityId, region: rating.region,
        authority: rating.authority, sourceIdentifier: null, rating: label, descriptors: null, englishDescriptors: null,
        group: "related", steam: [], external: [], preferred: false, igdb: [rating] });
    }
  }
  const sorted = [...cards.values()].sort((a, b) =>
    a.region.localeCompare(b.region, "en") || Number(b.preferred) - Number(a.preferred) || a.key.localeCompare(b.key, "en"));
  const conflicts = [...new Set(sorted.map(({ region }) => region))].flatMap((region) => {
    if (region === unspecifiedRegion) return [];
    const regional = sorted.filter((card) => card.region === region);
    if (regional.length < 2) return [];
    const applicable = regional.filter((card) => card.group !== "related");
    const preferred = applicable.filter((card) => card.preferred);
    const explanation = applicable.length < 2
      ? "Sources show differing ratings. Applicability of the related records to this Steam edition is unconfirmed."
      : preferred.length === 1
        ? "PlaySafe gives priority to the verified classification for this Steam edition and shows the differing ratings for reference."
        : "Sources report differing ratings. Check the source and edition before relying on a rating.";
    return [{ region, explanation }];
  });
  return {
    official: sorted.filter(({ group }) => group === "official"),
    generated: sorted.filter(({ group }) => group === "generated"),
    unverified: sorted.filter(({ group }) => group === "unverified"),
    related: sorted.filter(({ group }) => group === "related"),
    conflicts,
    state: sorted.length
      ? "available" : sourcesAvailable ? "missing" : "temporarily_unavailable",
  } as const;
}

function mergeAdvice(values: (string | null)[]) {
  return [...new Set(values.flatMap((text) => text?.split(/\r?\n/).filter((line) => line.trim()) ?? []))].join("\n") || null;
}
