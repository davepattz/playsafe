import type { Metadata } from "next";
import BlogArticleImage from "@/components/BlogArticleImage";
import Link from "next/link";
import { notFound } from "next/navigation";

import SearchSiteLayout from "@/components/SearchSiteLayout";
import { FEEDBACK_MAILTO } from "@/lib/siteContact";
import { SITE_URL } from "@/lib/siteUrl";
import {
  type ArticleRecommendation,
  formatNewsDate,
  getAllNewsArticles,
  getNewsArticle,
} from "@/lib/newsArticles";

interface NewsArticlePageProps {
  params: Promise<{
    slug: string;
  }>;
}

function getYouTubeEmbedUrl(youtubeUrl: string) {
  const videoId = new URL(youtubeUrl).searchParams.get("v");

  return videoId ? `https://www.youtube.com/embed/${videoId}` : youtubeUrl;
}

function articleText(text: string) {
  return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\((?:https:\/\/|\/)[^)]+\))/g).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("*") && part.endsWith("*")) return <em key={index}>{part.slice(1, -1)}</em>;
    const link = /^\[([^\]]+)\]\(((?:https:\/\/|\/(?!\/))[^)]+)\)$/.exec(part);
    return link ? <a key={index} href={link[2]} className="font-bold text-ps-accent underline underline-offset-4">{link[1]}</a> : part;
  });
}

const recommendationStyles: Record<ArticleRecommendation["status"], { label: string; color: string; icon: "check" | "caution" | "cross" }> = {
  recommended: {
    label: "Recommended",
    color: "bg-[#dcfce7] text-[#166534]",
    icon: "check",
  },
  "parental-guidance": {
    label: "Recommended with parental guidance",
    color: "bg-[#fef3c7] text-[#92400e]",
    icon: "caution",
  },
  "parental-consideration": {
    label: "Parental consideration recommended",
    color: "bg-[#ffedd5] text-[#9a3412]",
    icon: "caution",
  },
  "not-recommended": {
    label: "Not recommended for children",
    color: "bg-[#fee2e2] text-[#991b1b]",
    icon: "cross",
  },
};

function RecommendationCallout({ recommendation }: { recommendation: ArticleRecommendation }) {
  const style = recommendationStyles[recommendation.status];

  return (
    <div className="mb-5 rounded-2xl bg-[#4c2b66] p-5 text-white sm:p-6">
      <span className={`inline-flex max-w-full items-center gap-2 rounded-full px-3 py-1.5 text-sm font-bold leading-snug ${style.color}`}>
        <svg aria-hidden="true" className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          {style.icon === "check" ? <path d="m5 12 4 4L19 6" /> : style.icon === "cross" ? <path d="m6 6 12 12M18 6 6 18" /> : <><circle cx="12" cy="12" r="9" /><path d="M12 8v4m0 4h.01" /></>}
        </svg>
        {style.label}
      </span>
      <p className="mt-3 text-lg font-bold leading-relaxed sm:text-xl">{recommendation.summary}</p>
    </div>
  );
}

export function generateStaticParams() {
  return getAllNewsArticles().map((article) => ({
    slug: article.slug,
  }));
}

export async function generateMetadata({ params }: NewsArticlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = getNewsArticle(slug);

  if (!article) {
    return {
      title: "Blog - PlaySafe.games",
    };
  }

  const title = article.title;
  const description = article.seoDescription ?? article.openingSentence;
  const canonical = `/blog/${article.slug}`;
  const image = {
    url: new URL(article.capsule?.src ?? article.image.src, SITE_URL).href,
    width: article.capsule ? 1232 : article.image.width,
    height: article.capsule ? 706 : article.image.height,
    alt: article.capsule?.alt ?? article.imageAlt,
  };

  return {
    title: `${title} - PlaySafe.games`,
    description,
    alternates: { canonical },
    openGraph: {
      type: "article",
      url: new URL(canonical, SITE_URL).href,
      siteName: "PlaySafe.games",
      title,
      description,
      publishedTime: new Date(article.publishedAt).toISOString(),
      ...(article.updatedAt ? { modifiedTime: new Date(article.updatedAt).toISOString() } : {}),
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [{ url: image.url, alt: image.alt }],
    },
  };
}

