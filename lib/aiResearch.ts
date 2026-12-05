export type ResearchInput = { appId: number; title: string };
export interface ResearchProvider {
  research(input: ResearchInput): Promise<unknown>;
}
function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
export function groundedCandidates(candidate: unknown) {
  const metadata = record(record(candidate).groundingMetadata);
  const chunks: unknown[] = Array.isArray(metadata.groundingChunks) ? metadata.groundingChunks : [];
  const supports: unknown[] = Array.isArray(metadata.groundingSupports) ? metadata.groundingSupports : [];
  return supports.flatMap(value => {
    const support = record(value);
    const excerpt = record(support.segment).text;
    if (typeof excerpt !== "string" || !excerpt.trim()) return [];
    const indices: unknown[] = Array.isArray(support.groundingChunkIndices) ? support.groundingChunkIndices : [];
    return indices.flatMap(index => {
      if (typeof index !== "number" || !Number.isInteger(index) || index < 0) return [];
      const source = record(record(chunks[index]).web);
      if (typeof source.uri !== "string") return [];
      try { if (new URL(source.uri).protocol !== "https:") return []; } catch { return []; }
      return [{ excerpt, url: source.uri, title: typeof source.title === "string" ? source.title : "", validation: "pending" }];
    });
  });
}
