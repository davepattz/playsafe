import { ensureSteamIdentity } from "@/lib/ensureGameIdentity";
import { headers } from "next/headers";
import { discoverIgdbAlternatives } from "@/lib/discoverIgdbAlternatives";
import { loadAlternatives } from "@/lib/loadAlternatives";
import { loadIgdbReportContext } from "@/lib/loadIgdbReportRatings";
import { refreshIgdbReportRatings } from "@/lib/refreshIgdbReportRatings";
import { loadReport } from "@/lib/loadReport";
import { loadApprovedReportEvidence } from "@/lib/loadApprovedReportEvidence";
import type { Metadata } from "next";
import { after } from "next/server";
import { notFound, permanentRedirect } from "next/navigation";
import GameReport from "@/components/report/GameReport";
import ReportMessage from "@/components/report/ReportMessage";
import SearchSiteLayout from "@/components/SearchSiteLayout";
import { gameReportPath, gameSlug, steamArtworkUrl } from "@/lib/gameSearch";
import { recordReportView } from "@/lib/steamPersistentCache";
import { reportSearchDescription } from "@/lib/reportSeo";
import { SITE_URL } from "@/lib/siteUrl";

type ReportProps = { params: Promise<{ appId: string; slug: string }> };
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: ReportProps): Promise<Metadata> {
  const { appId, slug } = await params;
  const report = await loadReport(appId);
  if (report.status === "unavailable") notFound();
  if (report.status !== "ready") return { title: "Report unavailable | PlaySafe.games", robots: { index: false } };
  const { game } = report;
  const path = gameReportPath(game.appId, game.title);
  if (String(game.appId) !== appId || slug !== gameSlug(game.title)) permanentRedirect(path);
  const title = `Is ${game.title} safe for kids? | PlaySafe.games`;
  const description = reportSearchDescription(game, report.assessment, report.sources, { incomplete: report.incomplete, stale: Boolean(report.staleRetrievedAt) });
  const url = new URL(path, SITE_URL).href;
  const image = steamArtworkUrl(game.headerImage) ?? `${SITE_URL}/social-card.png`;
  return {
    title, description, alternates: { canonical: url },
    robots: { index: report.indexable, follow: true },
    openGraph: { title, description, url, type: "website", siteName: "PlaySafe.games",
      images: [{ url: image, alt: image.endsWith("/social-card.png") ? "PlaySafe.games" : `${game.title} on Steam` }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default async function ReportPage({ params }: ReportProps) {
  const { appId, slug } = await params;
  const report = await loadReport(appId);
  if (report.status === "unavailable") notFound();
  if (report.status === "busy") return <ReportMessage title="Too many report requests" retry>
    Try again in a moment.
  </ReportMessage>;
  if (report.status === "error") return <ReportMessage title="Steam data is temporarily unavailable" retry>
    Steam did not return enough information to load this report. Try again in a moment.
  </ReportMessage>;
  if (report.status !== "ready") return null;
  const { game } = report;
  if (String(game.appId) !== appId || slug !== gameSlug(game.title)) permanentRedirect(gameReportPath(game.appId, game.title));
  if (report.interactive) after(() => recordReportView(game.appId));

  const { assessment } = report;
  const [alternatives, igdbContext, approvedEvidence] = await Promise.all([
    report.incomplete || report.staleRetrievedAt ? [] : loadAlternatives(game.appId),
    loadIgdbReportContext(game.appId),
    loadApprovedReportEvidence(game.appId, game.title, {stale:Boolean(report.staleRetrievedAt),incomplete:report.incomplete}),
  ]);
  if (report.interactive && !report.incomplete && !report.staleRetrievedAt) {
    if (!game.comingSoon) after(() => ensureSteamIdentity(game.appId, game.title).then(() => undefined));
    const requestHeaders = await headers();
    after(async () => {
      await refreshIgdbReportRatings(game.appId);
      if (alternatives.length < 3) await discoverIgdbAlternatives(game.appId, requestHeaders);
    });
  }
  return <SearchSiteLayout><GameReport game={game} assessment={assessment} incomplete={report.incomplete}
    sources={report.sources} alternatives={alternatives} igdbRatings={igdbContext.ratings} igdbGameplay={igdbContext.gameplay}
    classificationSourcesAvailable={report.classificationSourcesAvailable}
    staleRetrievedAt={report.staleRetrievedAt} approvedEvidence={approvedEvidence}/></SearchSiteLayout>;
}
