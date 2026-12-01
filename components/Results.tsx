"use client";

import Image from "next/image";
import { steamArtworkUrl } from "@/lib/gameSearch";
import { track } from "@/lib/analytics";
import { STEAM_STORE } from "@/lib/steamStore";
import { formatSteamDescription } from "@/lib/steamDescription";
import { useEffect, useState } from "react";

import { type FeaturedOption } from "@/components/Featured";

const FIRST_PAGE_RETRY_DELAY_MS = 1200;
const CURATED_FEATURED_OPTIONS: FeaturedOption[] = [
  "popular",
  "shared-split-screen-coop",
  "education",
  "racing",
  "lego",
];
const EMPTY_FILTERS: string[] = [];

type PlatformKey = "windows" | "macos" | "linux";

interface GameResult {
  id: number;
  name: string;
  imageUrl: string;
  shortDescription: string;
  platforms: PlatformKey[];
  price: string;
  originalPrice?: string;
  discountPercent?: number;
  releaseDate: string;
  storeUrl: string;
}

interface GamesResponse {
  games: GameResult[];
  hasMore: boolean;
  error?: string;
}

interface ResultsProps {
  selectedGameTypes: string[];
  selectedPlayStyles: string[];
  selectedFilters: string[];
  selectedPlatforms: string[];
  applyPopularFilters: boolean;
  searchQuery: string;
  selectedSort: string;
  selectedFeatured: FeaturedOption;
}

export default function Results(props: ResultsProps) {
  return <CatalogueResults key={JSON.stringify(props)} {...props} />;
}

