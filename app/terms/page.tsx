import { monetisationEnabled } from "@/lib/monetisation";
import Link from "next/link";
import InformationPage from "@/components/InformationPage";
import { ReportSection } from "@/components/report/ReportSections";

export const metadata = {
  title: "Terms of use | PlaySafe.games",
  description: "Terms for using PlaySafe game reports, search and links to third-party services.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return <InformationPage title="Terms of use">
    <ReportSection id="reports" title="Using PlaySafe reports">
      <p>PlaySafe provides automated, rule-based information primarily from available Steam metadata, supplemented by IGDB where available. IGDB information may relate to other editions and is not independently verified for the Steam edition. Reports do not provide official classifications, comprehensive content reviews or guarantees of suitability. Data, editions, prices and features can change. Check the applicable classification and current Steam listing before making a decision.</p>
    </ReportSection>
    <ReportSection id="third-parties" title="Steam and other services">
      <p>PlaySafe is independent of Valve and Steam. Supplementary game data is provided by <a className="underline" href="https://www.igdb.com/">IGDB</a>. Third-party services set their own terms and handle their own transactions. Game artwork, game names and trademarks remain with their respective owners. {monetisationEnabled() ? "PlaySafe accepts optional donations. Retailer search links are non-affiliate links." : "PlaySafe currently disables donation and affiliate features. Retailer search links are non-affiliate links."}</p>
    </ReportSection>
    <ReportSection id="access" title="Site access">
      <p>Please respect rate limits and avoid automated requests that disrupt the site or its upstream services. Service availability and report coverage can change. These terms do not limit rights that cannot be excluded under applicable law.</p>
      <p className="mt-3">Send questions and corrections through <Link className="underline" href="/contact">Contact and feedback</Link>.</p>
    </ReportSection>
  </InformationPage>;
}
