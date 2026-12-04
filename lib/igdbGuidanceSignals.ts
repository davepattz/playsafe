import {positiveDescriptionSignals,type PositiveFeature} from "./positiveGameplay.ts";
import type {IgdbPlatformContext} from "./igdbPlatformContext";
import type {Category} from "./assessmentRules";
const uncertain=/\b(?:no|not|never|without|cannot|lack\w*|removed|unavailable|planned|might|could|may|would|mods?|trailer|demo|expansion|dlc)\b|\b\w+n't\b/i;
const clauses=(description:string)=>description.split(/\n|(?<=[.!?;])\s+/).map(s=>s.trim()).filter(s=>s.length>0&&s.length<=500&&!uncertain.test(s));
export function igdbGameplaySignals(description:string,context?:IgdbPlatformContext){
 const result: {positiveFeature:PositiveFeature;label:string;kind:"description"|"platform_mode"}[]=positiveDescriptionSignals([description]).map(s=>({...s,kind:"description"}));
 const parts=clauses(description);
 const patterns: [PositiveFeature,RegExp][]=[
 ["exploration",/\bexplore (?:incredible places|freely in (?:a|an) [\w -]{0,40}world|[\w -]{0,35}(?:maps?|places?|worlds?))\b/i],
 ["exploration",/\b(?:player|players) to explore, interact with, and modify\b/i],
 ["crafting",/\bcraft(?:ing)? (?:new |your own )?(?:blocks? and tools?|tools?|items?)\b/i],
 ["building",/\b(?:create|build|construct) (?:your own )?structures\b/i],
 ["sandbox",/\bopen-ended (?:model|gameplay) allows players to create\b/i],
 ];
 for(const [positiveFeature,pattern] of patterns){
  if(result.some(s=>s.positiveFeature===positiveFeature))continue;
  const label=parts.find(s=>pattern.test(s));if(label)result.push({positiveFeature,label,kind:"description"});
 }
 if(context?.multiplayer.status==="reported"&&(context.multiplayer.capabilities.offlinecoop===true||context.multiplayer.capabilities.onlinecoop===true||context.multiplayer.capabilities.campaigncoop===true)&&!result.some(s=>s.positiveFeature==="cooperation"))result.push({positiveFeature:"cooperation",label:"IGDB reports co-operative play for the selected platform.",kind:"platform_mode"});
 return result;
}
export function igdbContentSignals(description:string,context?:IgdbPlatformContext){
 const result:{category:Category;label:string;kind:"description"|"platform_mode"}[]=[];
 const parts=clauses(description);
 for(const [category,pattern] of [["onlineInteraction",/\b(?:online game|online multiplayer|online co-op|multiplayer servers)\b/i],["userContent",/\b(?:creator-made games|user-generated content|player-created (?:levels|maps|games)|community-created (?:levels|maps|games))\b/i]] as const){
  const label=parts.find(s=>pattern.test(s));if(label)result.push({category,label,kind:"description"});
 }
 const m=context?.multiplayer;
 const online=m?.status==="reported"&&(m.capabilities.onlinecoop===true||m.capabilities.splitscreenonline===true||(m.playerLimits.onlinemax??0)>1||(m.playerLimits.onlinecoopmax??0)>1);
 if(online)result.push({category:"onlineInteraction",label:"IGDB reports online multiplayer or co-op for the selected platform. Communication features are not established.",kind:"platform_mode"});
 return {signals:result,platformOnline:online===true};
}
