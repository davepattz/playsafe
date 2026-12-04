// Read-only audit of existing Steam and IGDB snapshots. No provider refresh or writes.
import { registerHooks } from "node:module";
import { performance } from "node:perf_hooks";
registerHooks({resolve(specifier,context,next){
  if(specifier==="server-only")return next("data:text/javascript,export%20%7B%7D",context);
  if(/^\.\/[^.]+$/.test(specifier))return next(specifier+".ts",context);
  return next(specifier,context);
}});
const {v2Database,v2DatabaseConfigured}=await import("../lib/v2Database.ts");
const {assessSteamGame}=await import("../lib/assessmentEngine.ts");
const {loadIgdbReportContext}=await import("../lib/loadIgdbReportRatings.ts");
const {enrichedPositiveGameplay}=await import("../lib/igdbPositiveGameplay.ts");
const {steamContextEvidence}=await import("../lib/igdbSteamContextEvidence.ts");
const {parentalSummary}=await import("../lib/parentalSummary.ts");
const {reportClassifications}=await import("../lib/reportClassifications.ts");
const {supplementaryContentEvidence}=await import("../lib/igdbContentEvidence.ts");
const assert=(await import("node:assert/strict")).default;
const sample=[1167630,1623730,1211020,620,105600,413150,2078350,2142790,552100,990080,3240220,4000,730,1091500,284160,264710,400,550,1174180,292030];
const ids=process.argv.length>2?process.argv.slice(2).map(Number):sample;
if(!ids.every(id=>Number.isSafeInteger(id)&&id>0&&id<=4294967295))throw Error("Invalid Steam App ID");
if(!v2DatabaseConfigured())throw Error("Configure an authorised audit database first.");
if(process.env.MONETISATION_ENABLED==="true")throw Error("Non-commercial audit only.");
const original=process.env.IGDB_ENABLED;
const counts={compared:0,enriched:0,missing:0,stale:0,incomplete:0,failed:0};
const elapsed={disabled:[],enabled:[]};
try{
  for(const appId of ids){
    try{
      const [snapshot]=await v2Database("v2_game_metadata?app_id=eq."+appId+"&region=eq.AU&language=eq.english&select=metadata,sources,retrieved_at,expires_at&limit=1");
      if(!snapshot||snapshot.metadata?.appId!==appId||snapshot.metadata?.appType!=="game"){
        counts.missing++;console.log(JSON.stringify({appId,status:"missing_snapshot"}));continue;
      }
      const game=snapshot.metadata,sources=snapshot.sources;
      const now=new Date().toISOString(),stale=!(Date.parse(snapshot.expires_at)>Date.now()),incomplete=!Object.values(sources).every(Boolean);
      if(stale)counts.stale++;
      if(incomplete)counts.incomplete++;
      const assessment=assessSteamGame(game,now);
      const render=async(enabled)=>{
        process.env.IGDB_ENABLED=enabled?"true":"false";
        const start=performance.now();
        const context=await loadIgdbReportContext(appId);
        const features=enrichedPositiveGameplay(game,assessment,context.gameplay,stale);
        const ratings=reportClassifications(game,!stale&&sources.appdetails&&sources.getItems,undefined,{},context.ratings);
        const summary=parentalSummary(game,assessment,sources,{stale,incomplete,igdbGameplay:context.gameplay,igdbRatings:context.ratings});
        const related=steamContextEvidence(context.gameplay,[game.shortDescription,game.aboutTheGame,game.detailedDescription,game.developerMatureDisclosure],stale);
        const evidence=assessment.categories.flatMap(({category})=>supplementaryContentEvidence(context.ratings,category).map(e=>({category,descriptor:e.descriptor,rating:e.rating.rating,sourceUrl:e.rating.sourceUrl})));
        const ms=performance.now()-start;
        return {context,features,ratings,summary,related,evidence,ms};
      };
      const off=await render(false),on=await render(true);
      assert.deepEqual(off.context,{ratings:[],gameplay:null});
      assert.equal(new Set(on.features.map(f=>f.id)).size,on.features.length);
      assert.deepEqual(on.features.filter(f=>!f.supplementary),off.features);
      for(const group of ["official","generated","unverified"]){
        const strip=cards=>cards.map(({igdb,...card})=>card);
        assert.deepEqual(strip(on.ratings[group]),strip(off.ratings[group]));
      }
      assert.equal(on.summary.description,off.summary.description);
      counts.compared++;
      if(on.context.gameplay||on.context.ratings.length)counts.enriched++;
      elapsed.disabled.push(off.ms);elapsed.enabled.push(on.ms);
      console.log(JSON.stringify({appId,title:game.title,status:"compared",stale,incomplete,hasIgdb:Boolean(on.context.gameplay||on.context.ratings.length),steamFindings:assessment.categories.map(({category,state})=>({category,state})),addedFeatures:on.features.filter(f=>f.supplementary),relatedRatings:on.ratings.related,conflicts:on.ratings.conflicts,related:on.related,evidence:on.evidence,summary:{disabled:off.summary,enabled:on.summary},projectionMs:{disabled:off.ms,enabled:on.ms}}));
    }catch(error){counts.failed++;console.log(JSON.stringify({appId,status:"failed",error:error?.name==="AssertionError"?"regression_assertion":"audit_error"}));}
  }
}finally{if(original===undefined)delete process.env.IGDB_ENABLED;else process.env.IGDB_ENABLED=original;}
const stats=values=>values.length?{median: [...values].sort((a,b)=>a-b)[Math.floor(values.length/2)],max:Math.max(...values)}:null;
console.log(JSON.stringify({type:"summary",counts,projectionMs:{disabled:stats(elapsed.disabled),enabled:stats(elapsed.enabled)},note:"Read-only cached projection timings, not end-to-end or cold-provider timings. Manual evidence review required."}));
if(counts.failed||counts.missing||counts.stale||counts.incomplete||counts.enriched!==ids.length)process.exitCode=1;
