import { validateReviewDecision } from "./aiFindingReview.ts";
import type { SourceFirstFinding } from "./aiSourceFirst";

type ReviewRow = { index:number; decision:"approved"|"rejected"; category?:string|null; claim?:string|null };
export type ApprovedPreviewEvidence = {
  category: string;
  label: string;
  claim: string;
  supportingQuote: string;
  sourceUrl: string;
  publishedAt?: string;
  scope: "historical_announced" | "regional_historical_announced";
  sourceLabel: string;
};
export type ConsolidatedPreviewGroup = {
  category: string;
  label: string;
  state: "potential_concern" | "informational";
  chipLabel: string;
  explanation: string;
  evidence: ApprovedPreviewEvidence[];
};
// Consolidate repeated official announcements for one report concern. A second
// voice-chat patch note is evidence, not another public-facing warning.
export function consolidateApprovedEvidence(items: ApprovedPreviewEvidence[]): ConsolidatedPreviewGroup[] {
  const groups = new Map<string, ConsolidatedPreviewGroup>();
  const seen = new Set<string>();
  for (const item of items) {
    const key = item.category + "|" + item.sourceUrl + "|" + item.supportingQuote;
    if (seen.has(key)) continue;
    seen.add(key);
    const existing = groups.get(item.category);
    if (existing) { existing.evidence.push(item); continue; }
    const communicationControl = item.category === "communication_controls";
    const regional = item.scope === "regional_historical_announced";
    const group: ConsolidatedPreviewGroup = {
      category: item.category,
      label: item.category === "purchases" ? "Spending mechanics" : item.label,
      state: communicationControl || regional ? "informational" : "potential_concern",
      chipLabel: communicationControl ? "Control documented" : regional ? "Regional information" : "Potential concern",
      explanation: communicationControl
        ? "An official announcement described a communication control. Its current operation has not been confirmed."
        : regional
          ? "A region-specific container-opening feature was documented; this does not establish randomised rewards or worldwide availability."
          : "Official announcements document this feature. Current availability and settings have not been independently confirmed.",
      evidence: [item]
    };
    groups.set(item.category, group);
  }
  return [...groups.values()];
}
export type ApprovedReportPreview = {
  game: { appId:number; title:string };
  sections: {
    playerCommunication: ApprovedPreviewEvidence[];
    spendingConsiderations: ApprovedPreviewEvidence[];
    userGeneratedContent: ApprovedPreviewEvidence[];
    romanceRelationships: ApprovedPreviewEvidence[];
  };
  approvedCount:number;
  displayedCount:number;
  excludedCount:number;
  reportStatus:"private_preview_only";
  publicReportChanged:false;
  disclaimer:string;
};

const communicationLabels: Record<string,string> = {
  voice_chat:"Voice chat",text_chat:"Text chat",proximity_chat:"Proximity voice chat",
  communication_controls:"Communication controls"
};
const romanceLabels: Record<string,string> = { romance:"Romance and relationships" };
const userContentLabels: Record<string,string> = {
  ugc:"User-generated content and modifications"
};
const spendingLabels: Record<string,string> = {
  purchases:"Purchases and container mechanics",loot_boxes:"Randomised rewards"
};
function verifiedSteamUrl(sourceUrl:string, appId:number):boolean {
  try {
    const url=new URL(sourceUrl);
    if (url.protocol!=="https:" || url.username || url.password || url.port || url.search || url.hash) return false;
    if (url.hostname==="steamstore-a.akamaihd.net")
      return /^\/news\/externalpost\/steam_community_announcements\/\d{10,30}$/.test(url.pathname);
    if (url.hostname==="store.steampowered.com")
      return new RegExp("^/news/app/"+appId+"/view/\\d{10,30}/?$").test(url.pathname);
    if (appId===730 && url.hostname==="steamcommunity.com")
      return /^\/games\/(?:730|CSGO)\/announcements\/detail\/\d{10,30}\/?$/i.test(url.pathname);
  } catch { return false; }
  return false;
}
export function buildApprovedReportPreview(input:{
  appId:number; title:string; findings:SourceFirstFinding[]; reviews:ReviewRow[];
}):ApprovedReportPreview {
  const communications: ApprovedPreviewEvidence[]=[];
  const spending: ApprovedPreviewEvidence[]=[];
  const userContent: ApprovedPreviewEvidence[]=[];
  const romance: ApprovedPreviewEvidence[]=[];
  let approvedCount=0;
  for (const review of input.reviews) {
    if (review.decision!=="approved") continue;
    approvedCount++;
    if (!Number.isInteger(review.index) || review.index<0 || review.index>=input.findings.length) continue;
    const finding=input.findings[review.index];
    if (!finding || typeof review.category!=="string" || typeof review.claim!=="string") continue;
    // Apply validation afresh to the stored review. An approval is not a
    // bypass for changed safety rules or malformed stored data.
    if (validateReviewDecision(finding,"approved",review.category,review.claim)!==null) continue;
    const steamRomance = review.category === "romance" && finding.sourceType === "steam_appdetails" &&
      ["short_description","about_the_game","detailed_description"].includes(finding.sourceField) &&
      finding.sourceUrl === `https://store.steampowered.com/api/appdetails?appids=${input.appId}&cc=au&l=english`;
    if (!steamRomance && (finding.sourceType!=="steam_news_api" ||
      !verifiedSteamUrl(finding.sourceUrl,input.appId) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(finding.publishedAt??""))) continue;
    const label=communicationLabels[review.category]??spendingLabels[review.category]??userContentLabels[review.category]??romanceLabels[review.category];
    if (!label) continue;
    // The scanner notice cannot be interpreted as evidence of random rewards.
    const region=/\bSwitzerland\b/i.test(finding.supportingQuote);
    const evidence:ApprovedPreviewEvidence={
      category:review.category,label,claim:review.claim,
      supportingQuote:finding.supportingQuote,
      sourceUrl:finding.sourceUrl,publishedAt:finding.publishedAt,
      scope:region?"regional_historical_announced":"historical_announced",
      sourceLabel:steamRomance?"Steam developer description":"Valve announcement"
    };
    if (review.category in communicationLabels) communications.push(evidence);
    else if (review.category in spendingLabels) spending.push(evidence);
    else if (review.category in userContentLabels) userContent.push(evidence);
    else if (review.category in romanceLabels) romance.push(evidence);
  }
  return {
    game:{appId:input.appId,title:input.title},
    sections:{playerCommunication:communications,spendingConsiderations:spending,userGeneratedContent:userContent,romanceRelationships:romance},
    approvedCount,displayedCount:communications.length+spending.length+userContent.length+romance.length,
    excludedCount:approvedCount-communications.length-spending.length-userContent.length-romance.length,
    reportStatus:"private_preview_only",publicReportChanged:false,
    disclaimer:"Human-reviewed excerpts from dated Valve announcements. Features may have changed. These additions are a private preview and do not alter public report findings, statuses, ratings or parental summaries."
  };
}
