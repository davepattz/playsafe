import { ASSESSMENT_CATEGORIES, type Category } from "./assessmentRules.ts";
import { igdbProvenance } from "./reportEvidencePolicy.ts";
import type { PlatformReport, PlatformEvidence } from "./platformReport";
import type { normalizeIgdbRatings } from "./igdbRatings";
import type { IgdbPlatformContext } from "./igdbPlatformContext";
export const IGDB_GUIDANCE_RULES_VERSION="1.1.0";
type Rating=ReturnType<typeof normalizeIgdbRatings>[number];
const vocabulary:Partial<Record<Category,readonly string[]>>={
 violence:["violence","fantasy violence","cartoon violence","mild violence","mild fantasy violence","intense violence","strong violence","graphic violence","violent references","violência (violence)"],
 graphicViolence:["blood and gore","gore","graphic violence","graphic blood"],
 strongLanguage:["language","mild language","strong language","bad language","profanity"],
 sexualContent:["sexual content","strong sexual content","sexual themes","nudity","partial nudity","sexual violence"],
 matureThemes:["mature themes","criminal acts","crime","comic mischief","suggestive themes","mild suggestive themes"],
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
 explanation:string;evidence:(PlatformEvidence & {ratingId:number;authority:string;rating:string;descriptor:string})[];
};
export function buildIgdbParentalGuidance(report:PlatformReport,ratings:readonly Rating[],retrievedAt:string,context?:IgdbPlatformContext){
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
      ratingId:rating.id,authority:rating.authority,rating:rating.rating,descriptor:descriptor.description});
   }
  }
  return {category,label,state:evidence.length?"reported_signal":"insufficient_information",
   explanation:evidence.length?"IGDB lists related classification descriptors for this concern. Their applicability to the selected platform edition is unconfirmed.":"Available information does not establish a finding for this category.",evidence};
 });
 const online=context?.multiplayer.status==="reported" && (context.multiplayer.capabilities.onlinecoop===true || (context.multiplayer.playerLimits.onlinemax??0)>1 || (context.multiplayer.playerLimits.onlinecoopmax??0)>1 || context.multiplayer.capabilities.splitscreenonline===true);
 const concerns=categories.filter(c=>c.state==="reported_signal"&&c.category!=="positive"&&c.category!=="romance").map(c=>c.label);
 return {rulesVersion:IGDB_GUIDANCE_RULES_VERSION,status:"preliminary" as const,
  summary:concerns.length?report.subject.title+" has game-level classification information that identifies topics parents may wish to check: "+concerns.join(", ")+". Confirm the ratings and content advice for your specific edition before play.":"Available game-level information does not establish specific content concerns. This does not establish that the game is suitable for children.",
  categories,
  platformMultiplayer: context?.multiplayer,
  onlinePlayReported: online===true,
  additionalContent: {dlcCount:context?.dlcIds.length??0,expansionCount:context?.expansionIds.length??0,notice:"Additional content references do not establish price, availability on this platform, or in-game purchases."},
  contextNotice:context?.note,
  notice:"Preliminary guidance based on related IGDB records, not a verified platform-specific safety assessment."};
}
