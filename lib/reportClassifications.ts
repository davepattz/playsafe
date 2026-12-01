import type { SteamClassification, SteamGameMetadata } from "./steamMetadata";
import { australianRatingLabel } from "./reportPresentation";
import { appliesToSteam, verifiedClassifications } from "./verifiedClassifications";
import type { SteamEdition, VerifiedClassification } from "./verifiedClassifications";

const authorities = new Map<string, readonly [string, string]>([
  ["acb", ["Australia", "Australian Classification Board"]],
  ["oflc", ["Australia", "Australian Classification Board"]],
  ["dejus", ["Brazil", "DEJUS"]],
  ["cadpa", ["China", "CADPA"]],
  ["pegi", ["Europe", "PEGI"]],
  ["usk", ["Germany", "USK"]],
  ["igrs", ["Indonesia", "IGRS"]],
  ["agcom", ["Italy", "AGCOM"]],
  ["cero", ["Japan", "CERO"]],
  ["nzoflc", ["New Zealand", "Classification Office"]],
  ["esrb", ["North America", "ESRB"]],
  ["crl", ["Russia", "Content Rating Law"]],
  ["gmedia", ["Saudi Arabia", "General Authority of Media Regulation"]],
  ["mda", ["Singapore", "IMDA"]],
  ["fpb", ["South Africa", "Film and Publication Board"]],
  ["kgrb", ["South Korea", "GRAC"]],
  ["csrr", ["Taiwan", "Computer Software Rating Regulation"]],
]);

const generatedRegions = new Map([
  ["steam_australia", "Australia"],
  ["steam_germany", "Germany"],
  ["steam_indonesia", "Indonesia"],
]);

// ClassInd's Portuguese and English practical guides and CERO's bilingual ethics rules.
const translations = new Map<string, ReadonlyMap<string, string>>([
  ["dejus", new Map([
    ["violência", "Violence"],
    ["violência extrema", "Extreme violence"],
    ["linguagem imprópria", "Inappropriate language"],
    ["conteúdo sexual", "Sexual content"],
    ["drogas", "Drugs"],
    ["drogas ilícitas", "Illegal drugs"],
  ])],
  ["cero", new Map([["暴力", "Violence"]])],
]);

type Group = "official" | "generated" | "unverified" | "related";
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
};

const unspecifiedRegion = "Country or region unspecified";
const ratingKey = (rating: string) => rating.toLowerCase().replace(/\s/g, "");
const priority: Record<Group, number> = { official: 1, generated: 2, unverified: 3, related: 4 };

export function reportClassifications(
  game: SteamGameMetadata,
  sourcesAvailable: boolean,
  records: readonly VerifiedClassification[] = verifiedClassifications,
  edition: SteamEdition = {},
) {
  const entries: (SteamClassification | null)[] = game.reportedClassifications ??
    [...(game.classifications ?? []), game.australianClassification, game.steamAustralianRating];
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
  const explicitOrigins = new Map<string, boolean>();
  for (const entry of entries) {
    if (entry && entry.generated !== undefined) {
      explicitOrigins.set(JSON.stringify([entry.authority.trim().toLowerCase(), entry.rating.trim().toLowerCase()]), entry.generated);
    }
  }
  for (const entry of entries) {
    if (!entry?.authority.trim() || !entry.rating.trim()) continue;
    const id = entry.authority.trim().toLowerCase();
    const origin = entry.generated ?? explicitOrigins.get(JSON.stringify([id, entry.rating.trim().toLowerCase()]));
    const known = authorities.get(id);
    const generated = id.startsWith("steam_") || origin === true;
    // Older snapshots discarded the flag. Steam uses DEJUS for both types of rating.
    const group = generated ? "generated" : known && (id !== "dejus" || origin === false) ? "official" : "unverified";
    const region = generatedRegions.get(id) ?? known?.[0] ?? unspecifiedRegion;
    const authority = generated ? null : known?.[1] ?? "Unverified authority";
    const authorityId = id === "oflc" ? "acb" : id;
    const system = generated ? id : authorityId;
    const descriptors = entry.descriptors;
    const dictionary = translations.get(id);
    const translated = descriptors?.split("\n").flatMap((line) => dictionary?.get(line.trim().toLowerCase()) ?? []) ?? [];
    add({
      key: "", system, region, authority, authorityId, group, rating: entry.rating, descriptors,
      englishDescriptors: translated.join("\n") || null, steam: [{ entry, group }], external: [], preferred: false,
      sourceIdentifier: !known && !generatedRegions.has(id) ? entry.authority : null,
    });
  }
  for (const record of records) {
    if (record.appId !== game.appId) continue;
    const applies = appliesToSteam(record, edition);
    add({
      key: "", system: record.authorityId, region: record.region, authority: record.authority,
      authorityId: record.authorityId, sourceIdentifier: null, rating: record.rating,
      descriptors: record.consumerAdvice ?? null, englishDescriptors: null,
      group: applies ? "official" : "related", steam: [], external: [{ record, applies }], preferred: applies,
    });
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
