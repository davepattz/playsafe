import type { Metadata } from "next";
import SearchSiteLayout from "@/components/SearchSiteLayout";
import ComparisonControls from "@/components/ComparisonControls";
import { comparisonMetadata, comparisonSelection } from "@/lib/comparison";
import type { ComparisonQuery } from "@/lib/comparison";
import { loadReport } from "@/lib/loadReport";
import { gameReportPath, steamArtworkUrl } from "@/lib/gameSearch";
import { isStagingBuild } from "@/lib/staging";
import ComparisonResults from "./ComparisonResults";

type Props = { searchParams: Promise<ComparisonQuery> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  return comparisonMetadata(await searchParams, isStagingBuild());
}

async function loadSlot(id: number | null) {
  if (id === null) return null;
  try {
    return await loadReport(String(id));
  } catch {
    return { status: "error" } as const;
  }
}

export default async function ComparePage({ searchParams }: Props) {
  const query = await searchParams;
  const selection = comparisonSelection(query);
  const [first, second] = await Promise.all([loadSlot(selection[0]), loadSlot(selection[1])]);
  const cards = [first, second].map((report) => {
    if (!report || report.status !== "ready") return report;
    const { game } = report;
    return {
      status: report.status, id: game.appId, title: game.title,
      artwork: steamArtworkUrl(game.capsuleImage) ?? steamArtworkUrl(game.headerImage),
      year: game.releaseDate?.match(/\b\d{4}\b/)?.[0],
      href: gameReportPath(game.appId, game.title),
      incomplete: report.incomplete, stale: report.staleRetrievedAt,
    };
  });
  return <SearchSiteLayout>
    <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-5xl flex-1 space-y-5 px-3 pb-14 pt-6 sm:px-8 sm:pt-10">
      <h1 className="text-4xl font-bold tracking-tight">Compare games</h1>
      <p className="text-[#514960]">Compare safety concerns, age classifications and positive gameplay features side by side.</p>
      <ComparisonControls selection={selection} cards={cards} fromReport={query.from === "report"}>
        {first?.status === "ready" && second?.status === "ready" && <ComparisonResults first={first} second={second} />}
      </ComparisonControls>
    </main>
  </SearchSiteLayout>;
}