function CatalogueResults({
  selectedGameTypes,
  selectedPlayStyles,
  selectedFilters,
  selectedPlatforms,
  applyPopularFilters,
  searchQuery,
  selectedSort,
  selectedFeatured,
}: ResultsProps) {
  const [games, setGames] = useState<GameResult[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const isCuratedFeaturedBrowsing =
    searchQuery.length === 0 && CURATED_FEATURED_OPTIONS.includes(selectedFeatured);
  const activeHiddenFilters = isCuratedFeaturedBrowsing ? EMPTY_FILTERS : selectedFilters;

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    const isFirstPage = page === 1;

    selectedGameTypes.forEach((gameType) => {
      params.append("gameTypes", gameType);
    });

    selectedPlayStyles.forEach((playStyle) => {
      params.append("playStyles", playStyle);
    });

    activeHiddenFilters.forEach((filter) => {
      params.append("hidden", filter);
    });

    selectedPlatforms.forEach((platform) => {
      params.append("platforms", platform);
    });

    if (applyPopularFilters) {
      params.set("applyPopularFilters", "true");
    }

    if (typeof Intl !== "undefined") {
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

      if (timeZone) {
        params.set("timezone", timeZone);
      }
    }

    params.set("query", searchQuery);
    params.set("sort", selectedSort);
    params.set("featured", selectedFeatured);
    params.set("limit", "30");
    params.set("page", String(page));

    const fetchGames = async () => {
      try {
        const fetchGamesPage = async () => {
          const response = await fetch(`/api/games?${params.toString()}`, {
            signal: controller.signal,
          });
          const data = (await response.json()) as GamesResponse;

          if (!response.ok) {
            throw new Error(data.error ?? "Failed to fetch games");
          }

          return data;
        };
        let data: GamesResponse | null = null;

        for (let attempt = 0; attempt < 2; attempt += 1) {
          try {
            data = await fetchGamesPage();
            break;
          } catch (error) {
            if (controller.signal.aborted || !isFirstPage || attempt > 0) {
              throw error;
            }

            await new Promise((resolve) => {
              window.setTimeout(resolve, FIRST_PAGE_RETRY_DELAY_MS);
            });
          }
        }

        if (!data) {
          throw new Error("Failed to fetch games");
        }

        setGames((currentGames) => {
          if (isFirstPage) {
            return data.games;
          }

          const existingIds = new Set(currentGames.map((game) => game.id));
          const nextGames = data.games.filter((game) => !existingIds.has(game.id));

          return [...currentGames, ...nextGames];
        });
        setHasMore(data.hasMore);
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }

        console.error("Failed to fetch games", error);
        setError("Could not load Steam results right now.");

        if (isFirstPage) {
          setGames([]);
        }

        setHasMore(false);
      } finally {
        if (!controller.signal.aborted) {
          if (isFirstPage) {
            setIsLoading(false);
          } else {
            setIsLoadingMore(false);
          }
        }
      }
    };

    fetchGames();

    return () => {
      controller.abort();
    };
  }, [
    page,
    searchQuery,
    activeHiddenFilters,
    selectedGameTypes,
    selectedPlatforms,
    selectedPlayStyles,
    applyPopularFilters,
    selectedSort,
    selectedFeatured,
  ]);

  const renderPlatformIcon = (platform: PlatformKey) => {
    if (platform === "windows") {
      return <Image src="/win_logo.svg" width={26} height={26} alt="Windows" className="w-[26px] h-auto" />;
    }

    if (platform === "macos") {
      return <Image src="/apple_logo.svg" width={26} height={32} alt="macOS" className="w-[26px] h-auto" />;
    }

    return <Image src="/steam_logo.svg" alt="SteamOS/Linux" className="w-[26px] h-auto" />;
  };

  return (
    <section className="border-2 border-ps-legacy-border rounded-[22px] overflow-hidden">
      <div className="flex flex-col bg-ps-panel">
        {isLoading && (
          <div className="p-6 font-['Lato'] text-[18px] font-bold text-ps-legacy-ink">
            Loading Steam results...
          </div>
        )}

        {!isLoading && error && (
          <div className="p-6 font-['Lato'] text-[18px] font-bold text-ps-legacy-ink">
            {error}
          </div>
        )}

        {!isLoading && !error && games.length === 0 && (
          <div className="p-6 font-['Lato'] text-[18px] font-bold text-ps-legacy-ink">
            No games matched those filters yet.
          </div>
        )}

        {!isLoading &&
          !error &&
          games.map((game) => {
            const artwork = steamArtworkUrl(game.imageUrl);
            return (
              <a
                key={game.id}
                href={`${STEAM_STORE}/app/${game.id}/`}
                onClick={() => track("steam_store_click", { steam_app_id: game.id })}
                target="_blank"
                rel="noreferrer"
                className="flex flex-col md:flex-row border-b-2 border-ps-legacy-border last:border-b-0 bg-ps-panel hover:bg-ps-legacy-hover"
              >
                <div className="w-full md:w-[320px] md:flex-shrink-0 bg-ps-placeholder-art overflow-hidden aspect-[460/215]">
                  {artwork && <Image src={artwork} alt="" width={460} height={215}
                    className="w-full h-full object-cover" />}
                </div>

                <div className="flex-grow p-5 flex flex-col justify-start gap-2">
                  <h3 className="font-['Lato'] font-bold text-[20px] text-ps-legacy-ink leading-tight">
                    {game.name}
                  </h3>
                  <p className="font-['Lato'] font-bold text-[16px] text-ps-legacy-muted line-clamp-2">
                    {formatSteamDescription(game.shortDescription) || "No description available yet."}
                  </p>
                  <div className="mt-4 md:mt-auto flex gap-4">
                    {game.platforms.map((platform) => (
                      <span key={platform}>{renderPlatformIcon(platform)}</span>
                    ))}
                  </div>
                </div>

                <div className="p-5 pt-0 md:pt-5 flex flex-col justify-between items-end md:min-w-[180px]">
                  <div className="text-right">
                    <div className="font-['Lato'] font-bold text-[30px] text-ps-legacy-ink leading-none">
                      {game.price}
                    </div>
                    {game.originalPrice && game.discountPercent ? (
                      <div className="mt-2 flex items-center justify-end gap-2 font-['Lato'] text-[14px] font-bold leading-none">
                        <span className="text-ps-legacy-muted line-through">{game.originalPrice}</span>
                        <span className="rounded-full border border-black bg-[#d7f379] px-3 py-[5px] text-black">
                          -{game.discountPercent}%
                        </span>
                      </div>
                    ) : null}
                  </div>
                  <div className="font-['Lato'] font-bold text-[14px] text-ps-legacy-ink uppercase mt-2 md:mt-0 text-right">
                    {game.releaseDate}
                  </div>
                </div>
              </a>
            );
          })}

        {isLoadingMore && (
          <div className="p-6 font-['Lato'] text-[18px] font-bold text-ps-legacy-ink">
            Loading more games...
          </div>
        )}

        {!isLoading && !error && hasMore && (
          <div className="flex justify-center p-6">
            <button
              type="button"
              onClick={() => {
                setIsLoadingMore(true);
                setPage((currentPage) => currentPage + 1);
              }}
              disabled={isLoadingMore}
              className="font-['Lato'] text-[18px] font-bold text-ps-legacy-ink hover:opacity-70 disabled:opacity-50"
            >
              Load more
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
