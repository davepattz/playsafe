import type { CombinedSuggestion } from "./combinedSearchModel";
export const platformFilters = [
  {id:"all",label:"All platforms"},{id:"steam",label:"Steam"},{id:"playstation",label:"PlayStation"},
  {id:"xbox",label:"Xbox"},{id:"nintendo",label:"Nintendo"},
] as const;
export type PlatformFilter = typeof platformFilters[number]["id"];
export function platformNames(game:CombinedSuggestion):string[]{
  return game.provider==="steam"?[...new Set(["Steam",...(game.platforms??[]),...(game.relatedPlatforms??[]).map(p=>p.name)])]:game.platforms.map(p=>p.name);
}
export function matchesPlatform(game:CombinedSuggestion,filter:PlatformFilter):boolean{
  if(filter==="all")return true;
  if(filter==="steam")return game.provider==="steam";
  const patterns={playstation:/\b(?:playstation|ps vita|psp)\b/i,xbox:/\bxbox\b/i,nintendo:/\b(?:nintendo|game boy|gamecube|wii|famicom|virtual boy|game & watch|64dd|satellaview)\b/i};
  return platformNames(game).some(name=>patterns[filter].test(name));
}
