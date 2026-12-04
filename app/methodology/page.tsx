import type { Metadata } from "next";
import Link from "next/link";
import SearchSiteLayout from "@/components/SearchSiteLayout";
import { ReportSection } from "@/components/report/ReportSections";
import { REPORT_STATUS_GUIDE } from "@/lib/reportPresentation";

export const metadata: Metadata = {
  title: "Assessment methodology | PlaySafe.games",
  description: "How PlaySafe.games uses Steam, supplementary IGDB information, classifications and disclosed content to prepare game suitability reports.",
  alternates: { canonical: "/methodology" },
};

export default function Methodology() {
  return <SearchSiteLayout>
    <main id="main-content" className="mx-auto w-full max-w-3xl flex-1 space-y-5 px-4 py-10 sm:px-8">
      <Link href="/" className="font-bold text-ps-accent underline">Back to game search</Link>
      <h1 className="text-4xl font-bold tracking-tight">Assessment methodology</h1>
      <p className="leading-relaxed text-ps-muted">PlaySafe is an independent, automated, rule-based assessment service. Valve operates Steam. PlaySafe helps families worldwide interpret available game information before deciding what is right for their child.</p>
      <ReportSection id="sources" title="What we use">
        <p className="leading-relaxed">Reports use English-language data requested from Steam’s Australian storefront, including classifications, developer disclosures, listed features, content descriptors and community tags. This is the data retrieval context, not a restriction on the audience or the rating regions displayed. Store availability and content information can differ between regions.</p>
        <p className="mt-3 leading-relaxed">The age classifications section combines Steam’s regional rating data with selected original records PlaySafe verifies manually. Manual verification is selective; it is not performed for every game. Official decisions can come from a regional classification authority or from the International Age Rating Coalition (IARC) through an approved questionnaire. Steam also generates its own ratings and sometimes supplies ratings whose origin is unclear.</p>
        <p className="mt-3 leading-relaxed">PlaySafe links verified records to a specific Steam App ID and checks which edition each decision covers. A verified decision takes priority over a Steam-generated rating in the same region when it applies to that edition. Matching ratings share one card with their source evidence. Differing ratings remain visible with an explanation, and records with unconfirmed applicability are labelled. Verified records link to their original source and are maintained separately from cached Steam data. A Steam refresh does not remove them. The assessment engine also uses game-specific advice from verified records when applicability to the Steam edition is confirmed. Related records with unconfirmed applicability do not establish content findings.</p>
        <p className="mt-3 leading-relaxed">The <a href="https://www.igdb.com/" className="font-bold text-ps-accent underline">Internet Games Database (IGDB)</a> supplies supplementary game descriptions and international classifications. PlaySafe matches Steam App IDs to IGDB external identifiers; a game match does not establish that every rating or feature applies to the Steam edition. Matching regional ratings share a card, with separate source evidence. Related ratings remain clearly labelled.</p>
        <p className="mt-3 leading-relaxed">Rating tiles use regional colours where PlaySafe has verified the rating system’s markings. The rating text and consumer advice carry the meaning. Each region applies its own criteria, and rating labels are not directly interchangeable across systems.</p>
      </ReportSection>
      <ReportSection id="rules" title="How findings are generated">
        <p className="leading-relaxed">Versioned rules identify potential or significant concerns using the available evidence. Classification advice and developer disclosures carry more weight than community tags. Known international descriptors are translated using selected exact terms, with the original wording retained in Evidence. Explicit advice from recognised rating systems with unclear origins may establish a potential concern but not an official rating limit or significant concern on its own. Generic explanations of rating bands and age labels alone do not establish specific content. Tags alone cannot establish a significant concern. A documented game-specific review is shown with its reason and source.</p>
        <p className="leading-relaxed">Positive gameplay features draw on Steam developer descriptions, supported features such as co-op modes, and selected community tags. Reports identify the source of each feature. These findings are independent of safety concerns. Explicit gameplay activities from cached IGDB descriptions may supplement the summary and add separately labelled gameplay features. They do not establish developmental or educational benefits.</p>
        <p className="mt-3 leading-relaxed">Romance and relationships uses Steam descriptions, content advice and community tags to identify dating, courtship, marriage and other romantic relationships. General friendship and social play are outside this category. Romance is informational and does not affect overall guidance. Sexual content and mature themes are assessed using their own evidence. Dating Sim and Romance tags apply only to the romance finding.</p>
      </ReportSection>
      <ReportSection id="combined-evidence" title="How Steam and IGDB evidence work together">
        <p className="leading-relaxed">Steam evidence and applicable verified classification records currently determine the rule-based safety findings. IGDB rating descriptors are displayed as related advice in the relevant Evidence sections. Supplementary descriptions and Windows PC multiplayer records may add context about gameplay, online interaction, community content and spending. Additional content references do not establish price or Steam availability. IGDB may also help rank eligible Steam game alternatives. These supplementary signals do not increase or decrease the safety finding, override applicable official classifications or establish that content is absent.</p>
        <p className="mt-3 leading-relaxed">Source identity, edition applicability and evidence strength are separate considerations. Agreement between two databases is not independent verification. Missing descriptors, unavailable data and unmatched games do not establish suitability.</p>
        <p className="mt-3 leading-relaxed">IGDB metadata is cached for seven days; matched identifiers for 30 days and unresolved matches for one day. Eligible interactive report visits may refresh missing or expired information after serving the report, subject to a shared refresh limit. Supplementary data may appear on a later visit. PlaySafe currently assesses Steam editions; public search remains Steam-focused.</p>
      </ReportSection>
      <ReportSection id="editorial" title="Editorial game guides">
        <p className="leading-relaxed">PlaySafe’s <Link href="/blog" className="font-bold text-ps-accent underline underline-offset-4">blog</Link> contains editorial recommendations based on available information and sources. These recommendations are distinct from the automated report findings and official age classifications. They are not a substitute for checking the applicable classification and considering the individual child.</p>
      </ReportSection>
      <ReportSection id="limits" title="What the report can tell you">
        <dl className="space-y-2 leading-relaxed">
          {REPORT_STATUS_GUIDE.map(({ label, description }) => <div key={label}>
            <dt className="font-bold">{label}</dt>
            <dd>{description}</dd>
          </div>)}
        </dl>
        <p className="mt-3 leading-relaxed">Positive gameplay features can coexist with serious concerns. Reports are informational and cannot establish suitability for a child, current moderation, the contents of modifications, or coverage across editions and regions.</p>
        <p className="mt-3 leading-relaxed">Use the report alongside the official classification applicable to your country or region, and what you know about your child and how they would play.</p>
        <p className="mt-3 leading-relaxed">PlaySafe reports do not provide official classifications, comprehensive content reviews or guarantees of suitability.</p>
      </ReportSection>
    </main>
  </SearchSiteLayout>;
}
