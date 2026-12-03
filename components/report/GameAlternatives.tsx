import Image from "next/image";
import Link from "next/link";
import type { selectGameAlternatives } from "@/lib/gameAlternatives";
import { ReportSection, PositiveFeatureChips } from "./ReportSections";
import AlternativeAnalytics from "./AlternativeAnalytics";

export default function GameAlternatives({ appId, alternatives }: { appId: number; alternatives: ReturnType<typeof selectGameAlternatives> }) {
  if (!alternatives.length) return null;
  return <ReportSection id="alternatives" title="Game alternatives">
    <p className="mb-4 text-sm text-ps-muted">Explore games with similar gameplay and comparable or potentially fewer content concerns.</p>
    <AlternativeAnalytics source={appId} destinations={alternatives.map(item => item.appId)} />
    <div className="space-y-4">
      {alternatives.map((item, index) => <article key={item.appId} className="overflow-hidden rounded-xl border border-ps-border bg-ps-canvas">
        <Image src={item.artwork} alt={item.title + " Steam main capsule artwork"} width={616} height={353} unoptimized loading="lazy" className="block h-auto w-full" />
        <div className="space-y-3 p-4">
          <h3 className="text-xl font-bold break-words">{item.title}</h3>
          <p className="text-sm leading-relaxed text-ps-muted">{item.explanation}</p>
          {item.features.length > 0 && <PositiveFeatureChips features={item.features} />}
          <details className="border-t border-ps-border pt-2 text-sm text-ps-muted">
            <summary className="cursor-pointer font-semibold text-ps-accent">Why this game?</summary>
            <div className="mt-2 space-y-2">
              {item.relevanceEvidence.sharedGameplay.length > 0 && <p>Shared gameplay: {item.relevanceEvidence.sharedGameplay.join(", ")}.</p>}
              {item.relevanceEvidence.sharedTags.length > 0 && <p>Shared Steam tags: {item.relevanceEvidence.sharedTags.join(", ")}.</p>}
              {item.relevanceEvidence.sharedGenres.length > 0 && <p>Shared genres: {item.relevanceEvidence.sharedGenres.join(", ")}.</p>}
              {item.relevanceEvidence.igdbSimilar && <p>Also listed as similar by <a href="https://www.igdb.com/" className="underline underline-offset-2">IGDB</a>. This supports relevance only, not safety.</p>}
              {item.relevanceEvidence.ratingComparisons.length > 0 && <p>Lower comparable official ratings: {item.relevanceEvidence.ratingComparisons.join("; ")}.</p>}
              {item.relevanceEvidence.concernComparisons.length > 0 && <p>Lower concern with direct evidence: {item.relevanceEvidence.concernComparisons.join(", ")}.</p>}
              <p>Recommendations use available assessments, not proof that content is absent or suitable for every child.</p>
            </div>
          </details>
          <Link href={item.href} prefetch={false} data-alternative-position={index + 1} data-alternative-app-id={item.appId}
            aria-label={"View safety report for " + item.title} className="flex min-h-11 w-full items-center justify-center rounded-lg border border-ps-accent px-4 py-2 text-center font-bold text-ps-accent hover:bg-ps-chip">View safety report</Link>
        </div>
      </article>)}
    </div>
    <p className="mt-4 text-xs text-ps-muted">Review each game&apos;s individual assessment to determine suitability for your child.</p>
  </ReportSection>;
}