export default async function NewsArticlePage({ params }: NewsArticlePageProps) {
  const { slug } = await params;
  const article = getNewsArticle(slug);

  if (!article) {
    notFound();
  }

  return (
    <SearchSiteLayout>
      <main id="main-content" className="mx-auto w-full max-w-4xl flex-1 space-y-5 px-4 py-8 sm:px-8 sm:py-10">
        <Link href="/blog" className="inline-flex min-h-11 items-center font-bold text-ps-accent underline underline-offset-4">
          &larr; Back to Blog
        </Link>

        <article className="overflow-hidden rounded-3xl border border-ps-border bg-ps-panel">
          <BlogArticleImage fallback={article.image} fallbackAlt={article.imageAlt} capsule={article.capsule} sizes="(min-width: 896px) 832px, 100vw" />
          <div className="p-5 sm:p-8">
            <time dateTime={article.publishedAt} className="text-sm font-bold text-ps-muted">{formatNewsDate(article.publishedAt)}</time>
            {article.updatedAt && <span className="ml-3 text-sm text-ps-muted">Updated <time dateTime={article.updatedAt}>{formatNewsDate(article.updatedAt)}</time></span>}
            <h1 className="mt-2 text-3xl font-bold leading-tight tracking-tight sm:text-5xl">{article.title}</h1>
            <p className="mt-4 text-lg leading-relaxed text-ps-muted">{article.openingSentence}</p>

            <div className="mt-7 space-y-7">
              {article.sections.map((section) => (
                <section key={`${article.slug}-${section.heading ?? section.body.slice(0, 24)}`} className="border-t border-ps-divider pt-6">
                  {section.heading && <h2 className="mb-3 text-2xl font-bold leading-tight tracking-tight sm:text-3xl">{section.heading}</h2>}
                  {section.recommendation && <RecommendationCallout recommendation={section.recommendation} />}
                  {section.youtubeUrl && section.heading && (
                    <div className="mb-4 overflow-hidden rounded-xl border border-ps-border bg-black">
                      <iframe src={getYouTubeEmbedUrl(section.youtubeUrl)} title={`${section.heading} video`}
                        loading="lazy" className="aspect-video w-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen />
                    </div>
                  )}
                  {section.body && <div className="space-y-3 leading-relaxed text-ps-muted sm:text-lg">
                    {section.body.split("\n\n").map((block, index) => block.startsWith("- ")
                      ? <ul key={index} className="list-disc space-y-1 pl-6">
                        {block.split("\n").map((item) => <li key={item}>{articleText(item.slice(2))}</li>)}
                      </ul>
                      : <p key={index}>{articleText(block)}</p>)}
                  </div>}
                  {section.playStyles && section.playStyles.length > 0 && (
                    <div className="mt-4">
                      <h3 className="text-sm font-bold">Play styles</h3>
                      <ul className="mt-2 flex flex-wrap gap-2">
                        {section.playStyles.map((playStyle) => <li key={playStyle} className="rounded-full bg-ps-chip px-3 py-1 text-sm font-bold text-ps-accent">
                          {playStyle}
                        </li>)}
                      </ul>
                    </div>
                  )}
                  {(section.safetyReportUrl || section.storeUrl) && (
                    <div className="mt-4 flex flex-wrap gap-3">
                      {section.safetyReportUrl && (
                        <Link href={section.safetyReportUrl} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#4c2b66] px-4 py-2 font-bold text-white hover:bg-[#3a204e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ps-accent">
                          View safety report <span aria-hidden="true">&rarr;</span>
                        </Link>
                      )}
                      {section.storeUrl && (
                        <a href={section.storeUrl} target="_blank" rel="noopener noreferrer"
                          className={section.safetyReportUrl ? "inline-flex min-h-11 items-center rounded-xl border border-ps-border bg-ps-panel px-4 py-2 font-bold text-ps-accent hover:bg-ps-chip" : "inline-flex min-h-11 items-center rounded-xl bg-[#4c2b66] px-4 font-bold text-white hover:bg-[#3a204e]"}>
                          View on Steam
                        </a>
                      )}
                    </div>
                  )}
                </section>
              ))}
            </div>
            {article.safetyReportUrl && (
              <>
                <section aria-labelledby="full-safety-report" className="mt-8 rounded-2xl border border-ps-border bg-ps-canvas p-5 sm:p-6">
                  <h2 id="full-safety-report" className="text-2xl font-bold tracking-tight">Want to know more?</h2>
                  <p className="mt-2 leading-relaxed text-ps-muted">
                    Explore the full PlaySafe safety report, including age classifications, content concerns, online safety and positive gameplay features.
                  </p>
                  <Link href={article.safetyReportUrl} className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#4c2b66] px-4 py-2 font-bold text-white hover:bg-[#3a204e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ps-accent sm:w-auto">
                    View full safety report <span aria-hidden="true">&rarr;</span>
                  </Link>
                </section>
                <p className="mt-4 text-sm text-ps-muted">
                  Have feedback or spotted something we&apos;ve missed?{" "}
                  <a href={FEEDBACK_MAILTO} className="font-bold text-ps-accent underline underline-offset-4">Contact us</a>.
                </p>
              </>
            )}
          </div>
        </article>
        <div className="flex justify-end">
          <a href="#main-content" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-ps-border bg-ps-panel px-4 text-sm font-bold text-ps-accent hover:bg-ps-chip focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ps-accent">
            <span aria-hidden="true">↑</span>
            Back to top
          </a>
        </div>
      </main>
    </SearchSiteLayout>
  );
}
