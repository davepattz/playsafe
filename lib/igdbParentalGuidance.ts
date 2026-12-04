import { ASSESSMENT_CATEGORIES, type Category } from "./assessmentRules.ts";
import { igdbProvenance } from "./reportEvidencePolicy.ts";
import type { PlatformReport, PlatformEvidence } from "./platformReport";
import type { normalizeIgdbRatings } from "./igdbRatings";
import { POSITIVE_FEATURES } from "./positiveGameplay.ts";
import type { IgdbPlatformContext } from "./igdbPlatformContext";
import {igdbGameplaySignals,igdbContentSignals} from "./igdbGuidanceSignals.ts";
export const IGDB_GUIDANCE_RULES_VERSION="1.3.0";
type Rating=ReturnType<typeof normalizeIgdbRatings>[number];
const vocabulary:Partial<Record<Category,readonly string[]>>={
 violence:["violence","fantasy violence","cartoon violence","mild violence","mild fantasy violence","intense violence","strong violence","graphic violence","violent references","violência (violence)"],
 graphicViolence:["blood and gore","gore","graphic violence","graphic blood"],
 strongLanguage:["language","mild language","strong language","bad language","profanity"],
 sexualContent:["sexual content","strong sexual content","sexual themes","nudity","partial nudity","sexual violence"],
 matureThemes:["mature themes","criminal acts","crime","suggestive themes","mild suggestive themes"],
 substances:["drug reference","drug references","use of drugs","alcohol reference","alcohol references","use of alcohol","use of tobacco","tobacco reference","drugs"],
 horror:["fear","horror","fear/horror"],
 gambling:["simulated gambling","real gambling","gambling"],
 onlineInteraction:["users interact","online interactivity","online interaction"],
 purchases:["in-game purchases","in-game purchases (includes random items)","in-game purchases (including random items)","in-app purchases"],
 userContent:["user-generated content"],
 romance:["romance","romantic themes","dating"],
};
const normalize=(s:string)=>s.normalize("NFKC").toLowerCase().trim().replace(/\s+/g," ").replace(/[‐‑–—]/g,"-");
export type GuidanceCategory={
 category:Category;label:string;state:"reported_signal"|"insufficient_information";
 explanation:string;evidence:(PlatformEvidence & {ratingId?:number;authority?:string;rating?:string;descriptor?:string;kind?:"description"|"platform_mode"|"classification"})[];
};
export function buildIgdbParentalGuidance(report:PlatformReport,ratings:readonly Rating[],retrievedAt:string,context?:IgdbPlatformContext,description?:string){
 const content=igdbContentSignals(description??"",context);
 const gameplay=igdbGameplaySignals(description??"",context);
 const categories:GuidanceCategory[]=(Object.entries(ASSESSMENT_CATEGORIES) as [Category,string][]).map(([category,label])=>{
  const allowed=new Set(vocabulary[category]??[]);
  const evidence:GuidanceCategory["evidence"]=[];
  const seen=new Set<string>();
  for(const rating of ratings){
   if(rating.source!=="IGDB"||rating.applicability!=="unconfirmed")continue;
   for(const descriptor of rating.descriptors){
    const key=normalize(descriptor.description);
    const id=JSON.stringify([rating.id,key]);
    if(!allowed.has(key)||seen.has(id))continue;
    seen.add(id);
    evidence.push({category,label:rating.authority+" "+rating.rating+": "+descriptor.description,
      provenance:igdbProvenance("content","https://www.igdb.com/",retrievedAt),applicability:"unconfirmed",
      ratingId:rating.id,authority:rating.authority,rating:rating.rating,descriptor:descriptor.description,kind:"classification"});
   }
  }
  for(const signal of content.signals.filter(s=>s.category===category))evidence.push({category,label:signal.label,kind:signal.kind,applicability:"unconfirmed",provenance:igdbProvenance("content","https://www.igdb.com/",retrievedAt)});
  if(category==="positive")for(const signal of gameplay)evidence.push({category,label:signal.label,kind:signal.kind,applicability:"unconfirmed",provenance:igdbProvenance("gameplay","https://www.igdb.com/",retrievedAt)});
  return {category,label:category==="horror"?"Frightening content and horror":label,state:evidence.length?"reported_signal":"insufficient_information",
   explanation:evidence.length?"IGDB reports related evidence for this topic. Edition applicability and severity are not independently verified.":"Available information does not establish a finding for this category.",evidence};
 });
 const online=content.platformOnline;
 const relatedOnline=content.signals.some(s=>s.category==="onlineInteraction")||categories.some(c=>c.category==="onlineInteraction"&&c.evidence.length>0);
 const concerns=categories.filter(c=>c.state==="reported_signal"&&c.category!=="positive"&&c.category!=="romance").map(c=>c.label);
 const positiveGameplay=gameplay.map(signal=>({id:signal.positiveFeature,label:POSITIVE_FEATURES[signal.positiveFeature][0],description:POSITIVE_FEATURES[signal.positiveFeature][1],excerpt:signal.label,kind:signal.kind,source:"IGDB" as const,applicability:"unconfirmed" as const,provenance:igdbProvenance("gameplay","https://www.igdb.com/",retrievedAt)}));
 const positiveLabels=positiveGameplay.map(f=>f.label.toLowerCase());
 const gameplaySummary=report.subject.title+(context?.genres.length?" is listed by IGDB under "+context.genres.slice(0,4).join(", ")+".": " has game-level information supplied by IGDB.")+(positiveLabels.length?" Available gameplay information suggests opportunities for "+positiveLabels.join(", ")+".":" Specific positive gameplay features could not be established from the available descriptions.")+(online?" IGDB reports online play for the selected platform.":relatedOnline?" Related game information reports online interaction; the selected platform record is incomplete.":" Online play has not been established by the available platform record.")+" Gameplay information has not been independently verified for this edition.";
 const parentalConsiderations=(concerns.length?"Related evidence identifies "+concerns.map(c=>c.toLowerCase()).join(", ")+".":" Available classification descriptors do not establish specific concerns; this is not evidence of suitability.")+(relatedOnline?" Review communication and multiplayer settings before play.":" Check online functionality separately.")+((context?.dlcIds.length??0)+(context?.expansionIds.length??0)>0?" IGDB lists additional content; check the selected edition for availability and cost.":" Purchase and additional content availability remain unconfirmed.")+" Confirm the applicable age classification and content advice before play.";
 return {rulesVersion:IGDB_GUIDANCE_RULES_VERSION,status:"preliminary" as const,
  summary:concerns.length?report.subject.title+" has related game information that identifies topics parents may wish to check: "+concerns.join(", ")+". Confirm the ratings and content advice for your specific edition before play.":"Available game-level information does not establish specific content concerns. This does not establish that the game is suitable for children.",
  categories,positiveGameplay,gameplaySummary,parentalConsiderations,
  platformMultiplayer: context?.multiplayer,
  onlinePlayReported: online===true ? true : null,
  additionalContent: {dlcCount:context?.dlcIds.length??0,expansionCount:context?.expansionIds.length??0,notice:"Additional content references do not establish price, availability on this platform, or in-game purchases."},
  contextNotice:context?.note,
  notice:"Preliminary guidance based on related IGDB records, not a verified platform-specific safety assessment."};
}
