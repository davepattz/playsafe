import type { SteamClassification, SteamGameMetadata } from "./steamMetadata";
import { appliesToSteam, verifiedClassifications } from "./verifiedClassifications.ts";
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

// Exact regional descriptor translations; preserve the original text for evidence.
const germanDescriptors = new Map([["gewalt", "Violence"]]);
const translations = new Map<string, ReadonlyMap<string, string>>([
  ["dejus", new Map([
    ["violência", "Violence"],
    ["atos criminosos", "Criminal acts"],
    ["violência extrema", "Extreme violence"],
    ["linguagem imprópria", "Inappropriate language"],
    ["conteúdo sexual", "Sexual content"],
    ["drogas", "Drugs"],
    ["drogas ilícitas", "Illegal drugs"],
  ])],
  ["cero", new Map([["暴力", "Violence"]])],
  ["steam_germany", germanDescriptors],
  ["usk", germanDescriptors],
]);


export type ClassificationGroup = "official" | "generated" | "unverified" | "related";

export function translateClassificationAdvice(authority: string, advice: string | null) {
  const dictionary = translations.get(authority.trim().toLowerCase());
  if (!dictionary || !advice) return null;
  return [...new Set(advice.split(/[,;\r\n]+/).flatMap(line => dictionary.get(line.trim().toLowerCase()) ?? []))].join("\n") || null;
}

export function gameSpecificAdvice(advice: string | null) {
  if (!advice?.trim()) return null;
  // Do not infer content from generic explanations of what a rating band permits.
  if (/^\s*(?:games?|titles?|software|content|video games?)\s+(?:in|with|rated|classified|falling)\b/i.test(advice)
      || /\b(?:games?|titles?|content)\s+in\s+this\s+(?:category|rating|age group)\b/i.test(advice)) return null;
  return advice;
}

export function classificationEvidence(
  game: SteamGameMetadata,
  records: readonly VerifiedClassification[] = verifiedClassifications,
  edition: SteamEdition = {},
) {
  const legacy = !(game.reportedClassifications?.length);
  const entries: (SteamClassification | null)[] = legacy
    ? [...(game.classifications ?? []), game.australianClassification, game.steamAustralianRating]
    : game.reportedClassifications!;
  const origins = new Map<string, Set<boolean>>();
  const identity = (entry: SteamClassification) => JSON.stringify([entry.authority.trim().toLowerCase(), entry.rating.trim().toLowerCase()]);
  for (const entry of entries) {
    if (!entry || entry.generated === undefined) continue;
    const key = identity(entry);
    const set = origins.get(key) ?? new Set<boolean>();
    set.add(entry.generated);
    origins.set(key, set);
  }
  const seen = new Set<string>();
  const steam = entries.flatMap(raw => {
    if (!raw?.authority.trim() || !raw.rating.trim()) return [];
    const entry: SteamClassification = raw;
    const id = entry.authority.trim().toLowerCase();
    const flags = origins.get(identity(entry));
    const origin = entry.generated ?? (flags?.size === 1 ? [...flags][0] : undefined);
    const known = authorities.get(id);
    const group: Exclude<ClassificationGroup, "related"> = id.startsWith("steam_") || origin === true
      ? "generated"
      : known && (origin === false || (legacy && id !== "dejus")) ? "official" : "unverified";
    const key = JSON.stringify([identity(entry), group, entry.descriptors?.trim() ?? null]);
    if (seen.has(key)) return [];
    seen.add(key);
    return [{
      entry, group, authorityId: id === "oflc" ? "acb" : id,
      region: generatedRegions.get(id) ?? known?.[0] ?? "Country or region unspecified",
      authority: group === "generated" ? null : known?.[1] ?? "Unverified authority",
      known: Boolean(known), sourceIdentifier: !known && !generatedRegions.has(id) ? entry.authority : null,
      englishDescriptors: translateClassificationAdvice(id, entry.descriptors),
    }];
  });
  const external = records.filter(record => record.appId === game.appId).map(record => ({
    record, applies: appliesToSteam(record, edition),
  }));
  return { steam, external };
}
