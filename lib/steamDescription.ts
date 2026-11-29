const entities: Record<string, string> = {
  amp: "&",
  apos: "'",
  gt: ">",
  hellip: "…",
  ldquo: "“",
  lt: "<",
  mdash: "—",
  nbsp: " ",
  ndash: "–",
  quot: '"',
  rdquo: "”",
  rsquo: "’",
};

export function formatSteamDescription(value: string | null | undefined) {
  // Remove source markup before decoding, then render the result as React text.
  return (value ?? "").replace(/<\/?[a-z][^<>]*>/gi, " ")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (original, entity: string) => {
      const key = entity.toLowerCase();
      if (!key.startsWith("#")) return Object.hasOwn(entities, key) ? entities[key] : original;
      const hex = key.startsWith("#x");
      const code = Number.parseInt(key.slice(hex ? 2 : 1), hex ? 16 : 10);
      return code > 0 && code <= 0x10ffff && (code < 0xd800 || code > 0xdfff)
        ? String.fromCodePoint(code) : original;
    })
    .replace(/\s+/g, " ")
    .trim();
}

export function steamDescriptionText(html: string) {
  return html
    .replace(/<\s*\/?(?:p|br|div|li|h[1-6])\b[^>]*>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&(?:nbsp|amp|apos|quot|#39|#160);/gi, (entity) => ({
      "&nbsp;": " ", "&amp;": "&", "&apos;": "'", "&quot;": '"', "&#39;": "'", "&#160;": " ",
    })[entity.toLowerCase()] ?? entity)
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replaceAll("’", "'");
}
