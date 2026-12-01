import Image from "next/image";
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
      <main id="main-content" className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-8">
        <div className="mb-6">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Blog</h1>
          <p className="mt-3 max-w-xl leading-relaxed text-[#514960] sm:text-lg">
            Guides and notes for finding safer, more family-friendly games.
          </p>
        </div>
        <div className="grid gap-4">
          {articles.map((article) => {
            const articlePath = `/blog/${article.slug}`;
            return <article key={article.slug} className="overflow-hidden rounded-3xl border border-[#e8ddee] bg-white">
              <Link href={articlePath} className="group grid md:grid-cols-[1fr_1.15fr]">
                <div className="relative aspect-video w-full overflow-hidden bg-[#eee4f4] md:aspect-auto md:min-h-56">
                  {article.image.blurDataURL && <div
                    aria-hidden="true"
                    className="absolute -inset-8 bg-cover bg-center blur-2xl"
                    style={{ backgroundImage: `url("${article.image.blurDataURL}")` }}
                  />}
                  <Image src={article.image} alt="" fill sizes="(min-width: 1024px) 446px, (min-width: 768px) 46vw, 100vw" className="object-contain" />
                </div>
                <div className="min-w-0 p-5 sm:p-7">
                  <time dateTime={article.publishedAt} className="text-sm font-bold text-[#514960]">{formatNewsDate(article.publishedAt)}</time>
                  <h2 className="mt-2 text-2xl font-bold leading-tight tracking-tight text-[#4c2b66] group-hover:underline sm:text-3xl">{article.title}</h2>
                  <p className="mt-3 leading-relaxed text-[#514960]">{article.openingSentence}</p>
                </div>
              </Link>
            </article>;
          })}
        </div>
      </main>
    </SearchSiteLayout>
  );
}
