import type {IgdbGameplayContext} from "./igdbGameplayContext";
import {igdbContentSignals} from "./igdbGuidanceSignals.ts";
const uncertain=/\b(?:no|not|never|without|cannot|lack\w*|removed|unavailable|planned|upcoming|future|will|would|could|may|might|demo|trailer|sequel)\b|\b\w+n't\b/i;
export function steamContextEvidence(context:IgdbGameplayContext|null,steamDescriptions:readonly (string|null|undefined)[]=[],stale=false){
 const result:{online:string[];ugc:string[];spending:string[];modes:string[]}={online:[],ugc:[],spending:[],modes:[]};
 if(!context||stale)return result;
 const clauses=steamDescriptions.filter(Boolean).join("\n").split(/[.!?;\n]+/);
 const denied=(pattern:RegExp)=>clauses.some(c=>uncertain.test(c)&&pattern.test(c));
 const onlineDenied=denied(/\b(?:online|multiplayer|co-op|cooperative)\b/i);
 const ugcDenied=denied(/\b(?:mods?|workshop|user-generated|player-created|community-created|custom levels)\b/i);
 const purchaseDenied=denied(/\b(?:purchases?|microtransactions?|paid|dlc|expansions?)\b/i);
 for(const s of igdbContentSignals(context.summary).signals){
  if(uncertain.test(s.label))continue;
  if(s.category==="onlineInteraction"&&!onlineDenied)result.online.push(s.label);
  if(s.category==="userContent"&&!ugcDenied)result.ugc.push(s.label);
 }
 const m=context.pcMultiplayer;
 if(m){
  if(!onlineDenied&&(m.onlineCoop||m.onlinePlayers))result.online.push("IGDB reports Windows PC online multiplayer or co-op. Communication features are not established.");
  if(!onlineDenied&&m.onlineCoop)result.modes.push("Online co-op");
  if(!denied(/\b(?:co-op|cooperative|multiplayer)\b/i)&&m.offlineCoop)result.modes.push("Offline co-op");
  if(!denied(/\b(?:split[- ]screen|multiplayer)\b/i)&&m.splitScreen)result.modes.push("Split screen");
 }
 if(!purchaseDenied){
  const excerpt=context.summary.split(/\n|(?<=[.!?;])\s+/).find(c=>c.length<=500&&!uncertain.test(c)&&/\b(?:in-game purchases|microtransactions|paid downloadable content)\b/i.test(c));
  if(excerpt)result.spending.push(excerpt.trim());
  const a=context.additionalContent;
  if(a&&(a.dlcCount+a.expansionCount)>0)result.spending.push("IGDB lists "+a.dlcCount+" downloadable content and "+a.expansionCount+" expansion references. Availability on Steam and cost are unconfirmed.");
 }
 return result;
}
