"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import type { FormEvent } from "react";
import type { CombinedSuggestion } from "@/lib/combinedSearchModel";
import { platformFilters, platformNames, matchesPlatform, type PlatformFilter } from "@/lib/platformSearchFilters";
import { GAME_SEARCH_MAX_LENGTH, GAME_SEARCH_MIN_LENGTH, normalizeGameQuery } from "@/lib/gameSearch";

export default function PlatformGameSearch(){
  const [query,setQuery]=useState("");
  const [filter,setFilter]=useState<PlatformFilter>("all");
  const [results,setResults]=useState<CombinedSuggestion[]>([]);
  const [searched,setSearched]=useState(false);
  const [loading,setLoading]=useState(false);
  const [notice,setNotice]=useState("");
  const [submitted,setSubmitted]=useState("");
  const pending=useRef(false);
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const q=normalizeGameQuery(query);
    if(q.length<GAME_SEARCH_MIN_LENGTH || pending.current)return;
    pending.current=true;setLoading(true);setNotice("");setResults([]);setSearched(false);setSubmitted(q);
    try{
      const response=await fetch("/api/search/platforms?"+new URLSearchParams({q}),{cache:"no-store",signal:AbortSignal.timeout(20000)});
      const data=await response.json().catch(()=>null);
      if(!response.ok || !Array.isArray(data?.suggestions))throw new Error(typeof data?.error==="string"?data.error:"Cross-platform search is unavailable. Please use Steam search.");
      setResults(data.suggestions);
      if(data.providers?.igdb!=="available")setNotice("Console search is temporarily unavailable. Steam results are shown where available.");
      else if(data.providers?.steam!=="available")setNotice("Steam search is temporarily unavailable. IGDB results are shown.");
    }catch(error){setNotice(error instanceof Error && error.name==="Error"?error.message:"Search is unavailable. Please try again or use Steam search.");}
    finally{pending.current=false;setLoading(false);setSearched(true);}
  }
  const visible=results.filter(game=>matchesPlatform(game,filter));
  const parentId=(game:CombinedSuggestion)=>game.provider==="steam"?game.relatedIgdbId:game.igdbId;
  const rootParent=(game:CombinedSuggestion)=>game.provider==="steam" || !game.versionParent;
  const editions=(game:CombinedSuggestion)=>rootParent(game)?visible.filter(other=>other.provider==="igdb" && !!other.versionParent && other.versionParent===parentId(game) && other!==game):[];
  const roots=visible.filter(game=>game.provider==="steam" || !game.versionParent || !visible.some(parent=>parent!==game && rootParent(parent) && parentId(parent)===game.versionParent));
  return <section aria-label="Cross-platform game discovery" className="mt-5 rounded-2xl border border-ps-soft-border bg-ps-panel p-4 sm:p-5">
    <h2 className="font-bold">Search other platforms</h2>
    <p className="mt-1 text-sm text-ps-muted">Discover games on PlayStation, Xbox and Nintendo. Safety reports currently cover Steam editions only.</p>
    <form onSubmit={submit} className="mt-3 flex flex-wrap gap-2">
      <label htmlFor="platform-game-query" className="sr-only">Game title across platforms</label>
      <input id="platform-game-query" value={query} onChange={e=>setQuery(e.target.value)} maxLength={GAME_SEARCH_MAX_LENGTH} placeholder="Enter a game title" className="min-w-0 flex-1 rounded-xl border border-ps-input-border bg-ps-canvas px-3 py-3 text-foreground"/>
      <button disabled={loading || normalizeGameQuery(query).length<GAME_SEARCH_MIN_LENGTH} type="submit" className="min-h-11 rounded-xl bg-ps-chip-active px-4 font-bold text-ps-accent disabled:opacity-50">Search</button>
    </form>
    <div role="group" aria-label="Filter returned games by platform" className="mt-3 flex flex-wrap gap-2">
      {platformFilters.map(item=><button key={item.id} type="button" aria-pressed={filter===item.id} onClick={()=>setFilter(item.id)} className={`min-h-10 rounded-full border border-ps-chip-border px-3 text-sm font-bold ${filter===item.id?"bg-ps-chip-active text-ps-accent":"bg-ps-panel text-ps-muted"}`}>{item.label}</button>)}
    </div>
    <p role="status" className="mt-3 text-sm text-ps-muted">{loading?"Searching game catalogues…":notice || (searched?`${visible.length} results for “${submitted}”`:"")}</p>
    {searched && !loading && !visible.length && !notice && <p className="mt-2 text-sm text-ps-muted">No matching returned games. Try another title or platform filter.</p>}
    <ul className="divide-y divide-ps-subtle-border">
      {roots.map(game=>{
        const steam=game.provider==="steam";
        const image=steam?game.capsuleImage:game.coverImage;
        return <li key={steam?`steam-${game.appId}`:`igdb-${game.igdbId}`} className="flex gap-3 py-4">
          {image?<Image src={image} alt="" width={80} height={steam?36:106} unoptimized referrerPolicy="no-referrer" className="h-auto w-16 shrink-0 self-start rounded object-contain"/>:<span className="h-16 w-16 shrink-0 rounded bg-ps-chip-soft" aria-hidden="true"/>}
          <div className="min-w-0 flex-1">
            <h3 className="font-bold [overflow-wrap:anywhere]">{game.title}</h3>
            <p className="text-xs text-ps-muted">{[game.releaseYear,...platformNames(game)].filter(Boolean).join(" · ")}</p>
            {steam?<><a href={game.href} className="mt-2 inline-block font-bold text-ps-accent underline">{game.assessmentStatus==="report_available"?"View Steam safety report":"Generate Steam safety report"}</a>{!!game.relatedPlatforms?.length && <p className="mt-1 text-xs text-ps-muted">Related platforms are not assessed by the Steam report.</p>}</>:<p className="mt-2 text-sm text-ps-muted">Not yet assessed · IGDB</p>}
            {!!editions(game).length && <details className="mt-2 text-sm text-ps-muted">
              <summary className="cursor-pointer font-bold">{editions(game).length} related editions</summary>
              <ul className="mt-2 space-y-2">{editions(game).map(edition=><li key={parentId(edition)}>
                <span className="font-bold">{edition.title}</span>
                <span className="block text-xs">{platformNames(edition).join(" · ")} · Not yet assessed</span>
              </li>)}</ul>
            </details>}
          </div>
        </li>;
      })}
    </ul>
    {searched && <p className="mt-2 text-xs text-ps-muted">Filters apply to returned results, not the entire catalogue. Platform listings are from Steam or IGDB.</p>}
  </section>;
}
