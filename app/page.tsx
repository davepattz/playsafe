import type { Metadata } from "next";
import { Suspense } from "react";
import GameSearch from "@/components/GameSearch";
import PlatformGameSearch from "@/components/PlatformGameSearch";
import RecentlyAssessedGames from "@/components/RecentlyAssessedGames";
import SearchSiteLayout from "@/components/SearchSiteLayout";
import { popularSearches } from "@/lib/popularSearches";
import { SITE_URL } from "@/lib/siteUrl";

const title = "Steam Game Search for Parents | PlaySafe.games";
const description = "Search for a Steam game to see its age classifications and content concerns before your child plays.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/" },
  openGraph: { title, description,
    url: "/", type: "website", images: [{ url: "/social-card.png", width: 1200, height: 630, alt: "PlaySafe.games" }] },
  twitter: { card: "summary_large_image", title, description, images: ["/social-card.png"] },
};

export default function Home() {
  return (
    <SearchSiteLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        "@context": "https://schema.org", "@type": "WebSite", name: "PlaySafe.games", url: SITE_URL, description,
      }).replace(/</g, "\\u003c") }} />
      <main id="main-content" className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 pb-24 pt-16 sm:px-8 sm:pt-[clamp(6rem,16vh,12rem)]">
        <div className="mb-9 text-center">
          <h1 className="text-[clamp(2.5rem,7vw,4.75rem)] font-bold leading-[1.05] tracking-[-0.055em]">
            Play safe on Steam<span className="text-[#d7f379]">.</span>
          </h1>
          <p className="mx-auto mt-4 max-w-lg text-base leading-relaxed text-ps-muted sm:text-xl">
            {description}
          </p>
        </div>
        <GameSearch popularSearches={popularSearches} />
        {process.env.IGDB_ENABLED !== "false" && process.env.IGDB_PUBLIC_SEARCH === "true" && process.env.IGDB_COMBINED_SEARCH === "true" && process.env.IGDB_SEARCH_ENABLED === "true" && process.env.MONETISATION_ENABLED !== "true" && <PlatformGameSearch />}
        <Suspense fallback={null}>
          <RecentlyAssessedGames />
        </Suspense>
      </main>
    </SearchSiteLayout>
  );
}
