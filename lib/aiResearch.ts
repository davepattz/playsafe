// Diagnostic-only provider interface. No report integration.
export type ResearchInput = { appId: number; title: string };
export interface ResearchProvider {
  research(input: ResearchInput): Promise<unknown>;
}
export function groundedCandidates(candidate: any) {
  const chunks = candidate?.groundingMetadata?.groundingChunks ?? [];
  const supports = candidate?.groundingMetadata?.groundingSupports ?? [];
  return supports.flatMap((support: any) => {
    const excerpt = support?.segment?.text;
    if (typeof excerpt !== "string" || !excerpt.trim()) return [];
    return (support.groundingChunkIndices ?? []).flatMap((index: number) => {
      const source = chunks[index]?.web;
      if (typeof source?.uri !== "string" || !source.uri.startsWith("https://")) return [];
      return [{ excerpt, url: source.uri, title: source.title ?? "", validation: "pending" }];
    });
  });
}
