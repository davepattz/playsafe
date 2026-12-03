import type { SteamGameMetadata } from "./steamMetadata";
import type { SteamAssessment } from "./assessmentEngine";
import type { MetadataSnapshot } from "./metadataCache";
import type { GameIdentity } from "./gameIdentity";
import type { IgdbReportRating } from "./igdbReportRatings";
import type { PlatformReport, PlatformFinding, CoverageState } from "./platformReport";
import { reportCoverage, reportFinding } from "./reportPresentation.ts";
import { supplementaryContentEvidence } from "./igdbContentEvidence.ts";

export function steamPlatformReport(game: SteamGameMetadata, assessment: SteamAssessment,
  sources: MetadataSnapshot["sources"], options: { identity?: GameIdentity | null; stale?: boolean; ratings?: IgdbReportRating[] } = {}): PlatformReport {
  const coverage = reportCoverage(game,sources);
  const findings: PlatformFinding[] = assessment.categories.map(finding => {
    const presentation = reportFinding(finding,coverage);
    const state: CoverageState = options.stale ? "stale" : presentation.state === "information_unavailable" ? "unavailable" :
      presentation.state === "insufficient_information" ? "unknown" : "available";
    return { category:finding.category,label:finding.label,state:presentation.state,explanation:presentation.explanation,coverage:state,
      evidence: finding.evidence.filter(item=>!item.exclusionReason).map(item=>({
        category:finding.category,label:item.label,
        provenance:{provider:item.source==="manual_review"?"documented_review":item.source==="official_classification" && item.sourceUrl?"classification_authority":"steam",scope:item.source==="official_classification" && item.sourceUrl?"edition_confirmed":"storefront_reported",
          purpose:finding.category==="positive"?"gameplay":"content",sourceUrl:item.sourceUrl ?? game.storeUrl},
        applicability:"release",
      })) };
  });
  const combined = (categories: PlatformFinding["category"][]): CoverageState => {
    if(options.stale) return "stale";
    const states = findings.filter(item=>categories.includes(item.category)).map(item=>item.coverage);
    return !states.length ? "unknown" : states.every(state=>state==="available") ? "available" :
      states.every(state=>state==="unavailable") ? "unavailable" : "unknown";
  };
  return {
    schemaVersion:1,
    subject:{identity:options.identity ?? null,identifier:{provider:"steam",externalId:String(game.appId)},title:game.title ?? "",platform:"pc",editionTitle:game.title ?? ""},
    coverage:{
      content:combined(["violence","graphicViolence","strongLanguage","romance","sexualContent","substances","horror","gambling","matureThemes"]),
      classification:options.stale?"stale":!sources.appdetails && !sources.getItems?"unavailable":sources.appdetails && sources.getItems && Boolean(game.classifications?.length || game.reportedClassifications?.length || game.australianClassification || game.steamAustralianRating)?"available":"unknown",
      gameplay:combined(["positive"]),online:combined(["onlineInteraction","userContent"]),spending:combined(["purchases"]),
    },
    assessment:{status:"assessed",rulesVersion:assessment.rulesVersion,assessedAt:assessment.assessmentDate,findings},
    supplementaryEvidence:options.stale?[]:assessment.categories.flatMap(finding=>supplementaryContentEvidence(options.ratings ?? [],finding.category).map(item=>({
      category:finding.category,label:item.descriptor,provenance:item.provenance,applicability:"unconfirmed" as const,
    }))),
  };
}
