import Link from "next/link";
import InformationPage from "@/components/InformationPage";
import { REPORT_STATUS_GUIDE } from "@/lib/reportPresentation";

export const metadata = {
  title: "Frequently asked questions | PlaySafe.games",
  description: "Answers about PlaySafe’s Steam game reports, international age classifications, gameplay features, retailer searches and sharing.",
  alternates: { canonical: "/faq" },
};

const faqs = [
  ["What does PlaySafe do?", "PlaySafe helps parents and caregivers worldwide look up Steam games. Its reports show available age classifications, content concerns, online features, spending considerations and positive gameplay features."],
  ["Where does PlaySafe get its game information?", "Steam is the primary source, supplemented by IGDB game information and selected original classification records. Supplementary evidence is attributed in reports and may appear on a later visit."],
  ["Does PlaySafe support games outside Steam?", "Public game search currently focuses on Steam. IGDB may supply information about other editions or platforms, but this is not a platform-specific safety assessment."],
  ["Is a report an official classification?", "PlaySafe is an independent service. Its reports do not provide official classifications, comprehensive content reviews or guarantees of suitability. Official ratings are attributed to the relevant authority or approved classification process. PlaySafe does not issue classifications."],
  ["Which age classifications does PlaySafe show?", "Reports show available regional ratings supplied by Steam, supplemented by selected official records that PlaySafe checks manually against their original sources. IGDB also supplies related ratings whose Steam edition applicability is unconfirmed. Not every game has a manually verified record. Examples of rating systems include ESRB in North America, PEGI in Europe, USK in Germany and Australian Classification, where available. Check the rating applicable to your country or region."],
  ["What is the difference between official classifications and Steam-generated ratings?", "Official classifications are decisions from a regional authority or an approved International Age Rating Coalition (IARC) process. Steam-generated ratings are produced by Steam for its store and are not automatically official classifications. Reports also identify ratings whose origin is unclear and related official records whose applicability to the Steam edition is unconfirmed."],
  ["What happens when classification sources disagree?", "A verified official decision takes priority in its region when it applies to the Steam edition. Matching regional ratings share a card with their source evidence. Differing ratings remain visible with an explanation. A related official decision for an unconfirmed edition is not treated as a verified rating for the Steam release."],
  ["Why might a game have no age classifications listed?", "Coverage can vary by game, edition and region, and manually verified records are available for selected games only. A missing rating says nothing about suitability. If Steam cannot supply classification data and no other records are available, the report shows a temporary availability message."],
  ["Are blog recommendations the same as game report findings?", "No. Blog recommendations are editorial guidance for families, while game reports apply versioned rules to available evidence. Neither is an official classification or a guarantee that a game suits a particular child."],
  ["What do the assessment statuses mean?", REPORT_STATUS_GUIDE.map(({ label, description }) => `${label}. ${description}`).join(" ")],
  ["How can I find out what a gameplay feature or online concern means?", "Select a feature chip, such as Sandbox or Split Screen, to open a short explanation. The Potential concern chips in Online safety also open explanations. Open Evidence to see the sources behind the assessment."],
  ["How does Where to buy work?", "On supported game reports, Where to buy opens searches at Fanatical, Green Man Gaming and Humble Store. Check each retailer for price, stock, edition, activation platform and regional restrictions. View on Steam opens the game’s Steam page. Steam-confirmed free-to-play games hide the retailer panel."],
  ["How can I share a game report?", "Select Share report to open your device’s sharing options. If those options are unavailable, PlaySafe tries to copy the report link and shows Copied! on the button when it succeeds."],
  ["Is PlaySafe affiliated with Valve or Steam?", "Valve operates Steam. PlaySafe is independently operated and has no affiliation with or endorsement from Valve or Steam."],
  ["How do search and prices work?", "Search uses Steam game information. Where prices are shown, they reflect the Australian Steam storefront used as a data source and may differ in your region. Check your local Steam store for current prices before purchasing."],
  ["Why might a game be unavailable?", "PlaySafe serves an international audience but uses Steam’s Australian storefront as its English-language data source. Regional availability may differ. A title or edition may be missing from that listing, the App ID may identify an add-on, or Steam may be temporarily unavailable. Search for the base game by title."],
];

export default function FAQPage() {
  return <InformationPage title="Frequently asked questions">
    {faqs.map(([question, answer]) => <details key={question} className="rounded-2xl border border-ps-border bg-ps-panel px-5 py-3">
      <summary className="min-h-11 cursor-pointer py-2 font-bold">{question}</summary>
      <p className="pb-2">{answer}</p>
    </details>)}
    <p>See the <Link className="underline" href="/methodology">assessment methodology</Link> or <Link className="underline" href="/contact">send feedback</Link>.</p>
  </InformationPage>;
}
