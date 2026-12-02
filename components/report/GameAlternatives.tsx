import Image from "next/image";
import Link from "next/link";
import type { selectGameAlternatives } from "@/lib/gameAlternatives";
import { ReportSection, PositiveFeatureChips } from "./ReportSections";
import AlternativeAnalytics from "./AlternativeAnalytics";

export default function GameAlternatives({ appId, alternatives }: { appId: number; alternatives: ReturnType<typeof selectGameAlternatives> }) {
  if (!alternatives.length) return null;
  return <ReportSection id="alternatives" title="Game alternatives">
    <p className="mb-4 text-sm text-ps-muted">Explore games with similar gameplay and potentially fewer content concerns.</p>
    <AlternativeAnalytics source={appId} destinations={alternatives.map(item => item.appId)} />
    <div className="space-y-4">
      {alternatives.map((item, index) => <article key={item.appId} className="overflow-hidden rounded-xl border border-ps-border bg-ps-canvas">
        <Image src={item.artwork} alt={item.title + " Steam main capsule artwork"} width={616} height={353} unoptimized loading="lazy" className="block h-auto w-full" />
        <div className="space-y-3 p-4">
          <h3 className="text-xl font-bold break-words">{item.title}</h3>
          <p className="text-sm leading-relaxed text-ps-muted">{item.explanation}</p>
          {item.features.length > 0 && <PositiveFeatureChips features={item.features} />}
          <Link href={item.href} prefetch={false} data-alternative-position={index + 1} data-alternative-app-id={item.appId}
            aria-label={"View safety report for " + item.title} className="flex min-h-11 w-full items-center justify-center rounded-lg border border-ps-accent px-4 py-2 text-center font-bold text-ps-accent hover:bg-ps-chip">View safety report</Link>
        </div>
      </article>)}
    </div>
    <p className="mt-4 text-xs text-ps-muted">Review each game&apos;s individual assessment to determine suitability for your child.</p>
  </ReportSection>;
}
