import "server-only";
import { igdb, IgdbError } from "./igdbClient";
import { v2DatabaseConfigured } from "./v2Database";
import { positiveId } from "./igdbMapping";
import { normalizeIgdbRatings } from "./igdbRatings";
const titles=["Animal Crossing: New Horizons","Mario Kart 8 Deluxe","Super Mario Odyssey","Minecraft","Fortnite","Splatoon 3","Pokémon Scarlet","Nintendo Switch Sports","Mortal Kombat 1","Super Smash Bros. Ultimate"] as const;
const fields="id,name,game_type,platforms.id,summary,storyline,genres.name,themes.name,keywords.name,game_modes.name,multiplayer_modes.*,dlcs,expansions,external_games,release_dates,similar_games,age_ratings";
const object=(v:unknown)=>v && typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:undefined;
const nonempty=(v:unknown)=>typeof v==="string"?!!v.trim():Array.isArray(v)&&v.length>0;
let running=false;
export async function auditNintendoCoverage(index:number){
 if(process.env.IGDB_PLATFORM_REPORTS!=="true"||process.env.MONETISATION_ENABLED==="true")throw new IgdbError("disabled");
 if(!v2DatabaseConfigured()||!Number.isInteger(index)||index<0||index>=titles.length)throw new IgdbError("configuration");
 if(running)throw new IgdbError("busy");
 running=true;
 try{
 const title=titles[index];
 const rows=await igdb.query("games",'fields '+fields+'; where name = "'+title+'" & platforms = (130); limit 20;');
 const matches=rows.map(object).filter(r=>r&&positiveId(r.id)&&r.name===title&&Array.isArray(r.platforms)&&r.platforms.some(p=>object(p)?.id===130));
 if(matches.length!==1)return {title,status:matches.length?"ambiguous":"not_found",candidateIds:matches.map(r=>r?.id)};
 const row=matches[0]!;
 const ids=row.age_ratings??[];
 if(!Array.isArray(ids)||ids.length>100||!ids.every(positiveId))throw new IgdbError("invalid_response");
 const unique=[...new Set(ids)].sort((a,b)=>a-b);
 const raw=unique.length?await igdb.query("age_ratings","fields id,organization.name,rating_category.rating,rating_category.organization,rating_content_descriptions.description,rating_content_descriptions.organization; where id = ("+unique.join(",")+"); limit 100;"):[];
 const ratings=normalizeIgdbRatings(unique,raw);
 const keys=["summary","storyline","genres","themes","keywords","game_modes","multiplayer_modes","dlcs","expansions","external_games","release_dates","similar_games"];
 const modes=Array.isArray(row.multiplayer_modes)?row.multiplayer_modes.map(object).filter(m=>m&&(m.platform===130||object(m.platform)?.id===130)):[];
 return {title,igdbId:row.id,status:"found",platformId:130,coverage:Object.fromEntries(keys.map(k=>[k,nonempty(row[k])])),
 ratings:ratings.map(r=>({authority:r.authority,rating:r.rating,descriptors:r.descriptors.map(d=>d.description),applicability:r.applicability})),gameModes:row.game_modes??[],switchMultiplayer:modes,
 note:"Missing fields do not establish absence. Game-level fields and ratings are not confirmed for this edition. DLC references do not prove paid purchases."};
 }finally{running=false;}
}
