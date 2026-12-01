import BlogArticleImage from "@/components/BlogArticleImage";
import Link from "next/link";

import SearchSiteLayout from "@/components/SearchSiteLayout";
import { formatNewsDate, getAllNewsArticles } from "@/lib/newsArticles";

export const metadata = {
  title: "Blog - PlaySafe.games",
  description: "Family-friendly gaming guides and recommendations from the PlaySafe.games blog.",
  alternates: { canonical: "/blog" },
};

export default function NewsPage() {
  const articles = getAllNewsArticles();

  return (
    <SearchSiteLayout>
      <main id="main-content" className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-8">
        <div className="mb-6">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Blog</h1>
          <p className="mt-3 max-w-xl leading-relaxed text-ps-muted sm:text-lg">
            Guides and notes for finding safer, more family-friendly games.
          </p>
        </div>
        <div className="grid gap-6">
          {articles.map((article, index) => {
            const articlePath = `/blog/${article.slug}`;
            return <article key={article.slug} className="overflow-hidden rounded-3xl border border-ps-border bg-ps-panel">
              <Link href={articlePath} className="group block rounded-3xl focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-ps-accent" aria-labelledby={`article-title-${article.slug}`}>
                <BlogArticleImage fallback={article.image} fallbackAlt={article.imageAlt} capsule={article.capsule} preload={index === 0} sizes="(min-width: 896px) 832px, 100vw" />
                <div className="min-w-0 p-5 sm:p-8">
                  <time dateTime={article.publishedAt} className="text-sm font-bold text-ps-muted">{formatNewsDate(article.publishedAt)}</time>
                  <h2 id={`article-title-${article.slug}`} className="mt-2 text-3xl font-bold leading-tight tracking-tight group-hover:underline sm:text-4xl">{article.title}</h2>
                  <p className="mt-4 text-lg leading-relaxed text-ps-muted">{article.openingSentence}</p>
                  <span className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#4c2b66] px-4 py-2 font-bold text-white group-hover:bg-[#3a204e]">
                    Read more <span aria-hidden="true">&rarr;</span>
                  </span>
                </div>
              </Link>
            </article>;
          })}
        </div>
      </main>
    </SearchSiteLayout>
  );
}
