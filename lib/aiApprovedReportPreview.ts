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
export type ApprovedReportPreview = {
  game: { appId:number; title:string };
  sections: {
    playerCommunication: ApprovedPreviewEvidence[];
    spendingConsiderations: ApprovedPreviewEvidence[];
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
    if (finding.sourceType!=="steam_news_api" ||
      !verifiedSteamUrl(finding.sourceUrl,input.appId) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(finding.publishedAt??"")) continue;
    const label=communicationLabels[review.category]??spendingLabels[review.category];
    if (!label) continue;
    // The scanner notice cannot be interpreted as evidence of random rewards.
    const region=/\bSwitzerland\b/i.test(finding.supportingQuote);
    const evidence:ApprovedPreviewEvidence={
      category:review.category,label,claim:review.claim,
      supportingQuote:finding.supportingQuote,
      sourceUrl:finding.sourceUrl,publishedAt:finding.publishedAt,
      scope:region?"regional_historical_announced":"historical_announced",
      sourceLabel:"Valve announcement"
    };
    if (review.category in communicationLabels) communications.push(evidence);
    else spending.push(evidence);
  }
  return {
    game:{appId:input.appId,title:input.title},
    sections:{playerCommunication:communications,spendingConsiderations:spending},
    approvedCount,displayedCount:communications.length+spending.length,
    excludedCount:approvedCount-communications.length-spending.length,
    reportStatus:"private_preview_only",publicReportChanged:false,
    disclaimer:"Human-reviewed excerpts from dated Valve announcements. Features may have changed. These additions are a private preview and do not alter public report findings, statuses, ratings or parental summaries."
  };
}
