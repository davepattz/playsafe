import SearchSiteLayout from "@/components/SearchSiteLayout";

export default function LoadingComparison() {
  return <SearchSiteLayout>
    <main id="main-content" className="mx-auto w-full max-w-5xl flex-1 px-3 py-6 sm:px-8 sm:py-10">
      <h1 className="text-4xl font-bold">Compare games</h1>
      <p role="status" className="my-5">Loading comparison…</p>
      <div aria-hidden="true" className="grid grid-cols-2 gap-3 motion-safe:animate-pulse">
        <div className="h-36 rounded-xl bg-ps-placeholder-art" /><div className="h-36 rounded-xl bg-ps-placeholder-art" />
      </div>
    </main>
  </SearchSiteLayout>;
}
