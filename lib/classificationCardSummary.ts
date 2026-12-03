import type { ClassificationCard } from "./reportClassifications";

const split = (value: string | null | undefined) => value?.split(/[,;\r\n]+/).map(part => part.trim()).filter(Boolean) ?? [];
const key = (value: string) => value.normalize("NFKC").toLowerCase().replace(/[‐‑–—]/g, "-").replace(/\s+/g, " ").replace(/[.]+$/, "").trim();
function unique(values: string[], seen = new Set<string>()) {
  return values.filter(value => {
    const id = key(value);
    if (!id || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

export function classificationCardSummary(card: ClassificationCard) {
  // Use the existing primary advice. Where a translation exists, show it
  // instead of the duplicated original; full original evidence remains below.
  const primary = unique(split(card.englishDescriptors || card.descriptors));
  const seen = new Set(primary.map(key));
  const additionalIgdb = unique((card.igdb ?? []).flatMap(record => record.descriptors.flatMap(split)), seen);
  const sources = [
    ...(card.external.length ? ["Classification authority"] : []),
    ...(card.steam.length ? ["Steam"] : []),
    ...(card.igdb?.length ? ["IGDB"] : []),
  ];
  return { primary, additionalIgdb, sources, related: card.group === "related", hasIgdb: Boolean(card.igdb?.length) };
}
