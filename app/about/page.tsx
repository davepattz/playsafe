import Link from "next/link";
import InformationPage from "@/components/InformationPage";
import { ReportSection } from "@/components/report/ReportSections";

export const metadata = {
  title: "About PlaySafe | PlaySafe.games",
  description: "Learn about PlaySafe.games, an independent Steam game assessment service for families worldwide.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return <InformationPage title="About PlaySafe">
    <p className="text-lg text-ps-muted">PlaySafe.games is an independent project that helps parents and caregivers worldwide understand what a Steam game contains, how it can be played and what to check before deciding if it suits their child.</p>
    <ReportSection id="reports" title="What you can find in a report">
      <ul className="list-disc space-y-2 pl-5">
        <li>Available age classifications and content advice by country or region, distinguishing official decisions, Steam-generated ratings and ratings whose source is unclear.</li>
        <li>Game modes and positive gameplay features, including local co-op, puzzles and creative play where listed.</li>
        <li>Potential concerns about content, online interaction and in-game spending, with the evidence behind each finding.</li>
      </ul>
    </ReportSection>
    <ReportSection id="assessments" title="How we assess games">
      <p>Our reports apply published rules to the available Steam information, including classification advice, developer disclosures, store features and community tags. Each report shows the evidence behind its findings and indicates where the information is limited.</p>
      <p className="mt-3">PlaySafe also uses the <a href="https://www.igdb.com/" className="font-bold text-ps-accent underline underline-offset-4">Internet Games Database (IGDB)</a> to supplement Steam information with additional gameplay details, international age classifications and related game information. This helps provide more informative reports for families. Supplementary information may relate to other editions or platforms and does not independently determine Steam safety findings.</p>
      <p className="mt-3">We supplement Steam ratings with selected official classification records checked against their original sources. Verified decisions take priority when they apply to the Steam edition; differing ratings and related records with uncertain applicability remain visible. Not every game has a manually verified record.</p>
      <p className="mt-3">Use the report alongside the official age rating for your country or region and what you know about your child. Ratings and available information can vary by game, edition and region.</p>
      <Link className="mt-3 inline-flex min-h-11 items-center font-bold text-ps-accent underline underline-offset-4" href="/methodology">Read the assessment methodology</Link>
    </ReportSection>
    <ReportSection id="blog" title="Guides for families">
      <p>Our <Link className="font-bold text-ps-accent underline underline-offset-4" href="/blog">blog</Link> provides editorial game guides and recommendations for families. These are separate from automated report findings and official age classifications, and are not guarantees of suitability.</p>
    </ReportSection>
    <ReportSection id="independence" title="Independence and feedback">
      <p>PlaySafe operates independently of Valve, the company behind Steam. Official classifications are issued by the relevant authorities or through approved classification processes, not by PlaySafe.</p>
      <p className="mt-3">If a report looks out of date or you have an idea for improving PlaySafe, <Link className="font-bold text-ps-accent underline underline-offset-4" href="/contact">send us feedback</Link>.</p>
    </ReportSection>
    <Link href="/" className="inline-flex min-h-11 items-center rounded-xl bg-[#4c2b66] px-4 font-bold text-white hover:bg-[#3a204e]">Find a game</Link>
  </InformationPage>;
}
